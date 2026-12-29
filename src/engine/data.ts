/** Table parsing, profiling and leakage-safe preprocessing. Text in a table is only ever treated as text. */
import { InputError, correlation, describe, mean, median, need, sd, skewness } from './stats.ts';
import { auc } from './metrics.ts';
import { Rng } from './rng.ts';
export type Cell = string | number | null;
export type Table = { name: string; columns: string[]; rows: Cell[][] };
export const LIMITS = { bytes: 20 * 1024 * 1024, rows: 200_000, columns: 200 };
const MISSING = new Set(['', 'na', 'n/a', 'nan', 'null', 'none', '.', '..', '-', '?']);
const NUM = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;
export function toCell(s: string): Cell { const t = s.trim(); if (MISSING.has(t.toLowerCase())) return null; if (NUM.test(t) && !/^[+-]?0\d/.test(t)) return Number(t); return t; }

export function parseDelimited(text: string, name = 'table'): Table {
  text = text.replace(/^\uFEFF/, ''); const head = text.slice(0, text.search(/\r?\n|$/)); const delim = [',', '\t', ';', '|'].map((d) => [head.split(d).length, d] as const).sort((a, b) => b[0] - a[0])[0][1];
  const out: string[][] = []; let row: string[] = [], f = '', q = false, was = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"' && f === '') { q = true; was = true; } else if (c === delim) { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); if (row.length > 1 || row[0] !== '' || was) out.push(row); row = []; f = ''; was = false; } else f += c;
  }
  need(!q, 'A quoted value is never closed, so the file cannot be read reliably.'); if (f !== '' || row.length) { row.push(f); out.push(row); }
  need(out.length >= 2, 'The file needs a header row and at least one row of data.'); return finish(name, out[0], out.slice(1).map((r) => r.map(toCell)));
}
export function parseJson(text: string, name = 'table'): Table {
  let v: unknown; try { v = JSON.parse(text); } catch { throw new InputError('This is not valid JSON.'); }
  need(Array.isArray(v) && v.length > 0 && v.every((r) => r && typeof r === 'object' && !Array.isArray(r)), 'The JSON must be a list of records, such as [{"x": 1, "y": 2}].');
  const cols = [...new Set((v as object[]).flatMap((r) => Object.keys(r)))]; return finish(name, cols, (v as Record<string, unknown>[]).map((r) => cols.map((c) => { const x = Object.hasOwn(r, c) ? r[c] : null; return x === null || x === undefined ? null : typeof x === 'number' ? (Number.isFinite(x) ? x : null) : typeof x === 'object' ? JSON.stringify(x) : toCell(String(x)); })));
}
function finish(name: string, head: string[], rows: Cell[][]): Table {
  need(head.length <= LIMITS.columns, `This file has ${head.length} columns. The limit is ${LIMITS.columns}.`); need(rows.length <= LIMITS.rows, `This file has ${rows.length.toLocaleString('en')} rows. The limit is ${LIMITS.rows.toLocaleString('en')}.`);
  const bad = rows.findIndex((r) => r.length !== head.length); need(bad < 0, `Row ${bad + 2} has ${rows[bad]?.length} values, but the header has ${head.length}.`);
  const seen = new Map<string, number>(), columns = head.map((h, i) => { const b = h.trim() || `column_${i + 1}`, k = seen.get(b) ?? 0; seen.set(b, k + 1); return k ? `${b}_${k + 1}` : b; }); return { name, columns, rows };
}
export function parseFile(name: string, text: string): Table {
  const ext = name.toLowerCase().split('.').pop() ?? ''; need(['csv', 'tsv', 'txt', 'json'].includes(ext), `“.${ext}” files are not supported. Use CSV, TSV or JSON. Scripts are never run.`); need(!text.slice(0, 4000).includes('\0'), 'This looks like a binary file, not a table.'); return ext === 'json' ? parseJson(text, name) : parseDelimited(text, name);
}
export type Kind = 'numeric' | 'binary' | 'categorical' | 'text' | 'date' | 'constant' | 'empty';
export type Column = { name: string; kind: Kind; idLike: boolean; mixed: number; missing: number; unique: number; stats?: ReturnType<typeof describe> & { skew: number; outliers: number }; top?: [string, number][]; hist?: { lo: number; hi: number; counts: number[] } };
export const col = (t: Table, c: string): Cell[] => { const j = t.columns.indexOf(c); need(j >= 0, `There is no column called “${c}”.`); return t.rows.map((r) => r[j]); };
export function histogram(a: number[], bins = Math.min(30, Math.max(5, Math.ceil(Math.log2(a.length || 1) + 1) + 4))) { let lo = Infinity, hi = -Infinity; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } if (lo === hi) { lo -= 0.5; hi += 0.5; } const counts = new Array(bins).fill(0) as number[]; for (const v of a) counts[Math.min(bins - 1, Math.floor(((v - lo) / (hi - lo)) * bins))]++; return { lo, hi, counts }; }
export function profile(t: Table): Column[] {
  return t.columns.map((name, j) => {
    const v = t.rows.map((r) => r[j]).filter((x) => x !== null) as (string | number)[], nums = v.filter((x) => typeof x === 'number') as number[], cnt = new Map<string, number>(); for (const x of v) cnt.set(String(x), (cnt.get(String(x)) ?? 0) + 1);
    const unique = cnt.size, base = { name, missing: t.rows.length - v.length, unique, mixed: 0 }, numeric = nums.length >= 0.9 * v.length && nums.length > 0;
    const idLike = unique === v.length && v.length > 20 && (numeric ? nums.every((x, i) => Number.isInteger(x) && (i === 0 || x > nums[i - 1])) || /(^|_)id$/i.test(name) : true);
    const kind: Kind = !v.length ? 'empty' : unique === 1 ? 'constant' : numeric && unique > 2 ? 'numeric' : unique === 2 ? 'binary' : v.every((x) => typeof x === 'string' && /^\d{4}-\d{2}(-\d{2})?/.test(x)) ? 'date' : unique > Math.max(20, v.length / 2) ? 'text' : 'categorical';
    const out: Column = { ...base, kind, idLike, mixed: numeric ? v.length - nums.length : 0 };
    if (numeric && unique > 1) { const d = describe(nums), iqr = d.q3 - d.q1; out.stats = { ...d, skew: skewness(nums), outliers: nums.filter((x) => x < d.q1 - 1.5 * iqr || x > d.q3 + 1.5 * iqr).length }; out.hist = histogram(nums); }
    if (kind !== 'numeric') out.top = [...cnt].sort((a, b) => b[1] - a[1]).slice(0, 6); return out;
  });
}
export function correlations(t: Table, cols: string[]) {
  return cols.map((a) => cols.map((b) => { const x = col(t, a), y = col(t, b), I = x.map((v, i) => (typeof v === 'number' && typeof y[i] === 'number' ? i : -1)).filter((i) => i >= 0); try { return { r: a === b ? 1 : correlation(I.map((i) => x[i] as number), I.map((i) => y[i] as number)).r, n: I.length }; } catch { return { r: NaN, n: I.length }; } }));
}
/* ---------- preprocessing, learned from training rows only ---------- */
export type Prep = { features: { name: string; type: 'num' | 'cat'; median: number; mean: number; sd: number; levels: string[] }[]; names: string[] };
export function fitPrep(rows: Cell[][], names: string[], types: ('num' | 'cat')[]): Prep {
  const features = names.map((name, j) => {
    const v = rows.map((r) => r[j]).filter((x) => x !== null);
    if (types[j] === 'num') { const a = v.filter((x) => typeof x === 'number') as number[], med = a.length ? median(a) : 0, f = rows.map((r) => (typeof r[j] === 'number' ? (r[j] as number) : med)); return { name, type: 'num' as const, median: med, mean: mean(f), sd: sd(f) || 1, levels: [] }; }
    return { name, type: 'cat' as const, median: 0, mean: 0, sd: 1, levels: [...new Set(v.map(String))].sort().slice(0, 30) };
  });
  return { features, names: features.flatMap((f) => (f.type === 'num' ? [f.name] : f.levels.slice(1).map((l) => `${f.name} = ${l}`))) };
}
export const applyPrep = (p: Prep, rows: Cell[][]) => rows.map((r) => p.features.flatMap((f, j) => (f.type === 'num' ? [((typeof r[j] === 'number' ? (r[j] as number) : f.median) - f.mean) / f.sd] : f.levels.slice(1).map((l) => (r[j] !== null && String(r[j]) === l ? 1 : 0)))));
export function split(n: number, frac: number, seed: number, strata?: number[], order?: (number | string)[]) {
  if (order) { const o = Array.from({ length: n }, (_, i) => i).sort((a, b) => (order[a] < order[b] ? -1 : order[a] > order[b] ? 1 : a - b)), k = n - Math.round(n * frac); return { train: o.slice(0, k), test: o.slice(k) }; }
  const r = new Rng(seed), groups = strata ? [...new Set(strata)].sort().map((s) => strata.map((v, i) => (v === s ? i : -1)).filter((i) => i >= 0)) : [Array.from({ length: n }, (_, i) => i)], train: number[] = [], test: number[] = [];
  for (const g of groups) { const p = r.shuffle(g), k = Math.round(p.length * frac); test.push(...p.slice(0, k)); train.push(...p.slice(k)); } return { train: r.shuffle(train), test: r.shuffle(test) };
}
export function folds(I: number[], k: number, seed: number, strata?: (i: number) => number, ordered = false): { train: number[]; valid: number[] }[] {
  if (ordered) { const s = Math.floor(I.length / (k + 1)); return Array.from({ length: k }, (_, f) => ({ train: I.slice(0, (f + 1) * s), valid: I.slice((f + 1) * s, f === k - 1 ? I.length : (f + 2) * s) })); }
  const r = new Rng(seed), F: number[][] = Array.from({ length: k }, () => []), g = new Map<number, number[]>(); for (const i of r.shuffle(I)) { const s = strata ? strata(i) : 0; g.set(s, [...(g.get(s) ?? []), i]); } let c = 0; for (const [, m] of [...g].sort((a, b) => a[0] - b[0])) for (const i of m) F[c++ % k].push(i); return F.map((v, f) => ({ valid: v, train: F.flatMap((x, q) => (q === f ? [] : x)) }));
}
/** Predictors that look too good to be true, which often means they encode the answer. */
export function leakageCheck(rows: Cell[][], names: string[], types: ('num' | 'cat')[], y: number[], task: 'class' | 'reg') {
  return names.map((name, j) => {
    let x: number[]; if (types[j] === 'num') x = rows.map((r) => (typeof r[j] === 'number' ? (r[j] as number) : NaN)); else { const m = new Map<string, number[]>(); rows.forEach((r, i) => { const k = String(r[j]); (m.get(k) ?? m.set(k, []).get(k)!).push(y[i]); }); if (m.size > rows.length / 5) return { name, score: 0 }; const e = new Map([...m].map(([k, v]) => [k, mean(v)])); x = rows.map((r) => e.get(String(r[j]))!); }
    const I = x.map((v, i) => (Number.isNaN(v) ? -1 : i)).filter((i) => i >= 0), a = I.map((i) => x[i]), b = I.map((i) => y[i]); try { if (task === 'class') { const s = auc(b, a); return { name, score: Math.max(s, 1 - s) }; } return { name, score: Math.abs(correlation(a, b).r) }; } catch { return { name, score: 0 }; }
  }).filter((s) => s.score > 0.97);
}
/** Spreadsheet programs run cells that start with = + - or @. A leading apostrophe makes such text harmless. */
export function toCsv(columns: string[], rows: Cell[][]) { const e = (c: Cell) => { if (c === null) return ''; if (typeof c === 'number') return String(c); const s = /^[=+\-@\t\r]/.test(c) ? `'${c}` : c; return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; }; return [columns, ...rows].map((r) => r.map(e).join(',')).join('\n') + '\n'; }
