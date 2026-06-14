"""
test_classify_endpoint.py — testeaza endpoint-ul LIVE /classify pe tot test_set.json.

Diferenta fata de evaluate_rerank.py:
  - evaluate_rerank.py: ruleaza modelele direct, in afara API-ului
  - acest script: cheama HTTP la /classify (ce cheama si frontend-ul real)

Asta arata exact ce vede userul cand cauta un cod TARIC.

Rulare:
    docker exec classification-service python /app/app/test_classify_endpoint.py
"""
import json
import urllib.request

URL = "http://localhost:8000/classify"
TEST_SET_PATH = "/app/app/test_set.json"


def classify(description):
    """Cheama endpoint-ul /classify si returneaza lista [code, ...] in ordinea data."""
    req = urllib.request.Request(
        URL,
        data=json.dumps({"description": description}).encode(),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        results = json.loads(resp.read().decode())
    return [r["code"] for r in results]


def find_pos(codes, accepted_codes, match_level):
    """
    Returneaza pozitia 1-indexata unde apare ORICE cod din accepted_codes.
    match_level:
      - "exact"      = 10 cifre — cod TARIC complet
      - "cn"         = 8 cifre  — Combined Nomenclature (ce vezi pe TARIC.ro)
      - "subheading" = 6 cifre  — HS subheading international
      - "heading"    = 4 cifre  — heading (categorie larga)
    """
    sizes = {"exact": 10, "cn": 8, "subheading": 6, "heading": 4}
    n = sizes[match_level]
    accepted_prefixes = {code[:n] for code in accepted_codes}
    for i, code in enumerate(codes, 1):
        if code[:n] in accepted_prefixes:
            return i
    return None


def main():
    with open(TEST_SET_PATH, encoding="utf-8") as f:
        test_set = json.load(f)

    print(f"Testez /classify pe {len(test_set)} query-uri...\n")

    rows = []
    for i, entry in enumerate(test_set, 1):
        query = entry["description_ro"]
        # Suport pentru ambele formate: "expected_code" (vechi) sau "accepted_codes" (nou)
        if "accepted_codes" in entry:
            accepted = entry["accepted_codes"]
        else:
            accepted = [entry["expected_code"]]
        category = entry["category"]
        codes = classify(query)
        pos_exact = find_pos(codes, accepted, "exact")
        pos_cn = find_pos(codes, accepted, "cn")
        pos_subheading = find_pos(codes, accepted, "subheading")
        pos_heading = find_pos(codes, accepted, "heading")
        rows.append({
            "query": query,
            "category": category,
            "accepted": accepted,
            "pos_exact": pos_exact,
            "pos_cn": pos_cn,
            "pos_subheading": pos_subheading,
            "pos_heading": pos_heading,
            "top5": codes,
        })
        # Status vizual per query (folosim CN — 8 cifre, ce afiseaza TARIC.ro)
        if pos_cn == 1:
            tag = "✓ TOP1"
        elif pos_cn and pos_cn <= 5:
            tag = f"~ poz {pos_cn}"
        else:
            tag = "✗ AFARA"
        print(f"  [{i:2d}/{len(test_set)}] {tag:10s}  {query[:55]}")

    # === Statistici agregate ===
    n = len(rows)
    print("\n" + "=" * 80)
    print(f"REZULTATE pe {n} query-uri — endpoint-ul LIVE /classify (cu BGE rerank)")
    print("=" * 80)

    level_desc = {
        "exact": "10 cifre — cod TARIC complet",
        "cn": "8 cifre — CN code, NIVELUL COMERCIAL (ce afiseaza TARIC.ro)",
        "subheading": "6 cifre — HS international",
        "heading": "4 cifre — heading (categorie larga)",
    }
    for level in ["exact", "cn", "subheading", "heading"]:
        positions = [r[f"pos_{level}"] for r in rows]
        r1 = sum(1 for p in positions if p == 1)
        r3 = sum(1 for p in positions if p and p <= 3)
        r5 = sum(1 for p in positions if p and p <= 5)
        miss = sum(1 for p in positions if p is None)
        print(f"\nMatch level: {level.upper()} ({level_desc[level]})")
        print(f"  TOP 1:  {r1:3d}/{n}  ({r1/n:.1%})")
        print(f"  TOP 3:  {r3:3d}/{n}  ({r3/n:.1%})")
        print(f"  TOP 5:  {r5:3d}/{n}  ({r5/n:.1%})")
        print(f"  Afara din top 5: {miss}/{n} ({miss/n:.1%})")

    # === Esecuri detaliate (CN miss = 8 cifre, nivelul comercial) ===
    print("\n" + "=" * 80)
    print("ESECURI (codul NU apare in top 5 nici la CN 8 cifre — nivel comercial)")
    print("=" * 80)
    failures = [r for r in rows if r["pos_cn"] is None]
    if not failures:
        print("  Niciun esec la CN!")
    else:
        for r in failures:
            print(f"\n  [{r['category']}] {r['query']}")
            print(f"    Asteptat (CN 8 cifre): {', '.join(sorted({c[:8] for c in r['accepted']}))}")
            print(f"    Primit top 5: {', '.join(r['top5'])}")

    # === Cazuri unde CN e in top 2-5 ===
    print("\n" + "=" * 80)
    print("APROAPE (CN in top 5 dar NU pe 1)")
    print("=" * 80)
    near = [r for r in rows if r["pos_cn"] and r["pos_cn"] > 1]
    for r in near:
        print(f"  [poz {r['pos_cn']}] {r['query'][:50]:50s} → top: {r['top5'][0]}")


if __name__ == "__main__":
    main()
