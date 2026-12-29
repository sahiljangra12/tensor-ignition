/** Trains the network off the main thread, in short slices, so that the page never freezes and Pause answers at once. */
import { Net, type NetConfig, type ToyName, toy } from '../engine/nn.ts';
import { Rng } from '../engine/rng.ts';
export type Cfg = { data: ToyName; train: number; valid: number; test: number; noise: number; hidden: number[]; act: NetConfig['act']; lr: number; batch: number; epochs: number; l2: number; seed: number; optimizer: NetConfig['optimizer'] };
type D = { X: number[][]; y: number[] };
let net: Net, rng: Rng, tr: D, va: D, te: D, c: Cfg, epoch = 0, running = false, token = 0, diverged = false; const N = 48, R = 1.5;
const G: number[][] = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) G.push([-R + ((i + 0.5) * 2 * R) / N, -R + ((j + 0.5) * 2 * R) / N]);
const acc = (d: D) => { const p = net.predict(d.X); return d.y.filter((t, i) => +(p[i] >= 0.5) === t).length / d.y.length; };
const point = () => ({ epoch, train: net.loss(tr.X, tr.y, false), valid: net.loss(va.X, va.y, false), trainAcc: acc(tr), validAcc: acc(va) });
function init(k: Cfg) { c = k; token++; running = false; epoch = 0; diverged = false; net = new Net({ sizes: [2, ...k.hidden, 1], act: k.act, output: 'sigmoid', seed: k.seed, l2: k.l2, lr: k.lr, optimizer: k.optimizer }); rng = new Rng(k.seed + 11); tr = toy(k.data, k.train, k.noise, k.seed + 1); va = toy(k.data, k.valid, k.noise, k.seed + 5001); te = toy(k.data, k.test, k.noise, k.seed + 9001); }
function send(points: ReturnType<typeof point>[], state: string) {
  const grid = new Float32Array(N * N), L = net.B.length - 1, neurons = net.B.slice(0, -1).map((b) => Array.from(b, () => new Float32Array(16 * 16))); G.forEach((g, i) => { const f = net.forward(g); grid[i] = f.as[L + 1][0]; const x = i % N, y = Math.floor(i / N); if (x % 3 === 1 && y % 3 === 1) for (let l = 0; l < L; l++) for (let u = 0; u < neurons[l].length; u++) neurons[l][u][((y - 1) / 3) * 16 + (x - 1) / 3] = f.as[l + 1][u]; });
  postMessage({ type: 'state', state, epoch, points, grid, neurons, weights: net.W.map((w) => Array.from(w)), biases: net.B.map((w) => Array.from(w)), params: net.params, test: state === 'done' ? { acc: acc(te), loss: net.loss(te.X, te.y, false), n: te.y.length } : null, data: epoch === 0 ? { tr, va } : null });
}
const once = () => { net.epoch(tr.X, tr.y, c.batch, rng); epoch++; const p = point(); if (!Number.isFinite(p.train) || p.train > 1e6) diverged = true; return p; };
async function loop(t: number) { let last = 0, P: ReturnType<typeof point>[] = []; while (running && t === token) { const s = performance.now(); while (performance.now() - s < 14 && epoch < c.epochs && !diverged) P.push(once()); const end = epoch >= c.epochs || diverged; if (end) running = false; if (end || performance.now() - last > 60) { send(P, diverged ? 'diverged' : end ? 'done' : 'running'); P = []; last = performance.now(); } await new Promise((r) => setTimeout(r, 0)); } if (t === token && epoch < c.epochs && !diverged) send(P, 'paused'); }
onmessage = ({ data: m }: MessageEvent) => {
  if (m.type === 'init') { init(m.cfg); send([point()], 'ready'); }
  if (m.type === 'start' && !running && epoch < c.epochs && !diverged) { running = true; loop(token); }
  if (m.type === 'pause') { const was = running; running = false; if (!was) send([], epoch >= c.epochs ? 'done' : 'paused'); }
  if (m.type === 'step' && !running && epoch < c.epochs && !diverged) { const p = once(); send([p], diverged ? 'diverged' : epoch >= c.epochs ? 'done' : 'paused'); }
};
