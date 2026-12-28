// Petits outils d'interface partagés par toutes les vues.
import { TYPES, RARITY } from '../data/types.js';
import { S } from '../core/state.js';
import { byId } from '../data/catalog-provider.js';
import { spriteUrl } from './sprites.js';
import { fmt } from '../core/formulas.js';
import { levelOf } from '../systems/progression.js';

export const $ = (sel, root = document) => root.querySelector(sel);
const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Tout texte venant du catalogue ou d'une sauvegarde passe par ici avant d'entrer dans du HTML. */
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => MAP[c]);

/* ---------- Actions déléguées : <button data-act="nom" data-x="…"> ---------- */
const actions = {};
export const action = (name, fn) => { actions[name] = fn; };
export function bindActions(root = document) {
  root.addEventListener('click', (e) => {
    const el = e.target.closest?.('[data-act]');
    if (el && !el.disabled) actions[el.dataset.act]?.(el.dataset, el, e);
  });
  root.addEventListener('change', (e) => {
    const el = e.target.closest?.('[data-change]');
    if (el) actions[el.dataset.change]?.({ ...el.dataset, value: el.type === 'checkbox' ? el.checked : el.value }, el, e);
  });
}

/* ---------- Icônes ---------- */
const I = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
export const icon = {
  gold: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f6c04a"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="#a86f12" stroke-width="2"/></svg>',
  crystals: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1 20 9 12 23 4 9Z" fill="#7ee0e8"/><path d="M12 1 20 9H4ZM12 23 9 9H15Z" fill="#d4fbff"/></svg>',
  energy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 1 4 14H11L9 23 20 9H13Z" fill="#8fe388"/></svg>',
  dust: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2 10 8 16 10 10 12 8 18 6 12 0 10 6 8ZM18 13 19.5 17 23 18.5 19.5 20 18 24 16.500 20 13 18.500 16.500 17Z" fill="#d9b3ff"/></svg>',
  eclats: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 16 10 12 22 8 10Z" fill="#c9d6de"/><path d="M20 8 22 13 19 18 17 13ZM4 9 6 14 4 19 2 14Z" fill="#8d9fac"/></svg>',
  frags: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9 10 2 13 9 8 14ZM15 8 22 11 18 20 12 16Z" fill="#ff9d7c"/><path d="M4 18 8 16 10 21 6 22Z" fill="#ffc7b3"/></svg>',
  arene: I('<path d="M4 20 14 10M14 4l6 6M12 8l4 4M4 4l5 5M20 20l-5-5"/>'),
  spheres: I('<circle cx="12" cy="12" r="5"/><ellipse cx="12" cy="12" rx="10.500" ry="4" transform="rotate(-28 12 12)"/>'),
  collection: I('<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>'),
  runes: I('<path d="M12 2 20.500 7V17L12 22 3.500 17V7Z"/><path d="M9 16V8l6 4-6 0"/>'),
  donjons: I('<path d="M4 21V10a8 8 0 0 1 16 0V21M9 21v-8h6v8M4 21h16"/>'),
  quetes: I('<path d="M8 6h12M8 12h12M8 18h12M3.500 6l1 1 1.500-2M3.500 12l1 1 1.500-2M3.500 18l1 1 1.500-2"/>'),
  gear: I('<circle cx="12" cy="12" r="3.200"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'),
  close: I('<path d="M6 6 18 18M18 6 6 18"/>'),
  lock: I('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
};
export const resName = { gold: 'or', crystals: 'cristaux', energy: 'énergie', dust: 'poussière', eclats: 'éclats', frags: 'fragments' };

/* ---------- Fragments HTML ---------- */
export const typeTag = (t) => `<span class="type" style="--t:${TYPES[t].color}">${TYPES[t].label}</span>`;
export const starTxt = (n) => `<span class="stars" aria-label="${n} étoiles">${'★'.repeat(n)}</span>`;
export const img = (sp, shiny, alt = '') => `<img src="${esc(spriteUrl(sp, shiny))}" alt="${esc(alt)}" draggable="false" loading="lazy">`;
export const rewardTxt = (r) => Object.entries(r).map(([k, n]) => `${fmt(n)} ${resName[k]}`).join(', ');
export const bar = (ratio, color) => `<div class="bar"><i style="transform:scaleX(${Math.min(1, Math.max(0, ratio)).toFixed(4)})${color ? `;background:${color}` : ''}"></i></div>`;
export const costTxt = (cost) => Object.entries(cost).map(([k, n]) => `<span data-need="${k}:${n}">${fmt(n)} ${resName[k]}</span>`).join(' et ');

/** Carte de créature possédée. */
export function monCard(m, { act = 'mon', extra = '', tag = '' } = {}) {
  const sp = byId(m.id);
  return `<button class="card ${m.shiny ? 'shiny' : ''}" data-rar="${sp.rarity}" data-act="${act}" data-id="${m.id}" ${extra} aria-label="${esc(sp.name)}, niveau ${m.lvl}">
    ${img(sp, m.shiny)}${tag ? `<span class="tag">${tag}</span>` : ''}${m.awk ? `<span class="awk">É${m.awk}</span>` : ''}
    <b>${esc(sp.name)}</b>${starTxt(m.stars)}<span class="lv">niv. ${levelOf(m)}${m.shiny ? ' <span class="shiny-mark">✦</span>' : ''}</span></button>`;
}

/** Active/désactive les boutons selon les ressources, sans reconstruire la vue. data-need="gold:120" */
export function refreshNeeds() {
  for (const el of document.querySelectorAll('[data-need]')) {
    const [k, n] = el.dataset.need.split(':');
    const ok = (S.res[k] || 0) >= Number(n);
    if (el.tagName === 'BUTTON') { if (el.disabled === ok) el.disabled = !ok; } else el.classList.toggle('no', !ok);
  }
}

/* ---------- Fenêtre unique ---------- */
let render = null;
export function openDialog(fn) { render = fn; refreshDialog(); const d = $('#dialog'); if (!d.open) d.showModal(); d.scrollTop = 0; }
export function refreshDialog() {
  if (!render) return;
  const d = $('#dialog'), top = d.scrollTop, focus = document.activeElement?.id;
  const typed = [...d.querySelectorAll('textarea')].map((t) => [t.id, t.value]);
  d.innerHTML = `<div class="dlg-top"><button class="icon-btn dlg-x" data-act="close" aria-label="Fermer">${icon.close}</button></div><div class="dlg">${render()}</div>`;
  for (const [id, v] of typed) { const t = document.getElementById(id); if (t) t.value = v; }   // ne jamais perdre une saisie
  d.scrollTop = top;
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  refreshNeeds();
}
export function closeDialog() { render = null; $('#dialog').close(); }
export const dialogOpen = () => $('#dialog').open;

/** Confirmation intégrée (confirm() est bloqué dans certains cadres). */
export function ask(text, label, onYes) {
  openDialog(() => `<h2>${esc(text)}</h2><div class="row"><button class="btn line grow" data-act="close">Annuler</button><button class="btn danger grow" data-act="yes">${esc(label)}</button></div>`);
  action('yes', () => { closeDialog(); onYes(); });
}
