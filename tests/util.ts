import { expect } from 'vitest';
import { readFileSync } from 'node:fs';
export const json = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
export const text = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
/** Relative tolerance, with an absolute floor for values near zero. Set before any comparison was run. */
export function near(got: number | number[], want: number | number[], rel = 1e-9, abs = 1e-12, what = '') {
  const g = [got].flat() as number[], w = [want].flat() as number[]; expect(g.length, what).toBe(w.length);
  g.forEach((x, i) => { const e = Math.abs(x - w[i]); if (!(e <= Math.max(abs, rel * Math.abs(w[i])))) throw new Error(`${what}[${i}]: got ${x}, reference ${w[i]}, relative error ${(e / Math.abs(w[i])).toExponential(2)}`); });
}
