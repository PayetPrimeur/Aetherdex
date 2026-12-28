// Courbe du début : 60 débutants, des graines différentes. Usage : node tests/debutant.mjs
// passif : tire 10 créatures et n'améliore jamais rien. novice : dépense son or en niveaux, sans runes, ni coffre, ni étoiles.
import { S, newGame } from '../js/core/state.js';
import { setRandomSource, seeded } from '../js/core/rng.js';
import { on } from '../js/core/events.js';
import { loadCatalog } from '../js/data/catalog-provider.js';
import * as P from '../js/systems/progression.js';
import * as K from '../js/systems/combat.js';
import * as G from '../js/systems/gacha.js';

await loadCatalog(); on('mons team runes upgrades hero', P.invalidateTeam);
const N = 60, stages = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 20, 25, 30, 35, 40];
let r; on('battleEnd', (x) => { r = x; });
function run(kind, seed) {
  setRandomSource(seeded(seed)); newGame(); P.firstClass('Test'); G.pull('standard', 10); P.autoTeam();
  const log = {};
  for (let fails = 0; fails < 3 && S.campaign.best <= 40;) {
    const s = S.campaign.best;
    if (kind === 'novice') for (let go = true; go;) { go = false; for (const id of S.team.filter(Boolean).sort((a, b) => S.mons[a].lvl - S.mons[b].lvl)) if (P.levelUp(id, 1)) { go = true; break; } }
    const e = K.encounter('campaign', s), ratio = P.teamStats().power / e.power;
    K.startBattle(); while (!K.C.battle.over) K.tick(0.1);
    const left = K.C.battle.units.filter((u) => u.side === 0).reduce((a, u) => a + u.hp / u.max, 0) / 5; K.leaveBattle();
    log[s] ||= { ratio, first: r.win, left, time: r.time };
    if (r.win) fails = 0; else fails++;
  }
  return { log, end: S.campaign.best };
}
for (const kind of ['passif', 'novice']) {
  const all = Array.from({ length: N }, (_, i) => run(kind, i + 1)), ends = all.map((x) => x.end).sort((a, b) => a - b);
  console.log(`${kind} : bloqué au palier ${ends[N * 0.1]} (10 % les moins chanceux), ${ends[N / 2]} (médian)`);
  for (const s of stages) { const l = all.map((x) => x.log[s]).filter(Boolean); if (l.length) console.log(`  palier ${String(s).padStart(2)}  gagné du premier coup ${String(Math.round(l.filter((x) => x.first).length / N * 100)).padStart(3)} %  puissance ×${(l.reduce((a, x) => a + x.ratio, 0) / l.length).toFixed(2)}  PV restants ${Math.round(l.reduce((a, x) => a + x.left, 0) / l.length * 100)} %  ${Math.round(l.reduce((a, x) => a + x.time, 0) / l.length)} s`); }
}
