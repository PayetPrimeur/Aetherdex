// Donjons, tour et raid : choix de l'étage, combat ou balayage.
import { artUrl, drawing } from './stage-art.js';
import { S } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { fmt } from '../core/formulas.js';
import { TYPES, TYPE_KEYS } from '../data/types.js';
import { DUNGEONS, RUSH, RUNES_PER_RUN, GEAR_PER_RUN, eclatGain, essenceGain, towerReward, raidTier } from '../data/dungeons.js';
import { byId } from '../data/characters.js';
import * as K from '../systems/combat.js';
import * as Zones from '../systems/zones.js';
import * as Exp from '../systems/expedition.js';
import { EXPED, EXTRAS } from '../data/zones-config.js';
import { ZONES } from '../data/world-config.js';
import { teamStats } from '../systems/progression.js';
import { $, action, closeDialog, openDialog, resIco, rewardTxt, refreshNeeds, elIco, esc } from './dom.js';
import { spoils } from './arena-view.js';
import { prepare } from './battle-view.js';
import { openExpedition } from './expedition-view.js';
import { toast } from './toasts.js';

let root = null;
const o = { runs: 2, stopRare: true, floor: { forge: 0, runes: 0, eveil: 0 }, type: null };
const typeOf = (key) => (DUNGEONS[key].chooseType ? (o.type ||= byId(S.team.find(Boolean))?.types[0] || 'feu') : null);

/** Les trois donjons à ressources, rangés sous une seule porte ; l'expédition, la même que sur la carte. */
const CAVES = ['forge', 'runes', 'eveil'], TABLES = ['donjons', 'vague', 'tour', 'raid', 'exped'];
const nameOf = (k) => ({ donjons: 'Donjons', exped: 'Expédition' }[k] || DUNGEONS[k].label);
const isOpen = (k) => (k === 'donjons' ? CAVES.some(K.isUnlocked) : k === 'exped' ? Zones.openExtras().length > 0 : K.isUnlocked(k));
function hallCard() {
  return `<section class="camp-note" data-key="donjons"><h2>Donjons</h2><div class="low"><div class="trio">${CAVES.map((k) => { const on = K.isUnlocked(k), left = on ? K.triesLeft(k) : 0; return `<span><b>${DUNGEONS[k].label.replace(/^Donjon (d'|des |de )?/i, '')}</b>${on ? `<span class="pips" role="img" aria-label="${left} essais restants">${Array.from({ length: Math.max(left, DUNGEONS[k].tries) }, (_, i) => `<i class="${i < left ? 'on' : ''}"></i>`).join('')}</span>` : `<small>Palier ${DUNGEONS[k].unlock}</small>`}</span>`; }).join('')}</div><div class="row"><button class="btn main grow" data-act="go" data-to="caves" ${isOpen('donjons') ? '' : 'disabled'}>Choisir</button></div></div></section>`;
}
function expedCard() {
  const run = Exp.run(), z = run?.zone || Zones.openExtras()[0], first = Object.keys(EXTRAS)[0], c = EXTRAS[z || first].expedition;
  const low = z ? `<p class="vs"><b class="num">${run ? `Étape ${run.step + 1} / ${EXPED.steps}` : Exp.best(z) ? `Profondeur ${Exp.best(z)}` : `${EXPED.steps} portes`}</b></p><div class="row"><button class="btn main grow" data-act="expedOpen" data-z="${z}">${run ? 'Reprendre' : 'Entrer'}</button></div>` : `<p>Ouvre d'abord ${esc(ZONES.find((k) => k.id === first).name)}</p><div class="row"><button class="btn grow" data-act="map">Voir sur la carte</button></div>`;
  return `<section class="camp-note" data-key="exped"><h2>${esc(c.name)}</h2><div class="low">${low}</div></section>`;
}
action('expedOpen', ({ z }) => openExpedition(z));
function card(key) {
  if (key === 'donjons') return hallCard(); if (key === 'exped') return expedCard();
  const d = DUNGEONS[key], open = K.isUnlocked(key), max = K.maxFloor(key), floor = d.sweep ? (o.floor[key] ||= max) : key === 'tour' ? S.tower.floor : 1;
  let low = `<p>Palier ${d.unlock}</p>`;
  if (open && key === 'vague') {
    const n = S.vague.n % RUSH, why = K.blocker(key, S.vague.n + 1);
    low = `<div class="rush in-note"><i style="transform:scaleX(${n / RUSH})"></i><img src="${artUrl('rendus/ncoffre') || ''}" alt=""></div><p class="vs"><b class="num">${n} / ${RUSH}</b><small>combats</small></p><div class="row"><button class="btn main grow" data-act="enter" data-k="vague" data-f="${S.vague.n + 1}" ${why ? 'disabled' : ''}>${why || 'Se lancer'}</button></div>`;
  } else if (open) {
    const why = K.blocker(key, floor), over = floor > d.floors, clear = K.isCleared(key, floor), foe = over ? 0 : K.encounter(key, floor, typeOf(key)).power, mine = teamStats().power, extra = K.extraPrice(key), left = K.triesLeft(key);
    low = `${key === 'raid' ? `<b class="num" style="font-size:20px">${S.raid.best ? fmt(S.raid.best) : '—'}</b>` : `<div class="step">${d.sweep ? `<button data-act="step" data-k="${key}" data-d="-1" ${floor > 1 ? '' : 'disabled'} aria-label="Étage précédent">‹</button>` : ''}<b>Étage ${floor}</b>${d.sweep ? `<button data-act="step" data-k="${key}" data-d="1" ${floor < max ? '' : 'disabled'} aria-label="Étage suivant">›</button>` : ''}</div>
      <p class="vs"><b class="num" style="color:var(--${mine >= foe ? 'good' : 'bad'})">${fmt(mine)}</b><small>contre</small><b class="num">${fmt(foe)}</b></p>`}
      ${d.chooseType ? `<button class="btn" data-act="pickType">Essence ${elIco(typeOf(key))} ${TYPES[typeOf(key)].label}</button>` : ''}
      ${Number.isFinite(left) ? `<div class="pips" role="img" aria-label="${left} essais restants">${Array.from({ length: Math.max(left, d.tries) }, (_, i) => `<i class="${i < left ? 'on' : ''}"></i>`).join('')}</div>` : ''}
      <div class="row">${extra ? `<button class="btn main grow" data-act="buyTry" data-k="${key}" data-need="crystals:${extra}">+1 essai ${resIco('crystals', extra)}</button>` : `${clear ? `<button class="btn grow" data-act="sweep" data-k="${key}" data-f="${floor}" ${why ? 'disabled' : ''}>Balayer</button>` : ''}<button class="btn main grow" data-act="enter" data-k="${key}" data-f="${floor}" ${why ? 'disabled' : ''}>${left <= 0 ? 'Demain' : why && floor <= d.floors ? why : 'Entrer'}</button>`}</div>`;
  }
  return `<section class="camp-note" data-key="${key}"><h2>${d.label}</h2><button class="orb-btn" data-act="gateInfo" data-k="${key}" aria-label="Détails">i</button><div class="low">${low}</div></section>`;
}
/** Cinq portes taillées dans la falaise : place, lueur, et ce qui les distingue. */
const DOOR = { forge: [24, 68, '#ffb45c'], runes: [76, 64, '#8fc4ec'], eveil: [50, 24, '#a9cf83'], donjons: [50, 20, '#8fb4ec'], vague: [80, 47, '#b9a3e8'], tour: [20, 47, '#d5e2f2'], raid: [76, 81, '#ef8468'], exped: [25, 81, '#a9cf83'] };
const SHAPE = {
  forge: '<path d="M16 100V52Q16 14 50 14T84 52V100" fill="none" stroke="#6b4a35" stroke-width="13"/><path d="M8 30 26 10 34 22 16 42ZM92 30 74 10 66 22 84 42Z" fill="#8a93a0"/>',
  runes: '<path d="M14 100 20 30 38 12H62L80 30 86 100" fill="none" stroke="#5f6d80" stroke-width="13" stroke-linejoin="round"/><path d="M50 2V20M44 8 50 14 56 8M13 70 22 64M87 70 78 64" stroke="#bfe6ff" stroke-width="3" fill="none" stroke-linecap="round"/>',
  eveil: '<path d="M14 100C6 60 22 16 50 12 78 16 94 60 86 100" fill="none" stroke="#5d4433" stroke-width="14"/><g fill="#5f9a4c"><ellipse cx="24" cy="30" rx="13" ry="9"/><ellipse cx="50" cy="9" rx="15" ry="9"/><ellipse cx="78" cy="31" rx="13" ry="9"/><ellipse cx="11" cy="62" rx="8" ry="11"/><ellipse cx="89" cy="64" rx="8" ry="11"/></g>',
  tour: '<path d="M12 100V4H26V14H36V4H64V14H74V4H88V100" fill="#8b8a9c"/><path d="M12 100V4H26V100Z" fill="#fff" fill-opacity=".14"/>',
  raid: '<path d="M10 100 14 40 2 10 28 22 50 4 72 22 98 10 86 40 90 100" fill="#4a2a2e"/><path d="M28 34 34 48 42 36 50 50 58 36 66 48 72 34" fill="#f3e3c4"/>',
};
/** Image de chaque porte : le monument du monde où l'on entre. */
const GATE = { donjons: 'barche', exped: 'msouches', forge: 'mcendres', runes: 'mcairns', eveil: 'msouches', tour: 'mseuil', raid: 'titan-ombre', vague: 'egare-ombre' };
const portal = (key) => { const [x, y, c] = DOOR[key], open = isOpen(key); return `<button class="portal ${open ? '' : 'off'}" style="--x:${x}%;--y:${y}%;--c:${c}" data-act="toGate" data-k="${key}" aria-pressed="${key === at()}">${artUrl(`rendus/${GATE[key]}`) ? `<img src="${artUrl(`rendus/${GATE[key]}`)}" alt=""><i class="halo-g"></i>${open ? "" : `<span class="shut">${drawing("verrou")}</span>`}` : `<svg viewBox="0 0 100 104" aria-hidden="true"><defs><radialGradient id="d${key}" cy=".75"><stop stop-color="#fff8e0"/><stop offset=".3" stop-color="${c}"/><stop offset="1" stop-color="#1a100b"/></radialGradient></defs><ellipse cx="50" cy="101" rx="50" ry="6" fill="#000" fill-opacity=".4"/>${key === 'tour' || key === 'raid' ? SHAPE[key] : ''}<path class="glow" d="M22 100V56Q22 24 50 24T78 56V100Z" fill="url(#d${key})"/>${key === 'tour' || key === 'raid' ? '' : SHAPE[key]}${open ? '' : '<path d="M36 66V58A14 14 0 0 1 64 58V66" fill="none" stroke="#d9c9a2" stroke-width="6"/><rect x="31" y="66" width="38" height="28" rx="5" fill="#c99a4c"/>'}</svg>`}<b>${nameOf(key)}</b></button>`; };
/** Deux écrans, une seule vue : les cinq combats, et les trois donjons derrière la première porte. */
let deep = false; const at = () => (deep ? o.cave ||= 'forge' : o.at ||= 'donjons');
export const Caves = { render: (v) => render(v, true), leave: () => leave() };
export function render(view, caves = false) {
  root = view; deep = caves;
  view.innerHTML = `<div class="cliff"><div class="doors">${(deep ? CAVES : TABLES).map(portal).join('')}</div>${card(at())}</div>`;
  refreshNeeds();
}
/** Raccourci du bas de l'écran : droit à la Déferlante. */
action('rush', () => { o.at = 'vague'; action.run('go', { to: 'donjons' }); });
action('toGate', ({ k }) => { if (k === at() && k === 'donjons' && isOpen(k)) return action.run('go', { to: 'caves' }); if (deep) o.cave = k; else o.at = k; draw(); });
const draw = () => { if (root) render(root, deep); };
action('step', ({ k, d }) => { o.floor[k] = Math.min(K.maxFloor(k), Math.max(1, o.floor[k] + Number(d))); draw(); });
action('gateInfo', ({ k }) => { const d = DUNGEONS[k], n = o.floor[k] || 1, gain = { forge: `${GEAR_PER_RUN} pièces, environ ${eclatGain(n)} éclats, parfois une clé de forge. Légendaires à partir de l'étage 4`, runes: `${RUNES_PER_RUN} runes et de la poussière. Mythiques à partir de l'étage 5`, eveil: `Environ ${essenceGain(n)} essences et des fragments`, tour: rewardTxt(towerReward(S.tower.floor)), vague: 'Or, poussière et éclats à chaque combat. Essences et fragments toutes les 10 victoires. Une arme sur quatre est légendaire', raid: S.raid.best ? `Ton rang : ${raidTier(S.raid.best)}` : 'Pas encore de record' }[k];
  openDialog(() => `<h1>${d.label}</h1><p>${d.desc}</p><p>${gain}.</p>${d.sweep ? `<p>Un étage gagné se balaie : tu reçois les récompenses sans rejouer. Deux essais gratuits par jour, puis deux de plus en cristaux. Une défaite ne coûte rien.</p><label class="check"><input type="checkbox" data-change="stopRare" ${o.stopRare ? 'checked' : ''}> Arrêter sur une rune légendaire</label>` : ''}`); });
action('pickType', () => openDialog(() => `<h1>Essence</h1><div class="punches">${TYPE_KEYS.map((t) => `<button data-act="dtype" data-v="${t}" aria-pressed="${t === typeOf('eveil')}">${elIco(t)}<small>${TYPES[t].label}</small><b class="num">${S.res.essence[t] || 0}</b></button>`).join('')}</div>`));
export const leave = () => { root = null; };

action('buyTry', ({ k }) => { const ok = K.buyTry(k); if (ok) sfx.ok(); else sfx.no(); draw(); });
action('stopRare', ({ value }) => { o.stopRare = value; });
action('dtype', ({ v }) => { o.type = v; closeDialog(); draw(); });
action('enter', ({ k, f }) => {
  const floor = Number(f);
  if (!prepare(k, floor, typeOf(k))) return toast(K.blocker(k, floor) || 'Un combat est déjà en cours.');
  if (k in o.floor) o.floor[k] = 0;                          // après une victoire, on vise l'étage suivant
});
action('sweep', ({ k, f }) => {
  const r = K.sweep(k, Number(f), o.runs, { type: typeOf(k), stopRare: o.stopRare });
  if (!r?.done) { sfx.no(); return toast(r?.reason || 'Étage pas encore gagné.'); }
  sfx.reveal(2);
  spoils('Butin', r.loot);
});
