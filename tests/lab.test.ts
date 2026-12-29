import { describe, expect, test } from 'vitest';
import { EXPERIMENTS, setDigits } from '../src/lab/experiments.ts';
import { json } from './util.ts';
setDigits(json('public/examples/digit-samples.json'));
const refs = new Set(json('src/data/library.json').map((r: any) => r.id));
const finite = (o: any) => { for (const c of o.charts) for (const m of c.marks) for (const q of [...(m.pts ?? []), ...(m.band ?? []), ...(m.bars ?? [])]) if (q.some((v: number) => Number.isNaN(v))) throw new Error(`NaN in “${c.title}”`); expect(o.say).not.toMatch(/NaN|undefined|Infinity/); };
describe.each(EXPERIMENTS)('$id', (e) => {
  const base = () => Object.fromEntries(e.params.map((p) => [p.id, p.value]));
  test('is complete and its reading list exists', () => { expect(e.assume.length && e.limits.length && e.code && e.tex && e.plain).toBeTruthy(); for (const r of e.read) expect(refs.has(r), r).toBe(true); });
  test('same settings, same result', () => { const a = e.run(base()); finite(a); expect(JSON.stringify(e.run(base()))).toBe(JSON.stringify(a)); });
  test('every control at both ends', () => { for (const p of e.params) for (const v of p.options ? p.options.map((o) => o[0]) : [p.min!, p.max!]) finite(e.run({ ...base(), [p.id]: v })); });
  if (e.params.some((p) => p.id === 'seed')) test('another seed changes the result', () => expect(JSON.stringify(e.run({ ...base(), seed: 2 }).charts)).not.toBe(JSON.stringify(e.run(base()).charts)));
});
test('there are 19 experiments; the neural lab is the 20th', () => expect(EXPERIMENTS.length).toBe(19));
