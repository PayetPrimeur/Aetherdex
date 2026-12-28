// Runes : 6 emplacements, 6 sets, sous-stats aléatoires, amélioration +1 à +15.

export const RUNE_CAP = 300;                 // taille du sac
export const MAX_RUNE_LEVEL = 15;

export const SETS = {
  attaque:   { label: 'Attaque',   size: 4, stat: 'atkP', value: 0.35, desc: '+35 % Attaque' },
  rage:      { label: 'Rage',      size: 4, stat: 'cdmg', value: 0.45, desc: '+45 % dégâts critiques' },
  rapidite:  { label: 'Rapidité',  size: 4, stat: 'speP', value: 0.25, desc: '+25 % Vitesse' },
  energie:   { label: 'Énergie',   size: 2, stat: 'idle', value: 0.05, desc: '+5 % dans le coffre de veille' },
  precision: { label: 'Précision', size: 2, stat: 'loot', value: 0.08, desc: '+8 % de butin' },
  vie:       { label: 'Vie',       size: 2, stat: 'hpP',  value: 0.20, desc: '+20 % PV' },
};

// v = valeur d'une stat principale 6★ au niveau 0 ; up = gain par niveau ; sub = [min, max] d'une sous-stat 6★.
export const RUNE_STATS = {
  atkF: { label: 'Attaque',         flat: true, v: 12,   up: 2.4,   sub: [4, 9] },
  hpF:  { label: 'PV',              flat: true, v: 16,   up: 3.2,   sub: [6, 12] },
  defF: { label: 'Défense',         flat: true, v: 12,   up: 2.4,   sub: [4, 9] },
  atkP: { label: 'Attaque %',       v: 0.11, up: 0.026, sub: [0.04, 0.08], weight: 3 },
  hpP:  { label: 'PV %',            v: 0.11, up: 0.026, sub: [0.04, 0.08], weight: 2.6 },
  defP: { label: 'Défense %',       v: 0.11, up: 0.026, sub: [0.04, 0.08], weight: 2.2 },
  speP: { label: 'Vitesse %',       v: 0.07, up: 0.018, sub: [0.03, 0.06], weight: 3 },
  crit: { label: 'Taux critique',   v: 0.07, up: 0.018, sub: [0.03, 0.06], weight: 3.4 },
  cdmg: { label: 'Dégâts critiques',v: 0.12, up: 0.030, sub: [0.04, 0.07], weight: 2 },
  loot: { label: 'Butin',           v: 0,    up: 0,     sub: [0.02, 0.04], weight: 1 },
};
export const SUB_KEYS = Object.keys(RUNE_STATS);

// Stats principales possibles par emplacement (1 à 6).
export const SLOT_MAIN = {
  1: ['atkF'],
  2: ['atkP', 'speP', 'hpP', 'defP'],
  3: ['defF'],
  4: ['crit', 'cdmg', 'atkP', 'hpP'],
  5: ['hpF'],
  6: ['atkP', 'hpP', 'defP'],
};

export const gradeMult = (grade) => 0.35 + grade * 0.65 / 6;
/** Valeur actuelle de la stat principale (+20 % au niveau 15). */
export function mainValue(rune) {
  const s = RUNE_STATS[rune.main];
  const v = (s.v + s.up * rune.lvl) * gradeMult(rune.grade) * (rune.lvl >= MAX_RUNE_LEVEL ? 1.2 : 1);
  return s.flat ? Math.round(v) : v;
}

/** Chance de réussite pour passer de lvl à lvl+1. Un échec ne coûte que la poussière. */
export const upgradeChance = (lvl) => (lvl < 3 ? 1 : lvl < 6 ? 0.9 : lvl < 9 ? 0.75 : lvl < 12 ? 0.6 : 0.45);
export const upgradeCost = (rune) => Math.round((4 + rune.grade * 2) * 1.17 ** rune.lvl);
export const recycleValue = (rune) =>
  Math.round((3 + rune.grade * 3) * (1 + rune.subs.length * 0.35) + rune.spent * 0.5);
