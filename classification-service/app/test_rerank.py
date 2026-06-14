"""
test_rerank.py — testeaza in izolare daca rerank-ul cu cross-encoder
imbunatateste clasificarea TARIC, fara sa atinga endpoint-ul real.

Ruleaza (din PowerShell pe host):
    docker exec classification-service python /app/app/test_rerank.py

Ce face:
  1. Ia 5 descrieri realiste in romana.
  2. Pentru fiecare: traduce -> embedding -> pgvector top 20.
  3. Afiseaza TOP 5 dupa bi-encoder (ce ai acum in /classify).
  4. Aplica cross-encoder pe toti cei 20 candidati -> re-sorteaza.
  5. Afiseaza TOP 5 dupa rerank.
  6. Tu compari side-by-side si decizi daca merita integrat.

NU MODIFICA main.py — e doar test izolat.
"""
import psycopg2
from pgvector.psycopg2 import register_vector
from sentence_transformers import SentenceTransformer, CrossEncoder
from deep_translator import GoogleTranslator
import os

# === Setup (la fel ca in main.py) ===
print("Incarcare modele... (cross-encoder se descarca prima data, ~80 MB)")
bi_encoder = SentenceTransformer("paraphrase-multilingual-mpnet-base-v2")
cross_encoder = CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2")
translator = GoogleTranslator(source="auto", target="en")

conn = psycopg2.connect(
    host=os.getenv("DB_HOST", "classification-postgres-db"),
    port=int(os.getenv("DB_PORT", "5432")),
    database=os.getenv("DB_NAME", "classification_db"),
    user=os.getenv("DB_USER", "postgres"),
    password=os.getenv("DB_PASSWORD", "tavi1234"),
)
register_vector(conn)


# === Descrieri de test (poti adauga/modifica) ===
TEST_QUERIES = [
    "tije filetate inox A4 pentru constructii navale",
    "rulmenti axiali cu role conice pentru transmisii",
    "apa minerala carbogazoasa la sticla de 0.5 litri",
    "granule polipropilena pentru injectie mase plastice",
    "laptop portabil cu ecran de 15 inch si SSD 512 GB",
]

K_CANDIDATES = 20  # cati candidati ia pgvector pentru rerank
K_FINAL = 5        # cati afisam la final


def run_query(query_ro):
    print("\n" + "=" * 80)
    print(f"QUERY (RO): {query_ro}")

    # 1. Traducere RO -> EN (la fel ca in /classify)
    try:
        query_en = translator.translate(query_ro)
    except Exception:
        query_en = query_ro
    print(f"QUERY (EN): {query_en}")

    # 2. Stage 1 — bi-encoder + pgvector cosine, ia top K_CANDIDATES
    query_vec = bi_encoder.encode(query_en)
    cur = conn.cursor()
    cur.execute(f"""
        SELECT code, description, 1 - (embedding <=> %s) AS score
        FROM taric_codes
        ORDER BY embedding <=> %s
        LIMIT {K_CANDIDATES};
    """, (query_vec, query_vec))
    candidates = cur.fetchall()  # [(code, description, score), ...]
    cur.close()

    # 3. Afisez TOP K_FINAL dupa bi-encoder (ce ai in /classify acum)
    print(f"\n--- TOP {K_FINAL} bi-encoder (ce returneaza /classify acum) ---")
    for i, (code, desc, score) in enumerate(candidates[:K_FINAL], 1):
        print(f"  {i}. [{score:.3f}] {code}  {desc[:80]}")

    # 4. Stage 2 — cross-encoder rerank pe toti cei K_CANDIDATES
    pairs = [[query_en, desc] for code, desc, _ in candidates]
    ce_scores = cross_encoder.predict(pairs)

    # 5. Sortez dupa noul scor
    reranked = sorted(
        zip(candidates, ce_scores),
        key=lambda x: x[1],
        reverse=True
    )

    print(f"\n--- TOP {K_FINAL} dupa cross-encoder RERANK ---")
    for i, ((code, desc, _), ce_score) in enumerate(reranked[:K_FINAL], 1):
        # Verific daca codul asta era deja in top K_FINAL bi-encoder
        was_in_top = code in [c[0] for c in candidates[:K_FINAL]]
        flag = " " if was_in_top else " ↑ urcat din afara top 5"
        print(f"  {i}. [{ce_score:+.2f}] {code}  {desc[:80]}{flag}")


print("Test rerank — bi-encoder vs cross-encoder pe 5 query-uri TARIC")
print("(rezultatele cu scoruri cross-encoder pot fi negative — e normal,")
print(" doar ordinea relativa conteaza)")

for q in TEST_QUERIES:
    run_query(q)

print("\n" + "=" * 80)
print("Test complet. Analizeaza:")
print("  - Pe ce query rerank-ul a schimbat ordinea?")
print("  - Codul de pe pozitia 1 dupa rerank pare mai precis?")
print("  - Apar coduri noi (semnal ↑) urcate din afara top 5?")
