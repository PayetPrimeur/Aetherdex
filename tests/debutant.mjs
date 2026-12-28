// Courbe du début : 60 débutants, des graines différentes. Usage : node tests/debutant.mjs
// passif : tire 10 créatures et n'améliore jamais rien. novice : dépense son or en niveaux, et touche « Équiper toute l'équipe », sans renforcer ses pièces, ni runes, ni coffre, ni fusion.
import { S, newGame } from '../js/core/state.js';
import { setRandomSource, seeded } from '../js/core/rng.js';
import { on } from '../js/core/events.js';
import { loadCatalog } from '../js/data/catalog-provider.js';
import * as P from '../js/systems/progression.js';
import * as K from '../js/systems/combat.js';
import * as G from '../js/systems/gacha.js';
import { autoTeamGear } from '../js/systems/gear.js';

import { explore, expedition } from './auto.mjs';
import * as Exp from '../js/systems/expedition.js';

await loadCatalog(); on('mons team runes gear upgrades hero', P.invalidateTeam);
const N = 60, stages = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 20, 25, 30, 35, 40];
let r; on('battleEnd', (x) => { r = x; });
const fight = (k, f, t) => { if (!K.startBattle(k, f, t)) return false; while (!K.C.battle.over) K.tick(0.1); K.leaveBattle(); return r.win; };
function run(kind, seed) {
  setRandomSource(seeded(seed)); newGame(); P.firstClass('Test'); G.pull('perso', 10); P.autoTeam();
  let ravine = null;
  const log = {};
  for (let fails = 0; fails < 3 && S.campaign.best <= 40;) {
    const s = S.campaign.best;
    if (kind === 'novice') autoTeamGear();
    if (kind === 'novice') for (let go = true; go;) { go = false; for (const id of S.team.filter(Boolean).sort((a, b) => S.mons[a].lvl - S.mons[b].lvl)) if (P.levelUp(id, 1)) { go = true; break; } }
    if (s >= 5) { if (ravine == null) ravine = expedition(fight, 'lisiere'); explore(fight); if (K.blocker('campaign', s)) break; }
    const e = K.encounter('campaign', s), ratio = P.teamStats().power / e.power;
    K.startBattle(); while (!K.C.battle.over) K.tick(0.1);
    const left = K.C.battle.units.filter((u) => u.side === 0).reduce((a, u) => a + u.hp / u.max, 0) / 5; K.leaveBattle();
    log[s] ||= { ratio, first: r.win, left, time: r.time };
    if (r.win) fails = 0; else fails++;
  }
  return { log, end: S.campaign.best, ravine, cleared: S.zones.cleared.length, exped: Exp.best('lisiere') };
}
for (const kind of ['passif', 'novice']) {
  const all = Array.from({ length: N }, (_, i) => run(kind, i + 1)), ends = all.map((x) => x.end).sort((a, b) => a - b);
  console.log(`${kind} : bloqué au palier ${ends[N * 0.1]} (10 % les moins chanceux), ${ends[N / 2]} (médian)`);
  console.log(`  Ravine réussie du premier coup : ${Math.round(all.filter((x) => x.ravine).length / N * 100)} %, en trois essais : ${Math.round(all.filter((x) => x.exped).length / N * 100)} %. Détours nettoyés : ${(all.reduce((a, x) => a + x.cleared, 0) / N).toFixed(1)} sur 4`);
  for (const s of stages) { const l = all.map((x) => x.log[s]).filter(Boolean); if (l.length) console.log(`  palier ${String(s).padStart(2)}  gagné du premier coup ${String(Math.round(l.filter((x) => x.first).length / N * 100)).padStart(3)} %  puissance ×${(l.reduce((a, x) => a + x.ratio, 0) / l.length).toFixed(2)}  PV restants ${Math.round(l.reduce((a, x) => a + x.left, 0) / l.length * 100)} %  ${Math.round(l.reduce((a, x) => a + x.time, 0) / l.length)} s`); }
}
