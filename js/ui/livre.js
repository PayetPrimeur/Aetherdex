// Le livre des Combats (idée de Romain, 31 déc.) : fermé, il arrive du bas, sa couverture bascule, les pages suivent ; en partant, il se referme.
// La page ouverte reste celle du jeu : on en montre deux moitiés le temps du geste, puis on rend la vraie.
import { sfx } from '../core/audio.js';

const still = matchMedia('(prefers-reduced-motion: reduce)'), EASE = 'cubic-bezier(.35,.05,.2,1)';
let stop = null;
const half = (note, side) => { const c = note.cloneNode(true); c.classList.add('moitie', side); c.style.cssText += ';position:absolute;inset:0;width:100%;height:100%;margin:0;transform:none;animation:none'; c.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id')); return c; };
function build(note) {
  const box = document.createElement('div'), P = note.offsetParent || note.parentNode, a = note.getBoundingClientRect(), b = P.getBoundingClientRect();
  box.className = 'reliure'; box.inert = true; box.setAttribute('aria-hidden', 'true'); box.style.cssText = `left:${a.left - b.left - P.clientLeft}px;top:${a.top - b.top + P.scrollTop - P.clientTop}px;width:${a.width}px;height:${a.height}px`;
  box.innerHTML = '<div class="corps"><i class="dos"></i><div class="volet garde"><i class="feuille"></i></div><div class="volet"><i class="couv"><b></b></i></div></div>';
  const body = box.firstChild, [page, cover] = body.querySelectorAll('.volet'); body.insertBefore(half(note, 'droite'), page); cover.append(half(note, 'gauche')); P.append(box);
  return { box, body, page, cover };
}
/** Ouvre (ou referme) le livre posé sur l'écran. Renvoie une promesse tenue à la fin, même si le geste est interrompu. */
export function turn(note, closing = false) {
  stop?.(); if (!note || still.matches || !note.animate) return Promise.resolve();
  const { box, body, page, cover } = build(note), T = closing ? 520 : 860, o = { duration: T, easing: 'linear', fill: 'both', direction: closing ? 'reverse' : 'normal' }; note.classList.add('cachee');
  const run = [
    body.animate([{ transform: 'translate(-25%, 46%) scale(.8)', opacity: 0, easing: 'ease-out' }, { transform: 'translate(-25%, 0) scale(.94)', opacity: 1, offset: 0.26, easing: EASE }, { transform: 'none', opacity: 1 }], o),
    cover.animate([{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(180deg)', offset: 0.24, easing: EASE }, { transform: 'rotateY(0deg)', offset: 0.94 }, { transform: 'rotateY(0deg)' }], o),
    page.animate([{ transform: 'rotateY(179deg)' }, { transform: 'rotateY(179deg)', offset: 0.32, easing: EASE }, { transform: 'rotateY(1deg)', opacity: 1, offset: 0.88 }, { transform: 'rotateY(1deg)', opacity: 0 }], o),
  ];
  sfx.page?.();
  return new Promise((ok) => { const end = () => { if (stop !== end) return; stop = null; clearTimeout(w); for (const r of run) r.cancel(); box.remove(); note.classList.remove('cachee'); ok(); }, w = setTimeout(end, T + 20); stop = end; });
}
