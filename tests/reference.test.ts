/** Engine against SciPy, statsmodels, scikit-learn, base R and NIST. */
import { describe as group, expect, test } from 'vitest';
import * as sp from '../src/engine/special.ts';
import * as st from '../src/engine/stats.ts';
import * as md from '../src/engine/models.ts';
import * as mt from '../src/engine/metrics.ts';
import { det, eigSym, inverse } from '../src/engine/linalg.ts';
import { col, parseDelimited } from '../src/engine/data.ts';
import { Net } from '../src/engine/nn.ts';
import { json, near, text } from './util.ts';
const py = json('validation/expected/python.json'), r = json('validation/expected/r.json');
const table = (f: string, x: string[], y: string) => { const t = parseDelimited(text(`public/datasets/${f}`)), rows = t.rows.filter((q) => q.every((c) => c !== null)), u = { ...t, rows }, C = x.map((c) => col(u, c) as number[]); return { X: rows.map((_, i) => C.map((c) => c[i])), y: col(u, y) }; };
const rent = table('rent-synthetic.csv', ['area_m2', 'rooms', 'building_age', 'km_to_centre'], 'monthly_rent'), sub = table('subscribers-synthetic.csv', ['months_active', 'price', 'visits_last_month', 'support_tickets'], 'status');
const ry = rent.y as number[], sy = sub.y.map((v) => (v === 'left' ? 1 : 0)), Z = md.pca(rent.X, true), S = rent.X.map((q) => q.map((v, j) => (v - Z.mean[j]) / Z.scale[j]));

for (const [who, ref] of [['SciPy', py], ['R', r]] as const) group(who, () => {
  test('distribution functions', () => { expect(ref.dist.length).toBeGreaterThan(70); for (const [n, a, v] of ref.dist) near((sp as any)[n](...a), v, 1e-9, 1e-14, `${n}(${a})`); });
  test('tests and intervals', () => {
    const q = ref.tests, { a, b, g3, table: tab } = py.tests, w = st.tTest2(a, b), e = st.tTest2(a, b, true), o = st.tTest1(a, 23), c = st.meanCI(st.mean(a), st.sd(a), a.length), x = st.chi2Test(tab), f = st.anova([a, b, g3]), p = st.correlation(a.slice(0, 8), b), wl = st.wilson(7, 40);
    near([w.t, w.df, w.p, w.lo, w.hi], q.welch, 1e-9, 1e-12, 'welch'); near([e.t, e.df, e.p], q.pooled); near([o.t, o.p], q.one); near([c.lo, c.hi], q.ci); near([x.chi2, x.df, x.p], q.chi2); near([f.F, f.p], q.anova); near([p.r, p.p], q.pearson); near([wl.lo, wl.hi], q.wilson); near([st.binomTest(57, 100, 0.5).p, st.binomTest(3, 25, 0.3).p], q.binom); near(st.holm([0.01, 0.04, 0.03, 0.005]), q.holm);
  });
  test('linear regression', () => { const m = md.ols(rent.X, ry), q = ref.ols; near(m.beta, q.beta, 1e-9); near(m.se, q.se, 1e-9); near(m.t, q.t); near(m.p, q.p, 1e-7, 1e-14); near(m.r2, q.r2); near(m.cooks.slice(0, 12), q.cooks, 1e-8); near(m.leverage.slice(0, 12), q.lev, 1e-8); });
  test('logistic regression', () => { const m = md.logistic(sub.X, sy), q = ref.logit; expect(m.converged).toBe(true); near(m.beta, q.beta, 1e-7); near(m.se, q.se, 1e-6); near(m.p, q.p, 1e-5, 1e-12); near(m.logLik, q.ll, 1e-9); });
  test('principal components', () => near(Z.values, ref.pca.values, 1e-9));
});
group('Python only', () => {
  test('descriptive statistics', () => { const { a } = py.tests, d = st.describe(a), q = st.propTest(45, 200, 30, 210); near([d.mean, d.sd, d.min, d.q1, d.median, d.q3, d.max], py.tests.describe); near(st.skewness(a), py.tests.skew); near([q.z, q.p], py.tests.prop); });
  test('regression diagnostics', () => { const m = md.ols(rent.X, ry), q = py.ols; near(m.hc3, q.hc3, 1e-8); near(m.vif, q.vif, 1e-8); near([m.bp.stat, m.bp.p], q.bp, 1e-7); near([m.F, m.adjR2, m.Fp], [q.F, q.adj, q.Fp], 1e-7, 1e-200); near(m.lo, q.lo, 1e-8); });
  test('ridge and lasso', () => { const a = md.ridge(S, ry, 7.5), b = md.lasso(S, ry, 20); near([a.b0, ...a.b], py.ridge, 1e-8); near([b.b0, ...b.b], py.lasso, 1e-6); });
  test('PCA directions, k-means, silhouette', () => { near(Z.components.flat().map(Math.abs), py.pca.absComponents.flat(), 1e-7, 1e-9); const k = md.kmeans(S, 3, 1, 1, S.slice(0, 3)); near(k.inertia, py.kmeans.inertia, 1e-9); expect(k.labels).toEqual(py.kmeans.labels); near(md.silhouette(S, k.labels), py.kmeans.silhouette, 1e-9); });
  test('metrics', () => { const m = md.logistic(sub.X, sy), p = md.logitPredict(m, sub.X), h = p.map((v) => (v >= 0.3 ? 1 : 0)), b = mt.binary(sy, h), o = md.ols(rent.X, ry), q = py.metrics; near([mt.auc(sy, p), mt.logLoss(sy, p), mt.brier(sy, p), b.precision, b.recall, b.f1, b.balanced, mt.rmse(ry, o.fitted), mt.mae(ry, o.fitted)], [q.auc, q.logloss, q.brier, q.precision, q.recall, q.f1, q.balanced, q.rmse, q.mae], 1e-7); });
  test('trees and nearest neighbours', () => { const q = py.tree, a = md.tree(q.X, q.yc, { task: 'class', maxDepth: 4, minLeaf: 5 }), b = md.tree(q.X, q.yr, { task: 'reg', maxDepth: 4, minLeaf: 5 }); near(q.X.map((x: number[]) => md.treePredict1(a, x)), q.class); near(q.X.map((x: number[]) => md.treePredict1(b, x)), q.reg, 1e-9, 1e-9); near(md.knn(q.X.slice(0, 120), q.yc.slice(0, 120), q.X.slice(120), 7), q.knn); });
  test('network loss and gradient against complex-step differentiation', () => { const q = py.nn, n = new Net({ sizes: q.sizes, act: 'tanh', output: 'sigmoid', seed: 1, l2: q.l2, lr: 0.1, optimizer: 'sgd' }); n.W = q.W.map((w: number[]) => Float64Array.from(w)); n.B = q.B.map((w: number[]) => Float64Array.from(w)); near(n.loss(q.X, q.y), q.loss); const g = n.gradient(q.X, q.y); [...g.gW, ...g.gB].forEach((v, i) => near([...v], q.grad[i], 1e-9, 1e-13, `grad${i}`)); });
  test('linear algebra', () => { const q = py.linalg; near(eigSym(q.S).values, q.eig); near(det(q.N), q.det); near(inverse(q.N).flat(), q.inv.flat(), 1e-9, 1e-13); });
});
test('NIST StRD Longley certified values', () => {
  const D = r.longley.data as number[][], c = r.longley.columns as string[], X = D.map((q) => ['GNP.deflator', 'GNP', 'Unemployed', 'Armed.Forces', 'Population', 'Year'].map((k) => { const v = q[c.indexOf(k)]; return k === 'GNP' ? v * 1000 : k === 'Unemployed' || k === 'Armed.Forces' ? v * 10 : k === 'Population' ? v * 1000 : v; })), y = D.map((q) => q[c.indexOf('Employed')] * 1000), m = md.ols(X, y);
  near(m.beta, [-3482258.63459582, 15.0618722713733, -0.035819179292591, -2.02022980381683, -1.03322686717359, -0.0511041056535807, 1829.15146461355], 1e-7); near(m.se, [890420.383607373, 84.9149257747669, 0.0334910077722432, 0.488399681651699, 0.214274163161675, 0.22607320006937, 455.478499142212], 1e-7); near(m.r2, 0.995479004577296, 1e-12);
});
