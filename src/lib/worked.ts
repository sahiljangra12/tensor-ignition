import type { Worked } from './calculators.ts';
import { charts } from './chart.ts';
import { esc } from './dom.ts';
export function showWorked(el: HTMLElement, w: Worked) {
  el.innerHTML = `<div class="res1"><span>${esc(w.label)}</span><strong>${esc(w.result)}</strong></div><p class="say" style="margin-top:14px">${esc(w.meaning)}</p>${(w.warn ?? []).map((x) => `<p class="note">${esc(x)}</p>`).join('')}<table class="stp"><caption>Steps</caption><tbody>${w.steps.map(([a, b]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</tbody></table><div class="chs"></div>`;
  const c = el.querySelector<HTMLElement>('.chs')!; if (w.charts?.length) { c.style.marginTop = '24px'; charts(c, w.charts); }
}
