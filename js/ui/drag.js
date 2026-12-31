// Glisser-déposer au doigt ou à la souris : un portrait suit le doigt, les places s'allument, la plus proche l'emporte.
import { haptic } from '../platform/platform.js';
import { sfx } from '../core/audio.js';

let D = null;
/**
 * o.from(cible touchée) : { id, html } si l'on peut saisir, sinon null. o.spots() : [{ i, el }] les places. o.drop(id, i) : lâché sur une place (i = null : à côté).
 * o.scroll : sélecteur d'une rangée qui défile ; dedans, il faut tirer vers le haut (ou tenir un instant) pour saisir. o.tap(id) : simple appui.
 */
export function draggable(root, o) {
  root.addEventListener('pointerdown', (e) => {
    if (D || (e.button ?? 0) > 0) return; const src = o.from(e.target); if (!src) return;
    D = { o, src, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, row: !!(o.scroll && e.target.closest(o.scroll)), on: false, ghost: null, near: null };
    const me = D; if (D.row) D.hold = setTimeout(() => { if (D === me && !D.on) lift(); }, 260);
  });
}
function lift() {
  D.on = true; clearTimeout(D.hold); const g = D.ghost = document.createElement('div'); g.className = 'drag-ghost'; g.innerHTML = D.src.html; ([...document.querySelectorAll('dialog[open]')].at(-1) || document.body).append(g);
  D.src.el?.classList.add('lifted'); D.spots = D.o.spots(); for (const s of D.spots) s.el.classList.add('drop-ok'); document.body.classList.add('dragging'); haptic(); sfx.tap(); move();
}
function move() {
  D.ghost.style.transform = `translate(${D.x.toFixed(1)}px, ${D.y.toFixed(1)}px)`; let best = null, top = 95;
  for (const s of D.spots) { const r = (s.el.querySelector('.disc') || s.el).getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - D.x, r.top + r.height / 2 - (D.y - 14)); if (d < top) { top = d; best = s; } }
  if (best !== D.near) { D.near?.el.classList.remove('drop-on'); best?.el.classList.add('drop-on'); D.near = best; D.o.over?.(D.src.id, best ? best.i : null); if (best) haptic(); }
}
addEventListener('pointermove', (e) => {
  if (!D || e.pointerId !== D.id) return; D.x = e.clientX; D.y = e.clientY; const dx = D.x - D.x0, dy = D.y - D.y0;
  if (!D.on) { if (D.row ? dy < -9 && -dy > Math.abs(dx) * 0.8 : Math.hypot(dx, dy) > 7) lift(); else if (D.row && Math.abs(dx) > 12) return end(); else return; }
  e.preventDefault(); move();
}, { passive: false });
function end() { if (!D) return; const d = D; D = null; d.o.over?.(d.src.id, null); clearTimeout(d.hold); d.ghost?.remove(); d.src.el?.classList.remove('lifted'); for (const s of d.spots || []) s.el.classList.remove('drop-ok', 'drop-on'); document.body.classList.remove('dragging'); return d; }
addEventListener('pointerup', (e) => { if (!D || e.pointerId !== D.id) return; const d = end(); if (d.on) { stopClick(); d.o.drop(d.src.id, d.near ? d.near.i : null); } else if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 9) d.o.tap?.(d.src.id); });
addEventListener('pointercancel', (e) => { if (D && e.pointerId === D.id) end(); });
/** Le relâcher d'un glisser ne doit pas compter comme un appui. */
function stopClick() { const f = (e) => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', f, { capture: true, once: true }); setTimeout(() => removeEventListener('click', f, { capture: true }), 60); }
/** Pendant un glisser, le navigateur ne doit pas faire défiler la page. */
addEventListener('touchmove', (e) => { if (D?.on) e.preventDefault(); }, { passive: false });
