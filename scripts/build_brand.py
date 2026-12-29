"""Draw the brand files. The geometry comes from src/lib/mark.ts, the letters from the Geist font as outlines.

    python3 scripts/build_brand.py      (needs fonttools, brotli and Playwright with Chrome)
"""
import json, subprocess
from pathlib import Path
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from playwright.sync_api import sync_playwright
R = Path(__file__).resolve().parent.parent; O = R / "public/branding"; O.mkdir(exist_ok=True)
g = json.loads(subprocess.check_output(["node", "-e", "import('./src/lib/mark.ts').then(m=>console.log(JSON.stringify({f:m.fibres,c:m.core})))"], cwd=R))
font = next((R / "node_modules/@fontsource-variable/geist/files").glob("geist-latin-wght-normal.woff2")); base = {w: instantiateVariableFont(TTFont(font), {"wght": w}) for w in (430, 600)}
def text(s, x, y, size, w=600, track=-.03):
    f = base[w]; gs, cm, k = f.getGlyphSet(), f.getBestCmap(), size / f["head"].unitsPerEm; out = []
    for ch in s:
        n = cm[ord(ch)]; p = SVGPathPen(gs, ntos=lambda v: f"{v:.2f}"); gs[n].draw(TransformPen(p, (k, 0, 0, -k, x, y))); out.append(p.getCommands()); x += gs[n].width * k + track * size
    return "".join(out), x
mark = lambda ink, hot, x=0, y=0, s=1: f'<g transform="translate({x} {y}) scale({s})"><path fill="{ink}" d="{"".join(g["f"])}"/><path fill="{hot}" d="{g["c"]}"/></g>'
def svg(w, h, body, bg=None, title="TensorIgnition"): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img"><title>{title}</title>{f"<rect width=\"{w}\" height=\"{h}\" fill=\"{bg}\"/>" if bg else ""}{body}</svg>\n'
D, L = ("#F8F9FC", "#FF9E57"), ("#101116", "#D9651A"); word, end = text("TensorIgnition", 112, 64, 50); by, bend = text("A division of Sahil Lab", 113, 92, 20, 430, 0); W = round(end) + 8
F = {"symbol-dark": svg(96, 96, mark(*D)), "symbol-light": svg(96, 96, mark(*L)), "symbol-mono": svg(96, 96, mark("#101116", "#101116")), "wordmark-dark": svg(W, 96, mark(*D) + f'<path fill="{D[0]}" d="{word}"/>'), "wordmark-light": svg(W, 96, mark(*L) + f'<path fill="{L[0]}" d="{word}"/>')}
w2, _ = text("TensorIgnition", 112, 54, 50); F["endorsement-dark"] = svg(W, 96, mark(*D) + f'<path fill="{D[0]}" d="{w2}"/><path fill="#A4A8B5" d="{by}"/>', title="TensorIgnition, a division of Sahil Lab")
for n, s in F.items(): (O / f"{n}.svg").write_text(s)
(R / "public/favicon.svg").write_text(svg(96, 96, '<style>.i{fill:#101116}@media(prefers-color-scheme:dark){.i{fill:#F8F9FC}}</style>' + mark("X", "#F07F2E").replace('fill="X"', 'class="i"')))
icon = lambda s: svg(s, s, mark(*D, s * .17, s * .17, s * .66 / 96), "#0A0B10")
scene = json.loads((R / "public/examples/scene.json").read_text()); pts = []
for i in range(0, 1728):   # the link preview shows the same real data as the home page
    x, y, z = scene["hidden"][3 * i:3 * i + 3]; hot = scene["label"][i] == 3; pts.append(f'<circle cx="{905 + 255 * (x * .82 + z * .57):.1f}" cy="{300 - 255 * (y * .9 - z * .25):.1f}" r="{3.1 if hot else 2}" fill="{"#A88CFF" if hot else "#D9DCE5"}" opacity="{.95 if hot else .38}"/>')
h1, _ = text("Intelligence that", 72, 318, 70); h2, _ = text("advances discovery.", 72, 394, 70); wm, _ = text("TensorIgnition", 134, 107, 34); d1, _ = text("A division of Sahil Lab", 73, 556, 26, 430, 0)
og = svg(1200, 630, "".join(pts) + mark(*D, 68, 66, .56) + f'<path fill="#F8F9FC" d="{wm}{h1}{h2}"/><path fill="#A4A8B5" d="{d1}"/>', "#050507")
with sync_playwright() as p:
    exe = "/usr/bin/google-chrome"; b = p.chromium.launch(**({"executable_path": exe} if Path(exe).exists() else {}))
    for name, s, w, h in [("app-icon-180", icon(180), 180, 180), ("app-icon-192", icon(192), 192, 192), ("app-icon-512", icon(512), 512, 512), ("social-1080", icon(1080), 1080, 1080), ("og", og, 1200, 630), ("../favicon", svg(64, 64, mark(*D, 4, 4, 56 / 96), "#0A0B10"), 64, 64)]:
        t = b.new_page(viewport={"width": w, "height": h}); t.set_content(f"<style>body{{margin:0}}svg{{display:block}}</style>{s}"); t.screenshot(path=str(O / f"{name}.png")); t.close()
    b.close()
(R / "public/site.webmanifest").write_text(json.dumps({"name": "TensorIgnition", "short_name": "TensorIgnition", "start_url": "./", "display": "standalone", "background_color": "#050507", "theme_color": "#050507", "icons": [{"src": f"branding/app-icon-{s}.png", "sizes": f"{s}x{s}", "type": "image/png", "purpose": "any maskable"} for s in (192, 512)]}, indent=1) + "\n")
