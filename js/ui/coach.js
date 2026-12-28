// Le guide : une bulle, une flèche, une seule idée à la fois, au moment où l'on découvre la chose. Les conseils sont dans data/tutorial.js.
import { S, markDirty } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { haptic } from '../platform/platform.js';
import { TIPS } from '../data/tutorial.js';
import { action, esc } from './dom.js';

let now = null, rest = 0;                                 // conseil affiché ; pause entre deux conseils
export const coaching = () => !!now;
/** Fenêtre la plus haute : la bulle doit passer au-dessus d'elle. */
const top = () => [...document.querySelectorAll('dialog[open]')].at(-1) || document.body;
const rectOf = (at) => { const r = typeof at === 'function' ? at() : at && top().querySelector(at) ? top().querySelector(at).getBoundingClientRect() : at && document.querySelector(at)?.getBoundingClientRect(); return r && (r.width || r.r) ? r : null; };

/**
 * Montre une bulle. at : sélecteur, ou fonction qui renvoie { left, top, width, height }. press : il faut toucher la cible pour continuer.
 * name : celui qui parle (sans assombrir l'écran). then : la suite.
 */
export function coach({ text, at = null, press = null, name = '', then = null, low = false }) {
  hide();
  const box = document.createElement('div'); box.className = `coach ${name ? 'voice-of' : ''} ${press ? 'must' : ''}`; box.setAttribute('role', 'status');
  box.innerHTML = `${name ? '' : '<i class="spot-l"></i>'}${press ? '<svg class="hand" viewBox="0 0 48 56" aria-hidden="true"><path d="M18 30V8a5 5 0 0 1 10 0v16l12 3a6 6 0 0 1 4 7l-3 14a7 7 0 0 1-7 6H22a8 8 0 0 1-6-3L5 38a4.500 4.500 0 0 1 6-6Z" fill="#fff6e0" stroke="#5c3513" stroke-width="3" stroke-linejoin="round"/></svg>' : ''}<div class="tip">${name ? `<b class="who">${esc(name)}</b>` : ''}<p>${esc(text)}</p>${press ? '' : '<small aria-hidden="true">▾</small>'}</div>`;
  top().append(box); now = { box, at, press, then, low, born: performance.now() };
  box.addEventListener('click', (e) => {
    e.stopPropagation(); if (performance.now() - now.born < 260) return;
    if (!now.press) return done();
    const r = rectOf(now.at); if (r && e.clientX > r.left - 14 && e.clientX < r.left + r.width + 14 && e.clientY > r.top - 14 && e.clientY < r.top + r.height + 14) { const f = now.press; done(); f(); }
  });
  frame(); haptic();
}
function done() { const f = now?.then; hide(); sfx.tap(); rest = 1.2; f?.(); }
export function hide() { now?.box.remove(); now = null; }
/** La bulle suit sa cible à chaque image. */
export function frame() {
  if (!now) return;
  if (!now.box.isConnected) { now = null; return; }        // l'écran qui la portait s'est fermé
  const r = rectOf(now.at), tip = now.box.querySelector('.tip'), ring = now.box.querySelector('.spot-l'), hand = now.box.querySelector('.hand'), w = tip.offsetWidth, h = tip.offsetHeight, VW = innerWidth, VH = innerHeight;
  if (ring) { ring.hidden = !r; now.box.classList.toggle('dim', !r); if (r) Object.assign(ring.style, { left: `${r.left - 8}px`, top: `${r.top - 8}px`, width: `${r.width + 16}px`, height: `${r.height + 16}px` }); }
  const cx = r ? r.left + r.width / 2 : VW / 2, above = r ? r.top - h - 26 > 64 : true, y = !r ? VH * 0.4 : above ? r.top - h - 26 : Math.min(VH - h - 12, r.top + r.height + 26), x = Math.max(10, Math.min(VW - w - 10, cx - w / 2));
  tip.style.transform = `translate(${x}px, ${y}px)`; tip.style.setProperty('--tail', `${Math.max(24, Math.min(w - 24, cx - x))}px`); tip.classList.toggle('under', !!r && !above); tip.classList.toggle('free', !r);
  if (hand && r) hand.style.transform = `translate(${cx - 6}px, ${r.top + r.height * 0.55}px)`;
}

/* ---------- Conseils au fil de la découverte : chacun une seule fois ---------- */
export function watch(dt, ctx) {
  if ((rest -= dt) > 0 || now || !S.settings.tips || !S.hero.cls || ctx.busy) return;
  const t = TIPS.find((k) => !S.tips.includes(k.id) && k.when({ S, ...ctx, sees }));
  if (!t) { rest = 0.3; return; }
  S.tips.push(t.id); markDirty();
  coach({ text: t.text, at: t.at || (t.here ? ctx.here : null) });
}
/** Vrai si l'élément est bien à l'écran, dans la fenêtre du dessus. */
const sees = (q) => { const el = top().querySelector(q); if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.top < innerHeight && r.bottom > 0 && getComputedStyle(el).visibility !== 'hidden'; };
action('tipsAgain', () => { action.run('close'); S.tips = []; S.settings.tips = true; markDirty(); rest = 0.6; });
