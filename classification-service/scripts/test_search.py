import psycopg2
from pgvector.psycopg2 import register_vector
from sentence_transformers import SentenceTransformer
from deep_translator import GoogleTranslator

model = SentenceTransformer("paraphrase-multilingual-mpnet-base-v2")
translator = GoogleTranslator(source="auto", target="en")

conn = psycopg2.connect(
    host="localhost", port=5435, database="classification_db",
    user="postgres", password="tavi1234"
)
register_vector(conn)
cur = conn.cursor()

while True:
    query = input("\nDescrie marfa (sau 'exit'): ").strip()
    if query.lower() == "exit" or not query:
        break

    try:
        query_en = translator.translate(query)
        if query_en.lower() != query.lower():
            print(f"  -> tradus: '{query_en}'")
    except Exception as e:
        print(f"  (traducere esuata: {e} — folosim originalul)")
        query_en = query

    query_embedding = model.encode(query_en)

    cur.execute("""
        SELECT code, description
        FROM taric_codes
        ORDER BY embedding <=> %s
        LIMIT 25;
    """, (query_embedding,))

    print(f"\nTop 25 pentru '{query_en}':")
    for code, description in cur.fetchall():
        short = description[:80] + "..." if len(description) > 80 else description
        print(f"  [{code}] {short}")

conn.close()