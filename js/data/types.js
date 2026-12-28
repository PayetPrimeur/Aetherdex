// Référentiels de règles : raretés, éléments, affinités, caractères.
// Aucun personnage ici : ils sont dans characters.js.

export const RARITIES = ['commun', 'rare', 'epique', 'legendaire', 'mythique'];

export const RARITY = {
  commun:     { label: 'Commun',     rank: 0, color: '#b9c4c9', power: 1, frags: 4,   cost: 1 },
  rare:       { label: 'Rare',       rank: 1, color: '#4fa6ff', power: 1.3, frags: 10,  cost: 1.6 },
  epique:     { label: 'Épique',     rank: 2, color: '#b684ff', power: 1.75, frags: 30,  cost: 2.6 },
  legendaire: { label: 'Légendaire', rank: 3, color: '#f6c04a', power: 2.4, frags: 100, cost: 4.5 },
  mythique:   { label: 'Mythique',   rank: 4, color: '#ff7ab8', power: 3.1, frags: 300, cost: 8 },
};

export const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
export const STAT_LABEL = { hp: 'Vitalité', atk: 'Force', def: 'Armure', spa: 'Magie', spd: 'Volonté', spe: 'Vitesse' };

// « strong » = éléments contre lesquels celui-ci a l'avantage (x1,35). Le désavantage (x0,75) est la relation inverse.
// Une seule boucle à retenir : le feu dévore l'air, l'air use la terre, la terre boit l'eau, l'eau éteint le feu.
// Ombre et Lumière se craignent l'une l'autre.
export const TYPES = {
  terre:   { label: 'Terre',   color: '#c08a4e', strong: ['eau'] },
  air:     { label: 'Air',     color: '#7fd6c2', strong: ['terre'] },
  feu:     { label: 'Feu',     color: '#ef6a3a', strong: ['air'] },
  eau:     { label: 'Eau',     color: '#4a93ea', strong: ['feu'] },
  ombre:   { label: 'Ombre',   color: '#8d6bd0', strong: ['lumiere'] },
  lumiere: { label: 'Lumière', color: '#f2cf6a', strong: ['ombre'] },
};
export const TYPE_KEYS = Object.keys(TYPES);

// Accords : présents dès que les deux éléments sont dans l'équipe.
export const COMBOS = [
  { types: ['feu', 'air'],       label: 'Vent brûlant',    dps: 0.10 },
  { types: ['eau', 'air'],       label: 'Orage',           crit: 0.06 },
  { types: ['terre', 'eau'],     label: 'Terreau fertile', gold: 0.15 },
  { types: ['terre', 'feu'],     label: 'Forge',           end: 0.20 },
  { types: ['ombre', 'lumiere'], label: 'Éclipse',         dps: 0.12 },
];
/** Équipe où tous les éléments diffèrent. */
export const PRISM = { need: 5, dps: 0.1 };

// Caractères : une stat à +8 %, une à -6 %.
export const NATURES = {
  equilibree: { label: 'Posé' },
  farouche:   { label: 'Farouche',  up: 'atk', down: 'spa' },
  studieuse:  { label: 'Studieux', up: 'spa', down: 'atk' },
  vive:       { label: 'Vif',      up: 'spe', down: 'def' },
  tenace:     { label: 'Tenace',    up: 'hp',  down: 'spe' },
  prudente:   { label: 'Prudent',  up: 'def', down: 'spa' },
  sereine:    { label: 'Serein',   up: 'spd', down: 'atk' },
  temeraire:  { label: 'Téméraire', up: 'atk', down: 'spd' },
  inspiree:   { label: 'Inspiré',  up: 'spa', down: 'hp' },
  fulgurante: { label: 'Fulgurant', up: 'spe', down: 'hp' },
};
