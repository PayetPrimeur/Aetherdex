// Le Hameau : le menu du jeu, ouvert dans le livre (illustration de Romain, découpée par tools/hameau.py).
// Le fond, les sept lieux, les noms et les lueurs sont des éléments séparés : chaque lieu est un vrai bouton, chaque nom un vrai texte.
import { S } from '../core/state.js';
import { ACCESS, isAvailable } from '../data/access-config.js';
import { LIEUX, SCENE } from '../data/hameau.js';
import * as Daily from '../systems/daily.js';
import { chest } from '../systems/idle.js';
import { $, action, fullHeight, icon } from './dom.js';
import { artUrl, drawing } from './stage-art.js';
import { sfx } from '../core/audio.js';
import { toast } from './toasts.js';
import { Gestes } from './gestes.js';
import { markDirty } from '../core/state.js';

/** Lieu : [nom, action, écran, clé d'accès (null : ouvert dès le début), centre du nom sur l'image]. */
const PLACES = {
  echos: ['Échos', 'go', 'echos', null, 190, 445], equipement: ['Équipement', 'go', 'equipement', 'equipement', 750, 544], runes: ['Runes', 'go', 'runes', 'equipement', 441, 941],
  camp: ['Camp', 'go', 'camp', 'arene', 190, 1087], recompenses: ['Récompenses', 'go', 'arene', 'arene', 748, 1089], boutique: ['Boutique', 'go', 'boutique', 'boutique', 204, 1511], evenements: ['Événements', 'events', '', 'evenement', 745, 1516],
};
/** Lumières qui respirent : [x, y, taille, couleur, durée]. */
const LUEURS = [[790, 452, 190, '#ffa23a', 2.1], [441, 706, 330, '#8ff0ea', 4.6], [296, 1030, 230, '#ff9a3c', 1.7], [845, 1212, 270, '#ffc266', 3.4], [90, 1240, 150, '#ffd27a', 2.8], [352, 1275, 150, '#ffe08a', 3.8], [372, 190, 260, '#7fe0dc', 5.2]];
const shut = (k) => PLACES[k][3] && !isAvailable(PLACES[k][3], S.campaign.best);
/** Une alerte par lieu, seulement s'il y a quelque chose à prendre. */
export const alerts = () => ({ recompenses: !shut('recompenses') && (chest().full || Daily.login().ready), boutique: !shut('boutique') && !!Daily.gift() });

const GEAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round" aria-hidden="true"><path d="M10.2 5.1 10.4 2.4 13.6 2.4 13.8 5.1 15.6 5.9 17.6 4.1 19.9 6.4 18.1 8.4 18.9 10.2 21.6 10.4 21.6 13.6 18.9 13.8 18.1 15.6 19.9 17.6 17.6 19.9 15.6 18.1 13.8 18.9 13.6 21.6 10.4 21.6 10.2 18.9 8.4 18.1 6.4 19.9 4.1 17.6 5.9 15.6 5.1 13.8 2.4 13.6 2.4 10.4 5.1 10.2 5.9 8.4 4.1 6.4 6.4 4.1 8.4 5.9Z"/><circle cx="12" cy="12" r="3"/></svg>';
let root = null, geste = null;
const at = (x, y, l, h) => `left:calc(${x}px*var(--s));top:calc(${y}px*var(--s));${l ? `width:calc(${l}px*var(--s));height:calc(${h}px*var(--s))` : ''}`;
export function render(view) {
  const top = view.scrollTop; root = view; const news = alerts();
  view.innerHTML = `<div class="ham"><img class="ham-fond" src="${artUrl('hameau/fond')}" alt="" draggable="false">
    ${Object.entries(LIEUX).map(([k, r]) => { const [name, act, to] = PLACES[k], no = shut(k); return `<button class="lieu ${no ? 'shut' : ''}" data-act="${no ? 'lieuFerme' : act}" data-to="${to}" data-k="${k}" style="${at(r.x, r.y, r.l, r.h)};clip-path:polygon(${r.forme.map(([x, y]) => `${x}% ${y}%`).join(',')})" aria-label="${name}${no ? `, s'ouvre au palier ${ACCESS[PLACES[k][3]] + 1}` : news[k] ? ', quelque chose à prendre' : ''}"><img src="${artUrl(`hameau/${k}`)}" alt="" draggable="false"></button>`; }).join('')}
    ${LUEURS.map(([x, y, d, c, t]) => `<i class="lueur" style="${at(x - d / 2, y - d / 2, d, d)};--c:${c};--t:${t}s"></i>`).join('')}
    <canvas class="gestes" style="${at(0, SCENE.haut, SCENE.l, SCENE.h)}" aria-hidden="true"></canvas>
    ${Object.entries(PLACES).map(([k, [name, , , , x, y]]) => `<b class="nom ${shut(k) ? 'shut' : ''}" style="${at(x, y + SCENE.haut)}" aria-hidden="true">${shut(k) ? `<i class="cad">${drawing('verrou')}</i>` : ''}${name}${news[k] ? '<i class="pip"></i>' : ''}</b>`).join('')}
    <div class="ham-top" style="--y:calc(${SCENE.haut + 52}px*var(--s))"><button data-act="back" aria-label="Reprendre la balade">${icon.back}</button><h1>Hautelampe</h1><button data-act="settings" aria-label="Réglages">${GEAR}</button></div>
    <button class="ham-ville" data-act="travel" data-id="ville" style="--y:calc(${SCENE.haut + 52}px*var(--s))"><img src="${artUrl('lieux/repere-hameau')}" alt="">Aller en ville</button></div>`;
  fit(); view.scrollTop = top; geste?.detruire(); geste = Gestes.monter($('.gestes', view));
  view.onpointerdown = (e) => { const b = e.target.closest?.('.lieu:not(.shut)'); if (b) geste?.jouer(b.dataset.k, 1.1); };
}
export const leave = () => { root = null; geste?.detruire(); geste = null; clearTimeout(wait); };
let wait = 0;
/** À la toute première ouverture, les sept gestes se présentent. Ensuite, seul bouge le lieu où quelque chose attend. */
function greet() {
  if (!geste) return; if (!S.tips.includes('gestes')) { S.tips.push('gestes'); markDirty(); return geste.visite(); }
  const k = Object.entries(alerts()).find(([, on]) => on)?.[0]; if (k) geste.jouer(k);
}
/** L'image se règle sur l'écran : entière en largeur, prolongée en haut et en bas par ses marges peintes. Trop courte, la page défile. */
function fit() {
  const h = root && $('.ham', root); if (!h) return;
  const W = innerWidth, H = fullHeight(), { l, h: hi, haut, bas } = SCENE, tall = hi + haut + bas, s = Math.max(Math.min(W / l, H / hi * 1.04), Math.min(W * 1.06 / l, H / tall)), extra = H - hi * s;
  h.style.setProperty('--s', s.toFixed(4)); h.style.setProperty('--dy', `${(extra > 0 ? Math.max(-haut * s, extra * 0.55 - haut * s) : -haut * s).toFixed(1)}px`); h.style.height = `${Math.max(H, hi * s).toFixed(0)}px`;
}
addEventListener('resize', fit);
/** Le livre s'ouvre : une lumière part du bas, rejoint la lanterne et révèle le Hameau. Au retour d'une rubrique, un simple fondu. */
export function lift(returning) {
  const p = $('#panel'); p.classList.remove('ouvre', 'revient'); if (!returning) sfx.open();
  void p.offsetWidth; p.classList.add(returning ? 'revient' : 'ouvre'); setTimeout(() => p.classList.remove('ouvre', 'revient'), 420);
  clearTimeout(wait); wait = setTimeout(greet, returning ? 700 : 520);
}
action('lieuFerme', ({ k }) => { sfx.no(); const n = ACCESS[PLACES[k][3]]; toast(`${PLACES[k][0]} : gagne ${n > 1 ? `les ${n} premiers combats` : 'le premier combat'} du sentier`); });
