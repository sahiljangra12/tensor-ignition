/** The home page scene: 1,728 real digit images as points, moved between five computed arrangements. */
import { $, reduced } from './dom.ts';
import { url } from './site.ts';
type S = { n: number; label: number[]; pred: number[]; conf: number[]; ink: number[]; raw: number[]; hidden: number[] };
const root = $('#story'), cv = $<HTMLCanvasElement>('#scene'), cx = cv.getContext('2d')!, chap = [...root.querySelectorAll<HTMLElement>('.chap')], dots = [...root.querySelectorAll<HTMLButtonElement>('.steps button')], pick = [...root.querySelectorAll<HTMLInputElement>('.pick input')];
const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim(); let col = { base: '', hot: '', err: '', line: '', mute: '' }; const paint = () => (col = { base: css('--text'), hot: css('--violet'), err: css('--amber'), line: css('--line2'), mute: css('--mute') });
let P: Float32Array[] = [], d: S, W = 0, H = 0, dpr = 1, follow = 3, cur = 0, seen = true, ax = 0, ay = 0, busy = false, spin = 0, lastT = 0; const still = reduced();
function build(s: S) {
  const n = s.n, L = new Float32Array(3 * n), C = new Float32Array(3 * n), Q = new Float32Array(3 * n), cell = new Map<number, number>();
  for (let i = 0; i < n; i++) { L[3 * i] = ((i % 12) - 5.5) / 6.6; L[3 * i + 1] = ((Math.floor(i / 12) % 12) - 5.5) / 6.6; L[3 * i + 2] = (Math.floor(i / 144) - 5.5) / 6.6; const k = s.label[i] * 10 + s.pred[i], c = cell.get(k) ?? 0; cell.set(k, c + 1); const r = Math.sqrt(c) * 0.0062, a = c * 2.39996; C[3 * i] = (s.pred[i] - 4.5) / 5.2 + r * Math.cos(a); C[3 * i + 1] = (4.5 - s.label[i]) / 5.2 + r * Math.sin(a); }
  const o = Array.from({ length: n }, (_, i) => i).sort((a, b) => s.conf[b] - s.conf[a]); o.forEach((i, r) => { Q[3 * i] = (2 * r) / n - 1; Q[3 * i + 1] = s.conf[i] * 1.5 - 0.8; }); const raw = Float32Array.from(s.raw), hid = Float32Array.from(s.hidden); P = [L, raw, hid, C, Q];
}
const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
const ease = (t: number) => t * t * (3 - 2 * t);
const where = () => { const r = root.getBoundingClientRect(), span = r.height - innerHeight; return Math.max(0, Math.min(4, (-r.top / span) * 4.6 - 0.3)); };
function frame(t: number) {
  busy = false; if (!seen || !P.length) return; const dt = Math.min(50, t - lastT || 16); lastT = t; const goal = where(); cur += still ? Math.round(goal) - cur : (goal - cur) * Math.min(1, dt / 130); if (Math.abs(goal - cur) < 0.002) cur = still ? Math.round(goal) : goal; if (!still) spin += dt * 0.00011;
  const i0 = Math.min(3, Math.floor(cur)), raw = cur - i0, f = ease(Math.max(0, Math.min(1, (raw - 0.22) / 0.56))), A = P[i0], B = P[i0 + 1], flat = i0 >= 3 ? 1 : i0 === 2 ? f : 0, near = Math.round(cur);
  chap.forEach((c, i) => c.classList.toggle('on', i === near)); dots.forEach((b, i) => b.setAttribute('aria-current', String(i === near)));
  const wide = W > 900, sc = Math.min(wide ? W * (W < 1250 ? 0.215 : 0.27) : W * 0.42, H * (wide ? 0.345 : 0.23)) * (1 - (wide ? 0.14 : 0.24) * Math.max(0, 1 - cur)), ox = wide ? W * (W < 1250 ? 0.735 : 0.7) : W * 0.53, oy = wide ? H * 0.475 : H * (0.33 - 0.07 * Math.max(0, 1 - cur)), yaw = (0.62 + spin + ax) * (1 - flat), pit = (0.42 + ay) * (1 - flat), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit);
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); const lab = (a: number) => { cx.globalAlpha = Math.max(0, a); cx.font = '12px "Geist Variable", system-ui, sans-serif'; cx.fillStyle = col.mute; cx.textAlign = 'center'; };
  const cA = i0 === 2 ? f : i0 === 3 ? 1 - f : 0; if (cA > 0.05) { lab(cA); for (let k = 0; k < 10; k++) { cx.fillText(String(k), ox + ((k - 4.5) / 5.2) * sc, oy + sc * 1.05); cx.fillText(String(k), ox - sc * 1.03, oy - ((4.5 - k) / 5.2) * sc + 4); } cx.fillText('Read as', ox, oy + sc * 1.05 + 20); cx.textAlign = 'left'; cx.fillText('True digit', ox - sc * 1.07, oy - sc * 1.0); }
  const qA = i0 === 3 ? f : 0; if (qA > 0.05) { lab(qA); cx.strokeStyle = col.line; cx.lineWidth = 1; for (const v of [0.25, 0.5, 0.75, 1]) { const y = oy - (v * 1.5 - 0.8) * sc; cx.beginPath(); cx.moveTo(ox - sc, y); cx.lineTo(ox + sc, y); cx.stroke(); cx.textAlign = 'left'; cx.fillText(`${v * 100}% sure`, ox - sc, y - 6); } cx.textAlign = 'center'; cx.fillText('Most to least certain', ox, oy + sc * 0.62); }
  const n = d.n, layers: [number, string][] = [[0, col.base], [1, col.hot], [2, col.err]], r0 = Math.max(1.25, sc / 150);
  for (const [k, c] of layers) { cx.fillStyle = c; for (let i = 0; i < n; i++) { const bad = flat > 0.4 && d.pred[i] !== d.label[i], hot = d.label[i] === follow, g = bad ? 2 : hot ? 1 : 0; if (g !== k) continue; const j = 3 * i, w = Math.max(0, Math.min(1, f * 1.35 - (i % 97) / 277)), e = i0 + f === i0 + 1 ? 1 : w, x = A[j] + (B[j] - A[j]) * e, y = A[j + 1] + (B[j + 1] - A[j + 1]) * e, z = A[j + 2] + (B[j + 2] - A[j + 2]) * e, X = x * cy + z * sy, Z = -x * sy + z * cy, Y = y * cp - Z * sp, D = y * sp + Z * cp, q = 1 / (1 - D * 0.22); cx.globalAlpha = g ? 0.95 : (0.16 + 0.55 * d.ink[i]) * (0.72 + 0.28 * D); const s = r0 * q * (g === 2 ? 2 : g ? 1.5 : 1); cx.fillRect(ox + X * sc * q - s, oy - Y * sc * q - s, 2 * s, 2 * s); } } cx.globalAlpha = 1;
  if (!still || cur !== Math.round(goal)) kick(); cv.dataset.step = String(near);
}
const kick = () => { if (!busy) { busy = true; requestAnimationFrame(frame); } };
addEventListener('scroll', kick, { passive: true }); new ResizeObserver(() => { size(); kick(); }).observe(cv); new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) kick(); }).observe(root); addEventListener('themechange', () => { paint(); kick(); });
root.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || still) return; ax = (e.clientX / innerWidth - 0.5) * 0.5; ay = (e.clientY / innerHeight - 0.5) * 0.3; kick(); });
dots.forEach((b, i) => (b.onclick = () => { const r = root.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + ((i + 0.3) / 4.6) * (r.height - innerHeight) + 2, behavior: still ? 'auto' : 'smooth' }); })); pick.forEach((p) => (p.onchange = () => { follow = +p.value; kick(); }));
paint(); size(); try { d = await (await fetch(url('/examples/scene.json'))).json(); build(d); kick(); } catch { cv.dataset.step = 'failed'; }
