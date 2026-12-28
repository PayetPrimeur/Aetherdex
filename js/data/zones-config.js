// Ce qu'on trouve dans une zone, en plus du sentier : mini-boss, détours, expédition, lanterne à rallumer.
import { TYPES } from './types.js';

// Mécaniques de boss. shell : carapace fendue seulement par certains types et par les ultimes. nest : se soigne tant qu'un allié est debout.
export const SHELL = { hits: 6, cut: 0.25, back: 20, stun: 2 };   // coups pour la briser, dégâts reçus, secondes avant son retour, tours d'étourdissement
export const NEST_HEAL = 0.035;
export function traitText(t) {
  if (t?.shell) return `Carapace : presque aucun dégât tant qu'elle tient. Ce qui la fend : ${t.shell.map((k) => TYPES[k].label).join(', ')}, et tous les ultimes.`;
  if (t?.nest) return 'Meute : il se soigne tant qu\'un de ses alliés est debout. Abats-les d\'abord.';
  return '';
}

/** Mini-boss de fin de zone, par palier de campagne. level : palier dont il a la force. C'est un contrôle de puissance avant la zone suivante. */
export const MINIBOSS = {
  5:  { name: 'Vieille-Écorce',      type: 'plante',  level: 17, trait: { shell: ['feu', 'glace', 'poison', 'insecte', 'vol'] } },
  10: { name: 'La Chorale creuse',   type: 'spectre', level: 19, trait: { nest: true } },
  20: { name: 'Dame Vase',           type: 'eau',     level: 41, trait: { shell: ['plante', 'electrique', 'dragon', 'poison'] } },
  35: { name: 'Le Compte-pierres',   type: 'roche',   level: 61, trait: { nest: true } },
  50: { name: 'Cœur-de-suie',        type: 'feu',     level: 86, trait: { shell: ['eau', 'roche', 'sol', 'dragon'] } },
};

export const PIECES = {
  meche: { name: 'la mèche', from: 'au fond de la Ravine aux racines' },
  huile: { name: 'l\'huile', from: 'au Camp des rôdeurs' },
  verre: { name: 'le verre', from: 'chez Vieille-Écorce, au bout du sentier' },
};

// f : hauteur dans la zone (0 = nord). side : côté du sentier. hidden : invisible de loin.
export const EXTRAS = {
  lisiere: {
    lamp: ['meche', 'huile', 'verre'],
    expedition: { name: 'La Ravine aux racines', f: 0.45, side: -1, level: 8, piece: 'meche', boss: { name: 'Mère-Racine', type: 'sol', trait: { nest: true } } },
    detours: [
      { id: 'rodeurs', name: 'Camp des rôdeurs', f: 0.66, side: -1, level: 6, piece: 'huile', reward: { gold: 500, dust: 40 } },
      { id: 'terrier', name: 'Un terrier gardé', f: 0.54, side: 1, level: 7, hidden: true, reward: { cles: 1, dust: 40 } },
      { id: 'guet', name: 'Le Guet oublié', f: 0.36, side: 1, level: 8, reward: { frags: 12, dust: 60 } },
      { id: 'solitaire', name: 'La Bête solitaire', f: 0.2, side: 1, level: 11, elite: true, hidden: true, reward: { cles: 2, frags: 40 } },
    ],
  },
};
export const DETOURS = Object.entries(EXTRAS).flatMap(([zone, e]) => e.detours.map((d) => ({ ...d, zone })));

/* ---------- Expéditions ---------- */
export const EXPED = {
  steps: 8,                 // la dernière étape est le boss
  noRest: [0, 2, 5],        // étapes où toutes les portes sont des combats
  climb: 0.45,              // paliers gagnés par étape
  tier: 4,                  // paliers gagnés par profondeur
  elite: 3, boss: 2,        // paliers en plus
  breath: 0.1,              // PV rendus après une victoire
  rest: 0.4, raise: 0.3,    // repos : PV rendus, PV d'une créature relevée
};
export const BLESSINGS = {
  braise:  { name: 'Braise vive',   who: 'tous', atk: 0.12 },
  ecorce:  { name: 'Peau d\'écorce', who: 'tous', def: 0.2 },
  souffle: { name: 'Long souffle',  who: 'tous', hp: 0.12 },
  pas:     { name: 'Pas léger',     who: 'tous', spd: 0.07 },
  oeil:    { name: 'Œil clair',     who: 'tous', crit: 0.08 },
  seve:    { name: 'Sève douce',    who: 'tous', bloom: 0.05 },
  pointe:  { name: 'Pointe du groupe', who: 'avant', atk: 0.22 },
  rempart: { name: 'Rempart',       who: 'avant', hp: 0.22 },
  tireurs: { name: 'Derrière les lignes', who: 'arriere', atk: 0.18 },
  etincelle: { name: 'Étincelle',   who: 'tous', energy: 25 },
};
/** Récompenses : modestes à chaque fois, car on peut recommencer sans limite. first : première victoire d'une profondeur. */
export const expedReward = (tier) => ({ dust: 30 + tier * 15, frags: 8 + tier * 3 });
export const expedFirst = (tier) => ({ cles: 1 + (tier === 1 ? 1 : 0), ...(tier % 5 === 0 ? { aube: 1 } : {}), ...(tier % 10 === 0 ? { larmes: 1 } : {}) });
export const expedRune = (tier) => ({ grades: [1, Math.min(5, 1 + Math.ceil(tier / 2))], rarity: { commun: 25, rare: 45, epique: 24, legendaire: 6 } });
