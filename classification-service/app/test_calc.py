"""
test_calc.py — testeaza endpoint-ul /calculate-tariff din interiorul containerului.

Rulare (din PowerShell, pe host):
    docker exec classification-service python /app/app/test_calc.py
"""
import json
import urllib.request

URL = "http://localhost:8000/calculate-tariff"


def call(name, data):
    print(f"\n=== {name} ===")
    print("Input:", data)
    req = urllib.request.Request(
        URL,
        data=json.dumps(data).encode(),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req) as resp:
        result = json.loads(resp.read().decode())
    print("Output:")
    print(json.dumps(result, indent=2, ensure_ascii=False))


# Cazul din screenshot: UA, apa minerala, 7000 EUR
call("UA - apa minerala (preferinta 0%)", {
    "hs_code": "22021000",
    "origin_code": "UA",
    "value": 2,
    "currency": "EUR",
    "quantity": 3500,
    "shipping_cost": 1000,
    "insurance_cost": 120,
})

# Acelasi cod, dar din Australia (nu are preferinta -> fallback ERGA OMNES 9.6%)
call("AU - acelasi cod (ERGA OMNES 9.6%)", {
    "hs_code": "22021000",
    "origin_code": "AU",
    "value": 2,
    "currency": "EUR",
    "quantity": 3500,
    "shipping_cost": 1000,
    "insurance_cost": 120,
})

# Test simplu: cod necunoscut
call("Cod inexistent", {
    "hs_code": "9999999999",
    "origin_code": "US",
    "value": 100,
    "currency": "USD",
    "quantity": 1,
})
