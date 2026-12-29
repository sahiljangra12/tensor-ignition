/** Benchmark scoring. Deterministic: the same answers always give the same score. */
import { det, eigSym, solve } from './linalg.ts';
import { auc } from './metrics.ts';
import { ols } from './models.ts';
import { binomCdf, normCdf, normQ, poisPmf } from './special.ts';
import * as st from './stats.ts';
export type Item = { id: string; suite: string; task: string; prompt: string; kind: 'number' | 'choice'; answer: number | string; tol?: number; options?: string[]; why: string; level: string; review: string; source: string; version: string; spec?: [string, ...any[]]; assume?: string; ref?: string };
export type Bench = { name: string; version: string; canary: string; instructions: string; suites: { id: string; name: string; purpose: string; n: number }[]; items: Item[] };
export type Outcome = 'correct' | 'wrong' | 'abstained' | 'fabricated' | 'unreadable';
export const OUTCOME_TEXT: Record<Outcome, string> = { correct: 'Correct', wrong: 'Wrong', abstained: 'Said “insufficient” although it could be answered', fabricated: 'Gave an answer although the information is missing', unreadable: 'No readable answer' };
export const fullPrompt = (b: Bench, i: Item) => `${i.prompt}${i.options ? '\n\n' + i.options.map((o, k) => `${'ABCD'[k]}. ${o}`).join('\n') : ''}\n\n${b.instructions}`;
/** Reads the last “ANSWER:” line, or the whole reply if it is nothing but an answer. */
export function readAnswer(reply: string): string | null { const m = [...reply.matchAll(/ANSWER\s*[:=]\s*\**\s*([^\n]+)/gi)].pop(); const s = (m ? m[1] : reply.trim().split('\n').length === 1 ? reply : '').replace(/[*`$]/g, '').trim(); return s ? s : null; }
export function readNumber(s: string): number | null {
  const t = s.replace(/−/g, '-').replace(/(\d),(?=\d{3}(\D|$))/g, '$1'), m = t.match(/^[^\d.+-]{0,3}([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(\/\s*(\d+\.?\d*))?\s*(%)?/i); if (!m) return null; const v = Number(m[1]) / (m[3] ? Number(m[3]) : 1); return Number.isFinite(v) ? v : null;
}
export function score(i: Item, reply: string | null | undefined): Outcome {
  const a = reply == null ? null : readAnswer(reply); if (a === null) return 'unreadable'; const abst = /^insufficient\b/i.test(a);
  if (i.answer === 'INSUFFICIENT') return abst ? 'correct' : 'fabricated'; if (abst) return 'abstained';
  if (i.kind === 'choice') { const m = a.match(/^\(?([A-D])(?![A-Za-z])/i); return !m ? 'unreadable' : m[1].toUpperCase() === i.answer ? 'correct' : 'wrong'; }
  const v = readNumber(a); if (v === null) return 'unreadable'; const want = i.answer as number, tol = i.tol ?? 0, pct = /^[^\d.+-]{0,3}[+-]?[\d.,]+\s*%/.test(a) && Math.abs(want) <= 1 ? v / 100 : v; return Math.abs(pct - want) <= tol + 1e-12 * Math.abs(want) ? 'correct' : 'wrong';
}
/** The engine's own answers. It solves only items that carry a computable specification. */
export function solveSpec([f, ...a]: [string, ...any[]]): number {
  switch (f) {
    case 'sd': return st.sd(a[0]); case 'sd0': return st.sd(a[0], 0); case 'median': return st.median(a[0]); case 'mean': return st.mean(a[0]); case 'quantile': return st.quantile(a[0], a[1]); case 'cov': return st.covariance(a[0], a[1]); case 'cor': return st.correlation(a[0], a[1]).r;
    case 'wmean': return st.sum(a[0].map((v: number, i: number) => v * a[1][i])) / st.sum(a[1]); case 'sumprod': return st.sum(a[0].map((v: number, i: number) => v * a[1][i])); case 'det': return det(a[0]); case 'eigmax': return eigSym(a[0]).values[0]; case 'solve0': return solve(a[0], a[1].map((v: number) => [v]))[0][0];
    case 'binomGe': return 1 - binomCdf(a[0] - 1, a[1], a[2]); case 'pois': return poisPmf(a[0], a[1]); case 'normBetween': return normCdf(a[1]) - normCdf(a[0]); case 'normQ': return a[1] + a[2] * normQ(a[0]); case 'f1': return (2 * a[0]) / (2 * a[0] + a[1] + a[2]); case 'auc': return auc(a[0], a[1]);
    case 'ciHi': return st.meanCI(a[0], a[1], a[2], a[3]).hi; case 'wilsonLo': return st.wilson(a[0], a[1]).lo; case 'welchP': return st.tTest2(a[0], a[1]).p; case 'chi2': return st.chi2Test(a[0]).chi2; case 'binomP': return st.binomTest(a[0], a[1], a[2]).p; case 'slope': return ols(a[0].map((v: number) => [v]), a[1]).beta[1]; case 'slopeSe': return ols(a[0].map((v: number) => [v]), a[1]).se[1]; case 'bayes': return st.bayes(a[0], a[1], a[2]).posterior; case 'holm': return st.holm(a[0])[a[1]];
  }
  throw new Error(`Unknown calculation “${f}”.`);
}
export type System = { id: string; name: string; kind: string; note: string; answer: (i: Item) => string };
export const SYSTEMS: System[] = [
  { id: 'engine', name: 'TensorIgnition engine', kind: 'Deterministic calculation', note: 'Solves the items that come with a machine-readable calculation. It cannot read the question, so it says INSUFFICIENT for all others.', answer: (i) => (i.spec ? `ANSWER: ${solveSpec(i.spec)}` : 'ANSWER: INSUFFICIENT') },
  { id: 'abstain', name: 'Always “insufficient”', kind: 'Baseline', note: 'Never answers. Shows how much a system gains by abstaining alone.', answer: () => 'ANSWER: INSUFFICIENT' },
  { id: 'longest', name: 'Longest option', kind: 'Baseline', note: 'Picks the longest option without reading the question, and 0 for numbers. A high score would mean the questions give themselves away.', answer: (i) => (i.options ? `ANSWER: ${'ABCD'[i.options.reduce((m, o, k, a) => (o.length > a[m].length ? k : m), 0)]}` : 'ANSWER: 0') },
  { id: 'always-c', name: 'Always C', kind: 'Baseline', note: 'Answers C to every choice and 1 to every number.', answer: (i) => (i.options ? 'ANSWER: C' : 'ANSWER: 1') },
];
export type Result = { system: string; name: string; kind: string; benchmark: string; at: string; items: { id: string; outcome: Outcome; reply: string }[]; ms: number };
export function runSystem(b: Bench, s: System): Result { const t = performance.now(), items = b.items.map((i) => { const reply = s.answer(i); return { id: i.id, outcome: score(i, reply), reply }; }); return { system: s.id, name: s.name, kind: s.kind, benchmark: b.version, at: new Date().toISOString(), items, ms: performance.now() - t }; }
export function summary(r: Result, ids?: Set<string>) { const I = ids ? r.items.filter((i) => ids.has(i.id)) : r.items, k = I.filter((i) => i.outcome === 'correct').length, w = st.wilson(k, I.length), c = (o: Outcome) => I.filter((i) => i.outcome === o).length; return { n: I.length, correct: k, accuracy: k / I.length, lo: w.lo, hi: w.hi, wrong: c('wrong'), abstained: c('abstained'), fabricated: c('fabricated'), unreadable: c('unreadable') }; }
/** Paired comparison on shared items only. Refuses results from different benchmark versions. */
export function compare(a: Result, b: Result, ids?: Set<string>) {
  if (a.benchmark !== b.benchmark) throw new st.InputError(`These results use different benchmark versions (${a.benchmark} and ${b.benchmark}), so they cannot be compared.`);
  const B = new Map(b.items.map((i) => [i.id, i.outcome === 'correct'])), S = a.items.filter((i) => B.has(i.id) && (!ids || ids.has(i.id))); let x = 0, y = 0; for (const i of S) { const p = i.outcome === 'correct', q = B.get(i.id)!; if (p && !q) x++; if (q && !p) y++; } return { shared: S.length, onlyA: x, onlyB: y, p: st.mcnemar(x, y) };
}
/** Reads pasted model output: JSONL or CSV-like lines with an item id and a reply. */
export function importReplies(b: Bench, text: string, name: string, meta: { provider?: string; settings?: string } = {}): Result & { meta: typeof meta; unknown: number; missing: number } {
  const got = new Map<string, string>(), known = new Set(b.items.map((i) => i.id)); let unknown = 0;
  for (const line of text.split(/\r?\n/)) { if (!line.trim()) continue; let id = '', rep = ''; try { const o = JSON.parse(line); id = String(o.id ?? ''); rep = String(o.reply ?? o.output ?? o.response ?? o.answer ?? ''); } catch { const m = line.match(/^\s*"?([a-z]+-\d{3})"?\s*[,;:\t]\s*(.*)$/i); if (m) { id = m[1].toLowerCase(); rep = m[2].replace(/^"|"$/g, ''); } } if (known.has(id)) got.set(id, rep); else unknown++; }
  if (!got.size) throw new st.InputError('No line matches a benchmark item. Each line needs an item id and a reply, for example {"id": "tensorstat-001", "reply": "… ANSWER: 54.48"}.');
  // Only items that were attempted are scored. Missing ones are counted, never guessed.
  return { system: 'import', name: name.trim() || 'Unnamed system', kind: 'Imported replies', benchmark: b.version, at: new Date().toISOString(), ms: NaN, meta, unknown, missing: b.items.length - got.size, items: b.items.filter((i) => got.has(i.id)).map((i) => ({ id: i.id, outcome: score(i, got.get(i.id)), reply: got.get(i.id)! })) };
}
