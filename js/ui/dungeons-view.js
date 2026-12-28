// Donjons, tour et raid : choix de l'étage, combat ou balayage.
import { S } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { fmt } from '../core/formulas.js';
import { TYPES, TYPE_KEYS } from '../data/types.js';
import { DUNGEONS, RUNES_PER_RUN, GEAR_PER_RUN, eclatGain, essenceGain, towerReward, raidTier } from '../data/dungeons.js';
import { byId } from '../data/characters.js';
import { TITANS } from '../data/foes.js';
import * as K from '../systems/combat.js';
import { teamStats } from '../systems/progression.js';
import { $, action, closeDialog, img, openDialog, resIco, rewardTxt, refreshNeeds, elIco } from './dom.js';
import { artUrl } from './stage-art.js';
import { spoils } from './arena-view.js';
import { sceneUrl } from './sprites.js';
import { prepare } from './battle-view.js';
import { toast } from './toasts.js';

let root = null;
const o = { runs: 2, stopRare: true, floor: { forge: 0, runes: 0, eveil: 0 }, type: null };
const SCENE = { forge: 3, runes: 1, eveil: 2, tour: 3, raid: 4 };
const FACE = { forge: 'Le Maître de forge', runes: 'Le Carrier', eveil: 'La Reine Humus', tour: 'La Bourrasque', raid: 'Mâche-Nuit' };
const typeOf = (key) => (DUNGEONS[key].chooseType ? (o.type ||= byId(S.team.find(Boolean))?.types[0] || 'feu') : null);

function card(key) {
  const d = DUNGEONS[key], open = K.isUnlocked(key), face = TITANS.find((x) => x.name === FACE[key]), max = K.maxFloor(key), floor = d.sweep ? (o.floor[key] ||= max) : key === 'tour' ? S.tower.floor : 1;
  let low = `<p>Palier ${d.unlock}</p>`;
  if (open) {
    const why = K.blocker(key, floor), over = floor > d.floors, clear = K.isCleared(key, floor), foe = over ? 0 : K.encounter(key, floor, typeOf(key)).power, mine = teamStats().power, extra = K.extraPrice(key), left = K.triesLeft(key);
    low = `${key === 'raid' ? `<b class="num" style="font-size:20px">${S.raid.best ? fmt(S.raid.best) : '—'}</b>` : `<div class="step">${d.sweep ? `<button data-act="step" data-k="${key}" data-d="-1" ${floor > 1 ? '' : 'disabled'} aria-label="Étage précédent">‹</button>` : ''}<b>Étage ${floor}</b>${d.sweep ? `<button data-act="step" data-k="${key}" data-d="1" ${floor < max ? '' : 'disabled'} aria-label="Étage suivant">›</button>` : ''}</div>
      <p class="vs"><b class="num" style="color:var(--${mine >= foe ? 'good' : 'bad'})">${fmt(mine)}</b><small>contre</small><b class="num">${fmt(foe)}</b></p>`}
      ${d.chooseType ? `<button class="btn" data-act="pickType">Essence ${elIco(typeOf(key))} ${TYPES[typeOf(key)].label}</button>` : ''}
      ${Number.isFinite(left) ? `<div class="pips" role="img" aria-label="${left} essais restants">${Array.from({ length: Math.max(left, d.tries) }, (_, i) => `<i class="${i < left ? 'on' : ''}"></i>`).join('')}</div>` : ''}
      <div class="row">${extra ? `<button class="btn main grow" data-act="buyTry" data-k="${key}" data-need="crystals:${extra}">+1 essai ${resIco('crystals', extra)}</button>` : `${clear ? `<button class="btn grow" data-act="sweep" data-k="${key}" data-f="${floor}" ${why ? 'disabled' : ''}>Balayer</button>` : ''}<button class="btn main grow" data-act="enter" data-k="${key}" data-f="${floor}" ${why ? 'disabled' : ''}>${left <= 0 ? 'Demain' : why && floor <= d.floors ? why : 'Entrer'}</button>`}</div>`;
  }
  return `<article class="gate ${open ? '' : 'off'}" data-key="${key}"><div class="view-in" style='background-image:${artUrl(`donjons/${key}`) ? `url("${artUrl(`donjons/${key}`)}")` : sceneUrl(SCENE[key])}'><h2>${d.label}</h2><button class="orb-btn" style="position:absolute;right:8px;bottom:8px;z-index:2" data-act="gateInfo" data-k="${key}" aria-label="Détails">i</button>${img(face)}</div><div class="low">${low}</div></article>`;
}
export function render(view) {
  const keep = root === view ? $('.gates', view)?.scrollLeft : 0;
  root = view;
  view.innerHTML = `<div class="tabs3 five">${Object.entries(DUNGEONS).map(([k, d]) => `<button data-act="toGate" data-k="${k}" ${K.isUnlocked(k) ? '' : 'class="shut"'}>${d.label}</button>`).join('')}</div><div class="gates">${Object.keys(DUNGEONS).map(card).join('')}</div>`;
  const g = $('.gates', view); if (keep) g.scrollLeft = keep;
  // L'onglet du donjon au centre s'allume tout seul quand on glisse.
  const lit = () => { const mid = g.scrollLeft + g.clientWidth / 2, all = [...g.children], at = all.reduce((a, c) => (Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid) < Math.abs(a.offsetLeft + a.offsetWidth / 2 - mid) ? c : a), all[0]); for (const b of view.querySelectorAll('.five button')) b.setAttribute('aria-pressed', b.dataset.k === at.dataset.key); };
  g.addEventListener('scroll', lit, { passive: true }); lit();
  refreshNeeds();
}
action('toGate', ({ k }) => { const g = $('.gates', root), c = $(`.gate[data-key="${k}"]`, g); g.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - g.clientWidth / 2, behavior: 'smooth' }); });
action('step', ({ k, d }) => { o.floor[k] = Math.min(K.maxFloor(k), Math.max(1, o.floor[k] + Number(d))); render(root); });
action('gateInfo', ({ k }) => { const d = DUNGEONS[k], n = o.floor[k] || 1, gain = { forge: `${GEAR_PER_RUN} pièces, environ ${eclatGain(n)} éclats, parfois une clé de forge. Légendaires à partir de l'étage 4`, runes: `${RUNES_PER_RUN} runes et de la poussière. Mythiques à partir de l'étage 5`, eveil: `Environ ${essenceGain(n)} essences et des fragments`, tour: rewardTxt(towerReward(S.tower.floor)), raid: S.raid.best ? `Ton rang : ${raidTier(S.raid.best)}` : 'Pas encore de record' }[k];
  openDialog(() => `<h1>${d.label}</h1><p>${d.desc}</p><p>${gain}.</p>${d.sweep ? `<p>Un étage gagné se balaie : tu reçois les récompenses sans rejouer. Deux essais gratuits par jour, puis deux de plus en cristaux. Une défaite ne coûte rien.</p><label class="check"><input type="checkbox" data-change="stopRare" ${o.stopRare ? 'checked' : ''}> Arrêter sur une rune légendaire</label>` : ''}`); });
action('pickType', () => openDialog(() => `<h1>Essence</h1><div class="punches">${TYPE_KEYS.map((t) => `<button data-act="dtype" data-v="${t}" aria-pressed="${t === typeOf('eveil')}">${elIco(t)}<small>${TYPES[t].label}</small><b class="num">${S.res.essence[t] || 0}</b></button>`).join('')}</div>`));
export const leave = () => { root = null; };

action('buyTry', ({ k }) => { const ok = K.buyTry(k); if (ok) sfx.ok(); else sfx.no(); render(root); });
action('stopRare', ({ value }) => { o.stopRare = value; });
action('dtype', ({ v }) => { o.type = v; closeDialog(); render(root); });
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
