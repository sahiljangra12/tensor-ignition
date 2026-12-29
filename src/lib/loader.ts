import { LIMITS, type Table, parseFile } from '../engine/data.ts';
import { $ } from './dom.ts';
import { url } from './site.ts';
export function loader(on: (t: Table, text: string) => void) {
  const s = $<HTMLSelectElement>('#sample'), f = $<HTMLInputElement>('#file'), m = $('#loaded'); let n = 0;
  const done = (name: string, text: string) => { const t = parseFile(name, text); m.className = 'small'; m.textContent = `${name}: ${t.rows.length.toLocaleString('en-US')} rows, ${t.columns.length} columns`; on(t, text); }, bad = (e: unknown) => { m.className = 'small note err'; m.textContent = (e as Error).message; };
  const sample = async () => { const k = ++n; try { const r = await fetch(url(`/datasets/${s.value}`)); if (!r.ok) throw new Error('The example could not be loaded. Check your connection.'); const t = await r.text(); if (k === n) done(s.value, t); } catch (e) { bad(e); } };
  s.onchange = sample; f.onchange = async () => { const x = f.files?.[0]; if (!x) return; n++; try { if (x.size > LIMITS.bytes) throw new Error(`This file is ${(x.size / 1048576).toFixed(0)} MB. The limit is 20 MB.`); done(x.name, await x.text()); } catch (e) { bad(e); } f.value = ''; }; return (v?: string) => { if (v) s.value = v; return sample(); };
}
