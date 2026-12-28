// Objets : création, équipement, accordage, recyclage.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import { rand, randInt, pick, chance, uid } from '../core/rng.js';
import * as G from '../data/gear-config.js';
import { byId } from '../data/catalog-provider.js';
import { classOf } from '../data/classes.js';
import { grant, pay, track, levelOf } from './progression.js';
import { fit } from './runes.js';

export const gearList = () => Object.values(S.gear);
export const gearFull = () => gearList().length >= G.GEAR_CAP;
export const template = (item) => G.GEAR[item.tpl];

/** Crée un objet. Renvoie null si le coffre est plein. */
export function createGear({ tiers = [1, 1], vein = null, tpl = null } = {}) {
  if (gearFull()) return null;
  const keys = Object.keys(G.GEAR).filter((k) => !vein || G.GEAR[k].vein === vein);
  const id = tpl || pick(keys);
  const item = { uid: uid(), tpl: id, tier: randInt(...tiers), rolls: G.GEAR[id].stats.map(() => rand()), tune: 0, spent: 0, on: null, lock: false };
  S.gear[item.uid] = item;
  track('gear'); changed('gear');
  return item;
}

/** Pourquoi cette créature ne peut pas porter cet objet, ou null. */
export function gearBlocker(item, mon) {
  const t = template(item), need = G.REQ_LEVEL[item.tier];
  if (levelOf(mon) < need) return `Niveau ${need} requis`;
  if (t.fam && !!G.FAMILIES[t.fam].beast === !!classOf(byId(mon.id))) return G.FAMILIES[t.fam].beast ? 'Réservé aux monstres' : 'Réservé aux humanoïdes';
  return null;
}
export function equipGear(id, monId) {
  const item = S.gear[id], mon = S.mons[monId];
  if (!item || !mon || gearBlocker(item, mon)) return false;
  unequipGear(id, true);
  const slot = template(item).slot, old = mon.gear[slot];
  if (old) S.gear[old].on = null;
  mon.gear[slot] = id; item.on = mon.id;
  changed('gear', 'mons');
  return true;
}
export function unequipGear(id, silent = false) {
  const item = S.gear[id];
  if (item?.on == null) return;
  const m = S.mons[item.on];
  if (m) m.gear[template(item).slot] = null;
  item.on = null;
  if (!silent) changed('gear', 'mons');
}

/** Meilleurs objets libres : meilleures pièces séparées, comparées à chaque panoplie possible. */
export function autoGear(monId) {
  const mon = S.mons[monId];
  const free = gearList().filter((i) => (i.on == null || i.on === mon.id) && !gearBlocker(i, mon));
  const score = (g) => fit(mon, mon.runes, g);
  const climb = (start) => {
    let cur = start, top = score(cur);
    for (let moved = true, pass = 0; moved && pass < 4; pass++) {
      moved = false;
      for (const it of free) {
        const next = cur.map((u, s) => (s === template(it).slot ? it.uid : u)), v = score(next);
        if (v > top * 1.0001) { cur = next; top = v; moved = true; }
      }
    }
    return { cur, top };
  };
  let best = climb([...mon.gear]);
  for (const set of Object.keys(G.GEAR_SETS)) {
    const pieces = [0, 1, 2].map((s) => free.filter((i) => template(i).set === set && template(i).slot === s)
      .sort((a, b) => b.tier * 2 + G.qualityOf(b).q - a.tier * 2 - G.qualityOf(a).q)[0]?.uid ?? null);
    if (pieces.filter(Boolean).length < 2) continue;
    const c = climb(pieces.map((u, s) => u ?? best.cur[s]));
    if (c.top > best.top) best = c;
  }
  let swaps = 0;
  best.cur.forEach((u, s) => {
    if (u === mon.gear[s]) return;
    if (mon.gear[s]) S.gear[mon.gear[s]].on = null;
    if (u) S.gear[u].on = mon.id;
    swaps++;
  });
  if (swaps) { mon.gear = best.cur; changed('gear', 'mons'); }
  return swaps;
}

/** Accorde une stat. Réussite : elle monte. Échec : une autre stat baisse un peu. */
export function tuneGear(id, index) {
  const it = S.gear[id];
  if (!it || !(index in it.rolls) || it.rolls[index] >= 1) return null;
  const cost = G.tuneCost(it);
  if (!pay({ eclats: cost })) return null;
  it.tune++; it.spent += cost;
  let hit = index;
  const ok = chance(G.TUNE.chance);
  if (ok) it.rolls[index] = Math.min(1, it.rolls[index] + G.TUNE.gain);
  else {
    const others = it.rolls.map((_, i) => i).filter((i) => i !== index && it.rolls[i] > 0);
    hit = others.length ? pick(others) : null;
    if (hit != null) it.rolls[hit] = Math.max(0, it.rolls[hit] - G.TUNE.loss);
  }
  track('tune'); changed('gear', 'mons');
  return { ok, hit };
}
export function lockGear(id) { S.gear[id].lock = !S.gear[id].lock; changed('gear'); }

/** Équipés et verrouillés sont toujours épargnés. */
export function recycleGear(ids) {
  let eclats = 0, n = 0;
  for (const id of ids) {
    const it = S.gear[id];
    if (!it || it.lock || it.on != null) continue;
    eclats += G.gearRecycle(it); delete S.gear[id]; n++;
  }
  if (n) { grant({ eclats }); changed('gear'); emit('key'); }
  return { n, eclats };
}
export const massGear = (maxTier, maxQ) => gearList().filter((i) => !i.lock && i.on == null && !i.tune && i.tier <= maxTier && G.qualityOf(i).q < maxQ);
