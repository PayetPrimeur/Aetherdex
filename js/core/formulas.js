// TOUTES les formules d'équilibrage du jeu. Fonctions pures : ni état global, ni DOM.
// Pour rééquilibrer, c'est le seul fichier à modifier (avec js/data/*).
import { TYPES, RARITY, NATURES, STATS, COMBOS, PRISM } from '../data/types.js';
import { gearTotals, RES_CAP } from '../data/gear-config.js';

/* ---------- Personnages ---------- */
/** Rang : il monte en fusionnant des doublons. Il remplace étoiles et éveil. */
export const RANKS = [null, 'Braise', 'Flamme', 'Brasier', 'Fanal', 'Aube'];
export const MAX_RANK = 5;
export const RANK_MULT = [0, 1, 1.4, 2, 2.9, 4.2];
export const SHINY_MULT = 2;                                   // +100 %
export const levelCap = (rank) => 10 + rank * 10;              // 20, 30, 40, 50, 60
export const levelMult = (lvl) => 1.05 ** (lvl - 1);
export const FRAG_FROM = 20;                                   // à partir de ce niveau, il faut aussi des fragments
/** Niveau : de l'or et de l'expérience. L'expérience ne sert qu'à ça, et vient des combats de l'histoire et du coffre de veille. */
export const levelCost = (lvl, rarity) => ({
  gold: Math.round(15 * 1.2 ** (lvl - 1) * RARITY[rarity].cost), exp: Math.round(15 * 1.2 ** (lvl - 1) * RARITY[rarity].cost),
  ...(lvl >= FRAG_FROM ? { frags: Math.ceil((lvl - FRAG_FROM + 2) / 2) } : {}),
});
/** Fusion vers le rang suivant : exemplaires identiques, essences de son élément, et une larme d'aube pour le dernier. */
export const fuseCost = (rank) => ({ copies: [0, 1, 1, 4, 7][rank], essence: [0, 15, 60, 220, 700][rank], larmes: rank === 4 ? 1 : 0 });
/** Un exemplaire manquant se remplace par des fragments : cher, mais personne n'est jamais bloqué. */
export const copyPrice = (rarity) => ({ commun: 25, rare: 80, epique: 260, legendaire: 800, mythique: 2200 })[rarity];

/**
 * Calcule les stats finales d'un personnage. gear : ses objets (null = emplacement vide).
 * Stats = (base + potentiel + équipement) × caractère × niveau × rareté × rang × doré
 * L'équipement s'ajoute à la base : il grandit donc avec le personnage, comme le potentiel. Les runes ne changent aucune stat.
 */
export function computeMon(mon, sp, gear = [], lvl = mon.lvl) {
  const g = gearTotals(gear), b = g.stats, get = (k) => b[k] || 0;
  const mult = levelMult(lvl) * RARITY[sp.rarity].power * RANK_MULT[mon.rank] * (mon.shiny ? SHINY_MULT : 1);
  const nat = NATURES[mon.nat] || {};
  const flat = { hp: get('hp'), atk: get('atk'), spa: get('mag'), def: get('def'), spd: get('def'), spe: get('spd') };
  const stats = {};
  for (const k of STATS) {
    const n = nat.up === k ? 1.08 : nat.down === k ? 0.94 : 1;
    // La vitesse ne suit pas le niveau : elle fixe l'ordre des tours, pas une échelle de dégâts.
    stats[k] = Math.max(1, (sp.base[k] + (mon.iv[k] || 0) + flat[k]) * n) * (k === 'spe' ? 1 : mult);
  }
  const battle = battleStats(stats, Math.min(1, Math.max(0, 0.08 + get('crit'))), Math.max(0, 0.5 + get('cdmg')));
  battle.atk *= 1 + Math.max(...sp.types.map((t) => get(`p_${t}`)));
  battle.heal = Math.max(-0.5, get('soin'));
  battle.res = {};
  for (const [k, v] of Object.entries(b)) if (k.startsWith('r_')) battle.res[k.slice(2)] = Math.min(RES_CAP, Math.max(-RES_CAP, v));
  return { stats, gear: g, loot: get('loot'), battle };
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

/** Meilleur multiplicateur parmi les éléments de l'attaquant, borné à [0,75 ; 1,35]. */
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

/** membersTypes : un tableau d'éléments par personnage actif. */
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
  if (membersTypes.length === TEAM_SIZE && Object.keys(count).length >= PRISM.need) {
    out.dps += PRISM.dps;
    out.list.push({ label: 'Prisme', effect: `+${Math.round(PRISM.dps * 100)} % attaque (${PRISM.need} éléments différents)`, type: 'lumiere' });
  }
  return out;
}

/** Effets de rang en combat : aura pour les alliés de même élément, puis compétences plus fortes. */
export const passiveAura = (rank) => (rank >= 5 ? 0.16 : rank >= 2 ? 0.08 : 0);
export const skillPower = (rank) => [0, 1, 1.08, 1.4, 1.55, 1.85][rank];
export const RANK_PERK = [null, null, '+8 % d\'attaque aux alliés de même élément', 'compétences +40 %', 'compétences +55 %', 'compétences +85 %, aura doublée'];

/* ---------- Résonance ---------- */
/** Les cinq plus hauts niveaux tirent les autres : un personnage neuf est jouable tout de suite. */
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
// Le cœur du jeu : l'équipe se bat sans nous, et le dernier palier gagné fixe seul ce qu'elle rapporte par heure.
export const idleRates = (stage) => ({
  gold: 450 * 1.065 ** (stage - 1),
  exp: 300 * 1.065 ** (stage - 1),
  dust: 5 + stage * 0.6,
  crystals: 1.2 + stage * 0.008,
  essence: 1.5 + stage * 0.12,
  runes: 0.06,
  gear: 0.25,
  eclats: 2 + stage * 0.12,
});
export const chestHours = (beacon) => 12 + beacon * 0.5;
export const chestBonus = (beacon) => 1 + beacon * 0.04;
export const QUICK_HOURS = 2;
export const QUICK_COST = [0, 40, 80, 120, 200];               // veilles accélérées du jour
/** Une victoire vaut environ 5 minutes de coffre. */
export const winGold = (stage) => idleRates(stage).gold / 12;
export const winExp = (stage) => idleRates(stage).exp / 12;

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
