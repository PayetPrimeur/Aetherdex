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
import * as Wd from '../js/systems/world.js';
import * as Q from '../js/systems/quests.js';
import * as St from '../js/systems/story.js';
import * as I from '../js/systems/idle.js';
import { fmt } from '../js/core/formulas.js';

const days = Number(process.argv[2] || 14), per = Number(process.argv[3] || 4);
setRandomSource(seeded(7));
let now = new Date(2027, 0, 4, 8).getTime();
Date.now = () => now;
await loadCatalog(); newGame();
S.hero.cls = 'rougeserment';                  // argv[4] = portecime : change de classe dès qu'elle s'éveille ; argv[5] = talents, par exemple 01
S.settings.speed = 1;
on('mons team runes upgrades hero', P.invalidateTeam);
Q.initQuests(); K.rollSeasons();

const times = [];
function fight(key, floor, type) {
  if (!K.startBattle(key, floor, type)) return false;
  let win; const off = on('battleEnd', (r) => { win = r.win; times.push(r.time); });
  while (!K.C.battle.over) K.tick(0.1);
  off(); K.leaveBattle();
  return win;
}
function spend() {
  for (const i of [0, 1]) P.setTalent(S.hero.cls, i, Number(process.argv[5]?.[i] || 0));
  while (S.res.crystals >= 900) G.pull('standard', 10);
  P.autoTeam();
  for (const id of S.team) if (id) R.autoEquip(id);
  for (let moved = true; moved;) {
    moved = false;
    for (const id of S.team.filter(Boolean).sort((a, b) => S.mons[a].lvl - S.mons[b].lvl)) {
      if (P.levelUp(id, 1)) moved = true;
      if (P.starUp(id)) moved = true;
      while (P.awaken(id));
      if (S.res.frags > 2500 && !S.mons[id].echo) P.buyEcho(id);
    }
    for (const k of ['train', 'guard', 'gold', 'beacon']) if (P.upgradeQuote(k, 1).cost < S.res.gold * 0.3 && P.buyUpgrade(k)) moved = true;
  }
  for (const id of S.team) if (id) for (const u of S.mons[id].runes) if (u && S.runes[u].grade >= 3) while (S.runes[u].lvl < 12 && R.upgradeRune(u));
  if (R.bagSize() > 220) R.recycle(R.massSelection(4, 6).map((r) => r.uid));
}
/** Suit l'histoire aussi loin que possible. */
let chapterDay = 0;
function follow(day) {
  for (;;) {
    if (St.stateOf() === 'offre' && !St.accept()) return;
    for (const s of St.spots()) St.find(s.i);
    if (St.guardian()?.ready && fight('gardien', 1)) { chapterDay = day; console.log(`gardien vaincu, jour ${day}, ${S.hero.cls} niveau ${P.heroLevel().lvl}`); }
    const q = St.finish(); if (!q) return;
    if (q.id === 'pierres') { console.log(`deuxième classe, jour ${day}, palier ${S.campaign.best}`); if (process.argv[4] === 'portecime') P.setClass('portecime'); }
  }
}
for (let d = 0; d < days; d++) for (let s = 0; s < per; s++) {
  P.regenEnergy(); Q.rollQuests(); K.rollSeasons();
  I.openChest(); if (I.quick().cost === 0) I.useQuick();
  for (const n of Wd.map().nodes) Wd.pickNode(n, now);
  spend();
  let wins = 0;
  for (let loss = 0; loss < 1;) { if (fight('campaign', S.campaign.best)) { wins++; if (wins % 3 === 0) { Q.claimAll(); spend(); } } else loss++; }
  if (K.isUnlocked('raid')) while (K.triesLeft() > 0) fight('raid', 1);
  if (K.isUnlocked('tour')) while (fight('tour', S.tower.floor));
  for (const key of ['runes', 'eveil']) if (K.isUnlocked(key)) {
    const type = byId(S.team.filter(Boolean)[s % 5])?.types[0];
    while (S.dungeons[key] <= 10 && fight(key, S.dungeons[key], type));
    K.sweep(key, Math.min(10, S.dungeons[key] - 1), key === 'runes' ? 6 : 50, { type });
  }
  follow(d + 1);
  Q.claimAll(); spend();
  if (s === 0 && (d < 5 || d % 5 === 0) || d === 0) {
    const t = P.teamStats(), avg = times.reduce((a, b) => a + b, 0) / times.length; times.length = 0;
    console.log(`j${d + 1}.${s + 1} palier ${S.campaign.best} puissance ${fmt(t.power)} / ${fmt(K.encounter('campaign', S.campaign.best).power)} combat ${avg.toFixed(0)}s compte ${S.player.lvl} espèces ${P.ownedList().length} tirages ${S.stats.pull || 0} ${t.members.map((m) => `${S.mons[m.id].stars}★${S.mons[m.id].lvl}é${S.mons[m.id].awk}${m.role[0]}`).join(' ')} donjons ${S.dungeons.runes}/${S.dungeons.eveil} tour ${S.tower.floor} raid ${fmt(S.raid.best)} arme ${S.upgrades.train}`);
  }
  now += 24 / per * 3600e3;
}
