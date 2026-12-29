/** A small fully connected network with exact backpropagation. Educational: it is not a foundation model. */
import { Rng } from './rng.ts';
import { sigmoid } from './models.ts';
export type Act = 'relu' | 'tanh' | 'sigmoid' | 'linear';
export type NetConfig = { sizes: number[]; act: Act; output: 'sigmoid' | 'linear'; seed: number; l2: number; lr: number; optimizer: 'sgd' | 'adam' };
const A: Record<Act, [(z: number) => number, (z: number, a: number) => number]> = {
  relu: [(z) => (z > 0 ? z : 0), (z) => (z > 0 ? 1 : 0)], tanh: [Math.tanh, (_, a) => 1 - a * a], sigmoid: [sigmoid, (_, a) => a * (1 - a)], linear: [(z) => z, () => 1],
};
export class Net {
  W: Float64Array[] = []; B: Float64Array[] = []; step = 0; c: NetConfig;
  private m: Float64Array[]; private v: Float64Array[];
  constructor(c: NetConfig) {
    this.c = c; const r = new Rng(c.seed);
    for (let l = 1; l < c.sizes.length; l++) { const a = c.sizes[l - 1], b = c.sizes[l], g = Math.sqrt((c.act === 'relu' ? 2 : 1) / a); this.W.push(Float64Array.from({ length: a * b }, () => r.normal(0, g))); this.B.push(new Float64Array(b)); }
    const all = [...this.W, ...this.B]; this.m = all.map((w) => new Float64Array(w.length)); this.v = all.map((w) => new Float64Array(w.length));
  }
  get params() { return [...this.W, ...this.B].reduce((s, w) => s + w.length, 0); }
  forward(x: ArrayLike<number>) {
    const zs: Float64Array[] = [], as: ArrayLike<number>[] = [x], L = this.W.length;
    for (let l = 0; l < L; l++) { const p = as[l], n = this.B[l].length, z = new Float64Array(n), a = new Float64Array(n), w = this.W[l], f = l === L - 1 ? A[this.c.output][0] : A[this.c.act][0]; for (let j = 0; j < n; j++) { let s = this.B[l][j]; for (let i = 0; i < p.length; i++) s += w[j * p.length + i] * p[i]; z[j] = s; a[j] = f(s); } zs.push(z); as.push(a); }
    return { zs, as };
  }
  predict(X: number[][]) { return X.map((x) => this.forward(x).as[this.W.length][0]); }
  /** Mean cross-entropy (sigmoid output) or half mean squared error (linear output), plus the L2 penalty. */
  loss(X: number[][], y: number[], penalty = true) {
    let s = 0; for (let i = 0; i < X.length; i++) { const z = this.forward(X[i]).zs[this.W.length - 1][0]; s += this.c.output === 'sigmoid' ? (z > 0 ? z + Math.log1p(Math.exp(-z)) : Math.log1p(Math.exp(z))) - y[i] * z : 0.5 * (z - y[i]) ** 2; }
    s /= X.length; if (penalty && this.c.l2) for (const w of this.W) for (const v of w) s += 0.5 * this.c.l2 * v * v; return s;
  }
  gradient(X: number[][], y: number[], I = X.map((_, i) => i)) {
    const gW = this.W.map((w) => new Float64Array(w.length)), gB = this.B.map((b) => new Float64Array(b.length)), L = this.W.length;
    for (const i of I) {
      const { zs, as } = this.forward(X[i]); let d: Float64Array = Float64Array.of(as[L][0] - y[i]);
      for (let l = L - 1; l >= 0; l--) { const p = as[l], k = p.length; for (let j = 0; j < d.length; j++) { gB[l][j] += d[j]; for (let q = 0; q < k; q++) gW[l][j * k + q] += d[j] * p[q]; } if (l) { const e = new Float64Array(k), w = this.W[l], g = A[this.c.act][1]; for (let q = 0; q < k; q++) { let s = 0; for (let j = 0; j < d.length; j++) s += w[j * k + q] * d[j]; e[q] = s * g(zs[l - 1][q], p[q]); } d = e; } }
    }
    gW.forEach((g, l) => { for (let i = 0; i < g.length; i++) g[i] = g[i] / I.length + this.c.l2 * this.W[l][i]; }); gB.forEach((g) => { for (let i = 0; i < g.length; i++) g[i] /= I.length; }); return { gW, gB };
  }
  train(X: number[][], y: number[], I: number[]) {
    const { gW, gB } = this.gradient(X, y, I), P = [...this.W, ...this.B], G = [...gW, ...gB], { lr } = this.c; this.step++;
    if (this.c.optimizer === 'sgd') { P.forEach((w, k) => { for (let i = 0; i < w.length; i++) w[i] -= lr * G[k][i]; }); return; }
    const c1 = 1 - 0.9 ** this.step, c2 = 1 - 0.999 ** this.step;
    P.forEach((w, k) => { const m = this.m[k], v = this.v[k], g = G[k]; for (let i = 0; i < w.length; i++) { m[i] = 0.9 * m[i] + 0.1 * g[i]; v[i] = 0.999 * v[i] + 0.001 * g[i] * g[i]; w[i] -= (lr * (m[i] / c1)) / (Math.sqrt(v[i] / c2) + 1e-8); } });
  }
  /** One pass over the data in shuffled mini-batches. */
  epoch(X: number[][], y: number[], batch: number, rng: Rng) { const o = rng.permutation(X.length); for (let i = 0; i < o.length; i += batch) this.train(X, y, o.slice(i, i + batch)); }
}
export type ToyName = 'circles' | 'moons' | 'xor' | 'spiral' | 'blobs';
/** Labelled synthetic 2-D data. `noise` is the standard deviation added to each coordinate. */
export function toy(name: ToyName, n: number, noise: number, seed: number) {
  const r = new Rng(seed), X: number[][] = [], y: number[] = [];
  for (let i = 0; i < n; i++) {
    const c = i % 2; let a = 0, b = 0; const u = r.next();
    if (name === 'circles') { const R = c ? 0.45 : 1; a = R * Math.cos(2 * Math.PI * u); b = R * Math.sin(2 * Math.PI * u); }
    else if (name === 'moons') { const t = Math.PI * u; a = c ? 1 - Math.cos(t) : Math.cos(t); b = c ? 0.5 - Math.sin(t) : Math.sin(t); a = (a - 0.5) * 0.75; b = (b - 0.25) * 0.95; }
    else if (name === 'xor') { const q = r.next() < 0.5 ? 1 : -1, v = r.next(); a = q * (0.12 + 0.88 * u); b = (c ? -q : q) * (0.12 + 0.88 * v); }
    else if (name === 'spiral') { const t = 0.25 + 2.6 * Math.sqrt(u) * Math.PI / 1.6, R = t / 5.4; a = R * Math.cos(t + c * Math.PI); b = R * Math.sin(t + c * Math.PI); }
    else { a = c ? 0.45 : -0.45; b = c ? 0.3 : -0.3; a += r.normal(0, 0.22); b += r.normal(0, 0.22); }
    X.push([a + r.normal(0, noise), b + r.normal(0, noise)]); y.push(c);
  }
  return { X, y };
}
