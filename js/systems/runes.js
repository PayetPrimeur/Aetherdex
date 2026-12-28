// Runes : création, équipement, amélioration, tri, recyclage.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import { rand, randInt, pick, weighted, chance, uid } from '../core/rng.js';
import { RARITY } from '../data/types.js';
import * as R from '../data/runes-config.js';
import { veinHit } from '../core/formulas.js';
import { byId } from '../data/catalog-provider.js';
import { roleOf } from '../data/skills.js';
import { pay, grant, track, monStats } from './progression.js';

export const runeList = () => Object.values(S.runes);
export const bagSize = () => runeList().length;
export const bagFull = () => bagSize() >= R.RUNE_CAP;

function rollSub(rune) {
  const taken = [rune.main, ...rune.subs.map((s) => s.k)];
  const k = pick(R.SUB_KEYS.filter((x) => !taken.includes(x)));
  return { k, v: subRoll(k, rune.grade) };
}
function subRoll(k, grade) {
  const [a, b] = R.RUNE_STATS[k].sub;
  const v = (a + (b - a) * rand()) * R.gradeMult(grade);
  return R.RUNE_STATS[k].flat ? Math.max(1, Math.round(v)) : Math.round(v * 1000) / 1000;
}

/** Crée une rune et l'ajoute au sac. Renvoie null si le sac est plein. */
export function createRune({ grades = [1, 1], rarity = { commun: 1 }, slot, set } = {}) {
  if (bagFull()) return null;
  const s = slot || randInt(1, 6);
  const rune = {
    uid: uid(), set: set || pick(Object.keys(R.SETS)), slot: s, grade: randInt(...grades), rarity: weighted(rarity),
    main: pick(R.SLOT_MAIN[s]), lvl: 0, subs: [], spent: 0, lock: false, on: null, fresh: true,
  };
  for (let i = 0; i < RARITY[rune.rarity].rank; i++) rune.subs.push(rollSub(rune));
  S.runes[rune.uid] = rune;
  track('rune');
  changed('runes');
  return rune;
}

export function equip(runeId, monId) {
  const rune = S.runes[runeId], mon = S.mons[monId];
  if (!rune || !mon) return;
  unequip(runeId, true);
  const old = mon.runes[rune.slot - 1];
  if (old) S.runes[old].on = null;
  mon.runes[rune.slot - 1] = runeId;
  rune.on = mon.id; rune.fresh = false;
  changed('runes', 'mons');
}
export function unequip(runeId, silent = false) {
  const rune = S.runes[runeId];
  if (rune?.on == null) return;
  const m = S.mons[rune.on];
  if (m) m.runes[rune.slot - 1] = null;
  rune.on = null;
  if (!silent) changed('runes', 'mons');
}

// Ce que chaque rôle attend de ses runes (exposants d'attaque, de résistance et de vitesse).
const WANT = { gardien: [0.3, 1, 0.3], lame: [0.8, 0.5, 0.4], arcaniste: [1, 0.3, 0.5], traqueur: [1, 0.2, 0.7], soutien: [0.5, 0.7, 0.8] };
/** Note d'un équipement complet pour une créature (runes et objets). */
export function fit(mon, runes, gear = mon.gear) {
  const role = roleOf(byId(mon.id)), b = monStats(mon, runes, gear).battle, [a, e, v] = WANT[role];
  const res = Object.values(b.res).reduce((s, x) => s + Math.min(60, x), 0) / 500;
  return (b.atk * veinHit(b) * (1 + b.crit * b.cdmg)) ** a * ((b.hp / 7 + b.def * 1.2) / (1 - res)) ** e * b.spd ** v * (role === 'soutien' ? 1 + b.heal * 0.6 : 1);
}
/** Équipe les meilleures runes libres selon le rôle ; plusieurs passes pour laisser les sets se former. */
export function autoEquip(monId) {
  const mon = S.mons[monId], next = [...mon.runes];
  const free = runeList().filter((r) => r.on == null || r.on === mon.id);
  for (let pass = 0, moved = true; moved && pass < 4; pass++) {
    moved = false;
    for (let slot = 1; slot <= 6; slot++) {
      let best = next[slot - 1], top = best ? fit(mon, next) : -1;
      for (const r of free) {
        if (r.slot !== slot) continue;
        const v = fit(mon, next.map((u, i) => (i === slot - 1 ? r.uid : u)));
        if (v > top * 1.0001) { top = v; best = r.uid; }
      }
      if (best !== next[slot - 1]) { next[slot - 1] = best; moved = true; }
    }
  }
  let swaps = 0;
  next.forEach((u, i) => {
    if (u === mon.runes[i]) return;
    if (mon.runes[i]) S.runes[mon.runes[i]].on = null;
    S.runes[u].on = mon.id; S.runes[u].fresh = false; swaps++;
  });
  if (swaps) { mon.runes = next; changed('runes', 'mons'); }
  return swaps;
}

/** Une tentative d'amélioration. Tous les 3 niveaux : une sous-stat gagnée ou renforcée. */
export function upgradeRune(runeId) {
  const r = S.runes[runeId];
  if (!r || r.lvl >= R.MAX_RUNE_LEVEL) return null;
  const cost = R.upgradeCost(r);
  if (!pay({ dust: cost })) return null;
  r.spent += cost; r.fresh = false;
  track('runeTry');
  if (!chance(R.upgradeChance(r.lvl))) { changed('runes'); return { ok: false }; }
  r.lvl++;
  let gain = null;
  if (r.lvl % 3 === 0 && r.lvl < R.MAX_RUNE_LEVEL) {
    if (r.subs.length < 4) { gain = rollSub(r); r.subs.push(gain); }
    else {
      const s = pick(r.subs); const add = subRoll(s.k, r.grade);
      s.v = Math.round((s.v + add) * 1000) / 1000; gain = { k: s.k, v: add };
    }
  }
  track('runeUp'); changed('runes', 'mons');
  if (r.lvl % 3 === 0) emit('key');
  return { ok: true, gain };
}

export function toggleLock(runeId) { const r = S.runes[runeId]; r.lock = !r.lock; r.fresh = false; changed('runes'); }

/** Recycle une liste de runes. Équipées et verrouillées sont toujours épargnées. */
export function recycle(ids) {
  let dust = 0, n = 0;
  for (const id of ids) {
    const r = S.runes[id];
    if (!r || r.lock || r.on != null) continue;
    dust += R.recycleValue(r); delete S.runes[id]; n++;
  }
  if (n) { grant({ dust }); track('recycle', n); changed('runes'); }
  return { n, dust };
}
/** Runes libres respectant un filtre de recyclage en masse. */
export const massSelection = (maxRarityRank, maxGrade) =>
  runeList().filter((r) => !r.lock && r.on == null && r.lvl === 0 && RARITY[r.rarity].rank <= maxRarityRank && r.grade <= maxGrade);

/** Note indicative : somme des stats rapportées à leur maximum. */
export function runeScore(r) {
  let s = R.mainValue(r) / (R.RUNE_STATS[r.main].v + R.RUNE_STATS[r.main].up * 15) * 40;
  for (const x of r.subs) s += (x.v / R.RUNE_STATS[x.k].sub[1]) * 10 * Math.min(1.5, R.RUNE_STATS[x.k].weight ?? 0.6);
  return Math.round(s);
}
export const runeValue = (k, v) => (R.RUNE_STATS[k].flat ? `+${Math.round(v)}` : `+${(v * 100).toFixed(1).replace('.', ',')} %`);
