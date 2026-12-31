// Le Camp : les quatre améliorations permanentes de l'équipe, de l'or et du coffre de veille.
import { S, markDirty } from '../core/state.js';
import { on } from '../core/events.js';
import { sfx } from '../core/audio.js';
import { UPGRADES, upgradeQuote, buyUpgrade } from '../systems/progression.js';
import { haptic } from '../platform/platform.js';
import { $, action, refreshNeeds, resIco } from './dom.js';

let root = null;
const OBJET = { train: 'armes', guard: 'trempe', gold: 'prospection', beacon: 'lanterne' };

export function render(view) {
  root = view;
  view.innerHTML = '<div class="tableau"><div class="vue" style="background-image:url(art/livre/decor-camp.webp)"></div><div class="feuillet"><div class="quant" id="buyseg" role="group" aria-label="Quantité"></div><div class="lignes" id="ups"></div></div></div>';
  drawUps();
}
export const leave = () => { root = null; };

function drawUps() {
  if (!root) return;
  $('#buyseg').innerHTML = [[1, '×1'], [10, '×10'], [0, 'Max']].map(([n, t]) => `<button data-act="buyn" data-n="${n}" aria-pressed="${S.settings.buy === n}">${t}</button>`).join('');
  $('#ups').innerHTML = Object.entries(UPGRADES).map(([k, u]) => {
    const q = upgradeQuote(k);
    return `<button class="ligne" data-act="upgrade" data-k="${k}" ${q.max ? 'disabled' : `data-need="gold:${q.cost}"`} aria-label="${u.label}, niveau ${S.upgrades[k]}. ${u.desc()}"><img src="art/livre/camp-${OBJET[k]}.webp" alt="" draggable="false"><span><small class="niv">Niv. ${S.upgrades[k]}${q.max ? '' : ` <u>+${q.n}</u>`}</small><b>${u.label}</b><em>${u.desc()}</em></span><i class="prix">${q.max ? 'Max' : resIco('gold', q.cost)}</i></button>`;
  }).join('');
  refreshNeeds();
}

on('upgrades', drawUps);
setInterval(() => { if (root && S.settings.buy === 0 && !document.hidden) drawUps(); }, 1500);
action('buyn', ({ n }) => { S.settings.buy = Number(n); markDirty(); drawUps(); });
action('upgrade', ({ k }) => { if (buyUpgrade(k)) { sfx.ok(); haptic(); } else sfx.no(); });
