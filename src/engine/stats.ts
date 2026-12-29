/** Descriptive statistics, intervals and tests. */
import { binomPmf, chi2Sf, fSf, normQ, normSf, tP2, tQ } from './special.ts';
import { Rng } from './rng.ts';

export const sum = (a: number[]) => { let s = 0, c = 0; for (const x of a) { const y = x - c, t = s + y; c = t - s - y; s = t; } return s; };
export const mean = (a: number[]) => sum(a) / a.length;
export function variance(a: number[], ddof = 1): number { if (a.length <= ddof) return NaN; const m = mean(a); return sum(a.map((x) => (x - m) ** 2)) / (a.length - ddof); }
export const sd = (a: number[], ddof = 1) => Math.sqrt(variance(a, ddof));
/** Linear interpolation between order statistics (R type 7, NumPy default). */
export function quantile(a: number[], q: number): number {
  if (!a.length) return NaN;
  const s = Float64Array.from(a).sort(), h = (s.length - 1) * q, i = Math.floor(h);
  return i + 1 < s.length ? s[i] + (h - i) * (s[i + 1] - s[i]) : s[i];
}
/** Smallest and largest value, safe for very long lists. */
export function range(a: number[]): [number, number] { let lo = Infinity, hi = -Infinity; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } return [lo, hi]; }
export const median = (a: number[]) => quantile(a, 0.5);
export function covariance(a: number[], b: number[]) { need(a.length === b.length, 'The two lists need the same length.'); const x = mean(a), y = mean(b); return sum(a.map((v, i) => (v - x) * (b[i] - y))) / (a.length - 1); }
export function skewness(a: number[]) { const m = mean(a), n = a.length, s2 = variance(a, 0); return sum(a.map((x) => (x - m) ** 3)) / n / s2 ** 1.5; }

export class InputError extends Error {}
export function need(ok: boolean, msg: string): asserts ok { if (!ok) throw new InputError(msg); }

export function describe(a: number[]) {
  return { n: a.length, mean: mean(a), sd: sd(a), min: a.length ? quantile(a, 0) : NaN, q1: quantile(a, 0.25), median: median(a), q3: quantile(a, 0.75), max: a.length ? quantile(a, 1) : NaN };
}
export function meanCI(m: number, s: number, n: number, level = 0.95) {
  need(n >= 2, 'An interval for a mean needs at least 2 observations.'); need(s >= 0, 'A standard deviation cannot be negative.'); need(level > 0 && level < 1, 'The confidence level must be between 0 and 1.');
  const se = s / Math.sqrt(n), crit = tQ(1 - (1 - level) / 2, n - 1);
  return { se, df: n - 1, crit, margin: crit * se, lo: m - crit * se, hi: m + crit * se };
}
/** Wilson score interval for a proportion. */
export function wilson(k: number, n: number, level = 0.95) {
  need(Number.isInteger(k) && Number.isInteger(n) && n > 0 && k >= 0 && k <= n, 'Enter whole numbers with 0 ≤ successes ≤ trials.');
  const z = normQ(1 - (1 - level) / 2), p = k / n, d = 1 + (z * z) / n, c = (p + (z * z) / (2 * n)) / d, h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return { p, z, centre: c, lo: k === 0 ? 0 : c - h, hi: k === n ? 1 : c + h };
}
export function tTest1(a: number[], mu0 = 0) {
  need(a.length >= 2, 'A t-test needs at least 2 observations.'); const s = sd(a); need(s > 0, 'All values are the same, so the t statistic is undefined.');
  const se = s / Math.sqrt(a.length), t = (mean(a) - mu0) / se, df = a.length - 1; return { mean: mean(a), sd: s, se, t, df, p: tP2(t, df) };
}
/** Two-sample t-test. Welch by default: it does not assume equal variances. */
export function tTest2(a: number[], b: number[], equalVar = false) {
  need(a.length >= 2 && b.length >= 2, 'Each group needs at least 2 observations.');
  const va = variance(a), vb = variance(b), na = a.length, nb = b.length; need(va + vb > 0, 'Neither group varies, so the t statistic is undefined.');
  const diff = mean(a) - mean(b); let se: number, df: number;
  if (equalVar) { df = na + nb - 2; se = Math.sqrt((((na - 1) * va + (nb - 1) * vb) / df) * (1 / na + 1 / nb)); }
  else { const x = va / na, y = vb / nb; se = Math.sqrt(x + y); df = (x + y) ** 2 / (x * x / (na - 1) + y * y / (nb - 1)); }
  const t = diff / se, c = tQ(0.975, df), pooled = Math.sqrt(((na - 1) * va + (nb - 1) * vb) / (na + nb - 2));
  return { diff, se, t, df, p: tP2(t, df), lo: diff - c * se, hi: diff + c * se, d: diff / pooled };
}
export function correlation(a: number[], b: number[]) {
  need(a.length === b.length, 'The two lists need the same length.'); need(a.length >= 3, 'A correlation needs at least 3 pairs.');
  const sa = sd(a), sb = sd(b); need(sa > 0 && sb > 0, 'One of the variables is constant, so the correlation is undefined.');
  const n = a.length, r = Math.max(-1, Math.min(1, covariance(a, b) / (sa * sb))), t = Math.abs(r) === 1 ? Infinity : r * Math.sqrt((n - 2) / (1 - r * r));
  return { r, n, t, p: Math.abs(r) === 1 ? 0 : tP2(t, n - 2) };
}
export function chi2Test(table: number[][]) {
  need(table.length >= 2 && table[0].length >= 2 && table.every((r) => r.length === table[0].length), 'Enter a table with at least 2 rows and 2 columns, all the same length.');
  need(table.flat().every((x) => x >= 0 && Number.isInteger(x)), 'A chi-square test needs counts: whole numbers, not percentages.');
  const R = table.map(sum), C = table[0].map((_, j) => sum(table.map((r) => r[j]))), N = sum(R); need(R.every((x) => x > 0) && C.every((x) => x > 0), 'A row or column adds up to zero. Remove it first.');
  const E = R.map((r) => C.map((c) => (r * c) / N)), chi2 = sum(table.flatMap((r, i) => r.map((o, j) => (o - E[i][j]) ** 2 / E[i][j]))), df = (R.length - 1) * (C.length - 1);
  return { chi2, df, p: chi2Sf(chi2, df), expected: E, minExpected: Math.min(...E.flat()), v: Math.sqrt(chi2 / (N * Math.min(R.length - 1, C.length - 1))) };
}
export function anova(groups: number[][]) {
  need(groups.length >= 2 && groups.every((g) => g.length >= 2), 'ANOVA needs at least 2 groups with 2 or more values each.');
  const all = groups.flat(), g = mean(all), ssb = sum(groups.map((x) => x.length * (mean(x) - g) ** 2)), ssw = sum(groups.map((x) => variance(x) * (x.length - 1))), d1 = groups.length - 1, d2 = all.length - groups.length;
  need(ssw > 0, 'No group varies, so the F statistic is undefined.'); const F = ssb / d1 / (ssw / d2); return { F, df1: d1, df2: d2, p: fSf(F, d1, d2), eta2: ssb / (ssb + ssw) };
}
/** Exact two-sided binomial test, summing outcomes no more likely than the one observed (as R does). */
export function binomTest(k: number, n: number, p0: number) {
  need(Number.isInteger(k) && Number.isInteger(n) && k >= 0 && k <= n && n > 0, 'Enter whole numbers with 0 ≤ successes ≤ trials.'); need(p0 > 0 && p0 < 1, 'The null proportion must be between 0 and 1.');
  const d = binomPmf(k, n, p0); let p = 0; for (let i = 0; i <= n; i++) { const q = binomPmf(i, n, p0); if (q <= d * (1 + 1e-7)) p += q; } return { p: Math.min(1, p) };
}
export function propTest(k1: number, n1: number, k2: number, n2: number) {
  need([k1, n1, k2, n2].every(Number.isInteger) && k1 >= 0 && k2 >= 0 && k1 <= n1 && k2 <= n2 && n1 > 0 && n2 > 0, 'Enter whole numbers with 0 ≤ successes ≤ trials in each group.');
  const p1 = k1 / n1, p2 = k2 / n2, p = (k1 + k2) / (n1 + n2); need(p > 0 && p < 1, 'Every outcome is the same in both groups, so the test is undefined.');
  const z = (p1 - p2) / Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2)), se = Math.sqrt((p1 * (1 - p1)) / n1 + (p2 * (1 - p2)) / n2), c = normQ(0.975);
  return { p1, p2, diff: p1 - p2, z, p: 2 * normSf(Math.abs(z)), lo: p1 - p2 - c * se, hi: p1 - p2 + c * se };
}
export function bootstrap(a: number[], stat: (x: number[]) => number, B: number, seed: number, level = 0.95) {
  need(a.length >= 2, 'A bootstrap needs at least 2 observations.');
  const r = new Rng(seed), out = Array.from({ length: B }, () => stat(a.map(() => a[r.int(a.length)])));
  return { estimate: stat(a), se: sd(out), lo: quantile(out, (1 - level) / 2), hi: quantile(out, 1 - (1 - level) / 2), draws: out };
}
export function bayes(prior: number, sens: number, spec: number) {
  need([prior, sens, spec].every((x) => x >= 0 && x <= 1), 'Each probability must be between 0 and 1.');
  const tp = prior * sens, fp = (1 - prior) * (1 - spec), fn = prior * (1 - sens), tn = (1 - prior) * spec; need(tp + fp > 0, 'A positive result is impossible with these inputs.');
  return { tp, fp, fn, tn, positive: tp + fp, posterior: tp / (tp + fp), npv: tn + fn > 0 ? tn / (tn + fn) : NaN };
}
/** McNemar's exact test for two systems scored on the same items. */
export function mcnemar(aOnly: number, bOnly: number) { return aOnly + bOnly === 0 ? 1 : binomTest(Math.min(aOnly, bOnly), aOnly + bOnly, 0.5).p; }
/** Holm step-down adjusted p-values. */
export function holm(p: number[]) { const o = p.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]), out = new Array(p.length); let m = 0; o.forEach(([v, i], k) => { m = Math.max(m, Math.min(1, v * (p.length - k))); out[i] = m; }); return out as number[]; }
