// TOUTES les formules d'équilibrage du jeu. Fonctions pures : ni état global, ni DOM.
// Pour rééquilibrer, c'est le seul fichier à modifier (avec js/data/*).
import { TYPES, RARITY, NATURES, STATS, COMBOS } from '../data/types.js';
import { SETS, mainValue } from '../data/runes-config.js';

/* ---------- Créatures ---------- */
/** Rang : il monte en fusionnant des doublons. Il remplace étoiles et éveil. */
export const RANKS = [null, 'Braise', 'Flamme', 'Brasier', 'Fanal', 'Aube'];
export const MAX_RANK = 5;
export const RANK_MULT = [0, 1, 1.4, 2, 2.9, 4.2];
export const SHINY_MULT = 2;                                   // +100 %
export const levelCap = (rank) => 10 + rank * 10;              // 20, 30, 40, 50, 60
export const levelMult = (lvl) => 1.05 ** (lvl - 1);
export const FRAG_FROM = 20;                                   // à partir de ce niveau, il faut aussi des fragments
export const levelCost = (lvl, rarity) => ({
  gold: Math.round(30 * 1.2 ** (lvl - 1) * RARITY[rarity].cost),
  ...(lvl >= FRAG_FROM ? { frags: Math.ceil((lvl - FRAG_FROM + 2) / 2) } : {}),
});
/** Fusion vers le rang suivant : exemplaires identiques, essences du premier type, et une larme d'aube pour le dernier. */
export const fuseCost = (rank) => ({ copies: [0, 1, 1, 4, 7][rank], essence: [0, 15, 60, 220, 700][rank], larmes: rank === 4 ? 1 : 0 });
/** Un exemplaire manquant se remplace par des fragments : cher, mais personne n'est jamais bloqué. */
export const copyPrice = (rarity) => ({ commun: 25, rare: 80, epique: 260, legendaire: 800, mythique: 2200 })[rarity];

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

/**
 * Calcule les stats finales d'une créature.
  * Stats = (base + IV + plats) × niveau × rareté × rang × chromatique × runes
 */
export function computeMon(mon, sp, runes = [], lvl = mon.lvl) {
  const b = runeBonus(runes);
  const mult = levelMult(lvl) * RARITY[sp.rarity].power * RANK_MULT[mon.rank] * (mon.shiny ? SHINY_MULT : 1);
  const nat = NATURES[mon.nat] || {};
  const flat = { hp: b.hpF, atk: b.atkF, spa: b.atkF, def: b.defF, spd: b.defF, spe: 0 };
  const pct = { hp: b.hpP, atk: b.atkP, spa: b.atkP, def: b.defP, spd: b.defP, spe: b.speP };
  const stats = {};
  for (const k of STATS) {
    const n = nat.up === k ? 1.08 : nat.down === k ? 0.94 : 1;
    const raw = (sp.base[k] + (mon.iv[k] || 0) + flat[k]) * n;
    // La vitesse ne suit pas le niveau : elle fixe l'ordre des tours, pas une échelle de dégâts.
    stats[k] = raw * (k === 'spe' ? 1 : mult) * (1 + pct[k]);
  }
  return { stats, bonus: b, battle: battleStats(stats, Math.min(1, 0.08 + b.crit), 0.5 + b.cdmg) };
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
export const powerOf = (b) =>
  Math.sqrt(b.atk * (1 + b.crit * b.cdmg) * (0.5 + b.spd / 120) * (b.hp / 7 + b.def * 1.2)) * 3;

/* ---------- Équipe et rythme du combat ---------- */
export const TEAM_SIZE = 5;
export const FRONT = 2;                                        // emplacements 0-1 devant, 2-4 derrière
export const isFront = (slot) => slot < FRONT;
export const emptyTeam = () => Array(TEAM_SIZE).fill(null);
/** Secondes : élan avant l'impact, retour après. fill : remplissage de la jauge d'action par point de vitesse. */
export const TEMPO = { basic: 0.3, active: 0.4, ult: 0.75, recover: 0.3, fill: 0.48 };
export const RAID_RAGE = 1.1;                                  // attaque du colosse à chacune de ses actions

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

export const TYPE_TIERS = [[5, 0.55], [3, 0.22], [2, 0.10]];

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
  if (membersTypes.length === TEAM_SIZE && Object.keys(count).length >= 7) {
    out.dps += 0.2;
    out.list.push({ label: 'Prisme', effect: '+20 % attaque (7 types différents)', type: 'fee' });
  }
  return out;
}

/** Effets de rang en combat : aura pour les alliés de même type, puis compétences plus fortes. */
export const passiveAura = (rank) => (rank >= 5 ? 0.16 : rank >= 2 ? 0.08 : 0);
export const skillPower = (rank) => [0, 1, 1.08, 1.4, 1.55, 1.85][rank];
export const RANK_PERK = [null, null, '+8 % d\'attaque aux alliés de même type', 'compétences +40 %', 'compétences +55 %', 'compétences +85 %, aura doublée'];

/* ---------- Résonance ---------- */
/** Les cinq plus hauts niveaux tirent les autres : une créature neuve est jouable tout de suite. */
export const resonance = (levels) => (levels.length < TEAM_SIZE ? 1 : [...levels].sort((a, b) => b - a)[TEAM_SIZE - 1]);
export const effectiveLevel = (mon, res) => Math.max(mon.lvl, Math.min(res, levelCap(mon.rank)));

/* ---------- Campagne ---------- */
export const BOSS_EVERY = 5;
export const isBossStage = (stage) => stage % BOSS_EVERY === 0;
const ramp = (s, a, b) => Math.min(1, Math.max(0, (s - a) / (b - a)));
/** Début adouci : la force monte moins vite jusqu'au palier 15, puis rejoint la courbe normale au palier 50. */
const ease = (stage) => 1 - 0.27 * ramp(stage, 5, 15) * (1 - ramp(stage, 27, 50));
export const foeMult = (stage) => 0.9 * 1.068 ** (stage - 1) * ease(stage);
/** Premiers paliers : des ennemis plus endurants mais moins dangereux, le temps de voir ce qui se passe. */
export const foeStart = (stage) => { const k = 1 - ramp(stage, 1, 14); return { hp: 1 + 1.2 * k, atk: 1 - 0.4 * k }; };
/** Les boss prennent leur pleine mesure au palier 25. */
export const bossMult = (stage) => { const k = ramp(stage, 5, 25); return { hp: 2.2 + 1.8 * k, atk: 1.1 + 0.15 * k }; };
export const firstClearCrystals = (stage) => (isBossStage(stage) ? 40 : 8);

/* ---------- Coffre de veille ---------- */
// Rendement horaire selon le dernier palier franchi.
export const idleRates = (stage) => ({
  gold: 450 * 1.065 ** (stage - 1),
  dust: 5 + stage * 0.6,
  crystals: 1.2 + stage * 0.008,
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
