// Équité des classes du héros : chaque bonus affronte les autres, à équipes identiques. Usage : node tests/heros.mjs [équipes]
import { seeded, pick } from '../js/core/rng.js';
import { battleStats } from '../js/core/formulas.js';
import { loadCatalog, all } from '../js/data/catalog-provider.js';
import { roleOf, ROLES } from '../js/data/skills.js';
import { HEROES, withHero } from '../js/data/hero-config.js';
import * as B from '../js/systems/battle.js';

await loadCatalog();
const N = Number(process.argv[2] || 400), keys = Object.keys(HEROES), rng = seeded(11);
const pool = (row) => all().filter((s) => s.rarity !== 'commun' && ROLES[roleOf(s)].row === row);
const front = pool('front'), back = pool('back');
const teams = Array.from({ length: N }, () => [0, 1, 2, 3, 4].map((slot) => { const sp = pick(slot < 2 ? front : back, rng); return { ...battleStats(sp.base), sp, slot, role: roleOf(sp), skill: 1 }; }));
/** Part de victoires de a contre b. Chaque duel est joué des deux côtés ; au temps limite, égalité. */
function rate(a, b) {
  let w = 0;
  teams.forEach((t, i) => {
    for (const flip of [0, 1]) {
      const [x, y] = flip ? [b, a] : [a, b];
      const r = B.resolve(B.createBattle({ allies: t.map((u) => withHero(u, x)), foes: t.map((u) => withHero(u, y)), rng: seeded(i * 2 + 1) })).over;
      w += r === 'time' ? 0.5 : (r === 'win') === !flip ? 1 : 0;
    }
  });
  return w / (N * 2);
}
let worst = 0;
for (const a of keys) {
  const vs = keys.filter((b) => b !== a).map((b) => rate(a, b)), mean = vs.reduce((x, y) => x + y) / vs.length;
  worst = Math.max(worst, Math.abs(mean - 0.5));
  console.log(a.padEnd(13), 'sans bonus', (rate(a, null) * 100).toFixed(0) + ' %', ' contre les autres', (mean * 100).toFixed(0) + ' %', ' détail', vs.map((v) => (v * 100).toFixed(0)).join(' '));
}
console.log(worst <= 0.04 ? 'classes équilibrées' : 'écart trop grand'); process.exitCode = worst <= 0.04 ? 0 : 1;
