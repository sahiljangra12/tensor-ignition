import { EXPERIMENTS, setDigits } from './experiments.ts';
import { charts } from '../lib/chart.ts';
import { $, esc, fmt, save, stats, tableHtml, toast } from '../lib/dom.ts';
import { url } from '../lib/site.ts';
const root = $('#exp'), e = EXPERIMENTS.find((x) => x.id === root.dataset.id)!, F = $<HTMLFormElement>('#params'), out = $('#out'), say = $('#say'), st = $('#stats'), ch = $('#charts'), tb = $('#table');
const read = () => Object.fromEntries(e.params.map((p) => { const v = (F.elements.namedItem(p.id) as HTMLInputElement).value; return [p.id, p.options ? v : +v]; }));
let last: ReturnType<typeof e.run> | null = null, timer = 0;
function paint() {
  const p = read(); for (const q of e.params) if (!q.options) $(`#o-${q.id}`).textContent = fmt(p[q.id] as number);
  try { last = e.run(p); say.textContent = last.say; say.className = 'say'; st.innerHTML = stats(last.stats); charts(ch, last.charts); tb.innerHTML = last.table ? tableHtml(last.table.head, last.table.rows, last.table.cap) : ''; } catch (x) { last = null; say.className = 'say note err'; say.textContent = (x as Error).message; st.innerHTML = tb.innerHTML = ''; ch.replaceChildren(); }
  history.replaceState(null, '', '?' + new URLSearchParams(Object.entries(p).map(([k, v]) => [k, String(v)]))); out.dataset.ready = '1';
}
const q = new URLSearchParams(location.search); for (const p of e.params) { const v = q.get(p.id), el = F.elements.namedItem(p.id) as HTMLInputElement; if (v !== null && (p.options ? p.options.some((o) => o[0] === v) : Number.isFinite(+v))) el.value = v; }
F.addEventListener('submit', (x) => x.preventDefault()); F.addEventListener('input', () => { cancelAnimationFrame(timer); timer = requestAnimationFrame(paint); });
$('#reset').onclick = () => { for (const p of e.params) (F.elements.namedItem(p.id) as HTMLInputElement).value = String(p.value); paint(); };
$('#export').onclick = () => { if (!last) return toast('Nothing to save yet.'); save(`${e.id}.json`, JSON.stringify({ experiment: e.id, site: 'TensorIgnition AI Lab', settings: read(), result: last.say, numbers: Object.fromEntries(last.stats), data: last.charts.map((c) => ({ title: c.title, x: c.x, y: c.y, marks: c.marks.map(({ type, name, pts, bars, band }) => ({ type, name, pts, bars, band })) })), saved: new Date().toISOString() }, null, 1), 'application/json'); };
if (e.id === 'dimensionality-reduction') { try { setDigits(await (await fetch(url('/examples/digit-samples.json'))).json()); } catch { say.textContent = 'The sample images could not be loaded. Check your connection and reload.'; } }
paint(); void esc;
