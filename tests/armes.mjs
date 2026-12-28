// Banc d'essai des familles d'armes. Usage : node tests/armes.mjs
// Mêmes créatures des deux côtés. L'ennemi est renforcé jusqu'à 50 % de victoires sans arme,
// puis un rôle reçoit une arme : le tableau donne les points de victoire gagnés (marge ±4).
import { loadCatalog, all } from '../js/data/catalog-provider.js';
import { seeded } from '../js/core/rng.js';
import * as F from '../js/core/formulas.js';
import { ROLES, roleOf } from '../js/data/skills.js';
import { veinOf, naturalRes, FAMILIES } from '../js/data/gear-config.js';
import * as B from '../js/systems/battle.js';
await loadCatalog();
const TEAM = ['lame', 'gardien', 'lame', 'arcaniste', 'soutien', 'traqueur'], N = 600;
function rate(mult, role = null, fam = null) {
  const rng = seeded(99); let win = 0;
  for (let i = 0; i < N; i++) {
    const cast = TEAM.map((r) => { const l = all().filter((c) => c.rarity === 'rare' && roleOf(c) === r); return l[Math.floor(rng() * l.length)]; });
    const side = (m, mine) => cast.map((sp, slot) => {
      const b = F.computeMon({ lvl: 30, stars: 3, awk: 0, nat: 'equilibree', iv: {} }, sp).battle;
      return { ...b, hp: b.hp * m, atk: b.atk * m, def: b.def * m, sp, slot, role: TEAM[slot], skill: 1, res: naturalRes(veinOf(sp.types[0])), fam: mine && TEAM[slot] === role ? fam : null };
    });
    win += B.resolve(B.createBattle({ allies: side(1, true), foes: side(mult, false), rng: seeded(i + 1) })).over === 'win';
  }
  return win / N * 100;
}
let lo = 1, hi = 2;
for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (rate(m) > 50) lo = m; else hi = m; }
const base = rate(lo);
console.log(`Sans arme : ${base.toFixed(0)} % de victoires contre un ennemi ×${lo.toFixed(2)}`);
console.table(Object.fromEntries(Object.keys(ROLES).map((r) => [r, Object.fromEntries(Object.keys(FAMILIES).map((f) => [f, Math.round(rate(lo, r, f) - base)]))])));
