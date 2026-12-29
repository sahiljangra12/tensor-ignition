/** Study TI-2026-003: how long common analyses take on this device, by number of rows. */
import { parseDelimited, profile, toCsv, type Table } from '../engine/data.ts';
import { forest, kmeans, ols } from '../engine/models.ts';
import { Rng } from '../engine/rng.ts';
import { median } from '../engine/stats.ts';
const make = (n: number): Table => { const r = new Rng(3001); return { name: 't', columns: ['a', 'b', 'c', 'd', 'e', 'y'], rows: Array.from({ length: n }, () => { const x = Array.from({ length: 5 }, () => +r.normal().toFixed(4)); return [...x, +(2 * x[0] - x[1] + r.normal()).toFixed(4)]; }) }; };
onmessage = ({ data: m }: MessageEvent) => {
  const S: number[] = m.sizes, total = S.length * 5; let k = 0;
  for (const n of S) { const t = make(n), csv = toCsv(t.columns, t.rows), X = t.rows.map((r) => r.slice(0, 5) as number[]), y = t.rows.map((r) => r[5] as number);
    const jobs: [string, number, () => unknown][] = [['Read a CSV file', Infinity, () => parseDelimited(csv)], ['Describe every column', Infinity, () => profile(t)], ['Linear regression', Infinity, () => ols(X, y)], ['Clustering (3 groups)', 1e5, () => kmeans(X, 3, 1, 1)], ['Random forest (20 trees)', 1e4, () => forest(X, y, { task: 'reg', trees: 20, maxDepth: 8, minLeaf: 5, seed: 1 })]];
    for (const [job, max, f] of jobs) { if (n <= max) { const T: number[] = []; for (let r = 0; r < (n >= 1e5 ? 3 : 5); r++) { const s = performance.now(); f(); T.push(performance.now() - s); } postMessage({ type: 'row', job, n, ms: median(T), lo: Math.min(...T), hi: Math.max(...T), runs: T.length, mb: csv.length / 1e6 }); } postMessage({ type: 'progress', f: ++k / total }); } }
  postMessage({ type: 'done', cores: navigator.hardwareConcurrency, agent: navigator.userAgent });
};
