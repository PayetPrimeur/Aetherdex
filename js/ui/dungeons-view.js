// Donjons, tour et raid : choix de l'étage, combat ou balayage.
import { S } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { fmt } from '../core/formulas.js';
import { TYPES, TYPE_KEYS } from '../data/types.js';
import { DUNGEONS, runeGrades, essenceGain, towerReward, raidTier } from '../data/dungeons.js';
import { VEINS, VEIN_KEYS, veinOf, gearTiers } from '../data/gear-config.js';
import { byId, pool } from '../data/catalog-provider.js';
import * as K from '../systems/combat.js';
import { teamStats } from '../systems/progression.js';
import { action, img, openDialog, rewardTxt } from './dom.js';
import { lootHtml } from './arena-view.js';
import { sceneUrl } from './sprites.js';
import { toast } from './toasts.js';

let root = null;
const o = { runs: 10, stopRare: true, floor: { runes: 0, eveil: 0, forge: 0 }, type: null, vein: null };
const SCENE = { runes: 1, eveil: 2, forge: 4, tour: 3, raid: 4 };
const FACE = { runes: ['roche', 'acier'], eveil: ['fee', 'plante'], forge: ['feu', 'acier'], tour: ['glace', 'combat'], raid: ['dragon'] };
const typeOf = (key) => (DUNGEONS[key].chooseType ? (o.type ||= byId(S.team.find(Boolean))?.types[0] || 'feu') : DUNGEONS[key].chooseVein ? (o.vein ||= veinOf(byId(S.team.find(Boolean))?.types[0] || 'feu')) : null);

function card(key) {
  const d = DUNGEONS[key], open = K.isUnlocked(key);
  const face = pool(key === 'raid' ? 'mythique' : 'legendaire', FACE[key])[0];
  const max = K.maxFloor(key), floor = d.sweep ? (o.floor[key] ||= max) : key === 'tour' ? S.tower.floor : 1;
  let body;
  if (!open) body = `<p class="small">${d.desc}</p><p>S'ouvre après le boss du palier ${d.unlock}.</p>`;
  else {
    const why = K.blocker(key, floor), over = floor > d.floors, clear = K.isCleared(key, floor);
    const foe = over ? 0 : K.encounter(key, floor, typeOf(key)).power, mine = teamStats().power;
    let gain = '';
    if (key === 'runes') { const g = runeGrades(floor); gain = `Rune ${g[0]} à ${g[1]} étoiles et poussière`; }
    if (key === 'forge') { const g = gearTiers(floor); gain = `Un objet de palier ${g[0]} à ${g[1]} et des éclats. Frappe avec ${VEINS[VEINS[typeOf(key)].weak].label}.`; }
    if (key === 'eveil') gain = `Environ ${essenceGain(floor)} essences et parfois des fragments`;
    if (key === 'tour' && !over) gain = `Récompense : ${rewardTxt(Object.fromEntries(Object.entries(towerReward(floor)).filter(([, n]) => n)))}`;
    if (key === 'raid') gain = S.raid.best ? `Record : ${fmt(S.raid.best)} dégâts, rang ${raidTier(S.raid.best)}` : 'Pas encore de record';
    body = `<p class="small">${d.desc}</p>${foe && key !== 'raid' ? `<p>Puissance ennemie ${fmt(foe)}, la tienne <b style="color:var(--${mine >= foe ? 'good' : 'bad'})">${fmt(mine)}</b></p>` : ''}<p class="small">${gain}</p>
      ${d.sweep ? `<div class="tools"><label class="field">Étage<select id="d-${key}" data-change="floor" data-k="${key}">${Array.from({ length: max }, (_, i) => max - i).map((n) => `<option value="${n}" ${n === floor ? 'selected' : ''}>${n}${K.isCleared(key, n) ? ', gagné' : ''}</option>`).join('')}</select></label>
      ${d.chooseVein ? `<label class="field">Veine<select id="d-vein" data-change="dvein">${VEIN_KEYS.map((v) => `<option value="${v}" ${v === typeOf(key) ? 'selected' : ''}>${VEINS[v].label}</option>`).join('')}</select></label>` : ''}
      ${d.chooseType ? `<label class="field">Essence<select id="d-type" data-change="dtype">${TYPE_KEYS.map((t) => `<option value="${t}" ${t === typeOf(key) ? 'selected' : ''}>${TYPES[t].label} (${S.res.essence[t] || 0})</option>`).join('')}</select></label>` : ''}</div>` : ''}
      ${clear ? `<button class="btn main full" data-act="sweep" data-k="${key}" data-f="${floor}" ${why ? 'disabled' : ''}>${why || `Balayer ×${o.runs}, ${d.energy} énergie chacun`}</button>` : ''}
      <button class="btn ${clear ? 'line' : 'main'} full" data-act="enter" data-k="${key}" data-f="${floor}" ${why ? 'disabled' : ''}>${why && !clear ? why : key === 'tour' ? `Affronter le palier ${floor}` : key === 'raid' ? `Lancer l'assaut (${K.triesLeft()} essais)` : `Combattre, ${d.energy} énergie`}</button>`;
  }
  return `<article class="mode ${open ? '' : 'off'}"><div class="mode-top" style='background-image:${sceneUrl(SCENE[key])}'>${img(face)}<h2>${d.label}</h2></div><div class="mode-body">${body}</div></article>`;
}

export function render(view) {
  root = view;
  view.innerHTML = `<div class="stack"><h1>Donjons</h1>
    <section class="stack" style="gap:6px"><p class="small">Un étage déjà gagné se balaie : tu reçois les récompenses sans rejouer le combat.</p>
      <div class="row between wrap"><h3>Balayages par appui</h3><div class="seg">${[1, 10, 25, 50].map((n) => `<button data-act="runs" data-n="${n}" aria-pressed="${o.runs === n}">${n}</button>`).join('')}</div></div>
      <label class="check"><input type="checkbox" data-change="stopRare" ${o.stopRare ? 'checked' : ''}> Arrêter sur une rune légendaire ou un objet superbe</label></section>
    <div class="modes">${Object.keys(DUNGEONS).map(card).join('')}</div></div>`;
}
export const leave = () => { root = null; };

action('runs', ({ n }) => { o.runs = Number(n); render(root); });
action('stopRare', ({ value }) => { o.stopRare = value; });
action('floor', ({ k, value }) => { o.floor[k] = Number(value); render(root); });
action('dvein', ({ value }) => { o.vein = value; render(root); });
action('dtype', ({ value }) => { o.type = value; render(root); });
action('enter', ({ k, f }) => {
  const floor = Number(f);
  if (!K.startBattle(k, floor, typeOf(k))) return toast(K.blocker(k, floor) || 'Un combat est déjà en cours.');
  if (k in o.floor) o.floor[k] = 0;                          // après une victoire, on vise l'étage suivant
});
action('sweep', ({ k, f }) => {
  const r = K.sweep(k, Number(f), o.runs, { type: typeOf(k), stopRare: o.stopRare });
  if (!r?.done) { sfx.no(); return toast(r?.reason || 'Étage pas encore gagné.'); }
  sfx.reveal(2);
  openDialog(() => `<h1>${r.done} balayage${r.done > 1 ? 's' : ''}</h1><p class="small">${DUNGEONS[k].label}, étage ${r.floor}. ${r.reason}.</p>${lootHtml(r.loot)}<button class="btn main full" data-act="close">Continuer</button>`);
});
