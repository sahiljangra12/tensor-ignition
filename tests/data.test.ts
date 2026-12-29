import { describe, expect, test } from 'vitest';
import { applyPrep, fitPrep, parseDelimited, parseFile, profile, toCsv } from '../src/engine/data.ts';
import { crossValidate, finalTest, prepare, suggestTask, type Setup } from '../src/engine/workbench.ts';
import { OPS, TEMPLATES, readSpec, runFlow } from '../src/lib/flow.ts';
import { Net, toy } from '../src/engine/nn.ts';
import { Rng } from '../src/engine/rng.ts';
import { text } from './util.ts';
const load = (f: string) => parseDelimited(text(`public/datasets/${f}`), f), sub = load('subscribers-synthetic.csv'), rent = load('rent-synthetic.csv');
const S = (o: Partial<Setup>): Setup => ({ outcome: 'status', features: ['months_active', 'price', 'visits_last_month', 'support_tickets', 'plan'], task: 'class', models: ['baseline', 'logistic', 'tree'], seed: 1, testFrac: 0.2, k: 5, positive: 'left', ...o });
describe('parsing', () => {
  test('quotes, separators, codes with leading zeros, gaps', () => { const t = parseDelimited('a;b;zip\r\n"x; ""y""";1,5;02139\n;NA;10001\n'); expect(t.rows).toEqual([['x; "y"', '1,5', '02139'], [null, null, 10001]]); });
  test('refuses what it cannot read', () => { expect(() => parseDelimited('a,b\n1')).toThrow(/Row 2 has 1 values/); expect(() => parseDelimited('a,b')).toThrow(/at least one row/); expect(() => parseFile('x.py', 'print(1)')).toThrow(/Scripts are never run/); expect(() => parseFile('x.csv', 'a\0b')).toThrow(/binary/); expect(() => parseFile('x.json', '{"a":1}')).toThrow(/list of records/); expect(() => parseDelimited('a,b\n"1,2')).toThrow(/never closed/); });
  test('markup and formulas in cells stay text', () => { const t = parseDelimited('n,v\n<img src=x onerror=alert(1)>,1\n=1+1,2'); expect(t.rows[0][0]).toBe('<img src=x onerror=alert(1)>'); expect(toCsv(t.columns, t.rows)).toContain("'=1+1"); });
  test('a hostile JSON key does not touch prototypes', () => { const t = parseFile('x.json', '[{"__proto__":{"p":1},"a":1},{"a":2}]'); expect((({} as any).p)).toBeUndefined(); expect(t.columns).toContain('a'); });
  test('profile finds constants, gaps and identifiers', () => { const P = Object.fromEntries(profile(sub).map((p) => [p.name, p])); expect(P.region.kind).toBe('constant'); expect(P.customer_id.idLike).toBe(true); expect(P.support_tickets.missing).toBeGreaterThan(10); expect(P.status.kind).toBe('binary'); expect(P.price.kind).toBe('numeric'); });
});
describe('workbench', () => {
  test('preprocessing uses training rows only', () => { const s = S({}), p = prepare(sub, s), r = finalTest(p, s, 'logistic'), own = fitPrep(p.train.map((i) => p.rows[i]), s.features, p.types), all = fitPrep(p.rows, s.features, p.types); expect(r.prep).toEqual(own); expect(r.prep).not.toEqual(all); expect(p.train.filter((i) => p.test.includes(i))).toEqual([]); expect(p.train.length + p.test.length).toBe(p.rows.length); });
  test('changing a test row changes no training result', () => { const s = S({}), a = prepare(sub, s), t2 = { ...sub, rows: sub.rows.map((r) => r.slice()) }, id = a.test[0]; t2.rows[id][1] = 99999; const b = prepare(t2, s); expect(crossValidate(b, s).map((x) => x.scores)).toEqual(crossValidate(a, s).map((x) => x.scores)); });
  test('unseen categories do not break prediction', () => { const p = fitPrep([['a', 1], ['b', 2], ['b', null]], ['c', 'n'], ['cat', 'num']); expect(applyPrep(p, [['zzz', null]])).toEqual([[0, 0]].map((r) => [r[0], (1.5 - p.features[1].mean) / p.features[1].sd])); });
  test('the planted leak and duplicates are reported', () => { const s = S({ features: ['closing_call_minutes', 'price'] }); expect(prepare(sub, s).warnings.join(' ')).toMatch(/closing_call_minutes.*almost determines/); const d = { ...sub, rows: [...sub.rows, ...sub.rows.slice(0, 9)] }; expect(prepare(d, S({})).dropped.duplicates).toBe(9); });
  test('invalid set-ups are refused', () => { expect(() => prepare(sub, S({ features: ['region'] }))).toThrow(/constant/); expect(() => prepare(sub, S({ features: ['status'] }))).toThrow(/leak/); expect(() => prepare({ ...sub, rows: sub.rows.slice(0, 20) }, S({}))).toThrow(/At least 40/); expect(() => prepare(sub, S({ outcome: 'plan', features: ['price'], task: 'reg' }))).toThrow(/holds text/); expect(suggestTask(sub, 'status')).toBe('class'); expect(suggestTask(rent, 'monthly_rent')).toBe('reg'); });
  test('time splits only look back', () => { const s = S({ outcome: 'monthly_rent', features: ['area_m2'], task: 'reg', timeColumn: 'area_m2', models: ['linear'] }), p = prepare(rent, s), v = p.rows.map((r) => r[0] as number); expect(Math.max(...p.train.map((i) => v[i]))).toBeLessThanOrEqual(Math.min(...p.test.map((i) => v[i]))); });
  test('informative models beat the baseline and results repeat', () => { const s = S({ outcome: 'monthly_rent', features: ['area_m2', 'rooms', 'building_age', 'km_to_centre', 'zone'], task: 'reg', models: ['baseline', 'linear', 'lasso', 'forest'] }), p = prepare(rent, s), a = crossValidate(p, s); expect(a[0].id).not.toBe('baseline'); expect(a.at(-1)!.id).toBe('baseline'); expect(crossValidate(p, s).map((x) => x.mean)).toEqual(a.map((x) => x.mean)); const f = finalTest(p, s, a[0].id); expect(f.ci[0]).toBeLessThan(f.metrics.RMSE); expect(f.ci[1]).toBeGreaterThan(f.metrics.RMSE); });
});
describe('neural network', () => {
  const run = (seed: number, e = 60) => { const d = toy('circles', 200, 0.1, 3), n = new Net({ sizes: [2, 6, 1], act: 'tanh', output: 'sigmoid', seed, l2: 0, lr: 0.02, optimizer: 'adam' }), r = new Rng(seed), a = n.loss(d.X, d.y); for (let i = 0; i < e; i++) n.epoch(d.X, d.y, 16, r); return [a, n.loss(d.X, d.y)]; };
  test('training lowers the loss, and a seed fixes the result', () => { const a = run(1); expect(a[1]).toBeLessThan(a[0] * 0.5); expect(run(1)).toEqual(a); expect(run(2)).not.toEqual(a); });
});
describe('workflows', () => {
  test('every template runs to the end, twice the same', async () => { for (const t of TEMPLATES) { const a = await runFlow(load(t.data), t.steps), b = await runFlow(load(t.data), t.steps); expect(a.log.map((l) => l.error).filter(Boolean), t.id).toEqual([]); expect(a.log.length).toBe(t.steps.length); expect(b.log.map((l) => l.hash)).toEqual(a.log.map((l) => l.hash)); for (const l of a.log) expect(l.out!.text).not.toMatch(/NaN|undefined/); } });
  test('a failed step stops the run', async () => { const r = await runFlow(rent, [{ op: 'filter', c: 'zone', how: '=', v: 'moon' }, { op: 'inspect' }]); expect(r.log.length).toBe(1); expect(r.log[0].error).toMatch(/No row meets/); });
  test('files asking for anything else are refused', () => { expect(() => readSpec('{"kind":"tensorignition-workflow","steps":[{"op":"shell"}]}')).toThrow(/Nothing was run/); expect(() => readSpec('x')).toThrow(); expect(OPS.length).toBeGreaterThan(8); });
});
