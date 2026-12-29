/** Special functions and probability distributions. Checked against SciPy and R in tests/reference.test.ts. */
const LG = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];

export function lgamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
  x -= 1;
  let a = LG[0];
  const t = x + 7.5;
  for (let i = 1; i < 9; i++) a += LG[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}
const lbeta = (a: number, b: number) => lgamma(a) + lgamma(b) - lgamma(a + b);

/** Regularised incomplete beta I_x(a, b), by Lentz's continued fraction. */
export function betai(a: number, b: number, x: number): number {
  if (!(a > 0 && b > 0)) return NaN;
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(a * Math.log(x) + b * Math.log1p(-x) - lbeta(a, b));
  return x < (a + 1) / (a + b + 2) ? (front * betacf(a, b, x)) / a : 1 - (front * betacf(b, a, 1 - x)) / b;
}
function betacf(a: number, b: number, x: number): number {
  const tiny = 1e-300;
  let c = 1, d = 1 - ((a + b) * x) / (a + 1);
  if (Math.abs(d) < tiny) d = tiny;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 2000; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((a + m2 - 1) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < tiny) d = tiny; c = 1 + aa / c; if (Math.abs(c) < tiny) c = tiny; d = 1 / d; h *= d * c;
    aa = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + m2 + 1));
    d = 1 + aa * d; if (Math.abs(d) < tiny) d = tiny; c = 1 + aa / c; if (Math.abs(c) < tiny) c = tiny; d = 1 / d;
    const del = d * c; h *= del;
    if (Math.abs(del - 1) < 1e-16) break;
  }
  return h;
}
/** Regularised lower (p) and upper (q) incomplete gamma. */
export function gammaPQ(a: number, x: number): [number, number] {
  if (!(a > 0) || x < 0) return [NaN, NaN];
  if (x === 0) return [0, 1];
  const g = Math.exp(-x + a * Math.log(x) - lgamma(a));
  if (x < a + 1) {
    let sum = 1 / a, del = sum, ap = a;
    for (let n = 0; n < 5000; n++) { ap++; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-17) break; }
    return [sum * g, 1 - sum * g];
  }
  const tiny = 1e-300;
  let b = x + 1 - a, c = 1 / tiny, d = 1 / b, h = d;
  for (let i = 1; i < 5000; i++) {
    const an = -i * (i - a); b += 2;
    d = an * d + b; if (Math.abs(d) < tiny) d = tiny; c = b + an / c; if (Math.abs(c) < tiny) c = tiny; d = 1 / d;
    const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-16) break;
  }
  return [1 - g * h, g * h];
}

export const normPdf = (z: number) => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
/** Upper tail P(Z > z), accurate far into the tail. */
export function normSf(z: number): number {
  const [p, q] = gammaPQ(0.5, (z * z) / 2);
  return z >= 0 ? q / 2 : 0.5 + p / 2;
}
export const normCdf = (z: number) => normSf(-z);
export const tPdf = (t: number, v: number) => Math.exp(lgamma((v + 1) / 2) - lgamma(v / 2)) / Math.sqrt(v * Math.PI) * Math.pow(1 + (t * t) / v, -(v + 1) / 2);
export function tSf(t: number, v: number): number {
  const p = 0.5 * betai(v / 2, 0.5, v / (v + t * t));
  return t >= 0 ? p : 1 - p;
}
export const tCdf = (t: number, v: number) => tSf(-t, v);
/** Two-sided p-value for a t statistic. */
export const tP2 = (t: number, v: number) => betai(v / 2, 0.5, v / (v + t * t));
export const fSf = (f: number, a: number, b: number) => (f <= 0 ? 1 : betai(b / 2, a / 2, b / (b + a * f)));
export const chi2Sf = (x: number, v: number) => (x <= 0 ? 1 : gammaPQ(v / 2, x / 2)[1]);
export const chi2Pdf = (x: number, v: number) => (x <= 0 ? 0 : Math.exp((v / 2 - 1) * Math.log(x) - x / 2 - (v / 2) * Math.LN2 - lgamma(v / 2)));
export const betaPdf = (x: number, a: number, b: number) => (x <= 0 || x >= 1 ? 0 : Math.exp((a - 1) * Math.log(x) + (b - 1) * Math.log1p(-x) - lbeta(a, b)));

function invert(cdf: (x: number) => number, p: number, lo: number, hi: number): number {
  for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (m === lo || m === hi) break; if (cdf(m) < p) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
export function normQ(p: number): number {
  if (!(p > 0 && p < 1)) return p === 0 ? -Infinity : p === 1 ? Infinity : NaN;
  if (p > 0.5) return -normQ(1 - p);
  return invert(normCdf, p, -40, 0);
}
export function tQ(p: number, v: number): number {
  if (!(p > 0 && p < 1)) return NaN;
  if (p === 0.5) return 0;
  if (p < 0.5) return -tQ(1 - p, v);
  let hi = 2; while (tSf(hi, v) > 1 - p && hi < 1e300) hi *= 2;
  return invert((x) => -tSf(x, v), p - 1, 0, hi);
}
export const betaQ = (p: number, a: number, b: number) => invert((x) => betai(a, b, x), p, 0, 1);
export function chi2Q(p: number, v: number): number {
  let hi = Math.max(4, v * 2); while (chi2Sf(hi, v) > 1 - p) hi *= 2;
  return invert((x) => -chi2Sf(x, v), p - 1, 0, hi);
}
export const binomPmf = (k: number, n: number, p: number) => {
  if (k < 0 || k > n || !Number.isInteger(k)) return 0;
  if (p === 0) return k === 0 ? 1 : 0;
  if (p === 1) return k === n ? 1 : 0;
  return Math.exp(lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1) + k * Math.log(p) + (n - k) * Math.log1p(-p));
};
/** P(X <= k). */
export const binomCdf = (k: number, n: number, p: number) => (k < 0 ? 0 : k >= n ? 1 : betai(n - Math.floor(k), Math.floor(k) + 1, 1 - p));
export const poisPmf = (k: number, l: number) => (k < 0 || !Number.isInteger(k) ? 0 : l === 0 ? (k === 0 ? 1 : 0) : Math.exp(-l + k * Math.log(l) - lgamma(k + 1)));
export const poisCdf = (k: number, l: number) => (k < 0 ? 0 : gammaPQ(Math.floor(k) + 1, l)[1]);
