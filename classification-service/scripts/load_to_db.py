"""
load_to_db.py — incarca embeddings.npz in Postgres cu pgvector.
Rulare din folderul classification-service:
    python scripts\load_to_db.py
"""
import json
import numpy as np
import psycopg2
from pgvector.psycopg2 import register_vector

# 1. Citim datele din pasii 1 si 2
with open("data/hscodes_clean.json", encoding="utf-8") as f:
    rows = json.load(f)
embeddings = np.load("data/embeddings.npz")["embeddings"]
print(f"Avem {len(rows)} randuri de incarcat.")

# 2. Conectare la baza de date
conn = psycopg2.connect(
    host="localhost", port=5435, database="classification_db",
    user="postgres", password="tavi1234"
)
cur = conn.cursor()

# 3. Cream tabela goala
cur.execute("CREATE EXTENSION IF NOT EXISTS vector;")
cur.execute("DROP TABLE IF EXISTS taric_codes;")
cur.execute("""
    CREATE TABLE taric_codes (
        code TEXT PRIMARY KEY,
        description TEXT,
        embedding vector(768)
    );
""")
register_vector(conn)

# 4. Inseram fiecare rand
print("Inseram randurile (dureaza 2-3 min)...")
for i, row in enumerate(rows):
    cur.execute(
        "INSERT INTO taric_codes (code, description, embedding) VALUES (%s, %s, %s)",
        (row["code"], row["description"], embeddings[i])
    )

# 5. Indexul de cautare rapida
print("Cream indexul...")
cur.execute("CREATE INDEX ON taric_codes USING hnsw (embedding vector_cosine_ops);")

conn.commit()
conn.close()
print("Gata!")