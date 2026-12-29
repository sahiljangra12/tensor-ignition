"""Take the timings of TI-2026-003 in headless Chrome:  npm run build, then  python3 scripts/speed_study.py [url]"""
import json, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
url = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4321/tensor-ignition/research/ti-2026-003/"; exe = "/usr/bin/google-chrome"
with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": exe} if Path(exe).exists() else {})); g = b.new_page(); g.goto(url); g.click("#measure"); g.wait_for_selector("#speed[data-done]", timeout=600000); r = json.loads(g.get_attribute("#speed", "data-done")); r["browser"] = "Chrome " + b.version; b.close()
r.pop("agent", None); r["taken"] = time.strftime("%Y-%m-%d"); r["device"] = "Cloud virtual machine, Linux, headless"
out = Path(__file__).resolve().parent.parent / "research/results/TI-2026-003.json"; out.write_text(json.dumps(r, indent=1) + "\n"); print(out.read_text()[:3000])
