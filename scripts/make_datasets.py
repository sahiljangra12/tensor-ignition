"""Build the example datasets. Synthetic files are seeded; the World Bank file is cut from a frozen extract.

    python3 scripts/make_datasets.py [path/to/observations.csv.gz path/to/entities.json]
"""
import csv, gzip, json, sys
from pathlib import Path
import numpy as np

OUT = Path(__file__).resolve().parent.parent / "public/datasets"
OUT.mkdir(parents=True, exist_ok=True)


def write(name, head, rows):
    with open(OUT / name, "w", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(head)
        w.writerows([["" if v is None else v for v in r] for r in rows])
    print(name, len(rows))


def rent():
    g = np.random.default_rng(20270101)
    rows = []
    for _ in range(320):
        area = round(float(np.clip(g.normal(68, 22), 22, 160)), 1)
        rooms = int(np.clip(round(area / 26 + g.normal(0, .6)), 1, 6))
        age = int(g.integers(0, 80))
        dist = round(float(g.gamma(2.2, 2.4)), 2)
        zone = str(g.choice(["north", "river", "south"], p=[.35, .25, .4]))
        rent = 260 + 11.5 * area + 45 * rooms - 2.4 * age - 38 * dist + {"north": 0, "river": 160, "south": -70}[zone] + g.normal(0, 95)
        rows.append([area, rooms, None if g.random() < .07 else age, None if g.random() < .04 else dist, zone, round(float(rent), 0)])
    write("rent-synthetic.csv", ["area_m2", "rooms", "building_age", "km_to_centre", "zone", "monthly_rent"], rows)


def subs():
    g = np.random.default_rng(20270102)
    rows = []
    for i in range(600):
        months = int(g.integers(1, 61)); price = float(g.choice([9, 15, 29])); visits = int(g.poisson(9)); tickets = int(g.poisson(1.1)); plan = str(g.choice(["monthly", "yearly"], p=[.65, .35]))
        z = -0.9 - .035 * months + .035 * price - .13 * visits + .55 * tickets + (.7 if plan == "monthly" else 0) + g.normal(0, .4)
        left = int(g.random() < 1 / (1 + np.exp(-z)))
        # Recorded only once somebody leaves: a deliberate leak for the leakage check to find.
        closing = int(g.integers(20, 90)) if left else 0
        rows.append([1000 + i, months, price, visits, None if g.random() < .05 else tickets, plan, "EU", closing, "left" if left else "stayed"])
    write("subscribers-synthetic.csv", ["customer_id", "months_active", "price", "visits_last_month", "support_tickets", "plan", "region", "closing_call_minutes", "status"], rows)


def world(obs, ent):
    E = json.load(open(ent)); want = {"life-expectancy": 0, "gdp-per-capita-ppp": 1, "electricity-access": 2, "population-total": 3}; D = {}
    with gzip.open(obs, "rt") as f:
        r = csv.DictReader(f)
        for q in r:
            if q["year"] == "2022" and q["indicator"] in want and q["entity"] in E and E[q["entity"]]["type"] == "country":
                D.setdefault(q["entity"], [None] * 4)[want[q["indicator"]]] = float(q["value"])
    rows = [[E[k]["name"], E[k]["region_name"], E[k]["income_name"], None if v[1] is None else round(v[1]), None if v[0] is None else round(v[0], 2), None if v[2] is None else round(v[2], 1), None if v[3] is None else int(v[3])] for k, v in sorted(D.items())]
    write("world-2022.csv", ["country", "region", "income_group", "gdp_per_capita_ppp", "life_expectancy", "electricity_access_pct", "population"], rows)


rent(); subs()
if len(sys.argv) == 3:
    world(*sys.argv[1:])
