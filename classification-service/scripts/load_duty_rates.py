import re
import openpyxl
import psycopg2

EXCEL_PATH = "data/Duties Import 01-99.xlsx"
PCT = re.compile(r"^\s*(\d+(?:\.\d+)?)\s*%\s*$")

conn = psycopg2.connect(
    host="localhost", port=5435, database="classification_db",
    user="postgres", password="tavi1234"
)
cur = conn.cursor()

cur.execute("DROP TABLE IF EXISTS duty_rates;")
cur.execute("""
    CREATE TABLE duty_rates (
        goods_code  VARCHAR(10) NOT NULL,
        origin_code VARCHAR(5),         
        duty_rate   NUMERIC(6,3),       
        duty_text   TEXT NOT NULL       
    );
""")
cur.execute("CREATE INDEX ON duty_rates(goods_code, origin_code);")

wb = openpyxl.load_workbook(EXCEL_PATH, read_only=True)
ws = wb["Export Worksheet"]

count_simple = 0
count_complex = 0

for i, row in enumerate(ws.iter_rows(values_only=True)):
    if i == 0:
        continue  

    goods_code   = row[0]
    origin_name  = row[6]
    measure_type = row[7]
    duty_text    = row[9]
    origin_code  = row[10]

    if measure_type not in ("Third country duty", "Tariff preference"):
        continue
    if not duty_text:
        continue

    m = PCT.match(duty_text)
    if m:
        duty_rate = float(m.group(1))
        count_simple += 1
    else:
        duty_rate = None
        count_complex += 1

    if origin_name == "ERGA OMNES":
        origin_code = None

    cur.execute(
        "INSERT INTO duty_rates (goods_code, origin_code, duty_rate, duty_text) "
        "VALUES (%s, %s, %s, %s)",
        (str(goods_code).zfill(10), origin_code, duty_rate, duty_text.strip())
    )

conn.commit()
conn.close()
print(f"Gata!")
print(f"  Procente simple :    {count_simple}")
print(f"  Formule complexe :  {count_complex}")
