"""Independent reference values from SciPy, statsmodels, scikit-learn and complex-step differentiation.

    python3 validation/python/reference.py
"""
import json
from pathlib import Path
import numpy as np, pandas as pd, scipy, sklearn, statsmodels, statsmodels.api as sm
from scipy import stats
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.linear_model import Lasso, Ridge
from sklearn import metrics as M
from sklearn.neighbors import KNeighborsClassifier
from sklearn.tree import DecisionTreeClassifier, DecisionTreeRegressor
from statsmodels.stats.diagnostic import het_breuschpagan
from statsmodels.stats.outliers_influence import variance_inflation_factor
from statsmodels.stats.multitest import multipletests
from statsmodels.stats.proportion import proportion_confint, proportions_ztest

ROOT = Path(__file__).resolve().parents[2]
L = lambda a: np.asarray(a, float).tolist()
out = {"versions": {"numpy": np.__version__, "scipy": scipy.__version__, "statsmodels": statsmodels.__version__, "sklearn": sklearn.__version__}}

# distributions: [name, args, value]
d = []
for z in (-8, -3.2, -1, 0, .3, 1.96, 5, 12): d.append(["normSf", [z], stats.norm.sf(z)])
for p in (1e-8, .001, .025, .5, .8, .975, .99999): d.append(["normQ", [p], stats.norm.ppf(p)])
for t, v in ((-2.1, 3), (0, 5), (1.5, 1), (2.75, 11.3), (9, 200), (.01, 2)): d += [["tSf", [t, v], stats.t.sf(t, v)], ["tP2", [t, v], 2 * stats.t.sf(abs(t), v)], ["tPdf", [t, v], stats.t.pdf(t, v)]]
for p, v in ((.975, 1), (.975, 9), (.9, 4.4), (.995, 1000), (.2, 7)): d.append(["tQ", [p, v], stats.t.ppf(p, v)])
for f, a, b in ((.5, 2, 10), (3.9, 4, 27), (25, 1, 90), (1, 30, 30)): d.append(["fSf", [f, a, b], stats.f.sf(f, a, b)])
for x, v in ((.1, 1), (3.84, 1), (20, 9), (150, 100), (400, 200)): d += [["chi2Sf", [x, v], stats.chi2.sf(x, v)], ["chi2Pdf", [x, v], stats.chi2.pdf(x, v)]]
for p, v in ((.95, 1), (.05, 12), (.99, 60)): d.append(["chi2Q", [p, v], stats.chi2.ppf(p, v)])
for k, n, p in ((3, 10, .5), (0, 20, .1), (57, 100, .5), (480, 1000, .5), (20, 20, .9)): d += [["binomPmf", [k, n, p], stats.binom.pmf(k, n, p)], ["binomCdf", [k, n, p], stats.binom.cdf(k, n, p)]]
for k, l in ((0, 2.5), (4, 2.5), (90, 100), (15, 3)): d += [["poisPmf", [k, l], stats.poisson.pmf(k, l)], ["poisCdf", [k, l], stats.poisson.cdf(k, l)]]
for x, a, b in ((.2, 2, 5), (.9, .5, .5), (.51, 80, 75)): d += [["betai", [a, b, x], stats.beta.cdf(x, a, b)], ["betaPdf", [x, a, b], stats.beta.pdf(x, a, b)]]
for p, a, b in ((.025, 9, 13), (.975, 9, 13), (.5, 1, 1)): d.append(["betaQ", [p, a, b], stats.beta.ppf(p, a, b)])
out["dist"] = [[n, a, float(v)] for n, a, v in d]

a = [23.1, 25.4, 19.8, 30.2, 27.7, 22.0, 24.9, 28.3, 21.5, 26.6]; b = [20.3, 22.8, 18.1, 24.4, 21.9, 19.0, 25.1, 20.7]
g3 = [27.2, 29.9, 31.0, 26.4, 30.8]; tab = [[30, 14, 6], [22, 25, 18]]
w = stats.ttest_ind(a, b, equal_var=False); wc = w.confidence_interval(); e = stats.ttest_ind(a, b); one = stats.ttest_1samp(a, 23); ct = stats.chi2_contingency(tab, correction=False); an = stats.f_oneway(a, b, g3); r = stats.pearsonr(a[:8], b)
pz = proportions_ztest([45, 30], [200, 210]); wl = proportion_confint(7, 40, method="wilson")
out["tests"] = {"a": a, "b": b, "g3": g3, "table": tab,
  "describe": [np.mean(a), np.std(a, ddof=1), *np.percentile(a, [0, 25, 50, 75, 100])], "skew": stats.skew(a),
  "welch": [w.statistic, w.df, w.pvalue, wc.low, wc.high], "pooled": [e.statistic, e.df, e.pvalue], "one": [one.statistic, one.pvalue],
  "ci": L(stats.t.interval(.95, 9, np.mean(a), stats.sem(a))), "chi2": [ct.statistic, ct.dof, ct.pvalue], "anova": [an.statistic, an.pvalue], "pearson": [r.statistic, r.pvalue],
  "prop": [pz[0], pz[1]], "wilson": list(wl), "binom": [stats.binomtest(57, 100, .5).pvalue, stats.binomtest(3, 25, .3).pvalue], "holm": L(multipletests([.01, .04, .03, .005], method="holm")[1])}

rent = pd.read_csv(ROOT / "public/datasets/rent-synthetic.csv").dropna()
F = ["area_m2", "rooms", "building_age", "km_to_centre"]; X = rent[F].to_numpy(float); y = rent.monthly_rent.to_numpy(float); D = sm.add_constant(X); m = sm.OLS(y, D).fit(); inf = m.get_influence(); bp = het_breuschpagan(m.resid, D)
out["ols"] = {"beta": L(m.params), "se": L(m.bse), "t": L(m.tvalues), "p": L(m.pvalues), "lo": L(m.conf_int()[:, 0]), "hc3": L(m.HC3_se), "r2": m.rsquared, "adj": m.rsquared_adj, "F": m.fvalue, "Fp": m.f_pvalue, "cooks": L(inf.cooks_distance[0][:12]), "lev": L(inf.hat_matrix_diag[:12]), "vif": [variance_inflation_factor(D, i) for i in range(1, 5)], "bp": [bp[0], bp[1]]}
Z = (X - X.mean(0)) / X.std(0, ddof=1); rd = Ridge(alpha=7.5, tol=1e-14).fit(Z, y); la = Lasso(alpha=20, tol=1e-14, max_iter=100000).fit(Z, y)
out["ridge"] = [rd.intercept_, *L(rd.coef_)]; out["lasso"] = [la.intercept_, *L(la.coef_)]
pc = PCA().fit(Z); out["pca"] = {"values": L(pc.explained_variance_), "absComponents": L(np.abs(pc.components_))}
km = KMeans(3, init=Z[:3], n_init=1, tol=0, max_iter=300).fit(Z); out["kmeans"] = {"inertia": km.inertia_, "labels": km.labels_.tolist(), "silhouette": float(M.silhouette_score(Z, km.labels_))}

sub = pd.read_csv(ROOT / "public/datasets/subscribers-synthetic.csv").dropna(); G = ["months_active", "price", "visits_last_month", "support_tickets"]; Xs = sub[G].to_numpy(float); ys = (sub.status == "left").to_numpy(int); lg = sm.GLM(ys, sm.add_constant(Xs), family=sm.families.Binomial()).fit(tol=1e-14, maxiter=100); ph = lg.predict(sm.add_constant(Xs))
out["logit"] = {"beta": L(lg.params), "se": L(lg.bse), "p": L(lg.pvalues), "ll": lg.llf}
h = (ph >= .3).astype(int)
out["metrics"] = {"auc": M.roc_auc_score(ys, ph), "logloss": M.log_loss(ys, ph), "brier": M.brier_score_loss(ys, ph), "precision": M.precision_score(ys, h), "recall": M.recall_score(ys, h), "f1": M.f1_score(ys, h), "balanced": M.balanced_accuracy_score(ys, h), "rmse": float(np.sqrt(M.mean_squared_error(y, m.fittedvalues))), "mae": M.mean_absolute_error(y, m.fittedvalues)}
# Continuous random features avoid tied splits, whose choice is arbitrary.
g = np.random.default_rng(5); Q = np.round(g.normal(size=(160, 4)), 6); qc = (Q[:, 0] + Q[:, 1] ** 2 + g.normal(0, .5, 160) > .7).astype(int); qr = np.round(np.sin(Q[:, 0] * 2) + Q[:, 2] + g.normal(0, .2, 160), 6)
out["tree"] = {"X": L(Q), "yc": qc.tolist(), "yr": L(qr), "class": L(DecisionTreeClassifier(max_depth=4, min_samples_leaf=5, random_state=0).fit(Q, qc).predict_proba(Q)[:, 1]), "reg": L(DecisionTreeRegressor(max_depth=4, min_samples_leaf=5, random_state=0).fit(Q, qr).predict(Q)), "knn": L(KNeighborsClassifier(7).fit(Q[:120], qc[:120]).predict_proba(Q[120:])[:, 1])}

# Network gradient by complex-step differentiation, which shares no code path with backpropagation.
sizes = [2, 4, 3, 1]; W = [g.normal(size=(sizes[i + 1], sizes[i])) for i in range(3)]; B = [g.normal(size=sizes[i + 1]) for i in range(3)]; Xn = g.normal(size=(9, 2)); yn = g.integers(0, 2, 9); l2 = .03
def loss(W, B):
    A = Xn.T.astype(complex)
    for i, (w_, b_) in enumerate(zip(W, B)):
        z = w_ @ A + b_[:, None]; A = np.tanh(z) if i < 2 else z
    z = A[0]; return np.mean(np.log(1 + np.exp(z)) - yn * z) + l2 / 2 * sum((w_ ** 2).sum() for w_ in W)
grad = []
for group in (W, B):
    for k in range(3):
        gk = np.zeros(group[k].size)
        for i in range(group[k].size):
            c = [q.astype(complex) for q in group]; c[k].flat[i] += 1e-30j; gk[i] = (loss(c, B) if group is W else loss(W, c)).imag / 1e-30
        grad.append(L(gk))
out["nn"] = {"sizes": sizes, "W": [L(w_.ravel()) for w_ in W], "B": [L(b_) for b_ in B], "X": L(Xn), "y": yn.tolist(), "l2": l2, "loss": float(loss(W, B).real), "grad": grad}
S = np.array([[4, 1, -2], [1, 3, 0], [-2, 0, 5.]]); N = np.array([[2, -1, 0], [1, 3, 4], [0, 5, -2.]]); ev = np.linalg.eigvalsh(S)[::-1]
out["linalg"] = {"S": L(S), "N": L(N), "eig": L(ev), "det": float(np.linalg.det(N)), "inv": L(np.linalg.inv(N))}
(ROOT / "validation/expected/python.json").write_text(json.dumps(out, default=float) + "\n")
print("wrote validation/expected/python.json")
