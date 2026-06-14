"""
evaluate_rerank.py — evaluare riguroasa: bi-encoder vs cross-encoder rerank.

Compara 3 metode pe 40 query-uri TARIC:
  1. Baseline: doar bi-encoder (mpnet) + pgvector cosine
  2. Bi + ms-marco-MiniLM-L-6-v2 (model englez, web-search)
  3. Bi + BAAI/bge-reranker-v2-m3 (model multilingv, modern)

Metrici (la 2 niveluri de match):
  - Exact: cod 10 cifre identic
  - Heading: primele 4 cifre (capitol + heading) — mai tolerant

Per metoda + nivel:
  - Recall@1, @3, @5
  - MRR (Mean Reciprocal Rank)
  - Latenta medie pe query

Rulare:
    docker exec classification-service python /app/app/evaluate_rerank.py

Output: tabel in consola + fisier CSV in /app/app/rerank_results.csv
"""
import json
import time
import csv
import os
import psycopg2
from pgvector.psycopg2 import register_vector
from sentence_transformers import SentenceTransformer, CrossEncoder
from deep_translator import GoogleTranslator

# ==================== Config ====================
K_CANDIDATES = 20      # cati candidati ia pgvector pentru rerank
K_REPORT = [1, 3, 5]   # la ce pozitii raportam Recall

CROSS_ENCODERS = {
    "MiniLM-L6 (MS-MARCO)": "cross-encoder/ms-marco-MiniLM-L-6-v2",
    "BGE-reranker-v2-m3": "BAAI/bge-reranker-v2-m3",
}

# ==================== Setup ====================
print("Incarcare modele...")
bi_encoder = SentenceTransformer("paraphrase-multilingual-mpnet-base-v2")
translator = GoogleTranslator(source="auto", target="en")

print("Conectare DB...")
conn = psycopg2.connect(
    host=os.getenv("DB_HOST", "classification-postgres-db"),
    port=int(os.getenv("DB_PORT", "5432")),
    database=os.getenv("DB_NAME", "classification_db"),
    user=os.getenv("DB_USER", "postgres"),
    password=os.getenv("DB_PASSWORD", "tavi1234"),
)
register_vector(conn)

print("Incarcare set de test...")
with open("/app/app/test_set.json", encoding="utf-8") as f:
    TEST_SET = json.load(f)
print(f"  {len(TEST_SET)} query-uri")

# Pre-incarcam cross-encoder-ele (prima rulare descarca)
ce_models = {}
for name, model_id in CROSS_ENCODERS.items():
    print(f"Incarcare cross-encoder: {name} ({model_id})...")
    ce_models[name] = CrossEncoder(model_id, max_length=512)
print("Toate modelele incarcate.\n")


# ==================== Functii ====================

def get_top_candidates(query_ro):
    """Stage 1: pgvector top K_CANDIDATES. Returneaza lista [(code, description, cosine)]."""
    try:
        query_en = translator.translate(query_ro)
    except Exception:
        query_en = query_ro
    query_vec = bi_encoder.encode(query_en)

    cur = conn.cursor()
    cur.execute(f"""
        SELECT code, description, 1 - (embedding <=> %s) AS score
        FROM taric_codes
        ORDER BY embedding <=> %s
        LIMIT {K_CANDIDATES};
    """, (query_vec, query_vec))
    rows = cur.fetchall()
    cur.close()
    return query_en, [(r[0], r[1], float(r[2])) for r in rows]


def rerank(candidates, query, model):
    """Stage 2: cross-encoder reranking. Returneaza lista re-sortata."""
    pairs = [[query, c[1]] for c in candidates]
    scores = model.predict(pairs)
    return sorted(zip(candidates, scores), key=lambda x: x[1], reverse=True)


def find_position(ranking, expected_code, match_level):
    """
    Cauta prima pozitie unde apare un cod care matchuieste la nivelul dat.
    match_level = "exact" (10 cifre) sau "heading" (primele 4 cifre).
    Returneaza pozitia 1-indexata, sau None daca nu apare in top.
    """
    expected_prefix = expected_code[:4] if match_level == "heading" else expected_code
    for i, item in enumerate(ranking, 1):
        if isinstance(item, tuple) and len(item) == 2:
            code = item[0][0]  # ((code, desc, cos), ce_score)
        else:
            code = item[0]     # (code, desc, cos)
        if match_level == "exact":
            if code == expected_prefix:
                return i
        else:
            if code[:4] == expected_prefix:
                return i
    return None


def compute_metrics(positions):
    """Calculeaza Recall@K si MRR dintr-o lista de pozitii (None daca lipseste)."""
    n = len(positions)
    metrics = {}
    for k in K_REPORT:
        hits = sum(1 for p in positions if p is not None and p <= k)
        metrics[f"R@{k}"] = hits / n
    mrr = sum(1.0 / p if p else 0 for p in positions) / n
    metrics["MRR"] = mrr
    return metrics


# ==================== Evaluare ====================

print(f"Ruleaza evaluarea pe {len(TEST_SET)} query-uri × 3 metode × 2 niveluri match...\n")

# Pentru fiecare metoda + nivel match, colectam pozitiile
all_results = {
    "Baseline (bi-encoder)": {"exact": [], "heading": [], "latency_ms": []},
}
for name in CROSS_ENCODERS:
    all_results[f"Rerank: {name}"] = {"exact": [], "heading": [], "latency_ms": []}

# Per-query detail pentru CSV
csv_rows = []

for i, entry in enumerate(TEST_SET, 1):
    query_ro = entry["description_ro"]
    expected = entry["expected_code"]
    category = entry["category"]

    # Stage 1 — comuna pentru toate metodele
    t0 = time.time()
    query_en, candidates = get_top_candidates(query_ro)
    t_stage1 = (time.time() - t0) * 1000

    # Baseline: pgvector singur
    pos_exact = find_position(candidates, expected, "exact")
    pos_heading = find_position(candidates, expected, "heading")
    all_results["Baseline (bi-encoder)"]["exact"].append(pos_exact)
    all_results["Baseline (bi-encoder)"]["heading"].append(pos_heading)
    all_results["Baseline (bi-encoder)"]["latency_ms"].append(t_stage1)

    row = {
        "query": query_ro, "category": category, "expected": expected,
        "baseline_exact_pos": pos_exact or "—",
        "baseline_heading_pos": pos_heading or "—",
    }

    # Pentru fiecare cross-encoder
    for name, model in ce_models.items():
        t0 = time.time()
        reranked = rerank(candidates, query_en, model)
        t_rerank = (time.time() - t0) * 1000

        pos_exact_r = find_position(reranked, expected, "exact")
        pos_heading_r = find_position(reranked, expected, "heading")

        key = f"Rerank: {name}"
        all_results[key]["exact"].append(pos_exact_r)
        all_results[key]["heading"].append(pos_heading_r)
        all_results[key]["latency_ms"].append(t_stage1 + t_rerank)

        row[f"{name}_exact_pos"] = pos_exact_r or "—"
        row[f"{name}_heading_pos"] = pos_heading_r or "—"

    csv_rows.append(row)
    print(f"  [{i:2d}/{len(TEST_SET)}] {query_ro[:60]}")

# ==================== Raport ====================

print("\n" + "=" * 90)
print("REZULTATE — Recall @ K si MRR")
print("=" * 90)

for match_level in ["exact", "heading"]:
    print(f"\n>>> Match level: {match_level.upper()}",
          "(cod 10 cifre identic)" if match_level == "exact"
          else "(primele 4 cifre — capitol + heading)")
    print(f"{'Metoda':<32} {'R@1':>8} {'R@3':>8} {'R@5':>8} {'MRR':>8} {'Latenta(ms)':>12}")
    print("-" * 90)
    for method, data in all_results.items():
        m = compute_metrics(data[match_level])
        lat = sum(data["latency_ms"]) / len(data["latency_ms"])
        print(f"{method:<32} "
              f"{m['R@1']:>7.1%} {m['R@3']:>7.1%} {m['R@5']:>7.1%} "
              f"{m['MRR']:>8.3f} {lat:>11.0f}")

# ==================== CSV Export ====================

csv_path = "/app/app/rerank_results.csv"
with open(csv_path, "w", encoding="utf-8", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=list(csv_rows[0].keys()))
    writer.writeheader()
    writer.writerows(csv_rows)
print(f"\nDetalii per-query salvate in {csv_path}")

# ==================== Concluzii automate ====================

print("\n" + "=" * 90)
print("INTERPRETARE")
print("=" * 90)

baseline_r5 = compute_metrics(all_results["Baseline (bi-encoder)"]["heading"])["R@5"]
print(f"\nBaseline (bi-encoder), match heading, Recall@5: {baseline_r5:.1%}")

best_method = None
best_gain = 0
for method in all_results:
    if "Baseline" in method:
        continue
    r5 = compute_metrics(all_results[method]["heading"])["R@5"]
    gain = r5 - baseline_r5
    if gain > best_gain:
        best_gain = gain
        best_method = method
    print(f"  {method:<40} R@5={r5:.1%}  diff={gain:+.1%}")

print()
if best_gain >= 0.10:
    print(f"✓ {best_method} aduce +{best_gain:.1%} pe Recall@5 — MERITA INTEGRAT")
elif best_gain >= 0.05:
    print(f"~ {best_method} aduce +{best_gain:.1%} pe Recall@5 — MARGINAL, depinde de costul latentei")
else:
    print(f"✗ Cel mai bun rerank aduce doar {best_gain:+.1%} — NU MERITA, scrii rezultat negativ in lucrare")

conn.close()
print("\nGata!")
