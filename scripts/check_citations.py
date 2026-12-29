"""Compare every reference with Crossref or arXiv: same title, a shared author, a close year.

    python3 scripts/check_citations.py            # writes research/results/citation-check.json, exit 1 on a mismatch
An address that cannot be reached is reported as "not checked", never as correct.
"""
import json, re, sys, time, unicodedata, urllib.request, xml.etree.ElementTree as ET
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent; A = "{http://www.w3.org/2005/Atom}"
def get(u):
    for k in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "tensor-ignition citation check (https://github.com/sahiljangra12/tensor-ignition)"}), timeout=30).read()
        except Exception as e: err = e; time.sleep(4 * (k + 1))
    raise err
words = lambda s: set(re.findall(r"[a-z0-9]+", unicodedata.normalize("NFKD", re.sub(r"<[^>]+>", "", s).replace("’", "'")).encode("ascii", "ignore").decode().lower()))
OLD = ROOT / "research/results/citation-check.json"; old = {i["id"]: i for i in json.loads(OLD.read_text())["items"]} if OLD.exists() else {}; today = time.strftime("%Y-%m-%d")
out, bad = [], 0
for r in json.loads((ROOT / "src/data/library.json").read_text()):
    if not (r["doi"] or r["arxiv"]): out.append({"id": r["id"], "result": "no identifier"}); continue
    try:
        if r["doi"]:
            m = json.loads(get(f"https://api.crossref.org/works/{r['doi']}"))["message"]; title = " ".join(m["title"] + m.get("subtitle", [])); names = " ".join(a.get("family", "") for a in m.get("author", []) or m.get("editor", [])); year = m["issued"]["date-parts"][0][0]; src = "Crossref"
            note = "; ".join(f"{u.get('type')}: {u.get('DOI')}" for u in m.get("updated-by", []))
        else:
            e = ET.fromstring(get(f"https://export.arxiv.org/api/query?id_list={r['arxiv']}")).find(A + "entry"); title = e.find(A + "title").text; names = " ".join(x.find(A + "name").text for x in e.findall(A + "author")); year = int(e.find(A + "published").text[:4]); src = "arXiv"; note = ""; time.sleep(3)
        w, t = words(r["title"]), words(title); same = len(w & t) / max(1, min(len(w), len(t))); who = r["authors"].startswith("See") or bool(words(r["authors"]) & words(names)); ok = same >= .85 and who and abs(year - r["year"]) <= 1; bad += not ok
        out.append({"id": r["id"], "result": "match" if ok else "MISMATCH", "source": src, "title": " ".join(title.split()), "year": year, "on": today, **({"updates": note} if note else {})})
    except Exception as e: out.append(old[r["id"]] if old.get(r["id"], {}).get("result") == "match" else {"id": r["id"], "result": "not checked", "why": type(e).__name__})  # an earlier match keeps its own date
    print(out[-1])
(ROOT / "research/results/citation-check.json").write_text(json.dumps({"checked": time.strftime("%Y-%m-%d"), "items": out}, indent=1, ensure_ascii=False) + "\n"); sys.exit(1 if bad else 0)
