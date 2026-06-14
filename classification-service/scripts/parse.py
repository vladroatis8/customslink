"""
parse.py — citeste hscodes.csv, curata descrierile, scoate hscodes_clean.json.
Rulare din folderul classification-service:
    python scripts\parse.py
"""
import csv
import json

def clean(text):
    # 1. Scoatem notele de subsol gen <951>, <336>
    while "<" in text and ">" in text[text.index("<"):]:
        start = text.index("<")
        end = text.index(">", start)
        text = text[:start] + text[end+1:]

    # 2. Scoatem asteriscurile si plusurile (sunt markeri de ierarhie)
    text = text.replace("*", "").replace("+", "")

    # 3. Inlocuim ":" cu " > " ca sa arate ca o ierarhie lizibila
    text = text.replace(":", " > ")

    # 4. Strangem spatiile multiple intr-unul singur
    while "  " in text:
        text = text.replace("  ", " ")

    return text.strip()


# Citim CSV-ul si curatam fiecare descriere
rows = []
with open("data/hscodes.csv", encoding="utf-8") as f:
    for r in csv.DictReader(f):
        rows.append({
            "code": r["hscode"],
            "description": clean(r["description"]),
        })

# Salvam totul in JSON
with open("data/hscodes_clean.json", "w", encoding="utf-8") as f:
    json.dump(rows, f, ensure_ascii=False, indent=2)

print(f"Gata! {len(rows)} randuri scrise in data/hscodes_clean.json")
print("\nPrimele 5 randuri:")
for row in rows[:5]:
    print(f"  [{row['code']}] {row['description']}")