// La Dernière Lanterne : coffre de veille, améliorations et journal.
import { S, markDirty } from '../core/state.js';
import { on } from '../core/events.js';
import { sfx } from '../core/audio.js';
import * as F from '../core/formulas.js';
import { TYPES, RARITY } from '../data/types.js';
import { SETS } from '../data/runes-config.js';
import * as I from '../systems/idle.js';
import { UPGRADES, upgradeQuote, buyUpgrade } from '../systems/progression.js';
import { haptic } from '../platform/platform.js';
import { $, action, esc, icon, img, openDialog, refreshNeeds } from './dom.js';
import { toast } from './toasts.js';

let root = null;
const log = [];

const chestSvg = `<svg viewBox="0 0 120 100" aria-hidden="true"><ellipse cx="60" cy="92" rx="48" ry="6" fill="#000" fill-opacity=".3"/><path d="M14 44h92v40a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6Z" fill="#6a4a3c"/><path d="M14 44h92v10H14Z" fill="#543a30"/>
  <g class="lid"><path d="M14 46C14 22 32 12 60 12s46 10 46 34Z" fill="#7d5846"/><path d="M27 46C27 26 38 14 48 12h24C82 14 93 26 93 46h-10C83 30 76 20 68 18H52C44 20 37 30 37 46Z" fill="#d9b36a"/></g>
  <path d="M27 46h10v44H27ZM83 46h10v44H83Z" fill="#d9b36a"/><path d="M50 40h20v14l-10 9-10-9Z" fill="#f3e7c6"/><circle cx="60" cy="49" r="3.4" fill="#543a30"/></svg>`;

export function render(view) {
  root = view;
  view.innerHTML = `<div class="stack" style="gap:20px">
      <div class="lantern"><button class="chest" id="chest" data-act="chest">${chestSvg}<span class="chest-fill"><i id="chest-bar"></i></span></button>
        <div class="grow stack" style="gap:8px"><div><b id="chest-gold"></b><br><small id="chest-time"></small></div><button class="btn main" data-act="chest">Ouvrir le coffre</button><button class="btn line" data-act="quick" id="quick"></button></div></div>
      <section class="stack"><div class="row between"><h2>Améliorations</h2><div class="seg" id="buyseg"></div></div><div class="ups" id="ups"></div></section>
      <section class="stack" style="gap:8px"><h2>Journal</h2><ul class="log" id="log"></ul></section></div>`;
  drawUps(); drawLog(); drawChest();
}
export const leave = () => { root = null; };

function drawChest() {
  if (!root) return;
  const c = I.chest(), q = I.quick();
  $('#chest-bar').style.transform = `scaleX(${c.ratio})`;
  $('#chest').classList.toggle('full', c.full);
  $('#chest').setAttribute('aria-label', `Ouvrir le coffre de veille, rempli à ${Math.floor(c.ratio * 100)} %`);
  $('#chest-gold').textContent = `${F.fmt(c.gold)}\u00a0or en réserve`;
  $('#chest-time').textContent = c.full ? 'Plein : ouvre-le pour relancer la récolte' : `${F.duration(c.sec)} sur ${F.duration(c.cap)}`;
  const label = q.left <= 0 ? 'Veille accélérée épuisée' : `Avancer de 2 h, ${q.cost ? `${q.cost} cristaux` : 'gratuit'}`;
  const b = $('#quick');
  if (b.textContent !== label) b.textContent = label;
  b.disabled = q.left <= 0 || S.res.crystals < q.cost;
}

function drawUps() {
  if (!root) return;
  $('#buyseg').innerHTML = [[1, '×1'], [10, '×10'], [0, 'Max']].map(([n, t]) => `<button data-act="buyn" data-n="${n}" aria-pressed="${S.settings.buy === n}">${t}</button>`).join('');
  $('#ups').innerHTML = Object.entries(UPGRADES).map(([k, u]) => {
    const q = upgradeQuote(k);
    return `<div class="up"><h3>${u.label} <small>niv. ${S.upgrades[k]}</small></h3>${q.max
      ? '<button class="btn" disabled>Maximum</button>'
      : `<button class="btn" data-act="upgrade" data-k="${k}" data-need="gold:${q.cost}"><span>${F.fmt(q.cost)}</span><small>or, +${q.n}</small></button>`}<small>${u.desc()}</small></div>`;
  }).join('');
  refreshNeeds();
}

/* ---------- Butin (partagé avec les autres écrans) ---------- */
export function lootHtml(l) {
  const line = (k, label, n) => (n >= 1 ? `<li>${icon[k]}<b>+${F.fmt(n)}</b><small>${label}</small></li>` : '');
  const ess = Object.entries(l.essence || {}).map(([t, n]) => `<li><span class="sw" style="background:${TYPES[t].color}"></span><b>+${n}</b><small>${TYPES[t].label}</small></li>`).join('');
  const runes = [...(l.runes || [])].sort((a, b) => RARITY[b.rarity].rank - RARITY[a.rarity].rank || b.grade - a.grade);
  return `<ul class="loot">${line('gold', 'or', l.gold)}${line('crystals', 'cristaux', l.crystals)}${line('dust', 'poussière', l.dust)}${line('frags', 'fragments', l.frags)}${ess}</ul>
    ${(l.mons || []).map((m) => `<p class="row" data-rar="${m.sp.rarity}"><span class="mini">${img(m.sp, m.shiny)}</span><span><b class="rar">${esc(m.sp.name)}</b> ${m.shiny ? '<span class="shiny-mark">✦ chromatique</span>' : ''}<br><small>${m.isNew ? 'Rejoint ta collection' : m.echo ? '+1 écho' : `+${m.frags} fragments`}</small></span></p>`).join('')}
    ${runes.length ? `<div class="gems">${runes.slice(0, 12).map((r) => `<button class="gem-btn" data-rar="${r.rarity}" data-act="rune" data-id="${esc(r.uid)}" ${S.runes[r.uid] ? '' : 'disabled'} aria-label="Rune ${SETS[r.set].label}, ${RARITY[r.rarity].label}"><span class="gem">${r.slot}</span><small>${SETS[r.set].label}</small></button>`).join('')}${runes.length > 12 ? `<small>et ${runes.length - 12} autres</small>` : ''}</div>` : ''}`;
}
export function addLog(text, rarity = '') { log.unshift(`<li data-rar="${rarity}"><span class="sw"></span><span>${text}</span></li>`); log.length = Math.min(log.length, 30); drawLog(); }
function drawLog() { if (root) $('#log').innerHTML = log.join('') || '<li><small>Tes victoires et captures s\'inscrivent ici.</small></li>'; }

function showChest(l, title) {
  if (!l) return toast('Le coffre est presque vide : reviens dans une minute.');
  sfx.reveal(2); haptic('medium');
  addLog(`Coffre ouvert : +${F.fmt(l.gold)} or`, 'legendaire');
  openDialog(() => `<h1>${title}</h1><p class="small">${F.duration(l.sec)} de récolte${l.full ? ', coffre plein' : ''}</p>${lootHtml(l)}<button class="btn main full" data-act="close">Continuer</button>`);
}

on('upgrades', drawUps);
on('battleEnd', (r) => {
  const where = r.key === 'campaign' ? `Palier ${r.floor}` : r.key === 'raid' ? 'Raid' : r.key === 'tour' ? `Tour ${r.floor}` : `Donjon, étage ${r.floor}`;
  addLog(`${where} : ${r.key === 'raid' ? `${F.fmt(r.score)} dégâts` : r.win ? 'victoire' : 'défaite'}`, r.win ? 'legendaire' : '');
  for (const m of r.loot.mons) addLog(`${esc(m.sp.name)} capturé${m.shiny ? ' (chromatique)' : ''}`, m.sp.rarity);
});
setInterval(() => { if (root && !document.hidden) drawChest(); }, 1000);
setInterval(() => { if (root && S.settings.buy === 0 && !document.hidden) drawUps(); }, 1500);

action('chest', () => showChest(I.openChest(), 'Coffre de veille'));
action('quick', () => showChest(I.useQuick(), 'Veille accélérée'));
action('buyn', ({ n }) => { S.settings.buy = Number(n); markDirty(); drawUps(); });
action('upgrade', ({ k }) => { if (buyUpgrade(k)) { sfx.ok(); haptic(); } else sfx.no(); });
