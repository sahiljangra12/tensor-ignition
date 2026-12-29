"""Open every page of the live site and every product link. Exit 1 if a page of ours fails; product problems are reported only.

    python3 scripts/check_live.py https://sahiljangra12.github.io/tensor-ignition/
"""
import re, sys, time, urllib.request, urllib.error
base = sys.argv[1].rstrip("/") + "/"; OUT = ["https://studio.sahillab.com/", "https://github.com/sahiljangra12/data-ai-studio", "https://sahiljangra12.github.io/neural-network-lab/", "https://github.com/sahiljangra12/ai-search-and-adversarial-agent", "https://github.com/sahiljangra12/sahil-lab-data-ai", "https://sahillab.com/"]
def get(u):
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "tensor-ignition health check"}), timeout=30) as r: return r.status, r.geturl(), r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e: res = (e.code, u, "")
        except Exception as e: res = (0, u, type(e).__name__)
        time.sleep(3 * (k + 1))
    return res
s, final, xml = get(base + "sitemap.xml"); assert s == 200, f"sitemap: {s}"; root = final[: -len("sitemap.xml")]; pages = [u.split("/tensor-ignition/", 1)[1] for u in re.findall(r"<loc>([^<]+)</loc>", xml)]; bad = []
for p in pages:
    s, _, h = get(root + p)
    if s != 200 or "<h1" not in h: bad.append((p, s))
s, _, _ = get(root + "examples/ti-digits-mlp.json"); bad += [] if s == 200 else [("model file", s)]
print(f"{len(pages) - len([b for b in bad if b[0] != 'model file'])} of {len(pages)} pages are up at {root}"); [print("FAILED", *b) for b in bad]
for u in OUT: s, _, w = get(u); print("ok     " if s == 200 else "PROBLEM", s, u, "" if s else w)
sys.exit(1 if bad or len(pages) < 50 else 0)
