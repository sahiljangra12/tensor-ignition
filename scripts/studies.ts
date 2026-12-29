/** Run the simulation studies: node scripts/studies.ts [TI-2026-001 | TI-2026-002] */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Rng } from '../src/engine/rng.ts';
import { folds } from '../src/engine/data.ts';
import { logistic, logitPredict } from '../src/engine/models.ts';
import { MODELS } from '../src/engine/workbench.ts';
import { accuracy, rmse } from '../src/engine/metrics.ts';
import { mean, meanCI, sd } from '../src/engine/stats.ts';
const out = process.env.OUT ? new URL(`file://${process.env.OUT}/`) : new URL('../research/results/', import.meta.url), want = process.argv[2]; mkdirSync(out, { recursive: true });
const sumUp = (a: number[]) => { const c = meanCI(mean(a), sd(a), a.length); return { mean: mean(a), se: c.se, lo: c.lo, hi: c.hi }; };
const save = (id: string, o: object) => writeFileSync(new URL(`${id}.json`, out), JSON.stringify(o, null, 1) + '\n');
/** Indices of the k features most correlated with y, on the given rows. */
function top(C: Float64Array[], y: number[], I: number[], k: number) {
  const my = mean(I.map((i) => y[i])); return C.map((c, j) => { let s = 0, s2 = 0, sy = 0; for (const i of I) { s += c[i]; s2 += c[i] * c[i]; sy += c[i] * (y[i] - my); } return [Math.abs(sy) / Math.sqrt(s2 - (s * s) / I.length), j]; }).sort((a, b) => b[0] - a[0]).slice(0, k).map((v) => v[1]);
}
if (!want || want === 'TI-2026-001') {
  const n = 60, reps = 200, rows = [20, 100, 1000, 5000].map((p) => {
    const leaky: number[] = [], right: number[] = [];
    for (let r = 0; r < reps; r++) {
      const g = new Rng(1001 + 7919 * r + p), y = g.shuffle(Array.from({ length: n }, (_, i) => i % 2)), C = Array.from({ length: p }, () => Float64Array.from({ length: n }, () => g.normal())), all = y.map((_, i) => i), F = folds(all, 5, r + 1, (i) => y[i]), before = top(C, y, all, 20);
      const cv = (pick: (tr: number[]) => number[]) => { const h = new Array(n).fill(0); for (const f of F) { const K = pick(f.train), X = (I: number[]) => I.map((i) => K.map((j) => C[j][i])), m = logistic(X(f.train), f.train.map((i) => y[i]), 1); logitPredict(m, X(f.valid)).forEach((v, q) => (h[f.valid[q]] = v >= 0.5 ? 1 : 0)); } return accuracy(y, h); };
      leaky.push(cv(() => before)); right.push(cv((tr) => top(C, y, tr, 20)));
    }
    console.log(p, mean(leaky).toFixed(3), mean(right).toFixed(3)); return { p, leaky: sumUp(leaky), correct: sumUp(right) };
  }); save('TI-2026-001', { id: 'TI-2026-001', seed: 1001, n, reps, keep: 20, rows });
}
if (!want || want === 'TI-2026-002') {
  const truth = { linear: (x: number[]) => 10 * x[0] + 8 * x[1] + 6 * x[2] + 4 * x[3] + 2 * x[4], curved: (x: number[]) => 10 * Math.sin(Math.PI * x[0] * x[1]) + 20 * (x[2] - 0.5) ** 2 + 10 * x[3] + 5 * x[4] }, reps = 20, rows: object[] = [];
  for (const [name, f] of Object.entries(truth)) for (const n of [30, 60, 125, 250, 500, 1000]) {
    const S: Record<string, number[]> = { linear: [], knn: [], forest: [], neural: [] };
    for (let r = 0; r < reps; r++) { const g = new Rng(2001 + 104729 * r + n + (name === 'curved' ? 1 : 0)), make = (m: number) => { const X = Array.from({ length: m }, () => Array.from({ length: 10 }, () => g.next())); return { X, y: X.map((x) => f(x) + g.normal(0, 2)) }; }, tr = make(n), te = make(1000), mu = tr.X[0].map((_, j) => mean(tr.X.map((x) => x[j]))), s = tr.X[0].map((_, j) => sd(tr.X.map((x) => x[j]))), Z = (X: number[][]) => X.map((x) => x.map((v, j) => (v - mu[j]) / s[j])), A = Z(tr.X), B = Z(te.X); for (const id in S) S[id].push(rmse(te.y, MODELS[id].fit(A, tr.y, 'reg', r + 1).predict(B))); }
    const row = { truth: name, n, ...Object.fromEntries(Object.entries(S).map(([k, v]) => [k, sumUp(v)])) }; rows.push(row); console.log(name, n, Object.entries(S).map(([k, v]) => `${k} ${mean(v).toFixed(2)}`).join('  '));
  } save('TI-2026-002', { id: 'TI-2026-002', seed: 2001, reps, noise: 2, rows });
}
