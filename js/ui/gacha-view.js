// Invocations : bannières, taux réels, pity, révélation et passage instantané.
import { S, markDirty } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { pct } from '../core/formulas.js';
import { RARITY, RARITIES } from '../data/types.js';
import { BANNERS, FILMS, KEYS } from '../data/banners.js';
import { all, pool } from '../data/catalog-provider.js';
import { cost, currentRates, pull, shinyRate, since, star } from '../systems/gacha.js';
import { $, action, esc, icon, img, bar, more, resLabel, slotIcon } from './dom.js';
import { sceneUrl } from './sprites.js';
import { dayIndex } from '../data/events-config.js';
import { FX, fxText } from '../data/runes-config.js';

let root = null, banner = 'perso';
const TABS = Object.fromEntries(['perso', 'armes', 'aube'].map((k) => [k, BANNERS[k].label]));
const SOURCES = { armes: 'Fonderie noyée, boss, mini-boss et quêtes de la semaine. S\'il en manque, les cristaux complètent.', cles: 'Quêtes, donjons, boss, tour, expéditions et trésors de la carte. S\'il en manque, les cristaux complètent.', aube: 'Mini-boss, world boss, tour et expéditions profondes. Elles ne s\'achètent jamais.' };

function price(n) {
  const c = cost(banner, n);
  return `${c.keys ? `${icon[c.key]}${c.keys}` : ''}${c.crystals ? `${icon.crystals}${c.crystals}` : ''}${!c.crystals && c.keys < n ? ` sur ${n}` : ''}` || `${icon[c.key]}0 sur ${n}`;
}
const pullBtn = (n, text) => `<button class="btn ${n === 10 ? 'main' : ''}" data-act="pull" data-n="${n}" ${cost(banner, n).ok && !cost(banner, n).full ? '' : 'disabled'}>${text} ×${n}<span>${price(n)}</span></button>`;
const purse = () => `<div class="purse">${Object.keys(KEYS).map((k) => `<span title="${resLabel(k, 2)}" role="img" aria-label="${S.res[k]} ${resLabel(k, S.res[k])}">${icon[k]}<b class="num">${S.res[k]}</b></span>`).join('')}</div>`;

export function render(view) {
  root = view;
  const tabs = `${purse()}<div class="banners">${Object.entries(TABS).map(([k, x]) => `<button data-act="banner" data-k="${k}" aria-pressed="${k === banner}">${x}</button>`).join('')}</div>`;
  const b = BANNERS[banner], rates = currentRates(banner), n = since(banner), v = star(banner), day = dayIndex(), ep = pool('epique'), side = [ep[day % ep.length], ep[(day + 5) % ep.length]];
  const w = b.weapons, noun = w ? 'arme' : 'créature', full = cost(banner, 1).full;
  view.innerHTML = `<div class="stack">${tabs}
    <div class="poster ${banner}" style='background-image:${sceneUrl(banner === 'aube' ? 1 : 2)}'>
      ${w ? `<div class="blade" data-rar="${b.goal}">${slotIcon[0]}</div>` : `<div class="cast solo">${img(side[0])}${img(v, false, v.name)}${img(side[1])}</div>`}
      <div class="cap" data-rar="${b.goal}"><h2>${esc(v.name)}</h2><p><span class="rar">${RARITY[b.goal].label}</span></p></div>
    </div>
    ${full ? '<div class="note"><b>Coffre plein</b></div>' : ''}
    <div class="pulls">${pullBtn(1, 'Invoquer')}${pullBtn(10, 'Invoquer')}</div>
    <div class="pity" data-rar="${b.goal}"><div class="row between"><span>Garantie</span><b class="num">${n}/${b.hard}</b></div>
      <div class="bar"><i style="transform:scaleX(${n / b.hard})"></i><u style="left:${b.soft / b.hard * 100}%"></u></div></div>
    ${more('gacha', `<ul class="rates">${[...RARITIES].reverse().filter((k) => rates[k] > 0).map((k) => `<li data-rar="${k}"><span class="rar">${RARITY[k].label}</span>${bar(rates[k])}<span>${pct(rates[k], 1)}</span></li>`).join('')}</ul>
      <p>${b.desc} ${n >= b.soft ? `La chance augmente à chaque tirage, et le prochain ${RARITY[b.goal].label.toLowerCase()} sera la vedette.` : `La chance monte à partir du ${b.soft}ᵉ (repère blanc). Avant, un ${RARITY[b.goal].label.toLowerCase()} a ${pct(b.star)} de chances d'être la vedette.`} Le compteur ne se perd jamais. Un ×10 contient au moins une ${noun} épique.</p>
      ${w && v.fx ? `<p><b>${FX[v.fx].label}.</b> ${fxText(v.fx, 0.3)}.</p>` : ''}
      <p>${w ? 'Chaque exemplaire a ses propres jets. Un doublon se fusionne, ou se brise en éclats et en poinçons.' : `Chromatique : ${pct(shinyRate(banner), 1)} par tirage, toutes les stats doublées. Un doublon se fusionne, ou se brise en fragments.`}</p>
      <p><b>Trouver des clés.</b> ${SOURCES[b.key]}</p>
      <label class="check"><input type="checkbox" data-change="skipGacha" ${S.settings.skipGacha ? 'checked' : ''}> Toujours passer l'animation</label>`, 'Taux et détails')}</div>`;
}
export const leave = () => { root = null; };

/* ---------- Révélation ---------- */
let timer = 0, results = null;
function showResults(n, instant) {
  clearTimeout(timer);
  const best = Math.max(...results.map((r) => RARITY[r.rarity].rank));
  sfx.reveal(best);
  const d = $('#summon');
  d.innerHTML = `<div class="summon"><div class="summon-stage"><div class="pulls-grid ${n === 1 ? 'one' : ''} ${instant ? 'instant' : ''}">${results.map((r, i) => `
    <div class="card ${r.shiny ? 'shiny' : ''}" data-rar="${r.rarity}" style="--i:${i}">${r.weapon ? `<span class="blade-s">${slotIcon[0]}</span>` : img(r.sp, r.shiny)}<b>${esc(r.sp.name)}</b><span class="rar small">${RARITY[r.rarity].label}</span>
      ${r.isNew ? '<span class="tag">Nouveau</span>' : ''}${r.star ? '<span class="tag star">Vedette</span>' : ''}${r.shiny ? '<span class="shiny-mark small">✦ Chromatique</span>' : ''}${r.isNew ? '' : '<span class="lv">Doublon</span>'}</div>`).join('')}</div></div>
    <div class="row" style="width:min(100%,560px);margin:auto"><button class="btn line grow" data-act="summonClose">Fermer</button>${pullBtn(n, 'Encore').replace('class="btn ', 'class="btn grow ')}</div></div>`;
}
/** Joue la cinématique si une vidéo est renseignée dans FILMS. Fin, erreur ou bouton Passer : on arrive au résultat. */
function film(d, n) {
  const best = RARITIES[Math.max(...results.map((r) => RARITY[r.rarity].rank))], src = FILMS[best] || FILMS.base;
  if (!src) return false;
  d.innerHTML = `<div class="film"><video src="${esc(src)}" autoplay playsinline ${S.settings.sound ? '' : 'muted'}></video><button class="btn" data-act="reveal" data-n="${n}">Passer</button></div>`;
  const v = $('video', d), end = () => { if (v.isConnected) showResults(n, false); };
  v.addEventListener('ended', end, { once: true }); v.addEventListener('error', end, { once: true });
  v.play().catch(() => { v.muted = true; v.play().catch(end); });
  return true;
}
function doPull(n) {
  results = pull(banner, n);
  if (!results) { sfx.no(); return; }
  const d = $('#summon');
  if (!d.open) d.showModal();
  if (S.settings.skipGacha || matchMedia('(prefers-reduced-motion: reduce)').matches) return showResults(n, true);
  if (film(d, n)) return;
  const top = RARITY[RARITIES[Math.max(...results.map((r) => RARITY[r.rarity].rank))]].color;
  // La couleur du noyau annonce la meilleure rareté du tirage.
  d.innerHTML = `<div class="summon" data-act="reveal" data-n="${n}"><div class="summon-stage"><svg class="orbit" viewBox="0 0 220 220" aria-hidden="true">
      <g class="ring"><path d="M110 18A92 92 0 0 1 202 110" fill="none" stroke="${top}" stroke-width="6" stroke-linecap="round"/><circle cx="110" cy="18" r="8" fill="#f3e7c6"/><path d="M110 202A92 92 0 0 1 18 110" fill="none" stroke="${top}" stroke-opacity=".5" stroke-width="6" stroke-linecap="round"/></g>
      <g class="ring b"><ellipse cx="110" cy="110" rx="70" ry="26" fill="none" stroke="#f3e7c6" stroke-opacity=".7" stroke-width="4"/><circle cx="180" cy="110" r="6" fill="${top}"/></g>
      <g class="core"><path d="M110 66 148 88V132L110 154 72 132V88Z" fill="${top}"/><path d="M110 66 148 88 110 110 72 88Z" fill="#fff" fill-opacity=".55"/><path d="M110 110 148 88V132L110 154Z" fill="#000" fill-opacity=".18"/></g></svg></div>
    <button class="btn full" data-act="reveal" data-n="${n}">Passer</button></div>`;
  sfx.charge();
  timer = setTimeout(() => showResults(n, false), 1080);
}
action('banner', ({ k }) => { banner = k; render(root); });
action('pull', ({ n }) => doPull(Number(n)));
action('reveal', ({ n }) => showResults(Number(n), true));
action('summonClose', () => $('#summon').close());
action('skipGacha', ({ value }) => { S.settings.skipGacha = value; markDirty(); });
export function init() {
  const d = $('#summon');
  d.addEventListener('close', () => { clearTimeout(timer); d.innerHTML = ''; if (root) render(root); });
}
