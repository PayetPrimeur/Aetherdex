// Simulation d'équilibrage. Usage : node tests/sim.mjs [jours] [sessions par jour]
// Un joueur se connecte N fois par jour, ouvre son coffre, dépense tout, puis pousse la campagne.
import { S, newGame } from '../js/core/state.js';
import { setRandomSource, seeded } from '../js/core/rng.js';
import { on } from '../js/core/events.js';
import { loadCatalog, byId } from '../js/data/catalog-provider.js';
import * as P from '../js/systems/progression.js';
import * as K from '../js/systems/combat.js';
import * as G from '../js/systems/gacha.js';
import * as R from '../js/systems/runes.js';
import * as E from '../js/systems/gear.js';
import { tplOf, gearLines } from '../js/data/gear-config.js';
import * as Wd from '../js/systems/world.js';
import * as Q from '../js/systems/quests.js';
import * as St from '../js/systems/story.js';
import * as I from '../js/systems/idle.js';
import { MINIBOSS } from '../js/data/zones-config.js';
import { expedition, explore } from './auto.mjs';
import { fmt } from '../js/core/formulas.js';

const days = Number(process.argv[2] || 14), per = Number(process.argv[3] || 4);
setRandomSource(seeded(Number(process.env.GRAINE || 7)));
let now = new Date(2027, 0, 4, 8).getTime();
Date.now = () => now;
await loadCatalog(); newGame();
S.hero.cls = 'rougeserment';                  // argv[4] = portecime : change de classe dès qu'elle s'éveille ; argv[5] = talents, par exemple 01
S.settings.speed = 1;
on('mons team runes gear upgrades hero', P.invalidateTeam);
Q.initQuests(); K.rollSeasons();

const times = [];
let played = 0;                                             // secondes de combat, plus 12 s de préparation par combat
const gates = {}, pulls = { perso: 0, aube: 0, armes: 0 }, got = {};
const worn = () => { const l = S.team.filter(Boolean).flatMap((id) => S.mons[id].gear.filter(Boolean).map((u) => S.gear[u])), w = l.filter((i) => tplOf(i).slot === 0); const n = {}; for (const i of l) { const k = tplOf(i).rarity[0]; n[k] = (n[k] || 0) + 1; } return `${l.length} pièces ${JSON.stringify(n)} niv. ${(l.reduce((a, i) => a + i.lvl, 0) / l.length).toFixed(0)} rang ${(l.reduce((a, i) => a + i.rank, 0) / l.length).toFixed(1)}, armes ${w.map((i) => tplOf(i).rarity[0] + i.rank).join('')}, ${Math.round(S.res.eclats)} éclats, ${Object.values(S.res.poincons).reduce((a, b) => a + b, 0)} poinçons`; };
const state = () => `${pulls.perso}+${pulls.aube}+${pulls.armes} tirages, ${got.legendaire || 0} lég. ${got.mythique || 0} myth. ; équipe ${S.team.filter(Boolean).map((id) => `${byId(id).rarity[0]}${S.mons[id].rank}n${S.mons[id].lvl}`).join(' ')} ; ${Math.round(S.res.frags)} frag. ${Math.round(S.res.crystals)} crist. ; ${worn()}`;
function fight(key, floor, type) {
  if (!K.startBattle(key, floor, type)) return false;
  let win; const off = on('battleEnd', (r) => { win = r.win; times.push(r.time); played += r.time + 12; });
  while (!K.C.battle.over) K.tick(0.1);
  off(); K.leaveBattle();
  return win;
}
function spend() {
  for (const i of [0, 1]) P.setTalent(S.hero.cls, i, Number(process.argv[5]?.[i] || 0));
  for (const k of ['perso', 'aube']) while (G.cost(k, 10).ok || (k === 'aube' && S.res.aube > 0)) { const n = G.cost(k, 10).ok ? 10 : 1; pulls[k] += n; for (const x of G.pull(k, n)) { got[x.rarity] = (got[x.rarity] || 0) + 1; } }
  while (G.cost('armes', 10).keys >= 10 && G.pull('armes', 10)) pulls.armes += 10;
  P.breakSurplus(true);
  P.autoTeam(); E.autoTeamGear();
  for (const id of S.team) if (id) R.autoEquip(id);
  for (let moved = true; moved;) {
    moved = false;
    for (const id of S.team.filter(Boolean).sort((a, b) => S.mons[a].lvl - S.mons[b].lvl)) {
      if (P.levelUp(id, 1)) moved = true;
      if (P.fuse(id)) moved = true;
    }
    for (const k of ['train', 'guard', 'gold', 'beacon']) if (P.upgradeQuote(k, 1).cost < S.res.gold * 0.3 && P.buyUpgrade(k)) moved = true;
  }
  const mine = S.team.filter(Boolean);
  for (const id of mine) for (const u of S.mons[id].runes) if (u) while (R.upgradeRune(u));
  R.recycle(R.massSelection(1).map((r) => r.uid));
  // Équipement : fusion, bris du surplus (sauf les armes), puis niveaux du plus faible au plus fort, puis forge.
  if (process.argv[6] !== 'nu') for (const id of mine) for (const u of S.mons[id].gear) if (u) while (E.fuseGear(u));
  const keep = new Set(mine.flatMap((id) => S.mons[id].gear.filter(Boolean).map((u) => S.gear[u].tpl)));
  E.breakGear(E.massGear(4).filter((i) => tplOf(i).slot > 0 ? !keep.has(i.tpl) : tplOf(i).rarity === 'commun').map((i) => i.uid));
  for (let moved = true; moved;) { moved = false; for (const u of mine.flatMap((id) => S.mons[id].gear).filter(Boolean).sort((a, b) => S.gear[a].lvl - S.gear[b].lvl)) if (E.levelGear(u)) { moved = true; break; } }
  for (const u of mine.flatMap((id) => S.mons[id].gear).filter(Boolean)) for (const l of gearLines(S.gear[u])) if (l.w > 0 && l.roll < 0.8) { while (S.res.eclats > 1500 && (S.res.poincons[l.k] || 0) < 3) E.press(l.k); for (let g = 0; g < 12 && S.gear[u].rolls[l.i] < 0.8 && !E.forgeBlocker(S.gear[u], l.k); g++) E.forge(u, l.k); }
}
/** Suit l'histoire aussi loin que possible. */
let chapterDay = 0;
function follow(day) {
  for (;;) {
    if (St.stateOf() === 'offre' && !St.accept()) return;
    for (const s of St.spots()) St.find(s.i);
    explore(fight);
    if (St.guardian()?.ready && fight('gardien', 1)) { chapterDay = day; console.log(`gardien vaincu, jour ${day}, ${(played / 3600).toFixed(1)} h jouées, ${S.hero.cls} niveau ${P.heroLevel().lvl}, ${state()}`); }
    const q = St.finish(); if (!q) return;
    if (q.id === 'pierres') { console.log(`deuxième classe, jour ${day}, palier ${S.campaign.best}`); if (process.argv[4] === 'portecime') P.setClass('portecime'); }
  }
}
for (let d = 0; d < days; d++) for (let s = 0; s < per; s++) {
  Q.rollQuests(); K.rollSeasons();
  I.openChest(); if (I.quick().cost === 0) I.useQuick();
  for (const n of Wd.map().nodes) Wd.pickNode(n, now);
  spend();
  let wins = 0;
  for (let loss = 0; loss < 1;) { const at = S.campaign.best; if (MINIBOSS[at]) (gates[at] ||= { first: d + 1, tries: 0 }).tries++; if (fight('campaign', at)) { if (gates[at]) { gates[at].won = d + 1; console.log(`  ${MINIBOSS[at].name} (palier ${at}) : vu jour ${gates[at].first}, vaincu jour ${d + 1}, ${gates[at].tries} essais, ${(played / 3600).toFixed(1)} h jouées, puissance ×${(P.teamStats().power / K.encounter('campaign', at).power).toFixed(2)}`); } wins++; explore(fight); if (wins % 3 === 0) { Q.claimAll(); spend(); } } else loss++; }
  if (K.isUnlocked('raid')) while (K.triesLeft() > 0) fight('raid', 1);
  if (K.isUnlocked('tour')) while (fight('tour', S.tower.floor));
  for (const key of ['forge', 'runes', 'eveil']) if (K.isUnlocked(key)) {
    const type = byId(S.team.filter(Boolean)[s % 5])?.types[0];
    while (S.dungeons[key] <= 10 && fight(key, S.dungeons[key], type));
    K.sweep(key, Math.min(10, S.dungeons[key] - 1), 10, { type });
    while (process.argv[6] === 'achats' && K.buyTry(key)) K.sweep(key, Math.min(10, S.dungeons[key] - 1), 2, { type });
  }
  follow(d + 1);
  explore(fight);
  for (const z of ['lisiere']) if (S.zones.lit.includes(z)) { let t = (S.exped.best[z] || 0) + 1; if (!expedition(fight, z, t) && t > 1) expedition(fight, z, t - 1); }
  Q.claimAll(); spend();
  if (s === 0 && (d < 5 || d % 5 === 0) || d === 0) {
    const t = P.teamStats(), avg = times.reduce((a, b) => a + b, 0) / times.length; times.length = 0;
    console.log(`j${d + 1}.${s + 1} palier ${S.campaign.best} puissance ${fmt(t.power)} / ${fmt(K.encounter('campaign', S.campaign.best).power)} combat ${avg.toFixed(0)}s compte ${S.player.lvl} ${state()}`);
  }
  now += 24 / per * 3600e3;
}
