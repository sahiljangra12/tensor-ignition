/** Run the local systems on every item: node scripts/benchmark.ts. No model is called and nothing is sent. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { type Bench, SYSTEMS, runSystem, summary } from '../src/engine/bench.ts';
const root = new URL('../', import.meta.url), b = JSON.parse(readFileSync(new URL('benchmarks/items.json', root), 'utf8')) as Bench; mkdirSync(new URL('benchmarks/results/', root), { recursive: true });
let commit = 'uncommitted'; try { commit = execSync('git rev-parse --short HEAD', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* first run */ }
const out = SYSTEMS.map((s) => { const r = runSystem(b, s), t = summary(r); console.log(s.name.padEnd(24), `${t.correct}/${t.n}`, `${(100 * t.accuracy).toFixed(1)}%`); return { ...r, ms: +r.ms.toFixed(2), note: s.note, items: r.items }; });
writeFileSync(new URL(`benchmarks/results/local-${b.version}.json`, root), JSON.stringify({ benchmark: b.version, node: process.version, commit, costUsd: 0, results: out }, null, 1) + '\n');
