"""
Testul evalueaze scaderea acuratetei cand eliminam 0–75% din cuvinte,
comparand cautarea semantica cu re-ordonarea top-40 (BGE Reranker) 
pe set fix de text.
"""
import os
import random
import psycopg2
from dotenv import load_dotenv
from pgvector.psycopg2 import register_vector
from sentence_transformers import SentenceTransformer, CrossEncoder

load_dotenv()

N = 40
K_CANDIDATES = 40
SEED = 0.87
WORD_SEED = 87
DROP_LEVELS = [0.0, 0.25, 0.50, 0.75]

bi_encoder = SentenceTransformer("paraphrase-multilingual-mpnet-base-v2")
reranker = CrossEncoder("BAAI/bge-reranker-v2-m3", max_length=512)

conn = psycopg2.connect(host=os.getenv("DB_HOST"), port=os.getenv("DB_PORT"),
                        database=os.getenv("DB_NAME"), user=os.getenv("DB_USER"),
                        password=os.getenv("DB_PASSWORD"))
register_vector(conn)
cur = conn.cursor()

cur.execute("SELECT setseed(%s);", (SEED,))
cur.execute("SELECT code, description FROM taric_codes ORDER BY random() LIMIT %s;", (N,))
sample = cur.fetchall()

METHODS = ["Baseline", "+BGE"]


def degradeaza(text, drop, seed):
    words = text.split()
    if drop <= 0 or len(words) <= 1:
        return text
    keep = max(1, round(len(words) * (1 - drop)))
    idx = sorted(random.Random(seed).sample(range(len(words)), keep))
    return " ".join(words[i] for i in idx)


def pozitie(ranking, code):
    loc = 1
    for c, _ in ranking:
        if c == code:
            return loc
        loc += 1
    return None


def recall(positions, k):
    hits = 0
    for p in positions:
        if p is not None and p <= k:
            hits += 1
    return round(hits / len(positions), 2)


def mrr(positions):
    total = 0.0
    for p in positions:
        if p is not None:
            total += 1.0 / p
    return round(total / len(positions), 2)


rez = {m: {d: [] for d in DROP_LEVELS} for m in METHODS}

for drop in DROP_LEVELS:
    for i, (code, desc) in enumerate(sample, 1):
        query = degradeaza(desc, drop, WORD_SEED * 1000 + i)
        emb = bi_encoder.encode(query)
        cur.execute("SELECT code, description FROM taric_codes ORDER BY embedding <=> %s LIMIT %s;",
                    (emb, K_CANDIDATES))
        cands = cur.fetchall()
        rez["Baseline"][drop].append(pozitie(cands, code))

        scores = reranker.predict([[query, d] for _, d in cands])
        reranked = [c for c, _ in sorted(zip(cands, scores), key=lambda x: x[1], reverse=True)]
        rez["+BGE"][drop].append(pozitie(reranked, code))
    print(f"nivel {int(drop * 100)}% gata")

antet = "metoda      0%    25%   50%   75%"

for k in (1, 3, 5):
    print("")
    print("Recall@" + str(k) + " (N=" + str(N) + ")")
    print(antet)
    for m in METHODS:
        rand = m.ljust(10)
        for d in DROP_LEVELS:
            rand = rand + "  " + str(recall(rez[m][d], k))
        print(rand)

print("")
print("MRR (N=" + str(N) + ")")
print(antet)
for m in METHODS:
    rand = m.ljust(10)
    for d in DROP_LEVELS:
        rand = rand + "  " + str(mrr(rez[m][d]))
    print(rand)

conn.close()
