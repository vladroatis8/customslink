from fastapi import FastAPI
from pydantic import BaseModel
import psycopg2
from pgvector.psycopg2 import register_vector
from sentence_transformers import SentenceTransformer, CrossEncoder
from deep_translator import GoogleTranslator

import os
import math
import urllib.request
from xml.etree import ElementTree as ET
from datetime import date

# Stage 1: bi-encoder pentru retrieval rapid (pgvector cosine search)
model = SentenceTransformer("paraphrase-multilingual-mpnet-base-v2")
translator = GoogleTranslator(source="auto", target="en")

# Stage 2: cross-encoder pentru rerank precis (multilingual, BAAI 2024)
reranker = CrossEncoder("BAAI/bge-reranker-v2-m3", max_length=512)

conn = psycopg2.connect(
    host=os.getenv("DB_HOST", "classification-postgres-db"),
    port=int(os.getenv("DB_PORT", "5432")),
    database=os.getenv("DB_NAME", "classification_db"),
    user=os.getenv("DB_USER", "postgres"),
    password=os.getenv("DB_PASSWORD", "tavi1234"),
)
register_vector(conn)

# Tabela pentru cache cursuri BNR (creata o data, la pornire)
with conn.cursor() as _c:
    _c.execute("""
        CREATE TABLE IF NOT EXISTS exchange_rates (
            rate_date DATE NOT NULL,
            currency  VARCHAR(3) NOT NULL,
            rate      NUMERIC(10,4) NOT NULL,
            PRIMARY KEY (rate_date, currency)
        );
    """)
conn.commit()

app = FastAPI(title="TARIC Classification Service")


class ClassifyRequest(BaseModel):
    description: str

class TaricResult(BaseModel):
    code: str
    description: str
    score: float  # 0..1, mai mare = mai aproape

@app.post("/classify", response_model=list[TaricResult])
def classify(req: ClassifyRequest):
    # Traducere RO -> EN (modelul de embeddings e antrenat majoritar pe engleza)
    try:
        query_en = translator.translate(req.description)
    except Exception:
        query_en = req.description

    # Stage 1: bi-encoder + pgvector ia top 40 candidati semantici (rapid, ~70ms)
    # K=40 (in loc de 20) creste sansa ca codul corect sa fie in pool inainte de rerank
    query_vec = model.encode(query_en)
    cur = conn.cursor()
    cur.execute("""
        SELECT code, description FROM taric_codes
        ORDER BY embedding <=> %s
        LIMIT 40;
    """, (query_vec,))
    candidates = cur.fetchall()
    cur.close()

    # Stage 2: cross-encoder reranking pe cei 20 (precis, ~5s)
    pairs = [[query_en, c[1]] for c in candidates]
    ce_scores = reranker.predict(pairs)

    # Re-sortez si iau top 5
    reranked = sorted(zip(candidates, ce_scores), key=lambda x: x[1], reverse=True)[:5]
    top_logits = [float(s) for _, s in reranked]
    lo, hi = min(top_logits), max(top_logits)

    # Score HIBRID = 0.7 * absolut + 0.3 * relativ
    #   - absolut: sigmoid(logit * 2) — incredere reala fata de logit-ul brut
    #   - relativ: min-max local — vizualizeaza ordinea in top 5
    # De ce hibrid: doar absolut e onest dar plat (logit-urile BGE pe TARIC sunt
    # tare apropiate); doar relativ minte (top apare 100% chiar si pe garbage).
    def to_display(logit):
        absolute = 1 / (1 + math.exp(-logit * 2))               # 0..1
        relative = (logit - lo) / (hi - lo) if hi > lo else 1.0  # 0..1
        return 0.7 * absolute + 0.3 * relative

    return [
        TaricResult(code=c[0], description=c[1], score=to_display(s))
        for (c, s) in reranked
    ]

@app.get("/health")
def health():
    return {"status": "ok"}


# ===== Calculator taxe vamale =====

BNR_URL = "https://www.bnr.ro/nbrfxrates.xml"
BNR_NS = {"b": "http://www.bnr.ro/xsd"}

def get_exchange_rate(currency):
    """
    Returneaza (rata, data_publicarii) pentru moneda data, in RON.
    Strategie: lookup in DB pentru azi; daca lipseste, fetch BNR si cache.
    Daca BNR e indisponibil, foloseste ultima rata stiuta (oricat de veche).
    """
    currency = currency.upper()
    if currency == "RON":
        return 1.0, date.today().isoformat()

    cur = conn.cursor()
    today = date.today()

    # 1. Daca am deja rata pentru azi, o folosesc direct
    cur.execute(
        "SELECT rate FROM exchange_rates WHERE currency=%s AND rate_date=%s",
        (currency, today)
    )
    row = cur.fetchone()
    if row:
        cur.close()
        return float(row[0]), today.isoformat()

    # 2. Nu am pentru azi - fetch de la BNR si salvez TOATE cursurile zilei
    try:
        with urllib.request.urlopen(BNR_URL, timeout=10) as resp:
            root = ET.fromstring(resp.read())
        cube = root.find(".//b:Cube", BNR_NS)
        bnr_date = cube.attrib["date"]  # ex: "2026-06-03"
        for r in cube.findall("b:Rate", BNR_NS):
            c = r.attrib["currency"]
            mult = float(r.attrib.get("multiplier", "1"))
            val = float(r.text) / mult
            cur.execute("""
                INSERT INTO exchange_rates (rate_date, currency, rate)
                VALUES (%s, %s, %s)
                ON CONFLICT (rate_date, currency) DO UPDATE SET rate = EXCLUDED.rate
            """, (bnr_date, c, val))
        conn.commit()
    except Exception:
        pass  # BNR indisponibil - folosim ce avem in DB (chiar daca e mai vechi)

    # 3. Returnez cea mai recenta rata stiuta pentru moneda
    cur.execute("""
        SELECT rate, rate_date FROM exchange_rates
        WHERE currency=%s ORDER BY rate_date DESC LIMIT 1
    """, (currency,))
    row = cur.fetchone()
    cur.close()
    if not row:
        raise ValueError(f"Nu exista curs pentru {currency}")
    return float(row[0]), row[1].isoformat()


VAT_RATE_RO = 0.19  # TVA standard Romania

# Capitole TARIC cu accize separate (nu sunt incluse in duty_rates)
EXCISE_CHAPTERS = {
    "22": "alcool (bere, vin, spirtoase) - accize ~5-40 EUR/litru in functie de tip si grad alcoolic",
    "24": "produse din tutun - accize ~50-150 EUR/1000 tigari sau echivalent",
    "27": "combustibili (benzina, motorina) - accize ~370-580 EUR/1000L",
}


class CalculateRequest(BaseModel):
    hs_code: str            # ex: "22021000" sau "2202100000"
    origin_code: str        # ex: "UA"
    value: float            # valoare per unitate, in moneda de origine
    currency: str           # "EUR", "USD", "RON"
    quantity: float
    shipping_cost: float = 0
    insurance_cost: float = 0


@app.post("/calculate-tariff")
def calculate_tariff(req: CalculateRequest):
    # 1. Normalizez codul la 10 cifre (Excel-ul are mereu 10 cifre)
    code = req.hs_code.strip().ljust(10, "0")[:10]

    # 2. Curs valutar BNR -> RON (cu cache zilnic)
    try:
        rate, rate_date_str = get_exchange_rate(req.currency)
    except ValueError as e:
        return {"error": str(e)}

    cur = conn.cursor()

    # 3. Coduri TARIC sunt ierarhice — daca codul exact nu are rata,
    # incercam parintii (8, 6, 4 cifre completati cu zerouri pana la 10).
    candidates = [code, code[:8] + "00", code[:6] + "0000", code[:4] + "000000"]
    candidates = list(dict.fromkeys(candidates))  # elimin duplicate, pastrez ordinea

    row = None
    origin_rule = None
    matched_code = None
    origin_up = req.origin_code.upper()

    for c in candidates:
        # 3a. Caut preferinta pentru tara
        cur.execute("""
            SELECT duty_rate, duty_text FROM duty_rates
            WHERE goods_code = %s AND origin_code = %s LIMIT 1
        """, (c, origin_up))
        row = cur.fetchone()
        if row:
            origin_rule = f"{origin_up} - Tariff preference"
            matched_code = c
            break
        # 3b. Fallback la ERGA OMNES pentru acelasi nivel
        cur.execute("""
            SELECT duty_rate, duty_text FROM duty_rates
            WHERE goods_code = %s AND origin_code IS NULL LIMIT 1
        """, (c,))
        row = cur.fetchone()
        if row:
            origin_rule = "ERGA OMNES - Third country duty"
            matched_code = c
            break

    cur.close()

    if not row:
        return {"error": f"Codul {code} nu a fost gasit in baza de date (nici la nivel de parinte)."}

    duty_rate, duty_text = row

    # 5. Calculez valoarea CIF in RON (presupunem Incoterm CIF — vezi Pasul 3)
    goods_value_origin = req.value * req.quantity
    cif_origin = goods_value_origin + req.shipping_cost + req.insurance_cost
    cif_ron = cif_origin * rate

    # 6. Daca rata e NULL = formula complexa, returnez avertisment fara calcul
    if duty_rate is None:
        return {
            "warning": "Pentru acest cod taxa nu poate fi calculata automat.",
            "taric_duty_text": duty_text,
            "origin_rule": origin_rule,
            "matched_code": matched_code,
            "advice": "Necesita analiza manuala — formula nu poate fi rezolvata automat.",
            "goods_value_ron": round(cif_ron, 2),
            "exchange_rate": rate,
            "rate_date": rate_date_str,
        }

    # 7. Calculele finale
    duty_rate_f = float(duty_rate)
    duty = cif_ron * duty_rate_f / 100
    vat_base = cif_ron + duty
    vat = vat_base * VAT_RATE_RO
    total_taxes = duty + vat
    landed_cost = cif_ron + total_taxes

    # Avertizare pentru capitole cu accize (alcool, tutun, combustibili)
    excise_warning = EXCISE_CHAPTERS.get(code[:2])

    return {
        "hs_code": code,
        "matched_code": matched_code,
        "origin_rule": origin_rule,
        "exchange_rate": rate,
        "rate_date": rate_date_str,
        "goods_value_ron": round(cif_ron, 2),
        "duty_rate_used": duty_rate_f,
        "duty": round(duty, 2),
        "vat_rate": VAT_RATE_RO * 100,
        "vat_base": round(vat_base, 2),
        "vat": round(vat, 2),
        "total_taxes": round(total_taxes, 2),
        "landed_cost": round(landed_cost, 2),
        "taric_duty_text": duty_text,
        "excise_warning": excise_warning,
    }