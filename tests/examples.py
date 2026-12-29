"""Run every Python example shown in the AI Lab. An example that does not run is not published."""
import re, subprocess, sys
from pathlib import Path
src = (Path(__file__).resolve().parent.parent / "src/lab/experiments.ts").read_text(); ex = re.findall(r"\{ id: '([a-z-]+)', title.*?\n    code: `(.*?)`, read", src, re.S); assert len(ex) == 19, len(ex)
for id, code in ex:
    r = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True); assert r.returncode == 0 and r.stdout.strip(), (id, r.stderr[-600:]); print("ran", id, "->", r.stdout.strip().splitlines()[-1][:90])
