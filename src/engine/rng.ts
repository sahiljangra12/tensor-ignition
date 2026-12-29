/** Seeded random numbers. The same seed gives the same sequence on every device. */
export class Rng {
  private s: number;
  private spare: number | null = null;
  constructor(seed = 1) {
    this.s = (Math.imul(seed | 0, 2654435761) ^ 0x9e3779b9) >>> 0;
    for (let i = 0; i < 4; i++) this.next();
  }
  /** Uniform on [0, 1), mulberry32. */
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(n: number): number { return Math.floor(this.next() * n); }
  uniform(a = 0, b = 1): number { return a + (b - a) * this.next(); }
  /** Box-Muller. */
  normal(mu = 0, sd = 1): number {
    if (this.spare !== null) { const z = this.spare; this.spare = null; return mu + sd * z; }
    const r = Math.sqrt(-2 * Math.log(1 - this.next())), th = 2 * Math.PI * this.next();
    this.spare = r * Math.sin(th);
    return mu + sd * r * Math.cos(th);
  }
  exponential(rate = 1): number { return -Math.log(1 - this.next()) / rate; }
  shuffle<T>(a: T[]): T[] {
    const b = a.slice();
    for (let i = b.length - 1; i > 0; i--) { const j = this.int(i + 1); [b[i], b[j]] = [b[j], b[i]]; }
    return b;
  }
  permutation(n: number): number[] { return this.shuffle(Array.from({ length: n }, (_, i) => i)); }
}
