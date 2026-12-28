// Invocations : bannières, taux réels, pity, révélation et passage instantané.
import { S, markDirty } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { pct } from '../core/formulas.js';
import { BANNERS, FILMS } from '../data/banners.js';
import { cost, currentRates, pull, shinyRate, since, star } from '../systems/gacha.js';
import { $, action, esc, icon, img, bar, openDialog, bust, elIco } from './dom.js';
import { backdrop, itemImg, itemUrl } from './stage-art.js';
import * as Hall from './hall.js';
import { artOf, fondOf, spriteUrl } from './sprites.js';
import { RARITY, RARITIES, TYPES } from '../data/types.js';
import { FX, fxText } from '../data/runes-config.js';

let root = null, banner = 'perso';
const TABS = Object.fromEntries(['perso', 'armes', 'aube'].map((k) => [k, BANNERS[k].label]));
const SOURCES = { armes: 'Donjon d\'équipement, boss, mini-boss et quêtes de la semaine. S\'il en manque, les cristaux complètent.', cles: 'Quêtes, donjons, boss, tour, expéditions et trésors de la carte. S\'il en manque, les cristaux complètent.', aube: 'Mini-boss, world boss, tour et expéditions profondes. Elles ne s\'achètent jamais.' };

function price(n) {
  const c = cost(banner, n);
  return `${c.keys ? `${icon[c.key]}${c.keys}` : ''}${c.crystals ? `${icon.crystals}${c.crystals}` : ''}${!c.crystals && c.keys < n ? ` sur ${n}` : ''}` || `${icon[c.key]}0 sur ${n}`;
}
const pullBtn = (n, text) => `<button class="btn ${n === 10 ? 'main' : ''}" data-act="pull" data-n="${n}" ${cost(banner, n).ok && !cost(banner, n).full ? '' : 'disabled'}>${text} ×${n}<span>${price(n)}</span></button>`;
export function render(view) {
  root = view;
  const b = BANNERS[banner], rates = currentRates(banner), n = since(banner), v = star(banner);
  const w = b.weapons, full = cost(banner, 1).full;
  const kept = view.querySelector(".hall"); view.innerHTML = `${Hall.painted() ? Hall.markup() : ""}<div class="call" data-rar="${b.goal}"><div class="tabs3">${Object.entries(TABS).map(([k, x]) => `<button data-act="banner" data-k="${k}" aria-pressed="${k === banner}">${x}</button>`).join('')}</div>
    <div class="idol"><span class="halo"></span><button class="info orb-btn" data-act="callInfo" aria-label="Taux et détails">i</button>${w ? `<img class="wpn" src="${itemUrl(v.id)}" alt="">` : `<span class="${artOf(v) ? 'star-i' : 'star-i shade'}">${img(v, false, v.name)}</span>`}<div class="title"><h2>${esc(v.name)}</h2><span class="rar">${full ? 'Coffre plein' : RARITY[b.goal].label}</span></div></div>
    <div class="pity"><div class="bar"><i style="transform:scaleX(${n / b.hard})"></i><u style="left:${b.soft / b.hard * 100}%"></u></div><b aria-label="Garantie : ${n} sur ${b.hard}">${n}/${b.hard}</b></div>
    <div class="pulls">${pullBtn(1, 'Appel')}${pullBtn(10, 'Appel')}</div></div>`;
  if (kept) view.querySelector('.hall').replaceWith(kept); else if (Hall.painted()) Hall.wake(view.querySelector('.hall'));
}
const info = () => { const b = BANNERS[banner], rates = currentRates(banner), n = since(banner), v = star(banner), w = b.weapons; return `<h1>${esc(b.label)}</h1><ul class="rates">${[...RARITIES].reverse().filter((k) => rates[k] > 0).map((k) => `<li data-rar="${k}"><span class="rar">${RARITY[k].label}</span>${bar(rates[k])}<span>${pct(rates[k], 1)}</span></li>`).join('')}</ul>
  <p>${b.desc} ${n >= b.soft ? `La chance augmente à chaque tirage, et le prochain ${RARITY[b.goal].label.toLowerCase()} sera la vedette.` : `La chance monte à partir du ${b.soft}ᵉ (repère blanc). Avant, un ${RARITY[b.goal].label.toLowerCase()} a ${pct(b.star)} de chances d'être la vedette.`} Le compteur ne se perd jamais. Un ×10 contient au moins une ${w ? 'arme' : 'créature'} épique.</p>${w && v.fx ? `<p><b>${FX[v.fx].label}.</b> ${fxText(v.fx, 0.3)}.</p>` : ''}
  <p>${w ? 'Chaque exemplaire a ses propres jets. Un doublon se fusionne, ou se brise en éclats et en poinçons.' : `Doré : ${pct(shinyRate(banner), 1)} par tirage, toutes les stats doublées. Un doublon se fusionne, ou se brise en fragments.`}</p><p><b>Clés.</b> ${SOURCES[b.key]}</p>
  <label class="check"><input type="checkbox" data-change="skipGacha" ${S.settings.skipGacha ? 'checked' : ''}> Toujours passer l'animation</label>`; };
action('callInfo', () => openDialog(info));
export const leave = () => { root = null; };

/* ---------- Révélation ---------- */
let timer = 0, results = null;
function showResults(n, instant) {
  clearTimeout(timer);
  const best = Math.max(...results.map((r) => RARITY[r.rarity].rank));
  sfx.reveal(best);
  const d = $('#summon'); d.classList.remove('dark');
  d.innerHTML = `${Hall.painted() ? Hall.markup() : ''}<div class="summon"><div class="summon-stage"><div class="pulls-grid ${n === 1 ? 'one' : ''} ${instant ? 'instant' : ''}">${results.map((r, i) => `
    <div class="card ${r.shiny ? 'shiny' : ''}" data-rar="${r.rarity}" style="--i:${i}">${r.weapon ? `<span class="blade-s">${itemImg(r.sp.id)}</span>` : bust(r.sp, r.shiny) + elIco(r.sp.types[0])}<b>${esc(r.sp.name)}</b><span class="rar small">${RARITY[r.rarity].label}</span>
      ${r.isNew ? '<span class="tag">Nouveau</span>' : ''}${r.star ? '<span class="tag star">Vedette</span>' : ''}${r.shiny ? '<span class="shiny-mark small">✦ Doré</span>' : ''}${r.isNew ? '' : '<span class="lv">Doublon</span>'}</div>`).join('')}</div></div>
    <div class="row" style="width:min(100%,560px);margin:auto"><button class="btn line grow" data-act="summonClose">Fermer</button>${pullBtn(n, 'Encore').replace('class="btn ', 'class="btn grow ')}</div></div>`;
  if (Hall.painted()) Hall.wake(d.querySelector('.hall'));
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
  d.style.backgroundImage = `linear-gradient(#080a16b0, #080a1699), url("${backdrop('cercle')}")`;
  if (!d.open) d.showModal();
  if (S.settings.skipGacha || matchMedia('(prefers-reduced-motion: reduce)').matches) return showResults(n, true);
  if (film(d, n)) return;
  const rank = Math.max(...results.map((r) => RARITY[r.rarity].rank)), top = RARITY[RARITIES[rank]].color;
  // Dans le sanctuaire : la Sphère naît, prend la couleur du meilleur rang, se fissure, puis s'ouvre.
  d.style.backgroundImage = 'none'; d.innerHTML = `${Hall.markup()}<div class="veil-i"></div><button class="btn skip-i" data-act="reveal" data-n="${n}">Passer</button>`;
  const hall = Hall.wake(d.querySelector('.hall')); sfx.charge(); hall.charge(rank > 1 ? '#efe6ff' : top);
  if (rank > 1) timer = setTimeout(() => { hall.charge(top); d.classList.toggle('dark', rank > 2); timer = setTimeout(() => burst(n), rank > 2 ? 1500 : 900); }, 700); else timer = setTimeout(() => burst(n), 1000);
}
/** Les plus rares entrent un par un, en grand. */
function burst(n) {
  const stars = results.filter((r) => !r.weapon && RARITY[r.rarity].rank > 2).slice(0, 4), d = $('#summon'); d.classList.remove('dark');
  const next = () => { const r = stars.shift(); if (!r) return showResults(n, false); const k = RARITY[r.rarity].rank; sfx.reveal(k); d.querySelector('.entry')?.remove(); d.insertAdjacentHTML('afterbegin', Hall.grand(r.sp, k, { color: TYPES[r.sp.types[0]].color, fond: fondOf(r.sp), src: spriteUrl(r.sp, r.shiny), name: esc(r.sp.name), title: esc(r.sp.title) })); d.querySelector('.hall')?.remove(); d.querySelector('.entry').onclick = next; clearTimeout(timer); timer = setTimeout(next, k > 3 ? 7600 : 4600); };
  next();
}
action('banner', ({ k }) => { banner = k; render(root); });
action('pull', ({ n }) => doPull(Number(n)));
action('reveal', ({ n }) => showResults(Number(n), true));
action('summonClose', () => $('#summon').close());
action('skipGacha', ({ value }) => { S.settings.skipGacha = value; markDirty(); });
export function init() {
  const d = $('#summon');
  d.addEventListener('close', () => { clearTimeout(timer); d.classList.remove('dark'); d.innerHTML = ''; if (root) render(root); });
}
