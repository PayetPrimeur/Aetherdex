// Équipement : création, port, niveaux, fusion, forge, bris. Toutes les créatures peuvent tout porter.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import { rand, chance, pick, weighted, uid } from '../core/rng.js';
import * as G from '../data/gear-config.js';
import { levelCap, MAX_RANK, powerOf } from '../core/formulas.js';
import { RARITY } from '../data/types.js';
import { byId } from '../data/catalog-provider.js';
import { roleOf } from '../data/skills.js';
import { canPay, pay, grant, track, monStats } from './progression.js';

export const gearList = () => Object.values(S.gear);
export const gearFull = () => gearList().length >= G.GEAR_CAP;

/** Crée un objet aux jets aléatoires. slot : 0 = arme, null = pièce d'armure au hasard. Renvoie null si le coffre est plein. */
export function createGear({ tpl = null, slot = null, rarity = { commun: 1 } } = {}) {
  if (gearFull()) return null;
  let id = tpl;
  if (!id) {
    const all = Object.keys(G.GEAR).filter((k) => (slot == null ? G.GEAR[k].slot > 0 : G.GEAR[k].slot === slot)), rar = weighted(rarity), list = all.filter((k) => G.GEAR[k].rarity === rar);
    id = pick(list.length ? list : all);
  }
  const item = { uid: uid(), tpl: id, rolls: G.GEAR[id].stats.map(() => Math.round(rand() * 100) / 100), exo: null, bank: 0, lvl: 1, rank: 1, spent: 0, forged: 0, lock: false, on: null };
  S.gear[item.uid] = item;
  track('gear'); changed('gear');
  return item;
}

/** Pose une pièce. Celle qu'elle remplace lui transmet son niveau, dans la limite du rang ; les éclats en trop sont rendus. */
function wear(mon, item) {
  const slot = G.tplOf(item).slot, old = S.gear[mon.gear[slot]];
  if (old) {
    old.on = null;
    if (old.lvl > item.lvl) {
      const pot = old.spent + item.spent, low = item.lvl;
      item.lvl = Math.min(old.lvl, levelCap(item.rank)); old.lvl = Math.min(low, levelCap(old.rank));
      item.spent = Math.min(pot, G.eclatsTo(item.lvl)); old.spent = Math.min(pot - item.spent, G.eclatsTo(old.lvl));
      S.res.eclats += pot - item.spent - old.spent;
    }
  }
  mon.gear[slot] = item.uid; item.on = mon.id;
}
export function equipGear(id, monId) {
  const item = S.gear[id], mon = S.mons[monId];
  if (!item || !mon) return false;
  unequipGear(id, true);
  wear(mon, item);
  changed('gear', 'mons');
  return true;
}
export function unequipGear(id, silent = false) {
  const item = S.gear[id];
  if (item?.on == null) return;
  const m = S.mons[item.on];
  if (m) m.gear[G.tplOf(item).slot] = null;
  item.on = null;
  if (!silent) changed('gear', 'mons');
}

// Ce que chaque rôle attend (exposants d'attaque, de résistance, de vitesse et de soins).
const WANT = { gardien: [0.3, 1, 0.3, 0], lame: [0.9, 0.5, 0.4, 0], arcaniste: [1, 0.3, 0.5, 0], traqueur: [1, 0.2, 0.6, 0], soutien: [0.7, 0.6, 0.7, 0.8] };
/** Valeur d'un ensemble d'objets pour cette créature. */
export function fit(mon, gear) {
  const b = monStats(mon, gear).battle, [a, e, v, h] = WANT[roleOf(byId(mon.id))];
  const res = Object.values(b.res).reduce((x, y) => x + y, 0) / 5;
  return (b.atk * (1 + b.crit * b.cdmg)) ** a * ((b.hp / 7 + b.def * 1.2) / (1 - res)) ** e * b.spd ** v * (1 + b.heal) ** h;
}
/** Meilleurs objets libres : chaque emplacement l'un après l'autre, puis chaque panoplie possible comme point de départ. */
export function autoGear(monId) {
  const mon = S.mons[monId], worn = mon.gear.map((u) => (u ? S.gear[u].lvl : 1));
  // Chaque pièce est jugée au niveau qu'elle aurait une fois portée, transmission comprise.
  const at = (i) => { const lvl = Math.max(i.lvl, Math.min(worn[G.tplOf(i).slot], levelCap(i.rank))); return lvl === i.lvl ? i : { ...i, lvl }; };
  const free = gearList().filter((i) => i.on == null || i.on === mon.id).map(at);
  // Au plus 14 candidats par emplacement : les meilleurs seuls, pour rester instantané avec un coffre plein.
  const bySlot = G.SLOTS.map((_, s) => free.filter((i) => G.tplOf(i).slot === s).map((i) => [i, fit(mon, G.SLOTS.map((__, k) => (k === s ? i : null)))]).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([i]) => i));
  const climb = (cur) => {
    let top = fit(mon, cur);
    for (let pass = 0, moved = true; moved && pass < 3; pass++) {
      moved = false;
      bySlot.forEach((list, s) => { for (const it of list) { if (cur[s]?.uid === it.uid) continue; const next = cur.map((u, k) => (k === s ? it : u)), v = fit(mon, next); if (v > top * 1.0001) { cur = next; top = v; moved = true; } } });
    }
    return { cur, top };
  };
  let best = climb(mon.gear.map((u) => (u ? S.gear[u] : null)));
  for (const id of Object.keys(G.GEAR_SETS)) {
    const start = bySlot.map((list) => list.find((i) => G.tplOf(i).set === id) ?? null);
    if (start.filter(Boolean).length < 2) continue;
    const c = climb(start.map((u, s) => u ?? best.cur[s]));
    if (c.top > best.top) best = c;
  }
  const next = best.cur.filter((i, s) => i && i.uid !== mon.gear[s]);
  for (const i of next) wear(mon, S.gear[i.uid]);
  if (next.length) changed('res', 'gear', 'mons');
  return next.length;
}

/* ---------- Niveau et fusion ---------- */
export function levelGear(id, times = 1) {
  const it = S.gear[id];
  let n = 0;
  while (it && n < times && it.lvl < levelCap(it.rank)) {
    const c = G.gearLevelCost(it);
    if (!canPay(c)) break;
    S.res.gold -= c.gold; S.res.eclats -= c.eclats; it.spent += c.eclats; it.lvl++; n++;
  }
  if (n) { track('gearUp', n); changed('res', 'gear', 'mons'); }
  return n;
}
/** Exemplaires sacrifiables : même modèle, libres, non verrouillés, les moins bons d'abord. */
export const copiesOf = (it) => gearList().filter((x) => x !== it && x.tpl === it.tpl && x.on == null && !x.lock).sort((a, b) => a.rank - b.rank || a.forged - b.forged || a.lvl - b.lvl || G.qualityOf(a).q - G.qualityOf(b).q);
export function fuseGearCheck(it) {
  if (it.rank >= MAX_RANK) return { max: true };
  const c = G.gearFuseCost(it.rank), have = copiesOf(it).length, levelOk = it.lvl >= levelCap(it.rank);
  return { ...c, have, levelOk, ok: levelOk && have >= c.copies && S.res.larmes >= c.larmes };
}
export function fuseGear(id) {
  const it = S.gear[id], c = it && fuseGearCheck(it);
  if (!c?.ok) return false;
  let back = 0;
  for (const x of copiesOf(it).slice(0, c.copies)) { back += x.spent; delete S.gear[x.uid]; }   // les éclats investis ne sont pas perdus
  S.res.larmes -= c.larmes; it.rank++;
  if (back) S.res.eclats += back;
  track('gearFuse'); changed('res', 'gear', 'mons'); emit('key');
  return true;
}

/* ---------- Forge ---------- */
/** Pourquoi ce poinçon ne peut pas servir sur cet objet, ou null. */
export function forgeBlocker(it, k) {
  const i = G.tplOf(it).stats.findIndex(([s]) => s === k), exo = it.exo?.k === k;
  if (i < 0 && it.exo && !exo) return 'Une seule ligne étrangère par objet';
  if (i >= 0 && it.rolls[i] >= (G.tplOf(it).stats[i][1] > 0 ? G.FORGE.over : 1)) return 'Au maximum';
  if (exo && it.exo.roll >= 1) return 'Au maximum';
  if ((S.res.poincons[k] || 0) < 1) return 'Aucun poinçon';
  if (S.res.gold < G.forgeGold(it)) return 'Pas assez d\'or';
  return null;
}
const round = (x) => Math.round(x * 1000) / 1000;
/** Frappe un poinçon. Renvoie { kind: net | echange | rate, k, lost: [indices] } ou null. */
export function forge(id, k) {
  const it = S.gear[id];
  if (!it || !Object.hasOwn(G.STATS, k) || forgeBlocker(it, k)) return null;
  const stats = G.tplOf(it).stats, i = stats.findIndex(([s]) => s === k), odds = G.forgeOdds(it, k), F = G.FORGE;
  const w = Math.abs(i >= 0 ? stats[i][1] : F.exoWeight), price = w * 0.5 * F.step;          // poids déplacé par un poinçon
  S.res.poincons[k]--; S.res.gold -= G.forgeGold(it); it.forged++;
  const x = rand(), kind = x < odds.net ? 'net' : x < odds.net + odds.echange ? 'echange' : 'rate', lost = [];
  if (kind !== 'rate') {
    if (i >= 0) it.rolls[i] = round(Math.min(stats[i][1] > 0 ? F.over : 1, it.rolls[i] + F.step));
    else if (it.exo) it.exo.roll = round(Math.min(1, it.exo.roll + F.step));
    else it.exo = { k, roll: 0 };
  }
  if (kind !== 'net') {
    let due = kind === 'rate' ? price * F.failLoss : price;
    if (kind === 'echange') { const paid = Math.min(it.bank, due); it.bank -= paid; due -= paid; }
    let taken = 0;
    for (let guard = 0; due > 1e-6 && guard < 12; guard++) {
      const others = stats.map((_, n) => n).filter((n) => n !== i && it.rolls[n] > 0);
      if (!others.length) break;
      const n = pick(others), unit = Math.abs(stats[n][1]) * 0.5, d = Math.min(it.rolls[n], due / unit);
      it.rolls[n] = round(it.rolls[n] - d); due -= d * unit; taken += d * unit; if (!lost.includes(n)) lost.push(n);
    }
    if (kind === 'rate') it.bank += taken * F.bank;
    it.bank = round(it.bank);
  }
  track('forge'); changed('res', 'gear', 'mons'); emit('key');
  return { kind, k, lost, exo: odds.exo && kind === 'net' };
}

/** Presse un poinçon au choix. */
export function press(k) {
  if (!Object.hasOwn(G.STATS, k) || !pay({ eclats: G.PRESS_COST })) return false;
  grant({ poincons: { [k]: 1 } }); changed('gear'); emit('key');
  return true;
}

/* ---------- Bris ---------- */
export function lockGear(id) { S.gear[id].lock = !S.gear[id].lock; changed('gear'); }
/** Brise des objets en éclats (niveaux) et en poinçons de leurs propres statistiques. Équipés et verrouillés sont épargnés. */
export function breakGear(ids) {
  let eclats = 0, n = 0;
  const poincons = {};
  for (const id of ids) {
    const it = S.gear[id];
    if (!it || it.lock || it.on != null) continue;
    eclats += G.breakEclats(it);
    for (const [k, v] of G.breakPunch(it)) { const q = Math.floor(v) + (chance(v % 1) ? 1 : 0); if (q) poincons[k] = (poincons[k] || 0) + q; }
    delete S.gear[id]; n++;
  }
  if (n) { grant({ eclats, poincons }); track('gearBreak', n); changed('gear'); emit('key'); }
  return { n, eclats, poincons };
}
/** Objets libres, jamais travaillés, jusqu'à une rareté donnée. */
export const massGear = (maxRank) => gearList().filter((i) => !i.lock && i.on == null && !i.forged && i.lvl === 1 && i.rank === 1 && RARITY[G.tplOf(i).rarity].rank <= maxRank);

/* ---------- Toute l'équipe ---------- */
/** Habille l'équipe avec ce qu'il y a de mieux. Les créatures hors équipe rendent leurs pièces ; la plus puissante se sert en premier. */
export function autoTeamGear() {
  for (const it of gearList()) if (it.on != null && !S.team.includes(it.on)) unequipGear(it.uid, true);
  let n = 0;
  for (const id of S.team.filter(Boolean).sort((a, b) => powerOf(monStats(S.mons[b]).battle) - powerOf(monStats(S.mons[a]).battle))) n += autoGear(id);
  changed('gear', 'mons');
  return n;
}
/** Partie d'avant l'équipement : un jeu complet pour chaque créature de l'équipe, à la mesure du chemin parcouru. */
export function outfit() {
  const rar = S.campaign.best > 50 ? 'epique' : S.campaign.best > 15 ? 'rare' : 'commun', lvl = Math.min(20, 1 + Math.floor(S.campaign.best / 4));
  for (const id of S.team) if (id) for (let s = 0; s < G.SLOTS.length; s++) { const it = createGear({ slot: s, rarity: { [rar]: 1 } }); if (it) { it.lvl = lvl; it.spent = G.eclatsTo(lvl); } }
  autoTeamGear();
}
