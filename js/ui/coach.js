// Le guide : une bulle, une flèche, une seule idée à la fois, au moment où l'on découvre la chose. Les conseils sont dans data/tutorial.js.
import { S, markDirty } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { haptic } from '../platform/platform.js';
import { TIPS } from '../data/tutorial.js';
import { action, esc, fullHeight } from './dom.js';

let now = null, rest = 0;                                 // conseil affiché ; pause entre deux conseils
export const coaching = () => !!now;
/** Fenêtre la plus haute : la bulle doit passer au-dessus d'elle. */
const top = () => [...document.querySelectorAll('dialog[open]')].at(-1) || document.body;
const rectOf = (at) => { const r = typeof at === 'function' ? at() : at && top().querySelector(at) ? top().querySelector(at).getBoundingClientRect() : at && document.querySelector(at)?.getBoundingClientRect(); return r && (r.width || r.r) ? r : null; };

/**
 * Montre une bulle. at : sélecteur, ou fonction qui renvoie { left, top, width, height }. press : il faut toucher la cible pour continuer.
 * to : la main montre un glisser de la cible jusqu'ici, et l'écran reste libre (hide() pour finir).
 * name : celui qui parle (sans assombrir l'écran). then : la suite.
 */
export function coach({ text, at = null, to = null, press = null, name = '', then = null, low = false }) {
  hide();
  const box = document.createElement('div'); box.className = `coach ${name ? 'voice-of' : ''} ${press ? 'must' : ''} ${to ? 'slide' : ''}`; box.setAttribute('role', 'status');
  box.innerHTML = `${name ? '' : '<i class="spot-l"></i>'}${press || to ? '<svg class="hand" viewBox="0 0 64 72" aria-hidden="true"><defs><linearGradient id="hg" x2=".3" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#c9c4ff"/></linearGradient></defs><g class="o" fill="none" stroke="#fff"><circle cx="20" cy="14" r="13" stroke-width="2.5"/><circle cx="20" cy="14" r="8" stroke-width="1.5" stroke-opacity=".7"/></g><g class="h"><path d="M14.400 15.700C14.400 12.500 16.700 10 20 10s5.600 2.500 5.600 5.700v16.100c.6-2.200 2.500-3.700 4.900-3.700 2.600 0 4.600 1.700 5.100 4.100.9-1.500 2.400-2.400 4.300-2.400 2.700 0 4.700 1.900 5 4.400.8-1 2.100-1.600 3.600-1.600 3.100 0 5.100 2.300 5.100 5.300v11.300C53.600 60.500 46.300 68 35.800 68c-7.700 0-12.300-3.400-16-9.200L7.800 46.300c-1.700-2.700-1-5.600 1.300-7 2-1.200 4-.7 5.300.7Z" fill="url(#hg)" stroke="#4a45a8" stroke-width="2" stroke-linejoin="round"/><path d="M25.600 32v9M35.600 33v8.500M44.900 35.500v7" fill="none" stroke="#8f89d8" stroke-width="1.800" stroke-linecap="round"/><path d="M17.800 17.500c-.1-2.200.6-3.700 2.200-4.300" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></g></svg>' : ''}<div class="tip">${name ? `<b class="who">${esc(name)}</b>` : ''}<p>${esc(text)}</p>${press || to ? '' : '<small aria-hidden="true">▾</small>'}</div>`;
  top().append(box); now = { box, at, to, press, then, low, born: performance.now() };
  box.addEventListener('click', (e) => {
    e.stopPropagation(); if (performance.now() - now.born < 260) return;
    if (!now.press) return done();
    const r = rectOf(now.at); now.miss = (now.miss || 0) + 1;       // cible sortie de l'écran, ou trois touches à côté : on avance quand même
    if (!r || now.miss > 3 || e.clientX > r.left - 14 && e.clientX < r.left + r.width + 14 && e.clientY > r.top - 14 && e.clientY < r.top + r.height + 14) { const f = now.press; done(); f(); }
  });
  frame(); haptic();
}
function done() { const f = now?.then; hide(); sfx.tap(); rest = 1.2; f?.(); }
export function hide() { now?.box.remove(); now = null; }
/** La bulle suit sa cible à chaque image. */
export function frame() {
  if (!now) return;
  if (!now.box.isConnected) { now = null; return; }        // l'écran qui la portait s'est fermé
  const r = rectOf(now.at), tip = now.box.querySelector('.tip'), ring = now.box.querySelector('.spot-l'), hand = now.box.querySelector('.hand'), w = tip.offsetWidth, h = tip.offsetHeight, VW = innerWidth, VH = fullHeight();
  if (ring) { ring.hidden = !r; now.box.classList.toggle('dim', !r); if (r) Object.assign(ring.style, { left: `${r.left - 8}px`, top: `${r.top - 8}px`, width: `${r.width + 16}px`, height: `${r.height + 16}px` }); }
  const cx = r ? r.left + r.width / 2 : VW / 2, above = r ? r.top - h - 26 > 64 : true, y = !r ? VH * 0.4 : above ? r.top - h - 26 : Math.min(VH - h - 12, r.top + r.height + 26), x = Math.max(10, Math.min(VW - w - 10, cx - w / 2));
  tip.style.transform = `translate(${x}px, ${y}px)`; tip.style.setProperty('--tail', `${Math.max(24, Math.min(w - 24, cx - x))}px`); tip.classList.toggle('under', !!r && !above); tip.classList.toggle('free', !r);
  if (hand && r && now.to) { const e = rectOf(now.to), k = ((performance.now() - now.born) / 1900) % 1, m = k < 0.12 ? 0 : k > 0.8 ? 1 : (1 - Math.cos((k - 0.12) / 0.68 * Math.PI)) / 2; if (e) hand.style.transform = `translate(${cx - 19 + (e.left + e.width / 2 - cx) * m}px, ${r.top + r.height * 0.5 - 14 + (e.top + e.height * 0.7 - r.top - r.height * 0.5) * m}px)`; hand.style.opacity = document.body.classList.contains('dragging') ? 0 : k > 0.92 ? (1 - k) / 0.08 : 1; }
  else if (hand && r) hand.style.transform = `translate(${cx - 19}px, ${r.top + r.height * 0.5 - 14}px)`;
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
