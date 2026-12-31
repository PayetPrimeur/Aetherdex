// La Dernière Lanterne : coffre de veille, améliorations et journal.
import { S, markDirty } from '../core/state.js';
import { on } from '../core/events.js';
import { sfx } from '../core/audio.js';
import * as F from '../core/formulas.js';
import { TYPES, RARITY } from '../data/types.js';
import { FX } from '../data/runes-config.js';
import { tplOf } from '../data/gear-config.js';
import * as I from '../systems/idle.js';
import { levelTeam, teamPlan } from '../systems/progression.js';
import { haptic } from '../platform/platform.js';
import { byId } from '../data/characters.js';
import { $, action, brief, bust, costTxt, elIco, esc, icon, openDialog, refreshNeeds, resIco, resName, tok, tokens } from './dom.js';
import { itemImg, runeImg } from './stage-art.js';
import { LOGIN } from '../data/daily-config.js';
import * as Daily from '../systems/daily.js';
import './collection-view.js';
import './hero-view.js';
import { toast } from './toasts.js';

let root = null;
const log = [];

let tab = 'coffre';
export function render(view) {
  root = view;
  const l = Daily.login(), tabs = `<div class="onglets">${[['coffre', 'Coffre de veille', false], ['jours', 'Connexion', l.ready]].map(([k, t, on]) => `<button data-act="veilleTab" data-k="${k}" aria-pressed="${k === tab}">${t}${on ? '<i class="pip"></i>' : ''}</button>`).join('')}</div>`;
  view.innerHTML = tab === 'jours'
    ? `<div class="tableau plein">${tabs}<div class="feuillet"><div class="defile"><div class="sept">${LOGIN.map((r, i) => `<div class="jour ${i < l.i || (i === l.i && !l.ready) ? 'past' : i === l.i ? 'now' : ''} ${i === 6 ? 'big' : ''}"><small>Jour ${i + 1}</small><span class="toks">${tokens(r)}</span></div>`).join('')}</div></div><button class="btn main big" data-act="loginTake" ${l.ready ? '' : 'disabled'}>${l.ready ? 'Prendre' : 'À demain'}</button></div></div>`
    : `<div class="tableau veillee">${tabs}<div class="vue"><button class="coffre" id="chest" data-act="chest"></button><button class="passe" data-act="veille" aria-label="Historique"><img src="art/livre/historique.webp" alt=""></button>${flow()}</div>
      <div class="feuillet"><div class="gains2" id="chest-gold"></div><span class="chest-fill"><i id="chest-bar"></i></span><p class="duree"><img src="art/livre/sablier.webp" alt=""><small id="chest-time"></small></p>
        <div class="row"><button class="btn" data-act="quick" id="quick"></button><button class="btn main grow laure" data-act="chest">Ouvrir le coffre</button></div></div></div>`;
  if (tab === 'coffre') drawChest(); refreshNeeds();
}
action('veilleTab', ({ k }) => { tab = k; if (root) render(root); });
/** Le bandeau du palier : ce qui remplit le coffre aujourd'hui, et le prochain combat. */
const flow = () => { const best = S.campaign.best; return `<button class="bandeau" data-act="hunt"><span>Palier ${I.lastWon()}</span><i>›</i><b>${F.isBossStage(best) ? 'Gardien' : 'Palier'} ${best}</b></button>`; };
/** À quoi sert l'expérience : l'équipe et ses niveaux, montés d'un seul geste. */
export function march() {
  const p = teamPlan();
  if (!p.list.length) return '<div class="march"><button class="btn main grow" data-act="go" data-to="collection">Former l\'équipe</button></div>';
  return `<div class="march"><div class="squad">${p.list.map((m) => `<button data-act="mon" data-id="${m.id}" aria-label="${esc(byId(m.id).name)}, niveau ${S.mons[m.id].lvl}">${bust(byId(m.id), S.mons[m.id].shiny)}<small>${S.mons[m.id].lvl}</small></button>`).join('')}</div>
    <button class="btn ${p.n ? 'main' : 'line'}" data-act="levelTeam" ${p.n ? '' : 'disabled'}><span>${p.n ? `Niveaux +${p.n}` : 'Niveaux'}</span>${p.full ? '<small>Max</small>' : p.n ? `<small>${costTxt(p.cost)}</small>` : ''}</button></div>`;
}
export const leave = () => { root = null; };

function drawChest() {
  if (!root || !$('#chest-bar')) return;
  const c = I.chest(), q = I.quick(), best = S.campaign.best, now = I.rates(), up = I.step(best), more = (k) => { const [, a, b] = up.find((u) => u[0] === k); return best < 2 ? '' : `<em>+${F.fmt(b - a)}</em>`; };
  $('#chest-bar').style.transform = `scaleX(${c.ratio})`;
  $('#chest').classList.toggle('full', c.full);
  $('#chest').setAttribute('aria-label', `Ouvrir le coffre de veille, rempli à ${Math.floor(c.ratio * 100)} %`);
  const html = [['or', 'gold'], ['exp', 'exp']].map(([img, k]) => `<div role="img" aria-label="${F.fmt(c[k])} ${resName[k]}, ${F.fmt(now[k])} par heure"><img src="art/livre/${img}.webp" alt=""><b>${F.fmt(c[k])}</b><small>${F.fmt(now[k])}/h ${more(k)}</small></div>`).join(''), g = $('#chest-gold');
  if (g.dataset.t !== html) { g.dataset.t = html; g.innerHTML = html; }
  $('#chest-time').textContent = c.full ? 'Plein' : `${F.duration(c.sec)} / ${F.duration(c.cap)}`;
  const label = q.left <= 0 ? 'Demain' : `+2 h ${q.cost ? resIco('crystals', q.cost) : ''}`, b = $('#quick');
  if (b.dataset.t !== label) { b.dataset.t = label; b.innerHTML = label; }
  b.disabled = q.left <= 0 || S.res.crystals < q.cost;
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
  openDialog(brief(() => { const done = performance.now() - born > 1800; return `<div class="scene cof ${done ? 'done' : ''}" data-n="${id}"><div class="plate"><h1>${esc(title)}</h1></div><div class="trunk"><div class="cof-s"><span class="lid"></span><span class="slit"></span>${done ? '' : [0, 3, 1, 4, 2, 5, 3, 4].map((k, i) => `<i class="bit" style="--k:${k};--x:${[-150, -105, -60, -20, 40, 85, 125, 165][i]}px;--y:${[-70, -150, -110, -190, -170, -125, -160, -60][i]}px;--d:${0.86 + i * 0.045}s;--r:${(i % 2 ? 1 : -1) * (140 + i * 40)}deg"></i>`).join('')}</div></div><div class="haul">${lootHtml(l)}${extra}</div><button class="btn main big" data-act="close">Prendre</button></div>`; }));
}
export function addLog(text, rarity = '') { log.unshift(`<li data-rar="${rarity}"><span class="sw"></span><span>${text}</span></li>`); log.length = Math.min(log.length, 30); drawLog(); }
function drawLog() { if ($('#log')) $('#log').innerHTML = log.join('') || '<li><small>Rien encore.</small></li>'; }
action('veille', () => { openDialog(() => '<h1>Historique</h1><ul class="log" id="log"></ul>'); drawLog(); });

export const redraw = () => { if (root) render(root); };
function showChest(l, title) {
  if (!l) return toast('Le coffre est presque vide : reviens dans une minute.');
  sfx.reveal(2); haptic('medium');
  addLog(`Coffre ouvert : +${F.fmt(l.gold)} or, +${F.fmt(l.exp)} expérience`, 'legendaire');
  spoils(title, l);
}

on('battleEnd', (r) => {
  const where = r.title ? esc(r.title) : r.key === 'campaign' ? `Palier ${r.floor}` : r.key === 'raid' ? 'Raid' : r.key === 'tour' ? `Tour ${r.floor}` : `Donjon, étage ${r.floor}`;
  addLog(`${where} : ${r.key === 'raid' ? `${F.fmt(r.score)} dégâts` : r.win ? 'victoire' : 'défaite'}`, r.win ? 'legendaire' : '');
});
setInterval(() => { if (root && !document.hidden) drawChest(); }, 1000);

action('chest', () => showChest(I.openChest(), 'Coffre de veille'));
action('quick', () => showChest(I.useQuick(), 'Veille accélérée'));
action('levelTeam', () => { const n = levelTeam(); if (n) { sfx.reveal(1); haptic('medium'); } else sfx.no(); });
