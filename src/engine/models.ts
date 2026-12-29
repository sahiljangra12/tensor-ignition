/** Classical models. Conventions follow scikit-learn (ridge, lasso) and R/statsmodels (OLS, logistic). */
import { type Mat, T, dot, eigSym, inverse, lstsq, mul, mv, solve } from './linalg.ts';
import { chi2Sf, fSf, normSf, tP2, tQ } from './special.ts';
import { covariance, mean, need, sum, variance } from './stats.ts';
import { Rng } from './rng.ts';

export const withIntercept = (X: Mat): Mat => X.map((r) => [1, ...r]);

export function ols(X: Mat, y: number[], names = X[0].map((_, i) => `x${i + 1}`)) {
  const n = X.length, D = withIntercept(X), p = D[0].length;
  need(n > p, `This model has ${p} coefficients but only ${n} complete rows. It needs more rows than coefficients.`);
  X[0].forEach((_, j) => need(X.some((r) => r[j] !== X[0][j]), `“${names[j]}” is constant, so its effect cannot be estimated. Remove it.`));
  const fit = lstsq(D, y); need(fit.rank === p, 'Some predictors are exact combinations of others (perfect collinearity). Remove one of them.');
  const fitted = mv(D, fit.beta), resid = y.map((v, i) => v - fitted[i]), df = n - p, rss = sum(resid.map((e) => e * e)), my = mean(y), tss = sum(y.map((v) => (v - my) ** 2));
  need(tss > 0, 'The outcome is constant, so there is nothing to explain.');
  const s2 = rss / df, se = fit.xtxInv.map((r, i) => Math.sqrt(s2 * r[i])), c = tQ(0.975, df);
  const lev = D.map((r) => dot(r, mv(fit.xtxInv, r))), cooks = resid.map((e, i) => (e * e * lev[i]) / (p * s2 * (1 - lev[i]) ** 2));
  const meat = D[0].map(() => new Array(p).fill(0) as number[]); D.forEach((r, i) => { const w = (resid[i] / (1 - lev[i])) ** 2; for (let a = 0; a < p; a++) for (let b = 0; b < p; b++) meat[a][b] += w * r[a] * r[b]; });
  const V = mul(mul(fit.xtxInv, meat), fit.xtxInv), R2 = 1 - rss / tss, k = p - 1, F = R2 / k / ((1 - R2) / df);
  const vif = k > 1 ? X[0].map((_, j) => { const g = lstsq(withIntercept(X.map((r) => r.filter((_, q) => q !== j))), X.map((r) => r[j])); if (!g.beta.length) return Infinity; const cj = X.map((r) => r[j]), h = mv(withIntercept(X.map((r) => r.filter((_, q) => q !== j))), g.beta); return variance(cj, 0) * n / sum(cj.map((v, i) => (v - h[i]) ** 2)); }) : [1];
  // Breusch-Pagan (Koenker's studentised form): n times the R² of squared residuals on X.
  const e2 = resid.map((e) => e * e), g = lstsq(D, e2), eh = mv(D, g.beta), me = mean(e2), bp = n * (1 - sum(e2.map((v, i) => (v - eh[i]) ** 2)) / sum(e2.map((v) => (v - me) ** 2)));
  return { names: ['Intercept', ...names], beta: fit.beta, se, t: fit.beta.map((b, i) => b / se[i]), p: fit.beta.map((b, i) => tP2(b / se[i], df)), lo: fit.beta.map((b, i) => b - c * se[i]), hi: fit.beta.map((b, i) => b + c * se[i]), hc3: V.map((r, i) => Math.sqrt(r[i])), n, df, sigma: Math.sqrt(s2), r2: R2, adjR2: 1 - ((1 - R2) * (n - 1)) / df, F, Fp: fSf(F, k, df), fitted, resid, leverage: lev, cooks, vif, bp: { stat: bp, df: k, p: chi2Sf(bp, k) } };
}

/** Minimises ||y - Xb||² + alpha ||b||², intercept not penalised. */
export function ridge(X: Mat, y: number[], alpha: number) {
  const mx = T(X).map(mean), my = mean(y), Z = X.map((r) => r.map((v, j) => v - mx[j])), A = mul(T(Z), Z); A.forEach((r, i) => (r[i] += alpha));
  const b = solve(A, T(Z).map((c) => [dot(c, y.map((v) => v - my))])).map((r) => r[0]); return { b, b0: my - dot(b, mx) };
}
/** Minimises ||y - Xb||² / (2n) + alpha ||b||₁ by coordinate descent. */
export function lasso(X: Mat, y: number[], alpha: number, tol = 1e-10, maxIter = 20000) {
  const n = X.length, mx = T(X).map(mean), my = mean(y), C = T(X.map((r) => r.map((v, j) => v - mx[j]))), b = C.map(() => 0), r = y.map((v) => v - my), nn = C.map((c) => dot(c, c) / n);
  let it = 0; for (; it < maxIter; it++) { let d = 0; for (let j = 0; j < b.length; j++) { if (!nn[j]) continue; const z = dot(C[j], r) / n + nn[j] * b[j], nb = (Math.sign(z) * Math.max(0, Math.abs(z) - alpha)) / nn[j], g = nb - b[j]; if (g) { for (let i = 0; i < n; i++) r[i] -= g * C[j][i]; b[j] = nb; d = Math.max(d, Math.abs(g) * Math.sqrt(nn[j])); } } if (d < tol) break; }
  return { b, b0: my - dot(b, mx), iterations: it + 1 };
}
export const linPredict = (m: { b: number[]; b0: number }, X: Mat) => X.map((r) => m.b0 + dot(m.b, r));
export const sigmoid = (z: number) => (z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z)));

/** Logistic regression by iteratively reweighted least squares. l2 penalises ½·l2·||b||² (0 = maximum likelihood). */
export function logistic(X: Mat, y: number[], l2 = 0, names = X[0].map((_, i) => `x${i + 1}`)) {
  const D = withIntercept(X), p = D[0].length, n = D.length; need(y.every((v) => v === 0 || v === 1), 'Logistic regression needs an outcome with two classes.'); need(y.includes(0) && y.includes(1), 'Only one class is present, so there is nothing to separate.');
  let b = new Array(p).fill(0), H: Mat = [], converged = false, it = 0; const ll = (q: number[]) => { let s = 0; for (let i = 0; i < n; i++) { const z = dot(D[i], q); s += y[i] * z - (z > 0 ? z + Math.log1p(Math.exp(-z)) : Math.log1p(Math.exp(z))); } return s - 0.5 * l2 * sum(q.slice(1).map((v) => v * v)); };
  let cur = ll(b);
  for (; it < 100; it++) {
    const g = new Array(p).fill(0); H = Array.from({ length: p }, () => new Array(p).fill(0));
    for (let i = 0; i < n; i++) { const mu = sigmoid(dot(D[i], b)), w = mu * (1 - mu); for (let a = 0; a < p; a++) { g[a] += D[i][a] * (y[i] - mu); for (let c = 0; c <= a; c++) H[a][c] += w * D[i][a] * D[i][c]; } }
    for (let a = 0; a < p; a++) { for (let c = 0; c < a; c++) H[c][a] = H[a][c]; if (a) { H[a][a] += l2; g[a] -= l2 * b[a]; } }
    let step: number[]; try { step = solve(H, g.map((v) => [v])).map((r) => r[0]); } catch { break; }
    let s = 1, nb = b, nl = -Infinity; for (let h = 0; h < 30; h++, s /= 2) { nb = b.map((v, i) => v + s * step[i]); nl = ll(nb); if (nl >= cur - 1e-12) break; }
    const d = Math.max(...step.map(Math.abs)) * s; b = nb; cur = nl; if (d < 1e-9) { converged = true; break; }
  }
  const separated = l2 === 0 && (!converged || cur > -1e-6 * n); let se = b.map(() => NaN); try { se = inverse(H).map((r, i) => Math.sqrt(r[i])); } catch { /* reported through `separated` */ }
  const m = mean(y), l0 = n * (m * Math.log(m) + (1 - m) * Math.log(1 - m));
  return { names: ['Intercept', ...names], beta: b, b: b.slice(1), b0: b[0], se, z: b.map((v, i) => v / se[i]), p: b.map((v, i) => 2 * normSf(Math.abs(v / se[i]))), logLik: cur, pseudoR2: 1 - cur / l0, converged, separated, iterations: it + 1 };
}
export const logitPredict = (m: { b: number[]; b0: number }, X: Mat) => linPredict(m, X).map(sigmoid);

/* ---------- Trees ---------- */
export type Node = { value: number; n: number; impurity: number; f?: number; t?: number; l?: Node; r?: Node };
type TreeOpt = { task: 'class' | 'reg'; maxDepth: number; minLeaf: number; mtry?: number; rng?: Rng };
/** CART for a 0/1 or numeric outcome. A node's value is the mean outcome, i.e. P(class 1) for classification. */
export function tree(X: Mat, y: number[], o: TreeOpt, I = X.map((_, i) => i), depth = 0): Node {
  let s = 0, s2 = 0; for (const i of I) { s += y[i]; s2 += y[i] * y[i]; }
  const n = I.length, m = s / n, imp = o.task === 'class' ? 2 * m * (1 - m) : Math.max(0, s2 / n - m * m), node: Node = { value: m, n, impurity: imp };
  if (depth >= o.maxDepth || n < 2 * o.minLeaf || imp < 1e-12) return node;
  const p = X[0].length, feats = o.mtry && o.rng ? o.rng.permutation(p).slice(0, o.mtry) : Array.from({ length: p }, (_, j) => j);
  let best = imp * n - 1e-12 * Math.max(1, imp * n), bf = -1, bt = 0;
  for (const f of feats) {
    const O = I.slice().sort((a, b) => X[a][f] - X[b][f]); let ls = 0, l2 = 0;
    for (let k = 0; k < n - 1; k++) {
      const v = y[O[k]]; ls += v; l2 += v * v; const nl = k + 1, nr = n - nl, a = X[O[k]][f], b = X[O[k + 1]][f];
      if (a === b || nl < o.minLeaf || nr < o.minLeaf) continue;
      const pl = ls / nl, pr = (s - ls) / nr, c = o.task === 'class' ? nl * 2 * pl * (1 - pl) + nr * 2 * pr * (1 - pr) : l2 - nl * pl * pl + (s2 - l2 - nr * pr * pr);
      if (c < best) { best = c; bf = f; bt = (a + b) / 2; }
    }
  }
  if (bf < 0) return node;
  node.f = bf; node.t = bt; node.l = tree(X, y, o, I.filter((i) => X[i][bf] <= bt), depth + 1); node.r = tree(X, y, o, I.filter((i) => X[i][bf] > bt), depth + 1);
  return node;
}
export function treePredict1(t: Node, x: number[]): number { while (t.f !== undefined) t = x[t.f] <= t.t! ? t.l! : t.r!; return t.value; }
export const leaves = (t: Node): number => (t.f === undefined ? 1 : leaves(t.l!) + leaves(t.r!));
export function forest(X: Mat, y: number[], o: { task: 'class' | 'reg'; trees: number; maxDepth: number; minLeaf: number; seed: number }, tick?: (f: number) => void) {
  const rng = new Rng(o.seed), p = X[0].length, mtry = Math.max(1, Math.round(o.task === 'class' ? Math.sqrt(p) : p / 3)), n = X.length;
  return Array.from({ length: o.trees }, (_, b) => { const t = tree(X, y, { ...o, mtry, rng }, Array.from({ length: n }, () => rng.int(n))); tick?.((b + 1) / o.trees); return t; });
}
export const forestPredict = (F: Node[], X: Mat) => X.map((x) => mean(F.map((t) => treePredict1(t, x))));

/** Nearest neighbours, mean outcome of the k closest rows. Ties keep the earlier row. */
export function knn(X: Mat, y: number[], Q: Mat, k: number) {
  return Q.map((q) => mean(X.map((r, i) => { let d = 0; for (let j = 0; j < q.length; j++) d += (r[j] - q[j]) ** 2; return [d, i]; }).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, k).map((d) => y[d[1]])));
}

/** Lloyd's algorithm with k-means++ starts; keeps the best of `starts`. */
export function kmeans(X: Mat, k: number, seed = 1, starts = 10, init?: Mat) {
  need(k >= 1 && k <= X.length, 'The number of clusters must be between 1 and the number of points.');
  const rng = new Rng(seed), d2 = (a: number[], b: number[]) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return s; };
  let best: { centres: Mat; labels: number[]; inertia: number; history: number[] } | null = null;
  for (let s = 0; s < (init ? 1 : starts); s++) {
    let C: Mat = init ? init.map((r) => r.slice()) : [X[rng.int(X.length)].slice()];
    while (C.length < k) { const w = X.map((x) => Math.min(...C.map((c) => d2(x, c)))), tot = sum(w); let u = rng.next() * tot, i = 0; while (i < X.length - 1 && (u -= w[i]) > 0) i++; C.push(X[i].slice()); }
    let L: number[] = [], prev = Infinity; const history: number[] = [];
    for (let it = 0; it < 300; it++) {
      let inertia = 0; L = X.map((x) => { let m = 0, dm = Infinity; C.forEach((c, j) => { const d = d2(x, c); if (d < dm) { dm = d; m = j; } }); inertia += dm; return m; }); history.push(inertia);
      C = C.map((c, j) => { const M = X.filter((_, i) => L[i] === j); return M.length ? T(M).map(mean) : c; }); if (prev - inertia <= 1e-12 * inertia) break; prev = inertia;
    }
    const inertia = sum(X.map((x, i) => d2(x, C[L[i]]))); if (!best || inertia < best.inertia) best = { centres: C, labels: L, inertia, history };
  }
  return best!;
}
export function silhouette(X: Mat, L: number[]) {
  const K = [...new Set(L)]; if (K.length < 2) return NaN; const dist = (a: number[], b: number[]) => Math.sqrt(sum(a.map((v, i) => (v - b[i]) ** 2)));
  return mean(X.map((x, i) => { const own = X.filter((_, j) => j !== i && L[j] === L[i]); if (!own.length) return 0; const a = mean(own.map((q) => dist(x, q))), b = Math.min(...K.filter((k) => k !== L[i]).map((k) => mean(X.filter((_, j) => L[j] === k).map((q) => dist(x, q))))); return (b - a) / Math.max(a, b); }));
}
export function pca(X: Mat, standardise = false) {
  const C = T(X), m = C.map(mean), s = C.map((c) => (standardise ? Math.sqrt(variance(c)) || 1 : 1)), Z = X.map((r) => r.map((v, j) => (v - m[j]) / s[j])), ZT = T(Z), S = ZT.map((a) => ZT.map((b) => covariance(a, b))), e = eigSym(S), tot = sum(e.values);
  return { mean: m, scale: s, values: e.values, ratio: e.values.map((v) => v / tot), components: T(e.vectors), scores: mul(Z, e.vectors) };
}
/** Rise in error when one column is shuffled, averaged over repeats. */
export function permutationImportance(predict: (X: Mat) => number[], X: Mat, y: number[], loss: (y: number[], h: number[]) => number, seed = 1, repeats = 10) {
  const base = loss(y, predict(X)), rng = new Rng(seed); return X[0].map((_, j) => { const d = Array.from({ length: repeats }, () => { const pm = rng.permutation(X.length); return loss(y, predict(X.map((r, i) => r.map((v, q) => (q === j ? X[pm[i]][j] : v))))) - base; }); return { mean: mean(d), sd: Math.sqrt(variance(d)) }; });
}
