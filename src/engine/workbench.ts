/** Model comparison: a locked test set, preprocessing refitted inside every fold, selection by cross-validation only. */
import { type Cell, type Prep, type Table, applyPrep, col, fitPrep, folds, leakageCheck, split } from './data.ts';
import { forest, forestPredict, knn, lasso, linPredict, logistic, logitPredict, ridge, tree, treePredict1 } from './models.ts';
import { Net } from './nn.ts';
import { Rng } from './rng.ts';
import { accuracy, auc, binary, brier, logLoss, mae, r2, rmse } from './metrics.ts';
import { mean, need, sd } from './stats.ts';
export type Task = 'class' | 'reg';
type Fit = (X: number[][], y: number[], task: Task, seed: number) => { predict: (X: number[][]) => number[]; size?: string };
const neural = (h: number): Fit => (X, y, task, seed) => { const m = task === 'reg' ? mean(y) : 0, s = task === 'reg' ? sd(y) || 1 : 1, n = new Net({ sizes: [X[0].length, h, 1], act: 'tanh', output: task === 'class' ? 'sigmoid' : 'linear', seed, l2: 0.001, lr: 0.01, optimizer: 'adam' }), r = new Rng(seed), z = y.map((v) => (v - m) / s); for (let e = 0; e < 120; e++) n.epoch(X, z, 32, r); return { predict: (Q) => n.predict(Q).map((v) => v * s + m), size: `${n.params} weights` }; };
export const MODELS: Record<string, { label: string; note: string; tasks: Task[]; fit: Fit }> = {
  baseline: { label: 'Baseline', note: 'Always predicts the training average or class rate', tasks: ['class', 'reg'], fit: (_, y) => { const m = mean(y); return { predict: (X) => X.map(() => m), size: '1 number' }; } },
  linear: { label: 'Linear regression', note: 'Ordinary least squares (tiny ridge for stability)', tasks: ['reg'], fit: (X, y) => { const m = ridge(X, y, 1e-6); return { predict: (Q) => linPredict(m, Q), size: `${m.b.length + 1} coefficients` }; } },
  ridge: { label: 'Ridge regression', note: 'Shrinks coefficients, alpha = 10', tasks: ['reg'], fit: (X, y) => { const m = ridge(X, y, 10); return { predict: (Q) => linPredict(m, Q), size: `${m.b.length + 1} coefficients` }; } },
  lasso: { label: 'Lasso regression', note: 'Can set coefficients to zero, alpha = 5% of the outcome’s SD', tasks: ['reg'], fit: (X, y) => { const m = lasso(X, y, 0.05 * sd(y)); return { predict: (Q) => linPredict(m, Q), size: `${m.b.filter(Boolean).length} of ${m.b.length} kept` }; } },
  logistic: { label: 'Logistic regression', note: 'Penalty l2 = 1', tasks: ['class'], fit: (X, y) => { const m = logistic(X, y, 1); return { predict: (Q) => logitPredict(m, Q), size: `${m.b.length + 1} coefficients` }; } },
  knn: { label: 'Nearest neighbours', note: 'Average of the 15 closest rows', tasks: ['class', 'reg'], fit: (X, y) => ({ predict: (Q) => knn(X, y, Q, Math.min(15, X.length)), size: `${X.length} stored rows` }) },
  tree: { label: 'Decision tree', note: 'Depth 4, at least 8 rows per leaf', tasks: ['class', 'reg'], fit: (X, y, task) => { const t = tree(X, y, { task, maxDepth: 4, minLeaf: 8 }); return { predict: (Q) => Q.map((q) => treePredict1(t, q)), size: 'depth ≤ 4' }; } },
  forest: { label: 'Random forest', note: '100 trees, depth 10', tasks: ['class', 'reg'], fit: (X, y, task, seed) => { const f = forest(X, y, { task, trees: 100, maxDepth: 10, minLeaf: 3, seed }); return { predict: (Q) => forestPredict(f, Q), size: '100 trees' }; } },
  neural: { label: 'Small neural network', note: 'One hidden layer of 8, 120 epochs', tasks: ['class', 'reg'], fit: neural(8) },
};
export type Setup = { outcome: string; features: string[]; task: Task; models: string[]; seed: number; testFrac: number; k: number; timeColumn?: string; positive?: string };
export function suggestTask(t: Table, outcome: string): Task { return new Set(col(t, outcome).filter((x) => x !== null).map(String)).size === 2 ? 'class' : 'reg'; }
export type Prepared = { rows: Cell[][]; y: number[]; types: ('num' | 'cat')[]; train: number[]; test: number[]; classes: string[]; warnings: string[]; dropped: { missingOutcome: number; duplicates: number } };
export function prepare(t: Table, s: Setup): Prepared {
  need(s.features.length > 0, 'Choose at least one predictor.'); need(!s.features.includes(s.outcome), 'The outcome cannot also be a predictor: that would leak the answer.');
  const oc = col(t, s.outcome), F = s.features.map((f) => col(t, f)), warnings: string[] = [], seen = new Set<string>(), keep: number[] = []; let missingOutcome = 0, duplicates = 0;
  t.rows.forEach((r, i) => { if (oc[i] === null) { missingOutcome++; return; } const k = JSON.stringify(r); if (seen.has(k)) { duplicates++; return; } seen.add(k); keep.push(i); });
  if (missingOutcome) warnings.push(`${missingOutcome} rows have no outcome and were left out.`); if (duplicates) warnings.push(`${duplicates} exact duplicate rows were removed before splitting, so no row can sit in both training and test.`);
  const classes = [...new Set(keep.map((i) => String(oc[i])))].sort(); let y: number[];
  if (s.task === 'class') { need(classes.length === 2, `Classification here needs exactly two classes. “${s.outcome}” has ${classes.length}.`); const pos = s.positive ?? classes[1]; need(classes.includes(pos), 'The positive class is not in the data.'); if (pos !== classes[1]) classes.reverse(); y = keep.map((i) => (String(oc[i]) === pos ? 1 : 0)); }
  else { need(keep.every((i) => typeof oc[i] === 'number'), `“${s.outcome}” holds text, so it cannot be predicted as a number.`); y = keep.map((i) => oc[i] as number); need(new Set(y).size > 1, `“${s.outcome}” is constant, so there is nothing to predict.`); }
  const rows = keep.map((i) => F.map((c) => c[i])), types = F.map((c) => (c.filter((x) => typeof x === 'number').length >= 0.9 * c.filter((x) => x !== null).length ? 'num' : 'cat') as 'num' | 'cat');
  s.features.forEach((f, j) => { const v = new Set(rows.map((r) => r[j]).filter((x) => x !== null)); need(v.size > 1, `“${f}” is constant, so it cannot help. Remove it.`); if (types[j] === 'cat' && v.size > 30) warnings.push(`“${f}” has ${v.size} different text values. Only 30 are used.`); const m = rows.filter((r) => r[j] === null).length; if (m) warnings.push(`“${f}” is missing in ${m} of ${rows.length} rows. ${types[j] === 'num' ? 'Gaps are filled with the median of the training rows.' : 'A gap counts as none of the categories.'}`); });
  need(rows.length >= 40, `Only ${rows.length} usable rows. At least 40 are needed for a training, validation and test split that means anything.`); if (rows.length < 200) warnings.push(`With ${rows.length} rows, scores will move a lot from one split to another.`);
  const order = s.timeColumn ? (keep.map((i) => col(t, s.timeColumn!)[i]) as (number | string)[]) : undefined; if (order) need(order.every((v) => v !== null) && new Set(order.map((v) => typeof v)).size === 1, `“${s.timeColumn}” has gaps or mixes numbers and text, so rows cannot be put in time order.`);
  const { train, test } = split(rows.length, s.testFrac, s.seed, s.task === 'class' ? y : undefined, order);
  if (s.task === 'class') { need(new Set(train.map((i) => y[i])).size === 2 && new Set(test.map((i) => y[i])).size === 2, 'One class is missing from the training or the test part. There are too few cases of it.'); const p = mean(train.map((i) => y[i])), m = Math.min(p, 1 - p); if (m < 0.3) warnings.push(`Classes are unbalanced: always answering “${classes[p < 0.5 ? 0 : 1]}” is already ${(100 * (1 - m)).toFixed(0)}% accurate. Look at AUC, precision and recall, not accuracy.`); }
  for (const l of leakageCheck(train.map((i) => rows[i]), s.features, types, train.map((i) => y[i]), s.task)) warnings.push(`“${l.name}” alone almost determines the outcome (score ${l.score.toFixed(3)}). Check that it is known before the outcome happens, or it leaks the answer.`);
  return { rows, y, types, train, test, classes: s.task === 'class' ? classes : [], warnings, dropped: { missingOutcome, duplicates } };
}
export const primary = (task: Task) => (task === 'class' ? 'log loss' : 'RMSE');
const err = (task: Task, y: number[], h: number[]) => (task === 'class' ? logLoss(y, h) : rmse(y, h));
export type CvRow = { id: string; label: string; scores: number[]; mean: number; se: number; ms: number };
export function crossValidate(p: Prepared, s: Setup, tick?: (f: number, label: string) => void): CvRow[] {
  const F = folds(p.train, s.k, s.seed + 1, s.task === 'class' ? (i) => p.y[i] : undefined, !!s.timeColumn), M = s.models.filter((m) => MODELS[m].tasks.includes(s.task)); need(M.length > 0, 'Choose at least one model that suits this task.'); let done = 0;
  // Preprocessing is learned again from each fold's own training rows.
  const D = F.map((f) => { const tr = f.train.map((i) => p.rows[i]), pr = fitPrep(tr, s.features, p.types); return { X: applyPrep(pr, tr), y: f.train.map((i) => p.y[i]), V: applyPrep(pr, f.valid.map((i) => p.rows[i])), v: f.valid.map((i) => p.y[i]) }; });
  return M.map((id) => { const t0 = performance.now(), scores = D.map((d) => { const m = MODELS[id].fit(d.X, d.y, s.task, s.seed), e = err(s.task, d.v, m.predict(d.V)); tick?.(++done / (M.length * D.length), MODELS[id].label); return e; }); return { id, label: MODELS[id].label, scores, mean: mean(scores), se: sd(scores) / Math.sqrt(scores.length), ms: performance.now() - t0 }; }).sort((a, b) => a.mean - b.mean);
}
export function finalTest(p: Prepared, s: Setup, id: string) {
  const tr = p.train.map((i) => p.rows[i]), prep: Prep = fitPrep(tr, s.features, p.types), X = applyPrep(prep, tr), y = p.train.map((i) => p.y[i]), Q = applyPrep(prep, p.test.map((i) => p.rows[i])), q = p.test.map((i) => p.y[i]), m = MODELS[id].fit(X, y, s.task, s.seed), h = m.predict(Q), hard = h.map((v) => (v >= 0.5 ? 1 : 0));
  const metrics: Record<string, number> = s.task === 'class' ? { 'Log loss': logLoss(q, h), AUC: auc(q, h), Accuracy: accuracy(q, hard), 'Balanced accuracy': binary(q, hard).balanced, Precision: binary(q, hard).precision, Recall: binary(q, hard).recall, F1: binary(q, hard).f1, 'Brier score': brier(q, h) } : { RMSE: rmse(q, h), MAE: mae(q, h), 'R²': r2(q, h) };
  // Uncertainty of the main metric from resampling the test rows (model held fixed).
  const r = new Rng(s.seed + 7), B = Array.from({ length: 1000 }, () => { const I = q.map(() => r.int(q.length)); return err(s.task, I.map((i) => q[i]), I.map((i) => h[i])); }).sort((a, b) => a - b);
  return { id, label: MODELS[id].label, metrics, ci: [B[24], B[974]] as [number, number], y: q, pred: h, confusion: s.task === 'class' ? binary(q, hard) : null, prep, size: m.size, nTrain: y.length, nTest: q.length };
}
