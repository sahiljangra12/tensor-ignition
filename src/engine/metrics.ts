/** Evaluation metrics. */
import { mean, need, sum } from './stats.ts';
export function confusion(y: number[], yhat: number[], k = Math.max(...y, ...yhat) + 1) { const M = Array.from({ length: k }, () => new Array(k).fill(0) as number[]); y.forEach((t, i) => M[t][yhat[i]]++); return M; }
export const accuracy = (y: number[], h: number[]) => y.filter((t, i) => t === h[i]).length / y.length;
/** Precision, recall and F1 for class 1. Undefined ratios are NaN, never silently 0. */
export function binary(y: number[], h: number[]) {
  const [[tn, fp], [fn, tp]] = confusion(y, h, 2), precision = tp + fp ? tp / (tp + fp) : NaN, recall = tp + fn ? tp / (tp + fn) : NaN, specificity = tn + fp ? tn / (tn + fp) : NaN;
  const f1 = 2 * tp + fp + fn ? (2 * tp) / (2 * tp + fp + fn) : NaN; return { tn, fp, fn, tp, accuracy: (tp + tn) / y.length, precision, recall, specificity, f1, balanced: (recall + specificity) / 2 };
}
/** Area under the ROC curve from ranks, with ties shared. */
export function auc(y: number[], s: number[]) {
  const o = s.map((v, i) => [v, y[i]]).sort((a, b) => a[0] - b[0]), n1 = sum(y), n0 = y.length - n1; if (!n1 || !n0) return NaN;
  let R = 0; for (let i = 0; i < o.length;) { let j = i; while (j < o.length && o[j][0] === o[i][0]) j++; const r = (i + j + 1) / 2; for (let k = i; k < j; k++) if (o[k][1] === 1) R += r; i = j; }
  return (R - (n1 * (n1 + 1)) / 2) / (n1 * n0);
}
export function roc(y: number[], s: number[]) {
  const o = s.map((v, i) => [v, y[i]]).sort((a, b) => b[0] - a[0]), P = sum(y), N = y.length - P, pts: [number, number][] = [[0, 0]]; let tp = 0, fp = 0;
  for (let i = 0; i < o.length; i++) { if (o[i][1] === 1) tp++; else fp++; if (i === o.length - 1 || o[i + 1][0] !== o[i][0]) pts.push([fp / N, tp / P]); } return pts;
}
export const logLoss = (y: number[], p: number[]) => -mean(y.map((t, i) => { const q = Math.min(1 - 1e-15, Math.max(1e-15, p[i])); return t ? Math.log(q) : Math.log(1 - q); }));
export const brier = (y: number[], p: number[]) => mean(y.map((t, i) => (p[i] - t) ** 2));
export const rmse = (y: number[], h: number[]) => Math.sqrt(mean(y.map((t, i) => (t - h[i]) ** 2)));
export const mae = (y: number[], h: number[]) => mean(y.map((t, i) => Math.abs(t - h[i])));
export function r2(y: number[], h: number[]) { const m = mean(y), tot = sum(y.map((t) => (t - m) ** 2)); need(tot > 0, 'The outcome does not vary, so R² is undefined.'); return 1 - sum(y.map((t, i) => (t - h[i]) ** 2)) / tot; }
export function calibration(y: number[], p: number[], bins = 10) { return Array.from({ length: bins }, (_, b) => { const I = p.map((v, i) => [v, i]).filter(([v]) => Math.min(bins - 1, Math.floor(v * bins)) === b).map((x) => x[1]); return { n: I.length, predicted: I.length ? mean(I.map((i) => p[i])) : NaN, observed: I.length ? mean(I.map((i) => y[i])) : NaN }; }); }
