// La Dernière Lanterne : coffre de veille, améliorations et journal.
import { S, markDirty } from '../core/state.js';
import { on } from '../core/events.js';
import { sfx } from '../core/audio.js';
import * as F from '../core/formulas.js';
import { TYPES, RARITY } from '../data/types.js';
import { FX } from '../data/runes-config.js';
import { tplOf } from '../data/gear-config.js';
import * as I from '../systems/idle.js';
import { UPGRADES, levelTeam, teamPlan, upgradeQuote, buyUpgrade } from '../systems/progression.js';
import { haptic } from '../platform/platform.js';
import { byId } from '../data/characters.js';
import { $, action, bust, costTxt, elIco, esc, icon, openDialog, refreshNeeds, resIco, tok, tokens } from './dom.js';
import { artUrl, drawing, itemImg, runeImg } from './stage-art.js';
import { HEROES } from '../data/hero-config.js';
import { orb } from './collection-view.js';
import './hero-view.js';
import { toast } from './toasts.js';

let root = null;
const log = [];
const g24 = (d) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>`;
const BOOST = { train: g24('M14 3h7v7l-9 9-3-3-3 3-2-2 3-3-3-3Z'), guard: g24('M12 2 21 5v7q-1 7-9 10-8-3-9-10V5Z'), gold: icon.gold, beacon: g24('M9 3h6l1 3H8ZM8 7h8l2 11H6ZM5 19h14v2H5Z') };

const chestSvg = `<svg viewBox="0 0 120 100" aria-hidden="true"><ellipse cx="60" cy="92" rx="48" ry="6" fill="#000" fill-opacity=".3"/><path d="M14 44h92v40a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6Z" fill="#6a4a3c"/><path d="M14 44h92v10H14Z" fill="#543a30"/>
  <g class="lid"><path d="M14 46C14 22 32 12 60 12s46 10 46 34Z" fill="#7d5846"/><path d="M27 46C27 26 38 14 48 12h24C82 14 93 26 93 46h-10C83 30 76 20 68 18H52C44 20 37 30 37 46Z" fill="#d9b36a"/></g>
  <path d="M27 46h10v44H27ZM83 46h10v44H83Z" fill="#d9b36a"/><path d="M50 40h20v14l-10 9-10-9Z" fill="#f3e7c6"/><circle cx="60" cy="49" r="3.4" fill="#543a30"/></svg>`;

export function render(view) {
  root = view;
  view.innerHTML = `<div class="camp-s">${flow()}<button class="chest" id="chest" data-act="chest">${artUrl('rendus/ncoffre') ? `<img src="${artUrl('rendus/ncoffre')}" alt="">` : chestSvg}</button>
      <div class="glean"><b id="chest-gold"></b><span class="chest-fill"><i id="chest-bar"></i></span><small id="chest-time"></small></div>
      <div class="row"><button class="btn line grow" data-act="quick" id="quick"></button><button class="btn main grow" data-act="chest">Ouvrir</button></div>
      ${march()}
      <div class="boosts" id="ups"></div>
      <div class="row between"><div class="seg" id="buyseg"></div><div class="orbs">${orb('heart', HEROES[S.hero.cls]?.job || 'Classe', 'classes')}${orb('book', 'Journal', 'journal')}</div></div></div>`;
  drawUps(); drawChest();
}
/** Ce qui remplit le coffre : le dernier palier gagné. À côté, le prochain et ce qu'il ajoute. */
function flow() {
  const best = S.campaign.best, now = I.rates(), up = I.step(best), plus = (k) => { const [, a, b] = up.find((u) => u[0] === k); return best < 2 ? '' : `<em>+${F.fmt(b - a)}</em>`; };
  return `<div class="flow"><div><b>Palier ${I.lastWon()}</b><p>${resIco('gold', now.gold)}${resIco('exp', now.exp)}<small>/h</small></p></div>
    <button class="btn main" data-act="hunt"><span>${F.isBossStage(best) ? 'Gardien' : 'Palier'} ${best}</span>${best < 2 ? '' : `<small>${plus('gold')}${icon.gold}${plus('exp')}${icon.exp}</small>`}</button></div>`;
}
/** À quoi sert l'expérience : l'équipe et ses niveaux, montés d'un seul geste. */
function march() {
  const p = teamPlan();
  if (!p.list.length) return '<div class="march"><button class="btn main grow" data-act="go" data-to="collection">Former l\'équipe</button></div>';
  return `<div class="march"><div class="squad">${p.list.map((m) => `<button data-act="mon" data-id="${m.id}" aria-label="${esc(byId(m.id).name)}, niveau ${S.mons[m.id].lvl}">${bust(byId(m.id), S.mons[m.id].shiny)}<small>${S.mons[m.id].lvl}</small></button>`).join('')}</div>
    <button class="btn ${p.n ? 'main' : 'line'}" data-act="levelTeam" ${p.n ? '' : 'disabled'}><span>${p.n ? `Niveaux +${p.n}` : 'Niveaux'}</span>${p.full ? '<small>Max</small>' : p.n ? `<small>${costTxt(p.cost)}</small>` : ''}</button></div>`;
}
export const leave = () => { root = null; };

function drawChest() {
  if (!root) return;
  const c = I.chest(), q = I.quick();
  $('#chest-bar').style.transform = `scaleX(${c.ratio})`;
  $('#chest').classList.toggle('full', c.full);
  $('#chest').setAttribute('aria-label', `Ouvrir le coffre de veille, rempli à ${Math.floor(c.ratio * 100)} %`);
  $('#chest-gold').innerHTML = resIco('gold', c.gold) + resIco('exp', c.exp);
  $('#chest-time').textContent = c.full ? 'Plein' : `${F.duration(c.sec)} / ${F.duration(c.cap)}`;
  const label = q.left <= 0 ? 'Demain' : `+2 h ${q.cost ? resIco('crystals', q.cost) : ''}`, b = $('#quick');
  if (b.dataset.t !== label) { b.dataset.t = label; b.innerHTML = label; }
  b.disabled = q.left <= 0 || S.res.crystals < q.cost;
}

function drawUps() {
  if (!root) return;
  $('#buyseg').innerHTML = [[1, '×1'], [10, '×10'], [0, 'Max']].map(([n, t]) => `<button data-act="buyn" data-n="${n}" aria-pressed="${S.settings.buy === n}">${t}</button>`).join('');
  $('#ups').innerHTML = Object.entries(UPGRADES).map(([k, u]) => {
    const q = upgradeQuote(k);
    return `<button class="boost" data-act="upgrade" data-k="${k}" ${q.max ? 'disabled' : `data-need="gold:${q.cost}"`} aria-label="${u.label}, niveau ${S.upgrades[k]}. ${u.desc()}"><i>${BOOST[k]}</i><b>${u.label}</b><span class="num">${S.upgrades[k]}</span>${q.max ? '<small>Max</small>' : `<small>+${q.n}</small>${resIco('gold', q.cost)}`}</button>`;
  }).join('');
  refreshNeeds();
}

/* ---------- Butin (partagé avec les autres écrans) ---------- */
export function lootHtml(l) {
  const ess = Object.entries(l.essence || {}).map(([t, n]) => tok(elIco(t), n, `essences ${TYPES[t].label}`)).join('');
  const main = Object.fromEntries(['gold', 'exp', 'crystals', 'cles', 'armes', 'aube', 'larmes', 'dust', 'frags', 'eclats', 'punches'].map((k) => [k, Math.floor(l[k] || 0)]));
  const runes = [...(l.runes || [])].sort((a, b) => RARITY[b.rarity].rank - RARITY[a.rarity].rank);
  const gear = [...(l.gear || [])].sort((a, b) => RARITY[tplOf(b).rarity].rank - RARITY[tplOf(a).rarity].rank);
  const gems = [...gear.map((i) => [i.uid, 'gear', tplOf(i).rarity, itemImg(i), tplOf(i).name, !!S.gear[i.uid]]), ...runes.map((r) => [r.uid, 'rune', r.rarity, runeImg(r.kind, r.rarity), `Rune ${FX[r.kind].label}`, !!S.runes[r.uid]])];
  return `<div class="toks">${tokens(main)}${ess}</div>
    ${gems.length ? `<div class="gems">${gems.slice(0, 12).map(([id, act, rar, glyph, name, still]) => `<button class="gem-btn" data-rar="${rar}" data-act="${act}" data-id="${esc(id)}" ${still ? '' : 'disabled'} aria-label="${esc(name)}, ${RARITY[rar].label}"><span class="cell" style="display:block"><span class="in">${glyph}</span></span></button>`).join('')}${gems.length > 12 ? `<small>+${gems.length - 12}</small>` : ''}</div>` : ''}`;
}
/** Écran de butin (peinture de Romain) : le coffre s'ouvre une fois, la lumière sort, pièces et gemmes jaillissent, puis le butin se pose. */
let burst = 0;
export function spoils(title, l, extra = '') {
  const id = ++burst, born = performance.now();
  openDialog(() => { const done = performance.now() - born > 1800; return `<div class="scene cof ${done ? 'done' : ''}" data-n="${id}"><div class="plate"><h1>${esc(title)}</h1></div><div class="trunk"><div class="cof-s"><span class="lid"></span><span class="slit"></span>${done ? '' : [0, 3, 1, 4, 2, 5, 3, 4].map((k, i) => `<i class="bit" style="--k:${k};--x:${[-150, -105, -60, -20, 40, 85, 125, 165][i]}px;--y:${[-70, -150, -110, -190, -170, -125, -160, -60][i]}px;--d:${0.86 + i * 0.045}s;--r:${(i % 2 ? 1 : -1) * (140 + i * 40)}deg"></i>`).join('')}</div></div><div class="haul">${lootHtml(l)}${extra}</div><button class="btn main big" data-act="close">Prendre</button></div>`; });
}
export function addLog(text, rarity = '') { log.unshift(`<li data-rar="${rarity}"><span class="sw"></span><span>${text}</span></li>`); log.length = Math.min(log.length, 30); drawLog(); }
function drawLog() { if ($('#log')) $('#log').innerHTML = log.join('') || '<li><small>Rien encore.</small></li>'; }
action('journal', () => { openDialog(() => '<h1>Journal</h1><ul class="log" id="log"></ul>'); drawLog(); });

function showChest(l, title) {
  if (!l) return toast('Le coffre est presque vide : reviens dans une minute.');
  sfx.reveal(2); haptic('medium');
  addLog(`Coffre ouvert : +${F.fmt(l.gold)} or, +${F.fmt(l.exp)} expérience`, 'legendaire');
  spoils(title, l);
}

on('upgrades', drawUps);
on('battleEnd', (r) => {
  const where = r.title ? esc(r.title) : r.key === 'campaign' ? `Palier ${r.floor}` : r.key === 'raid' ? 'Raid' : r.key === 'tour' ? `Tour ${r.floor}` : `Donjon, étage ${r.floor}`;
  addLog(`${where} : ${r.key === 'raid' ? `${F.fmt(r.score)} dégâts` : r.win ? 'victoire' : 'défaite'}`, r.win ? 'legendaire' : '');
});
setInterval(() => { if (root && !document.hidden) drawChest(); }, 1000);
setInterval(() => { if (root && S.settings.buy === 0 && !document.hidden) drawUps(); }, 1500);

action('chest', () => showChest(I.openChest(), 'Coffre de veille'));
action('quick', () => showChest(I.useQuick(), 'Veille accélérée'));
action('levelTeam', () => { const n = levelTeam(); if (n) { sfx.reveal(1); haptic('medium'); } else sfx.no(); });
action('buyn', ({ n }) => { S.settings.buy = Number(n); markDirty(); drawUps(); });
action('upgrade', ({ k }) => { if (buyUpgrade(k)) { sfx.ok(); haptic(); } else sfx.no(); });
