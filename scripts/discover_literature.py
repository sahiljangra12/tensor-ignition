"""New arXiv papers on our topics from the last 10 days, as a reading list for a person. Nothing is added to the site automatically."""
import re, sys, time, urllib.parse, urllib.request, xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
A = "{http://www.w3.org/2005/Atom}"; Q = {"Statistical reasoning of language models": 'abs:"statistical reasoning" AND abs:"language models"', "Citation errors": 'abs:"citation" AND abs:"hallucination"', "Abstention and uncertainty": 'abs:"abstention" AND abs:"language models"', "Leakage and reproducibility": 'abs:"data leakage" AND abs:"machine learning"', "Tabular learning": 'abs:"tabular data" AND abs:"benchmark"'}
since = datetime.now(timezone.utc) - timedelta(days=10); print(f"# New papers since {since:%d %B %Y}\n\nPreprints, found by keyword. Not read, not judged.\n"); fails = 0
for t, q in Q.items():
    print(f"## {t}\n"); url = "https://export.arxiv.org/api/query?" + urllib.parse.urlencode({"search_query": q, "sortBy": "submittedDate", "sortOrder": "descending", "max_results": 15}); x = None
    for k in range(3):
        try: x = ET.fromstring(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "tensor-ignition literature list"}), timeout=60).read()); break
        except Exception as e: err = e; time.sleep(10 * (k + 1))
    if x is None: fails += 1; print(f"Not available: {type(err).__name__}\n"); continue
    new = [e for e in x.findall(A + "entry") if datetime.fromisoformat(e.find(A + "published").text.replace("Z", "+00:00")) > since]; clean = lambda s: re.sub(r"([\[\]<>|@])", r"\\\1", " ".join(s.split()))
    for e in new: print(f"- [{clean(e.find(A + 'title').text)}]({e.find(A + 'id').text}), {clean(e.find(A + 'author').find(A + 'name').text)} and others" if len(e.findall(A + "author")) > 1 else f"- [{clean(e.find(A + 'title').text)}]({e.find(A + 'id').text}), {clean(e.find(A + 'author').find(A + 'name').text)}")
    print("" if new else "None.\n"); time.sleep(4)
sys.exit(1 if fails == len(Q) else 0)
