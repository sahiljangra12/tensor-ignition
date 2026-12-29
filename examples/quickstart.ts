// Run from the repository root: node examples/quickstart.ts   (Node.js 22.18 or newer, no build step)
import { readFileSync } from 'node:fs';
import { parseDelimited, profile, col } from '../src/engine/data.ts';
import { ols } from '../src/engine/models.ts';
import { tTest2 } from '../src/engine/stats.ts';
import { review } from '../src/lib/review.ts';

const table = parseDelimited(readFileSync('public/datasets/rent-synthetic.csv', 'utf8'), 'rents');
console.log(profile(table).map((c) => `${c.name}: ${c.kind}, ${c.missing} missing`).join('\n'));

const rows = table.rows.filter((r) => r.every((v) => v !== null)), full = { ...table, rows };
const X = rows.map((_, i) => [col(full, 'area_m2')[i] as number, col(full, 'km_to_centre')[i] as number]);
const model = ols(X, col(full, 'monthly_rent') as number[], ['area_m2', 'km_to_centre']);
console.log(model.names.map((n, i) => `${n}: ${model.beta[i].toFixed(2)} (HC3 error ${model.hc3[i].toFixed(2)})`).join('\n'));

const t = tTest2([23.1, 25.4, 19.8, 30.2], [20.3, 22.8, 18.1, 24.4]);
console.log(`difference ${t.diff.toFixed(2)}, p = ${t.p.toFixed(3)}`);
console.log(review('Mean A 14.2, mean B 15.9', 'B is higher by 1.7, which proves it works.', 'observational').map((f) => `${f.level}: ${f.title}`).join('\n'));
