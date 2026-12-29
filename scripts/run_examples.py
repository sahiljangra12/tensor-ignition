"""Run the same small analysis in several languages and store what each really printed.

    python3 scripts/run_examples.py      Stata, SPSS and Excel are not available here, so their code is marked as not run.
"""
import json, sqlite3, subprocess, sys, csv, re
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent; CSV = "public/datasets/rent-synthetic.csv"
T = [
 dict(id="group-mean", title="Average by group", ask="What is the average rent in each zone?", why="Split the rows by zone, then average the rent within each part.", code={
  "Python": f"import pandas as pd\nd = pd.read_csv('{CSV}')\nprint(d.groupby('zone').monthly_rent.mean().round(2))",
  "R": f"d <- read.csv('{CSV}')\nprint(round(tapply(d$monthly_rent, d$zone, mean), 2))",
  "SQL": "SELECT zone, ROUND(AVG(monthly_rent), 2)\nFROM rent\nGROUP BY zone ORDER BY zone;",
  "JavaScript": f"const [head, ...rows] = require('fs').readFileSync('{CSV}', 'utf8').trim().split('\\n').map((r) => r.split(','));\nconst sums = {{}};\nfor (const r of rows) (sums[r[4]] ??= []).push(+r[5]);\nfor (const z of Object.keys(sums).sort()) console.log(z, (sums[z].reduce((a, b) => a + b) / sums[z].length).toFixed(2));",
  "Stata": "import delimited rent-synthetic.csv, clear\nmean monthly_rent, over(zone)", "SPSS": "MEANS TABLES=monthly_rent BY zone\n  /CELLS=MEAN COUNT.", "Excel": "=AVERAGEIFS(F2:F321, E2:E321, \"north\")"}),
 dict(id="regression", title="Linear regression", ask="How does rent change with size and distance?", why="Fit rent on area and distance together, so each coefficient holds the other fixed. Rows with a missing distance are left out.", code={
  "Python": f"import pandas as pd, statsmodels.formula.api as smf\nd = pd.read_csv('{CSV}')\nm = smf.ols('monthly_rent ~ area_m2 + km_to_centre', d).fit()\nprint(m.params.round(4)); print('n', int(m.nobs), 'R2', round(m.rsquared, 4))",
  "R": f"d <- read.csv('{CSV}')\nm <- lm(monthly_rent ~ area_m2 + km_to_centre, data = d)\nprint(round(coef(m), 4)); cat('n', nobs(m), 'R2', round(summary(m)$r.squared, 4), '\\n')",
  "Stata": "import delimited rent-synthetic.csv, clear\nregress monthly_rent area_m2 km_to_centre", "SPSS": "REGRESSION\n  /DEPENDENT monthly_rent\n  /METHOD=ENTER area_m2 km_to_centre.", "Excel": "=LINEST(F2:F321, CHOOSECOLS(A2:F321, 1, 4), TRUE, TRUE)\n(only after removing rows with an empty distance)"}),
 dict(id="t-test", title="Compare two groups", ask="Do rents differ between north and south?", why="Welch’s t-test compares two means without assuming equal spread. R does this by default. In Python you have to ask for it.", code={
  "Python": f"import pandas as pd\nfrom scipy import stats\nd = pd.read_csv('{CSV}')\nr = stats.ttest_ind(d[d.zone == 'north'].monthly_rent, d[d.zone == 'south'].monthly_rent, equal_var=False)\nprint(round(r.statistic, 4), round(r.df, 2), round(r.pvalue, 6))",
  "R": f"d <- subset(read.csv('{CSV}'), zone != 'river')\nr <- t.test(monthly_rent ~ zone, data = d)\ncat(round(r$statistic, 4), round(r$parameter, 2), round(r$p.value, 6), '\\n')",
  "Stata": "import delimited rent-synthetic.csv, clear\nttest monthly_rent if zone != \"river\", by(zone) welch", "SPSS": "T-TEST GROUPS=zone('north' 'south')\n  /VARIABLES=monthly_rent.", "Excel": "=T.TEST(north, south, 2, 3)\n(north and south are named ranges)"}),
 dict(id="missing", title="Count missing values", ask="Where are the gaps?", why="Count empty cells in every column before any analysis.", code={
  "Python": f"import pandas as pd\nprint(pd.read_csv('{CSV}').isna().sum())", "R": f"print(colSums(is.na(read.csv('{CSV}'))))",
  "SQL": "SELECT COUNT(*) - COUNT(building_age) AS age_missing,\n       COUNT(*) - COUNT(km_to_centre) AS distance_missing\nFROM rent;",
  "Stata": "import delimited rent-synthetic.csv, clear\nmisstable summarize", "SPSS": "FREQUENCIES VARIABLES=building_age km_to_centre\n  /FORMAT=NOTABLE.", "Excel": "=COUNTBLANK(C2:C321)"}),
]
def sql(q):
    c = sqlite3.connect(":memory:"); R = list(csv.reader(open(ROOT / CSV))); c.execute("CREATE TABLE rent(area_m2 REAL, rooms INTEGER, building_age INTEGER, km_to_centre REAL, zone TEXT, monthly_rent REAL)"); c.executemany("INSERT INTO rent VALUES (?,?,?,?,?,?)", [[None if v == "" else v for v in r] for r in R[1:]]); return "\n".join(" | ".join(map(str, r)) for r in c.execute(q))
run = {"Python": [sys.executable, "-c"], "R": ["Rscript", "-e"], "JavaScript": ["node", "-e"]}; nums = lambda s: sorted(set(round(float(x), 2) for x in re.findall(r"-?\d+\.\d+", s)))
for t in T:
    t["runs"] = []
    for lang, code in t.pop("code").items():
        out = sql(code) if lang == "SQL" else None
        if lang in run: p = subprocess.run([*run[lang], code], capture_output=True, text=True, cwd=ROOT); assert p.returncode == 0, (t["id"], lang, p.stderr); out = p.stdout.rstrip()
        t["runs"].append(dict(lang=lang, code=code, output=out))
    a = {r["lang"]: nums(r["output"]) for r in t["runs"] if r["output"]}; print(t["id"], a)
    if t["id"] == "missing": assert all({"17", "10"} <= set(re.findall(r"\d+", r["output"])) for r in t["runs"] if r["output"])
    else: assert len({tuple(v) for v in a.values()}) == 1, a
v = {"Python": sys.version.split()[0], "R": subprocess.run(["Rscript", "-e", "cat(as.character(getRversion()))"], capture_output=True, text=True).stdout, "JavaScript": "Node " + subprocess.run(["node", "-v"], capture_output=True, text=True).stdout.strip(), "SQL": "SQLite " + sqlite3.sqlite_version}
(ROOT / "src/data/code-examples.json").write_text(json.dumps({"versions": v, "tasks": T}, indent=1, ensure_ascii=False) + "\n")
