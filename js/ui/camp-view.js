// Le Camp : les quatre améliorations permanentes de l'équipe, de l'or et du coffre de veille.
import { S, markDirty } from '../core/state.js';
import { on } from '../core/events.js';
import { sfx } from '../core/audio.js';
import { UPGRADES, upgradeQuote, buyUpgrade } from '../systems/progression.js';
import { haptic } from '../platform/platform.js';
import { $, action, icon, refreshNeeds, resIco } from './dom.js';

let root = null;
const g24 = (d) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>`;
const BOOST = { train: g24('M14 3h7v7l-9 9-3-3-3 3-2-2 3-3-3-3Z'), guard: g24('M12 2 21 5v7q-1 7-9 10-8-3-9-10V5Z'), gold: icon.gold, beacon: g24('M9 3h6l1 3H8ZM8 7h8l2 11H6ZM5 19h14v2H5Z') };

export function render(view) {
  root = view;
  view.innerHTML = '<div class="bivouac"><div class="boosts" id="ups"></div><div class="seg" id="buyseg" role="group" aria-label="Quantité"></div></div>';
  drawUps();
}
export const leave = () => { root = null; };

function drawUps() {
  if (!root) return;
  $('#buyseg').innerHTML = [[1, '×1'], [10, '×10'], [0, 'Max']].map(([n, t]) => `<button data-act="buyn" data-n="${n}" aria-pressed="${S.settings.buy === n}">${t}</button>`).join('');
  $('#ups').innerHTML = Object.entries(UPGRADES).map(([k, u]) => {
    const q = upgradeQuote(k);
    return `<button class="boost" data-act="upgrade" data-k="${k}" ${q.max ? 'disabled' : `data-need="gold:${q.cost}"`} aria-label="${u.label}, niveau ${S.upgrades[k]}. ${u.desc()}"><i>${BOOST[k]}</i><span class="num">${S.upgrades[k]}</span><b>${u.label}</b><em>${u.desc()}</em>${q.max ? '<small>Max</small>' : `<small>+${q.n}</small>${resIco('gold', q.cost)}`}</button>`;
  }).join('');
  refreshNeeds();
}

on('upgrades', drawUps);
setInterval(() => { if (root && S.settings.buy === 0 && !document.hidden) drawUps(); }, 1500);
action('buyn', ({ n }) => { S.settings.buy = Number(n); markDirty(); drawUps(); });
action('upgrade', ({ k }) => { if (buyUpgrade(k)) { sfx.ok(); haptic(); } else sfx.no(); });
