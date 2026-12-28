// Rôles, altérations et noms d'ultimes.
// Le RÔLE fixe la forme d'une attaque (qui est visé), le TYPE fixe son altération :
// 5 rôles × 18 types donnent des kits variés sans écrire 493 compétences.

export const ROLES = {
  gardien:   { label: 'Gardien',   row: 'front', reach: false, basic: 0.8,
    active: { name: 'Rempart', cd: 4, desc: 'Bouclier à toute l\'équipe et provocation pendant 2 tours' },
    ult: { desc: 'Frappe la ligne avant et se protège', power: 1.7 } },
  lame:      { label: 'Lame',      row: 'front', reach: false, basic: 1.1,
    active: { name: 'Double entaille', cd: 3, desc: 'Deux coups sur la même cible' },
    ult: { desc: 'Un coup dévastateur qui rend des PV', power: 4.4 } },
  arcaniste: { label: 'Arcaniste', row: 'back', reach: true, basic: 0.9,
    active: { name: 'Déferlante', cd: 4, desc: 'Touche une ligne entière' },
    ult: { desc: 'Touche tous les ennemis', power: 1.45 } },
  traqueur:  { label: 'Traqueur',  row: 'back', reach: true, basic: 0.95,
    active: { name: 'Percée', cd: 3, desc: 'Coup critique assuré sur la ligne arrière' },
    ult: { desc: 'Quatre frappes sur les plus affaiblis', power: 1.3 } },
  soutien:   { label: 'Soutien',   row: 'back', reach: true, basic: 0.75,
    active: { name: 'Baume', cd: 3, desc: 'Soigne l\'allié le plus blessé' },
    ult: { desc: 'Soigne toute l\'équipe et retire les altérations', power: 2.1 } },
};

// good = effet bénéfique posé sur l'équipe du lanceur, sinon posé sur la cible.
export const STATUS = {
  brulure:  { label: 'Brûlure',      icon: '#ff8a4c', turns: 2, dot: 0.45, desc: 'dégâts à chaque tour' },
  poison:   { label: 'Poison',       icon: '#c07ad6', turns: 3, dot: 0.28, desc: 'dégâts à chaque tour, soins réduits de moitié' },
  ralenti:  { label: 'Ralenti',      icon: '#8fdbe6', turns: 2, spd: -0.35, desc: 'vitesse -35 %' },
  etourdi:  { label: 'Étourdi',      icon: '#ffe07a', turns: 1, stun: true, chance: 0.35, desc: '35 % de chance de perdre un tour' },
  brise:    { label: 'Armure brisée',icon: '#d8a66a', turns: 2, def: -0.4, desc: 'défense -40 %' },
  affaibli: { label: 'Affaibli',     icon: '#9d8fd6', turns: 2, atk: -0.3, desc: 'attaque -30 %' },
  elan:     { label: 'Élan',         icon: '#a9c4ff', turns: 2, spd: 0.3, good: true, desc: 'vitesse +30 % pour l\'équipe' },
  regen:    { label: 'Régénération', icon: '#8fe0a0', turns: 2, hot: 0.05, good: true, desc: 'soin à chaque tour pour l\'équipe' },
  ferveur:  { label: 'Ferveur',      icon: '#ffb3d6', turns: 2, atk: 0.25, good: true, desc: 'attaque +25 % pour l\'équipe' },
  provoque: { label: 'Provocation',  icon: '#f3e7c6', turns: 2, good: true, desc: 'attire les attaques' },
};

// Par type : altération et nom de l'ultime.
export const TYPE_KIT = {
  normal:     { status: 'ferveur',  ult: 'Serment du clan' },
  feu:        { status: 'brulure',  ult: 'Couronne de braises' },
  eau:        { status: 'ralenti',  ult: 'Marée de minuit' },
  plante:     { status: 'regen',    ult: 'Jardin suspendu' },
  electrique: { status: 'etourdi',  ult: 'Verdict d\'orage' },
  glace:      { status: 'ralenti',  ult: 'Silence blanc' },
  combat:     { status: 'brise',    ult: 'Onzième forme' },
  poison:     { status: 'poison',   ult: 'Coupe amère' },
  sol:        { status: 'etourdi',  ult: 'Vallée ouverte' },
  vol:        { status: 'elan',     ult: 'Ciel sans ancre' },
  psy:        { status: 'etourdi',  ult: 'Pensée miroir' },
  insecte:    { status: 'poison',   ult: 'Mille ailes' },
  roche:      { status: 'brise',    ult: 'Chute du belvédère' },
  spectre:    { status: 'affaibli', ult: 'Dernière lanterne' },
  dragon:     { status: 'elan',     ult: 'Souffle ancestral' },
  tenebres:   { status: 'affaibli', ult: 'Éclipse courtoise' },
  acier:      { status: 'brise',    ult: 'Mille lames nues' },
  fee:        { status: 'ferveur',  ult: 'Bal des étoiles' },
};

/** Rôle déduit des stats de base : fonctionne pour n'importe quel catalogue. */
const SHAPE = {
  gardien:   [1.30, 0.90, 1.35, 0.70, 1.20, 0.55],
  lame:      [1.05, 1.40, 0.95, 0.60, 0.80, 0.90],
  arcaniste: [0.90, 0.60, 0.80, 1.45, 1.05, 1.00],
  traqueur:  [0.80, 1.15, 0.70, 1.00, 0.75, 1.50],
  soutien:   [1.00, 1.05, 1.00, 1.05, 1.00, 0.95],
};
const roleCache = new WeakMap();
export function roleOf(sp) {
  if (roleCache.has(sp)) return roleCache.get(sp);
  const v = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].map((k) => sp.base[k]);
  const mean = v.reduce((a, b) => a + b) / 6;
  let best = 'soutien', gap = Infinity;
  for (const [role, shape] of Object.entries(SHAPE)) {
    const d = shape.reduce((s, x, i) => s + (v[i] / mean - x) ** 2, 0);
    if (d < gap) { gap = d; best = role; }
  }
  roleCache.set(sp, best);
  return best;
}
