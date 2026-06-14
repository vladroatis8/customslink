"""
build_embeddings.py — citeste hscodes_clean.json, calculeaza un vector
de 384 numere pentru fiecare descriere, salveaza totul in embeddings.npz.

Rulare din folderul classification-service:
    python scripts\build_embeddings.py
"""
import json
import numpy as np
from sentence_transformers import SentenceTransformer

# 1. Incarcam datele curate din pasul 1
with open("data/hscodes_clean.json", encoding="utf-8") as f:
    rows = json.load(f)

descriptions = [r["description"] for r in rows]
codes = [r["code"] for r in rows]
print(f"Avem {len(descriptions)} descrieri de procesat.")

# 2. Incarcam modelul AI (la prima rulare descarca ~470 MB)
print("Incarcam modelul (prima data dureaza, e descarcare)...")
model = SentenceTransformer("paraphrase-multilingual-mpnet-base-v2")

# 3. Generam embedding-urile (dureaza ~5-10 min pe CPU)
print("Generam embedding-uri...")
embeddings = model.encode(descriptions, show_progress_bar=True, batch_size=64)

# 4. Salvam codurile + embedding-urile intr-un singur fisier
np.savez("data/embeddings.npz",
         codes=np.array(codes),
         embeddings=embeddings)

print(f"\nGata! Salvat in data/embeddings.npz")
print(f"Forma: {embeddings.shape[0]} randuri x {embeddings.shape[1]} numere/rand")