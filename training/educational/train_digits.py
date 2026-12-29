"""Train the TensorIgnition digit reader and export it for the browser.

Data: Optical Recognition of Handwritten Digits (Alpaydin & Kaynak, UCI, CC BY 4.0), as shipped with scikit-learn
That file is the original test part of the set: 13 writers. Our random split mixes writers, so scores are optimistic for new ones.
Protocol, fixed before the test set was scored: 20% stratified test set locked away; hidden size and L2 penalty chosen
by 5-fold cross-validation on the other 80%; one final fit; one test evaluation.

    python3 training/educational/train_digits.py
"""
import hashlib, json, platform, time
from pathlib import Path
import numpy as np, sklearn
from sklearn.datasets import load_digits
from sklearn.decomposition import PCA
from sklearn.metrics import confusion_matrix, log_loss
from sklearn.model_selection import GridSearchCV, StratifiedKFold, cross_val_predict, train_test_split
from sklearn.neural_network import MLPClassifier

ROOT = Path(__file__).resolve().parents[2]; SEED = 2027
data = load_digits(); X, y = data.data / 16.0, data.target
Xa, Xt, ya, yt = train_test_split(X, y, test_size=.2, stratify=y, random_state=SEED)
base = dict(activation="relu", solver="adam", learning_rate_init=.003, batch_size=64, max_iter=120, tol=0, n_iter_no_change=1000, random_state=SEED)
import warnings; warnings.filterwarnings("ignore")
t0 = time.perf_counter()
cv = GridSearchCV(MLPClassifier(**base), {"hidden_layer_sizes": [(16,), (32,)], "alpha": [1e-3, .3, 1.0]}, cv=StratifiedKFold(5, shuffle=True, random_state=SEED), scoring="neg_log_loss", n_jobs=1).fit(Xa, ya)
search = time.perf_counter() - t0; t0 = time.perf_counter()
net = MLPClassifier(**base | cv.best_params_).fit(Xa, ya); fit = time.perf_counter() - t0
P = net.predict_proba(Xt); hit = P.argmax(1) == yt; k, n = int(hit.sum()), len(yt); z = 1.959963984540054; p = k / n
c = (p + z * z / 2 / n) / (1 + z * z / n); h = z * np.sqrt(p * (1 - p) / n + z * z / 4 / n / n) / (1 + z * z / n)
base_rate = float(max(np.bincount(yt)) / n)
model = {"id": "ti-digits-mlp", "sizes": [64, *net.hidden_layer_sizes, 10], "W": [np.round(w.T, 5).ravel().tolist() for w in net.coefs_], "B": [np.round(b, 5).tolist() for b in net.intercepts_]}
blob = json.dumps(model, separators=(",", ":")); (ROOT / "public/examples").mkdir(parents=True, exist_ok=True); (ROOT / "public/examples/ti-digits-mlp.json").write_text(blob)
rows = [{"hidden": q["hidden_layer_sizes"][0], "alpha": q["alpha"], "log_loss": round(-m, 4), "sd": round(s, 4)} for q, m, s in zip(cv.cv_results_["params"], cv.cv_results_["mean_test_score"], cv.cv_results_["std_test_score"])]
card = {"id": "ti-digits-mlp", "version": "1.0.0", "trained": time.strftime("%Y-%m-%d"), "sha256": hashlib.sha256(blob.encode()).hexdigest(), "bytes": len(blob), "parameters": int(sum(w.size for w in net.coefs_) + sum(b.size for b in net.intercepts_)), "sizes": model["sizes"],
  "hyperparameters": {**base, "hidden_layer_sizes": list(net.hidden_layer_sizes), "alpha": net.alpha}, "split": {"train": len(ya), "test": n, "seed": SEED}, "search": rows, "seconds": {"search": round(search, 1), "final_fit": round(fit, 2)},
  "environment": f"Python {platform.python_version()}, scikit-learn {sklearn.__version__}, NumPy {np.__version__}, {platform.system()} {platform.machine()}, CPU only", "cost_usd": 0,
  "validation": {"log_loss": round(-cv.best_score_, 4)}, "test": {"correct": k, "n": n, "accuracy": p, "lo": c - h, "hi": c + h, "log_loss": float(log_loss(yt, P)), "majority_baseline": base_rate, "confusion": confusion_matrix(yt, P.argmax(1)).tolist()}, "loss_curve": [round(v, 4) for v in net.loss_curve_]}
(ROOT / "models/registry/ti-digits-mlp.training.json").write_text(json.dumps(card, indent=1) + "\n")
# A few test images, with scikit-learn's own probabilities, for the browser test.
(ROOT / "validation/expected/digits.json").write_text(json.dumps({"X": (Xt[:40] * 16).astype(int).tolist(), "y": yt[:40].tolist(), "p": np.round(P[:40], 8).tolist()}))
(ROOT / "public/examples/digit-samples.json").write_text(json.dumps({"X": (Xt[:60] * 16).astype(int).tolist(), "y": yt[:60].tolist()}))

# Home page scene: the first 1,728 (12 x 12 x 12) images. Predictions are out-of-fold, so no image is scored by a model that saw it.
O = cross_val_predict(MLPClassifier(**base | cv.best_params_), X, y, cv=StratifiedKFold(5, shuffle=True, random_state=SEED), method="predict_proba")[:1728]
raw = PCA(3).fit(X); H = np.maximum(0, X @ net.coefs_[0] + net.intercepts_[0]); hid = PCA(3).fit(H)
unit = lambda A: np.round(A / np.abs(A).max(), 3).ravel().tolist()
scene = {"n": 1728, "label": y[:1728].tolist(), "pred": O.argmax(1).tolist(), "conf": np.round(O.max(1), 3).tolist(), "ink": np.round(X[:1728].mean(1) / X[:1728].mean(1).max(), 3).tolist(), "raw": unit(raw.transform(X)[:1728]), "hidden": unit(hid.transform(H)[:1728]),
  "rawVar": round(float(raw.explained_variance_ratio_.sum()), 3), "hiddenVar": round(float(hid.explained_variance_ratio_.sum()), 3), "oofCorrect": int((O.argmax(1) == y[:1728]).sum())}
(ROOT / "public/examples/scene.json").write_text(json.dumps(scene, separators=(",", ":")))
print(cv.best_params_, card["test"]["accuracy"], card["parameters"], card["seconds"], scene["rawVar"], scene["hiddenVar"], scene["oofCorrect"], len(blob))
