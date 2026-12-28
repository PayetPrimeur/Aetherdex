// Rôles, altérations et noms d'ultimes.
// Le RÔLE fixe la forme d'une attaque (qui est visé), l'ÉLÉMENT et le rôle fixent son altération.
import { CLASSES } from './classes.js';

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

// Altération posée par la compétence, selon l'élément ; certains rôles ont la leur.
const ALTER = {
  terre:   { all: 'brise',    gardien: 'etourdi',  soutien: 'regen' },
  air:     { all: 'elan',     arcaniste: 'etourdi', traqueur: 'etourdi' },
  feu:     { all: 'brulure',  soutien: 'ferveur' },
  eau:     { all: 'ralenti',  soutien: 'regen' },
  ombre:   { all: 'affaibli', lame: 'poison',      traqueur: 'poison' },
  lumiere: { all: 'ferveur',  arcaniste: 'etourdi', soutien: 'regen' },
};
/** Nom d'ultime des adversaires ; chaque personnage a le sien. */
const ULT = { terre: 'Chute de pierres', air: 'Ciel sans ancre', feu: 'Couronne de braises', eau: 'Marée de minuit', ombre: 'Dernière lanterne', lumiere: 'Jour blanc' };
export const roleOf = (sp) => CLASSES[sp.cls].role;
export const kitOf = (sp) => { const a = ALTER[sp.types[0]]; return { status: a[roleOf(sp)] || a.all, ult: sp.ult || ULT[sp.types[0]] }; };
