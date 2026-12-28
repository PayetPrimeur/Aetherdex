// Équité des classes du héros : chaque bonus affronte les autres, à équipes identiques. Usage : node tests/heros.mjs [équipes]
import { seeded, pick } from '../js/core/rng.js';
import { battleStats } from '../js/core/formulas.js';
import { loadCatalog, complete as all } from '../js/data/catalog-provider.js';
import { roleOf, ROLES } from '../js/data/skills.js';
import { HEROES, released, withHero } from '../js/data/hero-config.js';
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
      const r = B.resolve(B.createBattle({ allies: t.map((u) => withHero(u, ...x)), foes: t.map((u) => withHero(u, ...y)), rng: seeded(i * 2 + 1) })).over;
      w += r === 'time' ? 0.5 : (r === 'win') === !flip ? 1 : 0;
    }
  });
  return w / (N * 2);
}
let ok = true;
function league(title, list, limit) {
  console.log(title);
  for (const a of list) {
    const vs = list.filter((b) => b !== a && b.group !== a.group).map((b) => rate(a.hero, b.hero)), mean = vs.reduce((x, y) => x + y) / vs.length;
    if (Math.abs(mean - 0.5) > limit) ok = false;
    console.log(' ', a.name.padEnd(26), `sans classe ${(rate(a.hero, [null]) * 100).toFixed(0)} %`.padEnd(20), `contre les autres classes ${(mean * 100).toFixed(0)} %`);
  }
}
league('Niveau 1', keys.map((k) => ({ name: HEROES[k].job, group: k, hero: [k] })), 0.04);
league('Niveau 10, tous les talents', released().flatMap((k) => [[0, 0], [0, 1], [1, 0], [1, 1]].map((t) => ({ name: `${HEROES[k].job} ${t.map((j, i) => HEROES[k].talents[i][j].name).join(', ')}`, group: k, hero: [k, 10, t] }))), 0.06);
console.log(ok ? 'classes équilibrées' : 'écart trop grand'); process.exitCode = ok ? 0 : 1;
