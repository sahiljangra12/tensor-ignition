import { toast } from './dom.ts';
const d = document, m = d.getElementById('menu') as HTMLDialogElement;
d.getElementById('menu-btn')!.onclick = () => m.showModal(); d.getElementById('menu-close')!.onclick = () => m.close();
matchMedia('(min-width:1021px)').addEventListener('change', (e) => e.matches && m.close());
d.getElementById('theme-btn')!.onclick = () => { const t = d.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; d.documentElement.dataset.theme = t; try { localStorage.setItem('ti-theme', t); } catch { /* not kept */ } dispatchEvent(new Event('themechange')); };
const top = d.querySelector('.top')!; const on = () => top.classList.toggle('on', scrollY > 8); addEventListener('scroll', on, { passive: true }); on();
d.addEventListener('click', async (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-copy]'); if (!b) return; const t = b.parentElement!.querySelector('pre')!.textContent!; try { await navigator.clipboard.writeText(t); toast('Copied'); } catch { toast('Copying is blocked here. Select the text instead.'); } });
// On phones the controls of a lab open as a sheet, so that the result stays visible while a slider moves.
d.querySelectorAll<HTMLElement>('.ws[data-sheet]').forEach((w) => {
  const s = w.querySelector<HTMLElement>('.side')!, b = d.createElement('button'), x = d.createElement('div'); s.id ||= 'controls'; b.type = 'button'; b.className = 'btn main sheet-b'; b.textContent = 'Controls'; b.setAttribute('aria-controls', s.id); b.setAttribute('aria-expanded', 'false'); x.className = 'sheet-x'; x.innerHTML = '<span>Controls</span><button type="button" class="btn sm">Done</button>'; s.prepend(x); w.after(b);
  const set = (o: boolean) => { s.classList.toggle('open', o); b.setAttribute('aria-expanded', String(o)); b.hidden = o || !near; if (o) { x.querySelector('button')!.focus({ preventScroll: true }); const y = w.getBoundingClientRect().top; if (y > 120) scrollBy({ top: y - 70 }); } }; let near = true; b.onclick = () => set(true); x.querySelector('button')!.onclick = () => { set(false); b.focus({ preventScroll: true }); }; s.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
  new IntersectionObserver(([e]) => { near = e.isIntersecting; if (!near && s.classList.contains('open')) set(false); b.hidden = !near || s.classList.contains('open'); }).observe(w);
});
