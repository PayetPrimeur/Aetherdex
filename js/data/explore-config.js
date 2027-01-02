// Exploration : puzzles, trésors, lucioles et récompenses de complétion. Les positions sont calculées dans systems/explore.js.
import { ZONES } from './world-config.js';

export const GLOWS = 8;                                   // lucioles perdues par zone
/** États d'un lieu : absent = jamais vu, 0 = vu, 1 = coffre à ouvrir, 2 = terminé. */
export const SEEN = 0, OPENABLE = 1, DONE = 2;

/** Tout se joue sur la carte, avec le personnage : aucune fenêtre. room = rayon à laisser libre autour.
 *  Six mécanismes de pierre pâle et d'or (refaits le 2 janv. à la demande de Romain). Les clés ne changent pas : les parties gardent ce qui est déjà fini. */
export const KINDS = {
  echo:     { room: 150, verb: 'Tourner' },               // les anneaux : aligner la rainure d'or, du cœur jusqu'au bord
  course:   { room: 110, verb: 'Réveiller' },             // l'esprit : cueillir les étoiles qu'il sème, elles font courir plus vite
  dalles:   { room: 150, verb: 'Tourner' },               // les canaux : mener l'eau de la source à la fleur
  miroirs:  { room: 200, verb: 'Tourner' },               // les miroirs : un rayon doit traverser tous les cristaux
  offrande: { room: 160 },                                // la balance : trouver le poids juste
  statues:  { room: 205 },                                // les ombres : se placer, lanterne en main, là où elles tombent juste
};
export const KIND_KEYS = Object.keys(KINDS);
export const CELL = 62;

/** Noms par zone, dans l'ordre de KIND_KEYS. */
const TEXT = {
  lisiere: ['L\'Astrolabe moussu', 'L\'Esprit de la lisière', 'Le Jardin sans eau', 'Les Trois miroirs', 'La Balance des sapins', 'Les Ombres longues'],
  souches: ['Les Cernes du temps', 'La Danse des souches', 'La Source cachée', 'Le Rayon perdu', 'La Balance du bûcheron', 'Le Cadran des souches'],
  gue:     ['La Roue des marées', 'Le Follet du marais', 'Les Rigoles du gué', 'Les Phares noyés', 'La Balance du passeur', 'Les Ombres de l\'eau'],
  cairns:  ['Le Calendrier de pierre', 'La Course des cairns', 'La Fontaine du doyen', 'Les Regards de pierre', 'La Balance des noms', 'Le Cercle des veilleurs'],
  cendres: ['La Roue des saisons', 'La Flamme en fuite', 'Le Verger assoiffé', 'Les Torches muettes', 'La Balance de cendre', 'Les Ombres du verger'],
  seuil:   ['L\'Horloge du seuil', 'La Dernière étoile', 'Les Veines de givre', 'Les Miroirs blancs', 'La Balance sans nom', 'Le Pas de l\'aube'],
};
export const SITES = ZONES.flatMap((z, zone) => KIND_KEYS.map((kind, i) => ({ id: `${z.id}-${kind}`, zone, kind, name: TEXT[z.id][i] })));

/** Difficulté par zone (0 à 5). */
export const LEVEL = {
  echo: (z) => ({ rings: z < 3 ? 3 : 4, linked: z < 1 ? 1 : z < 3 ? 2 : 3, turns: 5 + z }),   // linked : leviers qui entraînent aussi l'anneau voisin
  course: (z) => ({ n: 5 + Math.floor(z / 2), share: 0.52 + z * 0.04, speed: 1.22 + z * 0.04, life: 3 - z * 0.12 }),      // n : feux du parcours (tools/terre.mjs), part des étoiles à cueillir, vitesse de l'esprit (1 = le héros), durée d'une étoile
  dalles: (z) => ({ w: z < 2 ? 3 : 4, h: z < 4 ? 3 : 4, least: 5 + z }),                         // least : longueur du cours d'eau
  miroirs: (z) => ({ mirrors: 3 + Math.floor(z / 2), lures: z < 1 ? 0 : 1, crystals: z < 2 ? 1 : 2, prism: z > 2 }),
  offrande: (z) => ({ n: z < 2 ? 4 : z < 4 ? 5 : 6, pick: z < 3 ? 2 : 3, max: 7 + z }),
  statues: (z) => ({ stones: 3, rounds: z < 2 ? 1 : z < 4 ? 2 : 3 }),
};

/** Paliers de complétion d'une zone. */
export const PRIZES = [
  { at: 0.35, reward: { cles: 2, eclats: 80 } },
  { at: 0.7,  reward: { crystals: 120, armes: 3 } },
  { at: 1,    reward: { aube: 1, cles: 5, crystals: 200 } },
];
export const WORLD_PRIZE = { aube: 3, larmes: 1, crystals: 500 };   // toutes les zones à 100 %
