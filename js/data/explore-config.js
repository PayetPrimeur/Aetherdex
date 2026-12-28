// Exploration : puzzles, énigmes, trésors, lucioles et récompenses de complétion. Les positions sont calculées dans systems/explore.js.
import { ZONES } from './world-config.js';

export const GLOWS = 8;                                   // lucioles perdues par zone
/** États d'un lieu : absent = jamais vu, 0 = vu, 1 = coffre à ouvrir, 2 = terminé. */
export const SEEN = 0, OPENABLE = 1, DONE = 2;

/** Tout se joue sur la carte, avec le personnage : aucune fenêtre. room = rayon à laisser libre autour. */
export const KINDS = {
  echo:     { room: 150, verb: 'Écouter' },               // marcher sur les pierres dans l'ordre entendu
  course:   { room: 110, verb: 'Allumer' },               // rattraper les feux avant la fin du temps
  dalles:   { room: 150 },                                // marcher une seule fois sur chaque dalle
  miroirs:  { room: 200 },                                // tourner les statues pour guider le rayon
  offrande: { room: 160 },                                // porter le bon objet sur l'autel
  statues:  { room: 205, verb: 'Recommencer' },           // pousser les statues sur les socles
};
export const KIND_KEYS = Object.keys(KINDS);
export const CELL = 62;

/** Noms par zone, dans l'ordre de KIND_KEYS, puis l'énigme de l'autel : une phrase, et l'objet attendu. */
const TEXT = {
  lisiere: [['Le Cercle des murmures', 'La Ronde de la lisière', 'Le Dallage oublié', 'Les Porteurs de lune', 'L\'Autel des sapins', 'Les Dormeurs de pierre'], 'Compte mes cercles, tu sauras mon âge.', 'souche'],
  souches: [['Le Chœur de bois', 'La Danse des souches', 'Les Pas du bûcheron', 'Les Veilleurs tournants', 'L\'Autel du vieux tronc', 'Les Rois déplacés'], 'Donne-moi à boire et je meurs.', 'feu'],
  gue:     [['Les Pierres mouillées', 'Les Feux du marais', 'Le Gué étroit', 'Les Phares noyés', 'L\'Autel de l\'eau', 'Les Passeurs figés'], 'Je bois par le pied et je m\'ouvre au soleil.', 'fleur'],
  cairns:  [['Les Quatre veilleurs', 'La Course des cairns', 'Le Chemin du doyen', 'Les Regards de pierre', 'L\'Autel des passants', 'Les Géants couchés'], 'Chaque passant me fait grandir d\'une pierre.', 'cairn'],
  cendres: [['Les Braises qui chantent', 'La Flamme en fuite', 'La Cour brûlée', 'Les Torches muettes', 'L\'Autel de cendre', 'Les Gardes éteints'], 'On m\'enferme pour que je guide.', 'lanterne'],
  seuil:   [['Les Cristaux accordés', 'Les Lueurs du seuil', 'Le Pas de givre', 'Les Miroirs blancs', 'L\'Autel sans nom', 'Les Derniers debout'], 'J\'ai des dents, et je ne mords que les serrures.', 'cle'],
};
export const ITEMS = ['souche', 'feu', 'fleur', 'cairn', 'lanterne', 'cle'];
export const SITES = ZONES.flatMap((z, zone) => KIND_KEYS.map((kind, i) => ({ id: `${z.id}-${kind}`, zone, kind, name: TEXT[z.id][0][i] })));
export const riddleOf = (site) => ({ text: TEXT[ZONES[site.zone].id][1], item: TEXT[ZONES[site.zone].id][2] });

/** Difficulté par zone (0 à 5). */
export const LEVEL = {
  echo: (z) => 3 + Math.ceil(z / 2),                      // longueur de la suite : 3 à 6
  course: (z) => ({ n: 5 + Math.floor(z / 2), slack: 2.1 - z * 0.1 }),
  dalles: (z) => ({ w: z < 2 ? 3 : 4, h: z < 4 ? 3 : 4, holes: z % 2 }),
  miroirs: (z) => 2 + Math.ceil(z / 2),                   // statues sur le trajet : 2 à 5
  statues: (z) => ({ boxes: z < 1 ? 1 : z < 4 ? 2 : 3, rocks: z < 2 ? 1 : 3, pushes: 6 + 2 * z }),
};

/** Paliers de complétion d'une zone. */
export const PRIZES = [
  { at: 0.35, reward: { cles: 2, eclats: 80 } },
  { at: 0.7,  reward: { crystals: 120, armes: 3 } },
  { at: 1,    reward: { aube: 1, cles: 5, crystals: 200 } },
];
export const WORLD_PRIZE = { aube: 3, larmes: 1, crystals: 500 };   // toutes les zones à 100 %
