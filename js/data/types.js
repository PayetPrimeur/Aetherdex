// Référentiels de règles : raretés, types, affinités, natures, compétences.
// Aucune créature ici : uniquement les règles du jeu.

export const RARITIES = ['commun', 'rare', 'epique', 'legendaire', 'mythique'];

export const RARITY = {
  commun:     { label: 'Commun',     rank: 0, color: '#b9c4c9', power: 1, frags: 4,   cost: 1 },
  rare:       { label: 'Rare',       rank: 1, color: '#4fa6ff', power: 1.3, frags: 10,  cost: 1.6 },
  epique:     { label: 'Épique',     rank: 2, color: '#b684ff', power: 1.75, frags: 30,  cost: 2.6 },
  legendaire: { label: 'Légendaire', rank: 3, color: '#f6c04a', power: 2.4, frags: 100, cost: 4.5 },
  mythique:   { label: 'Mythique',   rank: 4, color: '#ff7ab8', power: 3.1, frags: 300, cost: 8 },
};

export const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
export const STAT_LABEL = { hp: 'PV', atk: 'Attaque', def: 'Défense', spa: 'Att. spé.', spd: 'Déf. spé.', spe: 'Vitesse' };

// « strong » = types contre lesquels ce type a l'avantage (x1,35).
// Le désavantage (x0,75) est simplement la relation inverse : une seule table à retenir.
export const TYPES = {
  normal:     { label: 'Normal',     color: '#b8ae96', strong: ['spectre'] },
  feu:        { label: 'Feu',        color: '#f2703d', strong: ['plante', 'glace', 'insecte', 'acier'] },
  eau:        { label: 'Eau',        color: '#4b97e8', strong: ['feu', 'sol', 'roche'] },
  plante:     { label: 'Plante',     color: '#62b752', strong: ['eau', 'sol', 'roche'] },
  electrique: { label: 'Électrique', color: '#f0c63a', strong: ['eau', 'vol'] },
  glace:      { label: 'Glace',      color: '#7fd3dc', strong: ['plante', 'vol', 'dragon'] },
  combat:     { label: 'Combat',     color: '#c9483f', strong: ['normal', 'glace', 'acier', 'tenebres'] },
  poison:     { label: 'Poison',     color: '#a457b8', strong: ['plante', 'fee'] },
  sol:        { label: 'Sol',        color: '#cfa155', strong: ['electrique', 'poison', 'acier'] },
  vol:        { label: 'Vol',        color: '#8fa8ee', strong: ['combat', 'insecte'] },
  psy:        { label: 'Psy',        color: '#ee6f98', strong: ['combat', 'poison'] },
  insecte:    { label: 'Insecte',    color: '#9db236', strong: ['psy', 'tenebres'] },
  roche:      { label: 'Roche',      color: '#a8925c', strong: ['vol', 'insecte', 'feu'] },
  spectre:    { label: 'Spectre',    color: '#7565b8', strong: ['psy'] },
  dragon:     { label: 'Dragon',     color: '#5b62e0', strong: ['electrique', 'eau'] },
  tenebres:   { label: 'Ténèbres',   color: '#6c5a63', strong: ['spectre', 'dragon'] },
  acier:      { label: 'Acier',      color: '#93a7b5', strong: ['roche', 'fee', 'normal'] },
  fee:        { label: 'Fée',        color: '#f09cc9', strong: ['dragon', 'tenebres'] },
};
export const TYPE_KEYS = Object.keys(TYPES);

// Combos élémentaires : présents dès que les deux types sont dans l'équipe.
export const COMBOS = [
  { types: ['feu', 'vol'],            label: 'Vent brûlant',    dps: 0.10 },
  { types: ['eau', 'electrique'],     label: 'Orage',           dps: 0.10 },
  { types: ['plante', 'sol'],         label: 'Terreau fertile', gold: 0.15 },
  { types: ['roche', 'acier'],        label: 'Forge',           end: 0.20 },
  { types: ['spectre', 'tenebres'],   label: 'Nuit noire',      crit: 0.06 },
  { types: ['dragon', 'fee'],         label: 'Conte ancien',    dps: 0.12 },
  { types: ['psy', 'combat'],         label: 'Corps et esprit', crit: 0.06 },
  { types: ['glace', 'eau'],          label: 'Banquise',        end: 0.20 },
  { types: ['insecte', 'poison'],     label: 'Venin de ruche',  dps: 0.08 },
];

// Natures : une stat à +8 %, une à -6 %.
export const NATURES = {
  equilibree: { label: 'Équilibrée' },
  farouche:   { label: 'Farouche',  up: 'atk', down: 'spa' },
  studieuse:  { label: 'Studieuse', up: 'spa', down: 'atk' },
  vive:       { label: 'Vive',      up: 'spe', down: 'def' },
  tenace:     { label: 'Tenace',    up: 'hp',  down: 'spe' },
  prudente:   { label: 'Prudente',  up: 'def', down: 'spa' },
  sereine:    { label: 'Sereine',   up: 'spd', down: 'atk' },
  temeraire:  { label: 'Téméraire', up: 'atk', down: 'spd' },
  inspiree:   { label: 'Inspirée',  up: 'spa', down: 'hp' },
  fulgurante: { label: 'Fulgurante',up: 'spe', down: 'hp' },
};
