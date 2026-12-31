// Petits outils d'interface partagés par toutes les vues.
import { TYPES } from '../data/types.js';
import { S } from '../core/state.js';
import { byId } from '../data/characters.js';
import { faceOf, fondOf, portraitOf, spriteUrl } from './sprites.js';
import { SIGIL } from './figures.js';
import { sfx } from '../core/audio.js';
import { fmt, RANKS, MAX_RANK } from '../core/formulas.js';
import { levelOf } from '../systems/progression.js';

addEventListener('keydown', () => document.body.classList.add('clavier'), true); addEventListener('pointerdown', () => document.body.classList.remove('clavier'), true);
export const $ = (sel, root = document) => root.querySelector(sel);
const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Tout texte venant du catalogue ou d'une sauvegarde passe par ici avant d'entrer dans du HTML. */
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => MAP[c]);

/* ---------- Actions déléguées : <button data-act="nom" data-x="…"> ---------- */
const actions = {};
export const action = (name, fn) => { actions[name] = fn; };
action.run = (name, data = {}) => actions[name]?.(data);
export function bindActions(root = document) {
  root.addEventListener('click', (e) => {
    const el = e.target.closest?.('[data-act]');
    if (el && !el.disabled && el.tagName === 'BUTTON') sfx.tap();
    if (el && !el.disabled) actions[el.dataset.act]?.(el.dataset, el, e);
  });
  root.addEventListener('change', (e) => {
    const el = e.target.closest?.('[data-change]');
    if (el) actions[el.dataset.change]?.({ ...el.dataset, value: el.type === 'checkbox' ? el.checked : el.value }, el, e);
  });
}

/* ---------- Icônes ---------- */
const I = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ${extra || 'stroke-width="2"'} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const icon = {
  gold: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f6c04a"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="#a86f12" stroke-width="2"/></svg>',
  exp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1C13 6 19 9 19 15a7 7 0 0 1-14 0C5 11 8 10 8.500 6 10 7 11.500 5 12 1Z" fill="#63b8e8"/><path d="M12 10C12.500 13 15 14 15 17a3 3 0 0 1-6 0C9 15 11.500 14 12 10Z" fill="#e6f8ff"/></svg>',
  crystals: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1 20 9 12 23 4 9Z" fill="#7ee0e8"/><path d="M12 1 20 9H4ZM12 23 9 9H15Z" fill="#d4fbff"/></svg>',
  energy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 1 4 14H11L9 23 20 9H13Z" fill="#8fe388"/></svg>',
  dust: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2 10 8 16 10 10 12 8 18 6 12 0 10 6 8ZM18 13 19.5 17 23 18.5 19.5 20 18 24 16.500 20 13 18.500 16.500 17Z" fill="#d9b3ff"/></svg>',
  frags: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9 10 2 13 9 8 14ZM15 8 22 11 18 20 12 16Z" fill="#ff9d7c"/><path d="M4 18 8 16 10 21 6 22Z" fill="#ffc7b3"/></svg>',
  arene: I('<path d="M4 20 14 10M14 4l6 6M12 8l4 4M4 4l5 5M20 20l-5-5"/>'),
  spheres: I('<circle cx="12" cy="12" r="5"/><ellipse cx="12" cy="12" rx="10.500" ry="4" transform="rotate(-28 12 12)"/>'),
  collection: I('<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>'),
  runes: I('<path d="M12 2 20.500 7V17L12 22 3.500 17V7Z"/><path d="M9 16V8l6 4-6 0"/>'),
  equipement: I('<path d="M4 9h13a4 4 0 0 1-4 4h-1v4h3v3H6v-3h3v-4a5 5 0 0 1-5-4ZM15 3l5 4"/>'),
  donjons: I('<path d="M4 21V10a8 8 0 0 1 16 0V21M9 21v-8h6v8M4 21h16"/>'),
  quetes: I('<path d="M8 6h12M8 12h12M8 18h12M3.500 6l1 1 1.500-2M3.500 12l1 1 1.500-2M3.500 18l1 1 1.500-2"/>'),
  gear: I('<circle cx="12" cy="12" r="3.200"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'),
  back: I('<path d="M15 4 7 12l8 8"/>', 'stroke-width="2.6"'),
  close: I('<path d="M6 6 18 18M18 6 6 18"/>'),
  lock: I('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
};
/** Icônes des huit emplacements, dans l'ordre de SLOTS. */
export const slotIcon = ['<path d="M19 3 9 13M19 3l-1 5L11 15M9 13l2 2M7 11l6 6M9 15l-5 5"/>', '<path d="M4 14a8 8 0 0 1 16 0v5h-5v-6H9v6H4Z"/>', '<path d="M8 3h8l4 17-4-2-4 2-4-2-4 2Z"/>', '<path d="M8 3 4 6l2 5v9h12v-9l2-5-4-3-4 3Z"/>', '<path d="M2 9h20v6H2ZM9 7h6v10H9Z"/>', '<path d="M7 3h6v10l7 3v4H7Z"/>', '<path d="M5 3c0 7 3 9 7 10 4-1 7-3 7-10M12 13l3 4-3 4-3-4Z"/>', '<circle cx="12" cy="15" r="6"/><path d="M9 5h6l-1 4h-4Z"/>'].map((d) => I(d));
/** Flamme de rang : allumée ou éteinte. */
const FLAME = (on) => `<svg viewBox="0 0 12 16" class="${on ? 'on' : ''}" aria-hidden="true"><path d="M6 0C7 4 11 6 11 10.500A5 5 0 0 1 1 10.500C1 8 3 7.500 3.500 5 5 6 5.500 3 6 0Z"/></svg>`;
export const rankTxt = (n) => `<span class="rank" aria-label="Rang ${RANKS[n]}, ${n} sur ${MAX_RANK}">${Array.from({ length: MAX_RANK }, (_, i) => FLAME(i < n)).join('')}</span>`;
const KEYI = (c, d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3a6 6 0 1 0 5 9.300L16 15.300V18h3v3h3v-4L13.700 8.700A6 6 0 0 0 8 3ZM7 7a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z" fill="${c}"/><path d="M13.700 8.700 22 17v2L13 10Z" fill="${d}"/></svg>`;
Object.assign(icon, {
  punches: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2h8v6l-2 2v7l-2 5-2-5v-7L8 8Z" fill="#dcb76c"/><path d="M12 2h4v6l-2 2v7l-2 5Z" fill="#a8854a"/></svg>',
  eclats: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15 9 3 14 8 10 18Z" fill="#b9c7d1"/><path d="M9 3 14 8 10 18Z" fill="#8fa1ae"/><path d="M14 20 17 11 21 15 19 22Z" fill="#dbe5eb"/></svg>',
  cles: KEYI('#dfe8ee', '#9fb3c2'), armes: KEYI('#e39a5c', '#a8602f'), aube: KEYI('#ffd257', '#f08fb0'),
  larmes: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1C15 8 20 11 20 16a8 8 0 0 1-16 0C4 11 9 8 12 1Z" fill="#ffd9a0"/><path d="M12 1C13 8 16 12 16 16a5 5 0 0 1-4 5Z" fill="#ff9fc0"/></svg>',
});
const one = { cles: ['clé pâle', 'clés pâles'], armes: ['clé de forge', 'clés de forge'], aube: ['clé d\'aube', 'clés d\'aube'], larmes: ['larme d\'aube', 'larmes d\'aube'] };
export const resLabel = (k, n) => (one[k] ? one[k][n > 1 ? 1 : 0] : resName[k]);
export const resName = { gold: 'or', exp: 'expérience', crystals: 'cristaux', energy: 'énergie', dust: 'poussière', frags: 'fragments', eclats: 'éclats', cles: 'clés pâles', armes: 'clés de forge', aube: 'clés d\'aube', larmes: 'larmes d\'aube' };

/* ---------- Fragments HTML ---------- */
/** Emblème d'un élément : le même dessin partout, du portrait au combat. */
export const elIco = (t) => `<svg class="el" viewBox="-20 -30 40 40" role="img" aria-label="${TYPES[t].label}"><circle cy="-10" r="19" fill="#141a30" stroke="${TYPES[t].color}" stroke-width="3"/><g transform="translate(0 -4) scale(.82)">${SIGIL[t]({ glow: TYPES[t].color })}</g></svg>`;
export const typeTag = (t) => `<span class="type" style="--t:${TYPES[t].color}">${elIco(t)}${TYPES[t].label}</span>`;
export const img = (sp, shiny, alt = '') => `<img src="${esc(spriteUrl(sp, shiny))}" alt="${esc(alt)}" draggable="false" loading="lazy">`;
/** Portrait en buste, pour les cartes. */
export const bust = (sp, shiny) => portraitOf(sp) ? `<span class="bust painted whole${shiny ? ' dore' : ''}"><img src="${esc(portraitOf(sp))}" alt="" draggable="false" decoding="async"></span>` : faceOf(sp) ? `<span class="bust painted${shiny ? ' dore' : ''}"${fondOf(sp) ? ` style="background-image:url(${esc(fondOf(sp))})"` : ''}><img src="${esc(faceOf(sp))}" alt="" draggable="false" decoding="async"></span>` : `<span class="bust">${img(sp, shiny)}</span>`;
export const rewardTxt = (r) => Object.entries(r).filter(([, n]) => n).map(([k, n]) => `${fmt(n)} ${resLabel(k, n)}`).join(', ');
/** Ressource en icône : c'est la forme normale à l'écran, le nom reste pour les lecteurs d'écran. */
export const resIco = (k, n, need = '') => `<span class="c-i" ${need} role="img" aria-label="${n} ${esc(resLabel(k, n) || k)}">${icon[k] || ''}${typeof n === 'number' ? fmt(n) : n}</span>`;
export const essIco = (t, n, ok = true) => `<span class="c-i ${ok ? '' : 'no'}" role="img" aria-label="${n} essences ${TYPES[t].label}">${elIco(t)}${n}</span>`;
/** Jeton : une grande icône ronde et son nombre. C'est la forme des récompenses sur les écrans de jeu. */
export const tok = (ico, n, label, cls = '') => `<span class="tok ${cls}" role="img" aria-label="${esc(String(n))} ${esc(label)}"><i>${ico}</i><b>${typeof n === 'number' ? fmt(n) : n}</b></span>`;
export const tokens = (r, cls = '') => Object.entries(r).filter(([, n]) => n).map(([k, n]) => tok(icon[k] || '', n, resLabel(k, n) || k, cls)).join('');
/** Choix par pastilles, à la place d'une liste déroulante. */
export const chips = (act, k, label, opts, val) => `<div class="chips" role="group" aria-label="${esc(label)}"><b>${esc(label)}</b><div>${opts.map(([v, t]) => `<button data-act="${act}" data-k="${k}" data-value="${esc(String(v))}" aria-pressed="${String(v) === String(val)}">${esc(t)}</button>`).join('')}</div></div>`;
export const rewardIco = (r) => Object.entries(r).filter(([, n]) => n).map(([k, n]) => resIco(k, n)).join('');
export const bar = (ratio, color) => `<div class="bar"><i style="transform:scaleX(${Math.min(1, Math.max(0, ratio)).toFixed(4)})${color ? `;background:${color}` : ''}"></i></div>`;
export const costTxt = (cost) => Object.entries(cost).map(([k, n]) => resIco(k, n, `data-need="${k}:${n}"`)).join('');

/** Carte d'un personnage possédé. */
export function monCard(m, { act = 'mon', extra = '', tag = '', foot = '' } = {}) {
  const sp = byId(m.id);
  return `<button class="card ${m.shiny ? 'shiny' : ''} ${m.rank >= MAX_RANK ? 'dawn' : ''}" data-rar="${sp.rarity}" data-rank="${m.rank}" data-act="${act}" data-id="${m.id}" ${extra} aria-label="${esc(sp.name)}, niveau ${m.lvl}">
    ${bust(sp, m.shiny)}${elIco(sp.types[0])}${tag ? `<span class="tag ${tag === 'Équipe' ? 'eq' : ''}">${tag}</span>` : ''}${m.copies ? `<span class="dup" aria-label="${m.copies} doublon${m.copies > 1 ? 's' : ''}">+${m.copies}</span>` : ''}
    <b>${esc(sp.name)}</b>${rankTxt(m.rank)}<span class="lv">${foot || `niv. ${levelOf(m)}`}${m.shiny ? ' <span class="shiny-mark">✦</span>' : ''}</span></button>`;
}

/** Active/désactive les boutons selon les ressources, sans reconstruire la vue. data-need="gold:120" */
export function refreshNeeds() {
  for (const el of document.querySelectorAll('[data-need]')) {
    const [k, n] = el.dataset.need.split(':');
    const ok = (S.res[k] || 0) >= Number(n);
    if (el.tagName === 'BUTTON') { if (el.disabled === ok) el.disabled = !ok; } else el.classList.toggle('no', !ok);
  }
}

/* ---------- Détails : tout texte explicatif se range ici, fermé par défaut ---------- */
const opened = new Set();
export const more = (key, html, label = 'Détails') => `<details class="more" data-more="${key}" ${opened.has(key) ? 'open' : ''}><summary>${label}</summary><div>${html}</div></details>`;
document.addEventListener('toggle', (e) => { const k = e.target.dataset?.more; if (k) { if (e.target.open) opened.add(k); else opened.delete(k); } }, true);

/* ---------- Écran superposé : toujours plein cadre, jamais une boîte ---------- */
let render = null;
/** fn renvoie le contenu : un écran composé (class="scene …"), ou des éléments simples, alors centrés sur le décor.
 *  scene : décor à montrer. Sans précision, celui du lieu ouvert, ou le monde assombri. */
/** Des poussières de lanterne montent derrière les menus. */
export const motes = (n = 12) => `<div class="motes" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i style="--x:${(i * 37 + 11) % 100}%;--s:${2 + (i * 7) % 4}px;--t:${9 + (i * 5) % 9}s;--w:-${(i * 3.7) % 14}s"></i>`).join('')}</div>`;
const still = matchMedia('(prefers-reduced-motion: reduce)');
/** Un écran s'ouvre : la brume s'écarte, les éléments se posent. */
export function unveil(box, inside) {
  if (still.matches) return;
  sfx.open(); inside.querySelectorAll('.cell, .poster-q').forEach((c, i) => c.style.setProperty('--i', i));
  inside.classList.add('fresh'); setTimeout(() => inside.classList.remove('fresh'), 1100);
  box.querySelector(':scope > .curtain')?.remove(); const c = document.createElement('div'); c.className = 'curtain'; box.append(c); setTimeout(() => c.remove(), 640);
}
/** Les fenêtres se superposent : en ouvrir une garde la précédente dessous, « Retour » la retrouve telle quelle. brief(fn) : une fenêtre qu'on ne retrouve jamais (confirmation, butin). */
const under = [], same = (a, b) => a === b || String(a) === String(b);
export const brief = (fn) => Object.assign(fn, { brief: true });
export function openDialog(fn, scene = null) {
  const d = $('#dialog');
  if (!render || !d.open) under.length = 0;
  else { const at = under.findIndex((u) => same(u.fn, fn)); if (at >= 0) under.length = at; else if (!same(render, fn) && !render.brief) under.push({ fn: render, scene: shot, top: d.scrollTop }); }
  put(fn, scene);
}
let shot = null;
function put(fn, scene) { shot = scene; const next = render !== fn || !$('#dialog').open; render = fn; const d = $('#dialog'), here = document.body.classList.contains('panel') ? $('#panel').style.backgroundImage : ''; d.className = 'stage'; d.style.backgroundImage = scene ? `url("${scene}")` : here; d.classList.toggle('veil', !scene && !here); refreshDialog(); if (!d.open) d.showModal(); d.scrollTop = 0; if (next) unveil(d, d.querySelector('.dlg')); }
export function refreshDialog() {
  if (!render) return;
  const d = $('#dialog'), top = d.scrollTop, focus = document.activeElement?.id;
  const typed = [...d.querySelectorAll('textarea')].map((t) => [t.id, t.value]);
  const body = render(), whole = /^\s*<div class="(scene|hero-s)\b/.test(body);
  if (!d.querySelector(':scope > .dlg')) d.innerHTML = `${motes()}<div class="dlg-top"><button class="icon-btn dlg-x" data-act="close" aria-label="Retour">${icon.back}</button></div><div class="dlg"></div>`;
  const box = d.querySelector(':scope > .dlg'); box.className = `dlg ${whole ? '' : 'flow'}${box.classList.contains('fresh') ? ' fresh' : ''}`; box.innerHTML = body;
  for (const [id, v] of typed) { const t = document.getElementById(id); if (t) t.value = v; }   // ne jamais perdre une saisie
  d.scrollTop = top;
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  refreshNeeds();
}
/** Referme la fenêtre du dessus : on retrouve celle d'avant, s'il y en a une. */
export function closeDialog() { const u = under.pop(); if (!u) return closeDialogs(); put(u.fn, u.scene); $('#dialog').scrollTop = u.top; }
export function closeDialogs() { render = null; under.length = 0; const d = $('#dialog'); if (d.open) d.close(); }
/** Range les fenêtres ouvertes quand un écran s'ouvre par-dessus, pour les retrouver au retour. */
export function takeDialogs() { const d = $('#dialog'), l = d.open && render ? [...under, ...(render.brief ? [] : [{ fn: render, scene: shot, top: d.scrollTop }])] : []; closeDialogs(); return l; }
export function restoreDialogs(l) { const top = l.at(-1); under.length = 0; under.push(...l.slice(0, -1)); put(top.fn, top.scene); $('#dialog').scrollTop = top.top; }
export const dialogOpen = () => $('#dialog').open;

/** Confirmation intégrée (confirm() est bloqué dans certains cadres). */
export function ask(text, label, onYes) {
  openDialog(brief(() => `<h2 class="ask">${esc(text)}</h2><div class="row"><button class="btn line grow" data-act="close">Annuler</button><button class="btn danger grow" data-act="yes">${esc(label)}</button></div>`));
  let sure = false; action('yes', () => { if (sure) return; sure = true; closeDialog(); onYes(); });          // deux appuis rapides ne valident qu'une fois
}

/** Hauteur réelle de l'écran. Ajoutée à l'écran d'accueil d'un iPhone, l'app reçoit une hauteur amputée de la barre d'état : on reprend celle du téléphone. */
export function fullHeight() {
  const app = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches, up = innerHeight >= innerWidth, h = Math.max(screen.width, screen.height), gap = h - innerHeight;
  return app && navigator.standalone !== undefined && up && gap > 0 && gap < 130 ? h : innerHeight;
}
const measure = () => document.documentElement.style.setProperty('--H', `${fullHeight()}px`);
measure(); addEventListener('resize', measure); addEventListener('orientationchange', () => setTimeout(measure, 300));
