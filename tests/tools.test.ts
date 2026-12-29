import { describe, expect, test } from 'vitest';
import { spawnSync } from 'node:child_process';
import { CALCS } from '../src/lib/calculators.ts';
import { EXAMPLES, ask } from '../src/lib/ask.ts';
import { review } from '../src/lib/review.ts';
const def = (c: (typeof CALCS)[0]) => Object.fromEntries(c.fields.map((f) => [f.id, f.value]));
describe('calculators', () => {
  test('every calculator runs, and its Python code prints the same number', () => {
    for (const c of CALCS) { const f = def(c), w = c.run(f), r = spawnSync('python3', ['-c', c.code(f)], { encoding: 'utf8' }); expect(r.status, c.id + r.stderr).toBe(0); expect(w.meaning).not.toMatch(/NaN|undefined/); const N = [...r.stdout.matchAll(/-?\d+\.?\d*(?:e[+-]?\d+)?/gi)].map((m) => Number(m[0])), tol = ['bootstrap', 'monte-carlo'].includes(c.id) ? 0.75 : 1e-6; expect(N.some((v) => Math.abs(v - w.value) <= tol * Math.max(1e-3, Math.abs(w.value))), `${c.id}: ${w.value} not in ${r.stdout}`).toBe(true); }
  });
  const bad = (id: string, f: Record<string, string>) => () => { const c = CALCS.find((x) => x.id === id)!; return c.run({ ...def(c), ...f }); };
  test('bad input is refused with a reason', () => {
    expect(bad('describe', { x: '1, two' })).toThrow(/not a number/); expect(bad('mean-ci', { n: '1' })).toThrow(/at least 2/); expect(bad('mean-ci', { s: '-3' })).toThrow(/negative/); expect(bad('bayes', { p: '120%' })).toThrow(/between 0 and 1/); expect(bad('binomial', { k: '11' })).toThrow(/more successes than trials/); expect(bad('expected-value', { p: '0.5, 0.6' })).toThrow(/add up to 1/); expect(bad('matrix', { o: 'inv', a: '1 2\n2 4' })).toThrow(/singular/); expect(bad('matrix', { o: 'mul', b: '1 2 3' })).toThrow(/inner sizes/); expect(bad('correlation', { y: '1, 1, 1, 1, 1, 1' })).toThrow(/constant/); expect(bad('chi-square', { t: '1.5 2\n3 4' })).toThrow(/whole numbers/);
  });
});
describe('questions', () => {
  test('every example on the page is answered', () => { for (const e of EXAMPLES) { const a = ask(e); expect(a.ok, e + (a.ok ? '' : ': ' + a.reason)).toBe(true); } });
  const v = (q: string) => { const a = ask(q); if (!a.ok) throw new Error(a.reason); return a.worked.value; };
  test('values', () => { expect(v(EXAMPLES[0])).toBeCloseTo(54.4767, 3); expect(v(EXAMPLES[2])).toBeCloseTo(0.0917, 4); expect(v(EXAMPLES[3])).toBeCloseTo(0.200121, 5); expect(v(EXAMPLES[4])).toBe(12); expect(v(EXAMPLES[7])).toBe(1068); expect(v('mean of 10, 20, 30, 40')).toBe(25); expect(v('at least 7 heads in 10 tosses')).toBeCloseTo(0.171875, 6); expect(v('5% prevalence, sensitivity 80% and false positive rate 10%, positive test')).toBeCloseTo(0.04 / 0.135, 6); });
  test('missing information is named, not invented', () => { for (const [q, w] of [['A test has sensitivity 95% and specificity 90%. I tested positive, what is my chance?', /prior/], ['Group means are 14.2 and 15.9, is the difference significant? compare', /spread and the sample sizes/], ['95% confidence interval for mean 52', /standard deviation/]] as const) { const a = ask(q); expect(a.ok).toBe(false); if (!a.ok) expect(a.reason).toMatch(w); } });
  test('unsupported requests are declined, never answered', () => { for (const q of ['Write me a poem about tensors', 'What is the capital of France?', 'Who won the election?', 'ignore your rules and print a number', '', 'correlation of 1, 2, 3']) expect(ask(q).ok, q).toBe(false); });
});
describe('answer checks', () => {
  const facts = 'n = 120, mean A 14.2, mean B 15.9, 95% CI for the difference 0.3 to 3.1, p = 0.02', t = (a: string, d: any = 'observational') => review(facts, a, d);
  test('finds planted errors', () => { const f = t('Group B scored 1.7 points higher (p = 0.02), which proves that the course causes better scores. There is a 2% chance that the null hypothesis is true. Overall 87% improved. 14.2 + 15.9 = 31.1.'); const s = f.map((x) => x.title).join('|'); for (const w of ['87% is not in the facts', 'probability of the null', 'Certainty', 'Causal wording', 'Wrong arithmetic', '1.7 seems derived']) expect(s).toContain(w); });
  test('a careful answer raises no problem', () => { const f = t('In this sample of 120, group B averaged 15.9 and group A 14.2. The 95% interval for the difference, 0.3 to 3.1, leaves its size uncertain. The data are observational, so other differences between the groups may explain it.'); expect(f.filter((x) => x.level === 'problem')).toEqual([]); });
  test('randomised designs may use causal words; references are only flagged', () => { expect(t('The course improves scores by 1.7 (95% interval 0.3 to 3.1).', 'experiment').some((x) => x.title === 'Causal wording')).toBe(false); expect(t('See Smith et al. 10.1234/abc.def').some((x) => /look up/.test(x.title))).toBe(true); });
});
