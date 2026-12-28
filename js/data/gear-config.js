// Équipement : emplacements, statistiques, armes, panoplies, forge. Système propre à AetherDex.
//
// Un objet = un modèle (ci-dessous) + un jet de 0 à 1 par ligne + un niveau + un rang.
// Les modèles sont écrits en POIDS. Un jet nul donne la moitié du maximum : c'est le minimum garanti.
// Équilibrer = toucher à UNIT, RARITY_POWER ou RANK_POWER, pas aux 60 objets.
import { TYPES } from './types.js';

export const SLOTS = [
  { key: 'arme', label: 'Arme' }, { key: 'casque', label: 'Casque' }, { key: 'cape', label: 'Cape' }, { key: 'plastron', label: 'Plastron' },
  { key: 'ceinture', label: 'Ceinture' }, { key: 'bottes', label: 'Bottes' }, { key: 'amulette', label: 'Amulette' }, { key: 'anneau', label: 'Anneau' },
];
export const slotOf = (key) => SLOTS.findIndex((s) => s.key === key);

/** Les 18 types se répartissent en 5 Veines. Puissance et résistance des objets portent sur une Veine. */
export const VEINS = {
  sang:   { label: 'Sang',   color: '#d8685f', types: ['normal', 'combat', 'acier', 'roche'] },
  braise: { label: 'Braise', color: '#ee9350', types: ['feu', 'electrique', 'dragon'] },
  maree:  { label: 'Marée',  color: '#5fa9e6', types: ['eau', 'glace', 'vol'] },
  seve:   { label: 'Sève',   color: '#7cc26a', types: ['plante', 'insecte', 'sol', 'fee'] },
  ombre:  { label: 'Ombre',  color: '#a488dc', types: ['tenebres', 'spectre', 'poison', 'psy'] },
};
const BY_TYPE = Object.fromEntries(Object.entries(VEINS).flatMap(([v, x]) => x.types.map((t) => [t, v])));
export const veinOf = (type) => BY_TYPE[type];
export const veinTypes = (v) => VEINS[v].types.map((t) => TYPES[t].label).join(', ');

// u : valeur d'UN point de poids, au jet maximal, pour un multiplicateur de 1.
const pct = true;
export const STATS = {
  atk:  { label: 'Force', u: 5 }, mag: { label: 'Magie', u: 5 }, hp: { label: 'Vitalité', u: 5 }, def: { label: 'Armure', u: 3.6 }, spd: { label: 'Vitesse', u: 1 },
  crit: { label: 'Critique', u: 0.01, pct }, cdmg: { label: 'Dégâts critiques', u: 0.028, pct }, soin: { label: 'Soins', u: 0.03, pct }, loot: { label: 'Butin', u: 0.008, pct },
  ...Object.fromEntries(Object.entries(VEINS).map(([v, x]) => [`p_${v}`, { label: `Puissance ${x.label}`, u: 0.016, pct, vein: v }])),
  ...Object.fromEntries(Object.entries(VEINS).map(([v, x]) => [`r_${v}`, { label: `Résistance ${x.label}`, u: 0.011, pct, vein: v }])),
};
export const RES_CAP = 0.6;
export const statText = (k, v) => {
  const s = v < 0 ? '−' : '+', a = Math.abs(v);
  return STATS[k].pct ? `${s}${(a * 100).toFixed(1).replace('.', ',')} %` : `${s}${a < 10 ? a.toFixed(1).replace('.', ',') : Math.round(a)}`;
};

export const RARITY_POWER = { commun: 0.7, rare: 0.85, epique: 1, legendaire: 1.2, mythique: 1.45 };
export const RANK_POWER = [0, 1, 1.15, 1.35, 1.6, 1.9];
export const MAX_GEAR_LEVEL = 60;
const levelPower = (lvl) => 0.42 + 0.58 * lvl / MAX_GEAR_LEVEL;

/* ---------- Modèles ---------- */
const parse = (txt) => txt.split(' ').map((p) => { const m = p.match(/^([a-z_]+?)(-?[\d.]+)$/); return [m[1], Number(m[2])]; });
export const GEAR = {};
const WEAPONS = [
  // Les légendaires et mythiques portent en plus un effet de combat (voir runes-config.js).
  ['commun', 'Bâton de marche', 'atk4 mag4 hp3'], ['commun', 'Couteau à pain', 'atk6 crit3 def1'], ['commun', 'Bougie sur un manche', 'mag6 soin3 hp2'],
  ['rare', 'Pelle du fossoyeur', 'atk7 hp3 p_sang2'], ['rare', 'Canne à brume', 'mag7 spd3 p_maree2'], ['rare', 'Serpe d\'écorce', 'atk5 mag3 p_seve4'], ['rare', 'Tisonnier', 'atk4 mag5 p_braise3'], ['rare', 'Aiguille noire', 'atk5 crit5 p_ombre2'],
  ['epique', 'Longue rancune', 'atk9 cdmg4 spd-2 p_sang3'], ['epique', 'Registre noyé', 'mag9 p_maree4 crit2 def-1'], ['epique', 'Branche marraine', 'mag5 soin6 hp4'], ['epique', 'Pan de falaise', 'def7 hp6 atk3 spd-2'], ['epique', 'Deux mensonges', 'atk6 crit5 spd3 p_ombre2 hp-2'], ['epique', 'Cœur de cheminée', 'mag8 p_braise4 cdmg2'],
  ['legendaire', 'Serment brisé', 'atk11 cdmg5 p_sang3 def-2', 'acharne'], ['legendaire', 'Lampe du gué', 'mag6 soin6 spd4 hp3', 'veille'], ['legendaire', 'Griffes de ronce', 'atk8 crit4 p_seve4 spd2', 'sangsue'], ['legendaire', 'Marée haute', 'mag10 p_maree5 spd2', 'premier'], ['legendaire', 'Porte de cave', 'def8 hp8 r_ombre2 r_braise2 spd-2', 'lanterne'],
  ['mythique', 'Dernière aube', 'atk7 mag7 crit4 cdmg4 spd2', 'moisson'], ['mythique', 'Le Premier Réverbère', 'mag8 soin7 hp5 spd3', 'veille'], ['mythique', 'Dent du Mangeur', 'atk12 cdmg6 p_ombre4 hp-3 spd2', 'sangsue'],
];
WEAPONS.forEach(([rarity, name, stats, fx], i) => { GEAR[`a${i}`] = { name, slot: 0, rarity, set: null, stats: parse(stats), fx: fx || null }; });

// Panoplies : 5 pièces chacune, bonus à 2, 3 et 5 pièces.
export const GEAR_SETS = {
  cueilleur: { label: 'Le Cueilleur', rarity: 'commun', bonus: { 2: 'hp4', 3: 'loot4', 5: 'atk4 mag4' }, pieces: { casque: ['Chapeau de paille', 'hp4 def2 loot2'], cape: ['Châle rapiécé', 'hp4 r_maree3'], plastron: ['Tablier à poches', 'hp5 def3'], ceinture: ['Corde nouée', 'atk3 mag3 hp2'], bottes: ['Sabots crottés', 'spd4 hp2 def2'] } },
  lisiere:   { label: 'Gens de la Lisière', rarity: 'commun', bonus: { 2: 'def4', 3: 'atk3 mag3', 5: 'spd4 hp3' }, pieces: { casque: ['Capuche de pluie', 'def3 r_maree3 spd1'], plastron: ['Veste de feuilles', 'def4 hp3 r_seve2'], bottes: ['Semelles muettes', 'spd5 crit2'], amulette: ['Gland percé', 'mag4 atk2 hp1'], anneau: ['Bague de ficelle', 'atk4 mag2 crit1'] } },
  rodeur:    { label: 'Le Rôdeur', rarity: 'rare', bonus: { 2: 'crit4', 3: 'atk5', 5: 'cdmg6 spd3' }, pieces: { casque: ['Masque de bandit', 'crit4 atk4 def1'], cape: ['Cape de fuite', 'spd5 crit3 r_sang2'], ceinture: ['Ceinture à lames', 'atk6 crit3'], bottes: ['Bottes à l\'envers', 'spd7 atk3 def-1'], anneau: ['Bague volée', 'atk5 loot3 crit2'] } },
  veilleur:  { label: 'Le Veilleur', rarity: 'rare', bonus: { 2: 'hp5', 3: 'def6', 5: 'hp6 r_sang3 r_ombre3' }, pieces: { casque: ['Heaume cabossé', 'def6 hp3'], cape: ['Manteau de garde', 'hp5 r_ombre3 r_sang2'], plastron: ['Plaque de tour', 'def7 hp4 spd-1'], ceinture: ['Trousseau de clés', 'hp6 def3'], amulette: ['Sifflet d\'alerte', 'spd3 hp4 def2'] } },
  braisier:  { label: 'Le Braisier', rarity: 'epique', bonus: { 2: 'p_braise4', 3: 'mag6', 5: 'p_braise5 crit4' }, pieces: { casque: ['Couronne de suie', 'mag6 p_braise3 crit1'], cape: ['Traîne ardente', 'mag5 p_braise3 r_maree3 hp-1'], plastron: ['Robe de cendre', 'mag5 hp5 r_braise2'], amulette: ['Charbon ardent', 'mag6 cdmg4'], anneau: ['Anneau de four', 'p_braise5 mag3 crit2'] } },
  racine:    { label: 'La Vieille Racine', rarity: 'epique', bonus: { 2: 'soin5', 3: 'hp7', 5: 'soin6 p_seve4 spd3' }, pieces: { casque: ['Couronne de mousse', 'soin4 mag4 hp2'], plastron: ['Écorce vivante', 'hp7 def4 r_seve2'], ceinture: ['Lierre tressé', 'soin4 hp5'], bottes: ['Pas de racine', 'spd5 hp4 soin2'], amulette: ['Graine têtue', 'mag5 soin4 p_seve2'] } },
  eclipse:   { label: 'L\'Éclipse', rarity: 'legendaire', bonus: { 2: 'crit5', 3: 'p_ombre6', 5: 'cdmg9 atk5 mag5' }, pieces: { casque: ['Front voilé', 'atk5 mag5 p_ombre2 crit1'], cape: ['Nuit sans lune', 'crit5 spd4 p_ombre3'], ceinture: ['Boucle d\'éclipse', 'atk6 cdmg5 hp1'], amulette: ['Œil éteint', 'mag6 p_ombre4 cdmg3'], anneau: ['Couronne solaire', 'crit5 cdmg4 atk4 def-1'] } },
  cairn:     { label: 'Le Grand Cairn', rarity: 'legendaire', bonus: { 2: 'def7', 3: 'hp8', 5: 'hp6 def6 r_braise3 r_maree3 r_seve3' }, pieces: { cape: ['Drap de pierre', 'def6 hp5 r_braise2'], plastron: ['Torse de falaise', 'def9 hp6 spd-2'], ceinture: ['Ceinture du doyen', 'hp8 def4'], bottes: ['Pieds de montagne', 'def5 hp5 spd2 r_seve2'], anneau: ['Pierre qui regarde', 'hp5 def3 atk3 mag3'] } },
};
for (const [id, s] of Object.entries(GEAR_SETS)) {
  s.steps = Object.entries(s.bonus).map(([n, txt]) => [Number(n), parse(txt)]);
  for (const [slot, [name, stats]] of Object.entries(s.pieces)) GEAR[`${id}_${slot}`] = { name, slot: slotOf(slot), rarity: s.rarity, set: id, stats: parse(stats), fx: null };
}

/* ---------- Valeurs ---------- */
export const tplOf = (item) => GEAR[item.tpl];
export const gearMult = (item) => RARITY_POWER[tplOf(item).rarity] * levelPower(item.lvl) * RANK_POWER[item.rank];
/** Un malus s'allège avec un bon jet. */
export const lineValue = (k, w, mult, roll) => w * STATS[k].u * mult * (w > 0 ? 0.5 + 0.5 * roll : 1 - 0.4 * roll);
/** Lignes d'un objet : {k, w, roll, v, min, max}, plus l'éventuelle ligne étrangère. */
export function gearLines(item) {
  const m = gearMult(item), list = tplOf(item).stats.map(([k, w], i) => ({ i, k, w, roll: item.rolls[i], v: lineValue(k, w, m, item.rolls[i]), min: lineValue(k, w, m, 0), max: lineValue(k, w, m, 1) }));
  if (item.exo) list.push({ i: -1, k: item.exo.k, w: FORGE.exoWeight, roll: item.exo.roll, exo: true, v: lineValue(item.exo.k, FORGE.exoWeight, m, item.exo.roll), min: 0, max: lineValue(item.exo.k, FORGE.exoWeight, m, 1) });
  return list;
}
/** Total des objets portés, panoplies comprises : { stats, sets: [{id, n}], fx }. */
export function gearTotals(items) {
  const stats = {}, sets = {}, fx = [], add = (k, v) => { stats[k] = (stats[k] || 0) + v; };
  for (const it of items) {
    if (!it) continue;
    for (const l of gearLines(it)) add(l.k, l.v);
    const t = tplOf(it);
    if (t.set) (sets[t.set] ||= []).push(gearMult(it));
    if (t.fx) fx.push({ k: t.fx, v: weaponFx(it) });
  }
  const worn = Object.entries(sets).map(([id, m]) => {
    const mean = m.reduce((a, b) => a + b) / m.length;
    for (const [n, list] of GEAR_SETS[id].steps) if (m.length >= n) for (const [k, w] of list) add(k, w * STATS[k].u * mean);
    return { id, n: m.length };
  });
  return { stats, sets: worn, fx };
}
/** Force de l'effet d'une arme, de 0 à 1, comme une rune. */
export const weaponFx = (item) => Math.min(1, (tplOf(item).rarity === 'mythique' ? 0.45 : 0.3) + 0.25 * item.lvl / MAX_GEAR_LEVEL + 0.06 * (item.rank - 1));

const QUALITY = [[1.02, 'Hors norme'], [0.93, 'Parfait'], [0.72, 'Superbe'], [0.5, 'Beau'], [0.28, 'Correct'], [-1, 'Terne']];
export function qualityOf(item) { const q = item.rolls.reduce((a, b) => a + b, 0) / item.rolls.length; return { q, label: QUALITY.find(([min]) => q >= min)[1] }; }

/* ---------- Coûts ---------- */
const TIER = { commun: 0, rare: 1, epique: 2, legendaire: 3, mythique: 4 };
export const GEAR_CAP = 300;
/** Même prix pour toutes les raretés : le niveau se transmet d'une pièce à l'autre, il ne doit rien coûter ni rapporter au passage. */
export const gearLevelCost = (item) => ({ gold: Math.round(30 * 1.11 ** (item.lvl - 1)), eclats: Math.ceil(1 + item.lvl * 0.22) });
export const eclatsTo = (lvl) => { let n = 0; for (let l = 1; l < lvl; l++) n += gearLevelCost({ lvl: l }).eclats; return n; };
/** Fusion : exemplaires du même modèle à sacrifier, et une larme d'aube pour le dernier rang. */
export const gearFuseCost = (rank) => ({ copies: [0, 1, 1, 3, 5][rank], larmes: rank === 4 ? 1 : 0 });
export const breakEclats = (item) => Math.round(5 * (1 + TIER[tplOf(item).rarity]) * item.rank + item.spent);
/** Poinçons rendus en moyenne par ligne : les grosses lignes en donnent plus. */
export const breakPunch = (item) => gearLines(item).filter((l) => l.w > 0).map((l) => [l.k, l.w * (0.5 + 0.5 * l.roll) * 0.22 * (1 + TIER[tplOf(item).rarity] * 0.3) * (0.8 + 0.2 * item.rank)]);

/* ---------- Forge ---------- */
// Un poinçon pousse UNE ligne. Trois issues : net (gain sans perte), échange (gain, une autre ligne paie), raté (perte seule).
// Ce qui est perdu alimente en partie la réserve de l'objet, qui paiera les échanges suivants. Aucune ligne ne descend sous son minimum.
export const FORGE = { step: 0.1, over: 1.2, bank: 0.6, failLoss: 0.8, exoWeight: 2, exoChance: 0.06 };
export const forgeGold = (item) => Math.round(80 * (1 + TIER[tplOf(item).rarity]) * 1.06 ** item.lvl);
export function forgeOdds(item, k) {
  const i = tplOf(item).stats.findIndex(([s]) => s === k), exo = item.exo?.k === k;
  if (i < 0 && !exo) return { net: FORGE.exoChance, echange: 0, rate: 1 - FORGE.exoChance, exo: true };
  const r = exo ? item.exo.roll : item.rolls[i], net = r >= 1 ? 0.05 : Math.max(0.08, 0.6 - 0.5 * r), rate = Math.min(0.6, 0.1 + 0.3 * r + (r >= 1 ? 0.2 : 0));
  return { net, echange: 1 - net - rate, rate, exo: false };
}

/** Un poinçon au choix, pressé avec des éclats. */
export const PRESS_COST = 80;

/* ---------- Butin ---------- */
export const armorRarity = (floor) => ({ commun: Math.max(4, 48 - floor * 6), rare: 38, epique: 6 + floor * 3, legendaire: floor >= 4 ? (floor - 3) * 1.6 : 0 });
