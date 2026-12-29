"""Second implementation of the simulation studies, with scikit-learn and NumPy's own random numbers.

    python3 validation/python/studies.py
"""
import json, sys
from pathlib import Path
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.feature_selection import SelectKBest, f_classif
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.neighbors import KNeighborsRegressor
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[2]; res = lambda i: json.loads((ROOT / f"research/results/{i}.json").read_text()); s = lambda a: {"mean": float(np.mean(a)), "se": float(np.std(a, ddof=1) / np.sqrt(len(a)))}
bad = 0; out = {}


def check(label, ts, py, rel=None):
    global bad
    d = ts["mean"] - py["mean"]; z = d / np.hypot(ts["se"], py["se"]); ok = abs(d) / py["mean"] < rel if rel else abs(z) < 4; bad += not ok
    print(("ok   " if ok else "FAIL ") + f"{label:28s} engine {ts['mean']:.4f}  scikit-learn {py['mean']:.4f}  z {z:+.2f}"); return {"label": label, "engine": ts["mean"], "sklearn": py["mean"], "z": float(z), "rule": f"within {rel:.0%}" if rel else "|z| < 4", "ok": bool(ok)}


g = np.random.default_rng(99); rows = []
for r in res("TI-2026-001")["rows"]:
    L, C = [], []
    for k in range(120):
        X = g.normal(size=(60, r["p"])); y = g.permutation(np.arange(60) % 2); cv = StratifiedKFold(5, shuffle=True, random_state=k); m = LogisticRegression(C=1.0, max_iter=2000); sel = SelectKBest(f_classif, k=20)
        L.append((cross_val_predict(m, sel.fit_transform(X, y), y, cv=cv) == y).mean()); C.append((cross_val_predict(make_pipeline(SelectKBest(f_classif, k=20), m), X, y, cv=cv) == y).mean())
    rows += [check(f"001 p={r['p']} leaky", r["leaky"], s(L)), check(f"001 p={r['p']} correct", r["correct"], s(C))]
out["TI-2026-001"] = rows; rows = []
T = {"linear": lambda x: x[:, :5] @ [10, 8, 6, 4, 2], "curved": lambda x: 10 * np.sin(np.pi * x[:, 0] * x[:, 1]) + 20 * (x[:, 2] - .5) ** 2 + 10 * x[:, 3] + 5 * x[:, 4]}
for r in res("TI-2026-002")["rows"]:
    M = {"linear": lambda: LinearRegression(), "knn": lambda: KNeighborsRegressor(15), "forest": lambda: RandomForestRegressor(100, max_depth=10, min_samples_leaf=3, max_features=3, random_state=1)}; S = {m: [] for m in M}
    for _ in range(20):
        X = g.random((r["n"], 10)); Q = g.random((1000, 10)); f = T[r["truth"]]; y = f(X) + g.normal(0, 2, len(X)); q = f(Q) + g.normal(0, 2, 1000)
        for m in M: S[m].append(np.sqrt(np.mean((make_pipeline(StandardScaler(), M[m]()).fit(X, y).predict(Q) - q) ** 2)))
    rows += [check(f"002 {r['truth']} n={r['n']} {m}", r[m], s(S[m]), .05 if m == "forest" else None) for m in M]
out["TI-2026-002"] = rows
(ROOT / "research/results/second-implementation.json").write_text(json.dumps(out, indent=1) + "\n")
sys.exit(1 if bad else 0)
