// TOUTES les formules d'équilibrage du jeu. Fonctions pures : ni état global, ni DOM.
// Pour rééquilibrer, c'est le seul fichier à modifier (avec js/data/*).
import { TYPES, RARITY, NATURES, STATS, COMBOS } from '../data/types.js';
import { SETS, mainValue } from '../data/runes-config.js';
import * as G from '../data/gear-config.js';
import { CLASSES, classOf } from '../data/classes.js';

/* ---------- Créatures ---------- */
export const MAX_STARS = 6;
export const MAX_AWAKEN = 5;
export const STAR_MULT = [0, 1, 1.35, 1.85, 2.6, 3.7, 5.3];
export const SHINY_MULT = 2;                                   // +100 %
export const levelCap = (stars) => stars * 10;                 // 1★ → 10 … 6★ → 60
export const levelMult = (lvl) => 1.05 ** (lvl - 1);
export const awakenMult = (awk) => 1 + 0.2 * awk;
export const levelCost = (lvl, rarity) => Math.round(30 * 1.2 ** (lvl - 1) * RARITY[rarity].cost);
export const starCost = (stars) => ({
  gold: Math.round(400 * 9 ** (stars - 1)),
  frags: [0, 15, 50, 180, 600, 1800][stars],
});
export const awakenCost = (awk) => ({ echo: 1, essence: [15, 35, 80, 160, 300][awk] });
/** Un écho manquant peut être remplacé par des fragments. */
export const echoPrice = (rarity) => RARITY[rarity].frags * 3;

/* ---------- Runes équipées → bonus ---------- */
export function runeBonus(runes) {
  const b = { atkF: 0, hpF: 0, defF: 0, atkP: 0, hpP: 0, defP: 0, speP: 0, crit: 0, cdmg: 0, loot: 0, idle: 0, sets: [] };
  const count = {};
  for (const r of runes) {
    if (!r) continue;
    b[r.main] += mainValue(r);
    for (const s of r.subs) b[s.k] += s.v;
    count[r.set] = (count[r.set] || 0) + 1;
  }
  for (const [key, n] of Object.entries(count)) {
    const set = SETS[key];
    const times = Math.floor(n / set.size);
    for (let i = 0; i < times; i++) { b[set.stat] += set.value; b.sets.push(key); }
  }
  return b;
}

/* ---------- Objets équipés → bonus ---------- */
export function gearBonus(items, sp) {
  const b = { pts: {}, res: {}, dmg: 0, vit: 0, def: 0, spd: 0, crit: 0, heal: 0, loot: 0, sets: [], fam: null, weapon: null, mastery: false };
  const add = (k, v) => {
    if (Object.hasOwn(G.VEINS, k)) b.pts[k] = (b.pts[k] || 0) + v;
    else if (k[0] === 'r' && Object.hasOwn(G.VEINS, k.slice(1))) b.res[k.slice(1)] = (b.res[k.slice(1)] || 0) + v;
    else b[k] += v;
  };
  const sets = {};
  for (const it of items) {
    if (!it) continue;
    const t = G.GEAR[it.tpl];
    t.stats.forEach(([k, w], i) => add(k, G.gearValue(k, w, it.tier, it.rolls[i])));
    if (t.fam) { b.fam = t.fam; b.weapon = t.vein; }
    if (t.set) (sets[t.set] ||= []).push(it.tier);
  }
  // Le bonus de panoplie suit la pièce la plus faible : il faut faire évoluer l'ensemble.
  for (const [id, tiers] of Object.entries(sets)) {
    if (tiers.length < 2) continue;
    const set = G.GEAR_SETS[id], tier = Math.min(...tiers);
    for (const [k, w] of set.two) add(k, G.setValue(k, w, tier));
    if (tiers.length === 3) for (const [k, w] of set.three) add(k, G.setValue(k, w, tier));
    b.sets.push({ id, n: tiers.length });
  }
  if (b.fam && CLASSES[classOf(sp)]?.gear === b.fam) { b.mastery = true; add(G.veinOf(sp.types[0]), G.MASTERY.points); }
  return b;
}

/** Multiplicateur de Veine d'un coup : part propre et part de l'arme, puissance, puis résistances de la cible. */
export function veinHit(u, res = {}, pierce = 0) {
  const part = (v) => (1 + Math.max(-50, u.pts?.[v] || 0) / 100) * (1 - Math.min(G.RES_CAP, res[v] || 0) * (1 - pierce) / 100);
  return !u.weapon || u.weapon === u.own ? part(u.own) : (1 - G.WEAPON_SHARE) * part(u.own) + G.WEAPON_SHARE * part(u.weapon);
}

/**
 * Calcule les stats finales d'une créature.
 * Stats = (base + IV + runes plates + objets) × niveau × étoiles × éveil × chromatique × runes
 */
export function computeMon(mon, sp, runes = [], lvl = mon.lvl, gear = []) {
  const b = runeBonus(runes), g = gearBonus(gear, sp);
  const mult = levelMult(lvl) * STAR_MULT[mon.stars] * awakenMult(mon.awk) * (mon.shiny ? SHINY_MULT : 1);
  const nat = NATURES[mon.nat] || {};
  const flat = { hp: b.hpF + g.vit, atk: b.atkF + g.dmg, spa: b.atkF + g.dmg, def: b.defF + g.def, spd: b.defF + g.def, spe: g.spd };
  const pct = { hp: b.hpP, atk: b.atkP, spa: b.atkP, def: b.defP, spd: b.defP, spe: b.speP };
  const stats = {};
  for (const k of STATS) {
    const n = nat.up === k ? 1.08 : nat.down === k ? 0.94 : 1;
    const raw = (sp.base[k] + (mon.iv[k] || 0) + flat[k]) * n;
    // La vitesse ne suit pas le niveau : elle fixe l'ordre des tours, pas une échelle de dégâts.
    stats[k] = raw * (k === 'spe' ? 1 : mult) * (1 + pct[k]);
  }
  b.loot += g.loot;
  const battle = { ...battleStats(stats, Math.min(1, 0.08 + b.crit + g.crit), 0.5 + b.cdmg), own: G.veinOf(sp.types[0]), weapon: g.weapon, fam: g.fam, pts: g.pts, res: g.res, heal: g.heal };
  return { stats, bonus: b, gear: g, battle };
}

/** Six stats → valeurs utilisées en bataille (même conversion pour les alliés et les ennemis). */
export function battleStats(st, crit = 0.08, cdmg = 0.5) {
  return {
    hp: st.hp * 7,
    atk: Math.max(st.atk, st.spa) + 0.35 * Math.min(st.atk, st.spa),
    def: (st.def + st.spd) / 2,
    spd: st.spe, crit, cdmg,
  };
}
/** Puissance affichée : moyenne géométrique de l'attaque et de la résistance, donc proportionnelle à la force réelle. */
const avgRes = (res = {}) => G.VEIN_KEYS.reduce((s, v) => s + Math.min(G.RES_CAP, res[v] || 0), 0) / 500;
export const powerOf = (b) =>
  Math.sqrt((b.own ? veinHit(b) / (1 - avgRes(b.res)) : 1) * b.atk * (1 + b.crit * b.cdmg) * (0.5 + b.spd / 120) * (b.hp / 7 + b.def * 1.2)) * 3;

/* ---------- Affinités et synergies ---------- */
export const ADVANTAGE = 1.35;
export const DISADVANTAGE = 0.75;

/** Meilleur multiplicateur parmi les types de l'attaquant, borné à [0,75 ; 1,35]. */
export function affinity(attTypes, defTypes) {
  let best = 0;
  for (const a of attTypes) {
    let m = 1;
    for (const d of defTypes) {
      if (TYPES[a].strong.includes(d)) m *= ADVANTAGE;
      else if (TYPES[d].strong.includes(a)) m *= DISADVANTAGE;
    }
    m = Math.min(ADVANTAGE, Math.max(DISADVANTAGE, m));
    if (m > best) best = m;
  }
  return best || 1;
}

export const TYPE_TIERS = [[6, 0.55], [4, 0.28], [2, 0.10]];

/** membersTypes : tableau de tableaux de types (un par créature active). */
export function synergies(membersTypes) {
  const count = {};
  for (const types of membersTypes) for (const t of new Set(types)) count[t] = (count[t] || 0) + 1;
  const out = { byType: {}, dps: 0, gold: 0, end: 0, crit: 0, list: [] };
  for (const [t, n] of Object.entries(count)) {
    const tier = TYPE_TIERS.find(([need]) => n >= need);
    if (!tier) continue;
    out.byType[t] = tier[1];
    out.list.push({ label: `${TYPES[t].label} ×${tier[0]}`, effect: `+${Math.round(tier[1] * 100)} % attaque des ${TYPES[t].label}`, type: t });
  }
  for (const c of COMBOS) {
    if (!c.types.every((t) => count[t])) continue;
    const effects = [];
    for (const [k, txt] of [['dps', 'attaque'], ['gold', 'or'], ['end', 'PV'], ['crit', 'critique']]) {
      if (c[k]) { out[k] += c[k]; effects.push(`+${Math.round(c[k] * 100)} % ${txt}`); }
    }
    out.list.push({ label: c.label, effect: effects.join(', '), type: c.types[0] });
  }
  if (membersTypes.length === 6 && Object.keys(count).length >= 8) {
    out.dps += 0.2;
    out.list.push({ label: 'Prisme', effect: '+20 % attaque (8 types différents)', type: 'fee' });
  }
  return out;
}

/** Passif d'Éveil 1 : aura pour les alliés de même type (doublée à l'Éveil 5). */
export const passiveAura = (awk) => (awk >= 5 ? 0.16 : awk >= 1 ? 0.08 : 0);
export const skillPower = (awk) => (awk >= 3 ? 1.5 : 1) * (1 + 0.05 * awk);

/* ---------- Résonance ---------- */
/** Les six plus hauts niveaux tirent les autres : une créature neuve est jouable tout de suite. */
export const resonance = (levels) => (levels.length < 6 ? 1 : [...levels].sort((a, b) => b - a)[5]);
export const effectiveLevel = (mon, res) => Math.max(mon.lvl, Math.min(res, levelCap(mon.stars)));

/* ---------- Campagne ---------- */
export const BOSS_EVERY = 5;
export const isBossStage = (stage) => stage % BOSS_EVERY === 0;
export const foeMult = (stage) => 0.9 * 1.068 ** (stage - 1);
export const BOSS = { hp: 4, atk: 1.25 };
export const firstClearCrystals = (stage) => (isBossStage(stage) ? 80 : 15);

/* ---------- Coffre de veille ---------- */
// Rendement horaire selon le dernier palier franchi.
export const idleRates = (stage) => ({
  gold: 450 * 1.065 ** (stage - 1),
  dust: 5 + stage * 0.6,
  crystals: 3 + stage * 0.05,
  essence: 1.5 + stage * 0.12,
  runes: 0.35,
});
export const chestHours = (beacon) => 12 + beacon * 0.5;
export const chestBonus = (beacon, idleBonus = 0) => 1 + beacon * 0.04 + idleBonus;
export const QUICK_HOURS = 2;
export const QUICK_COST = [0, 40, 80, 120, 200];               // veilles accélérées du jour
/** Une victoire vaut environ 5 minutes de coffre. */
export const winGold = (stage) => idleRates(stage).gold / 12;

/* ---------- Compte ---------- */
export const playerXpNeed = (lvl) => Math.round(60 * 1.25 ** (lvl - 1));
export const energyMax = (lvl) => 60 + lvl * 2;
export const ENERGY_SECONDS = 60;                              // 1 énergie par minute

/* ---------- Affichage ---------- */
const UNITS = ['', 'k', 'M', 'Md', 'B', 'Bd', 'T', 'Td'];
export function fmt(n) {
  if (!Number.isFinite(n)) return '∞';
  if (n < 0) return '-' + fmt(-n);
  if (n < 1000) return String(n < 10 && n % 1 ? Math.round(n * 10) / 10 : Math.floor(n)).replace('.', ',');
  const e = Math.floor(Math.log10(n) / 3);
  if (e >= UNITS.length) return n.toExponential(2).replace('.', ',').replace('e+', 'e');
  const v = n / 1000 ** e;
  return (v >= 100 ? Math.floor(v) : v >= 10 ? Math.floor(v * 10) / 10 : Math.floor(v * 100) / 100).toString().replace('.', ',') + ' ' + UNITS[e];
}
export const pct = (v, d = 0) => (v * 100).toFixed(d).replace('.', ',') + ' %';
export function duration(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h} h ${String(m).padStart(2, '0')}` : m ? `${m} min ${String(s).padStart(2, '0')}` : `${s} s`;
}
