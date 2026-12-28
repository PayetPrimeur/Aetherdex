// Exploration : puzzles, énigmes, trésors, lucioles et récompenses de complétion. Les positions sont calculées dans systems/explore.js.
import { ZONES } from './world-config.js';

export const GLOWS = 8;                                   // lucioles perdues par zone
/** États d'un lieu : absent = jamais vu, 0 = vu, 3 = billet lu, 1 = coffre à ouvrir, 2 = terminé. */
export const SEEN = 0, OPENABLE = 1, DONE = 2, READ = 3;

export const KINDS = {
  echo:   { label: 'Pierres d\'écho', verb: 'Écouter',  how: 'Quatre pierres répètent une suite. Écoute, puis marche dessus dans le même ordre.' },
  course: { label: 'Feux follets',    verb: 'Allumer',  how: 'Rattrape tous les feux avant que la flamme s\'éteigne.' },
  dalles: { label: 'Dalles de lune',  verb: 'Observer', how: 'Toucher une dalle retourne aussi ses voisines. Allume-les toutes.' },
  canal:  { label: 'Racines de lumière', verb: 'Observer', how: 'Tourne les racines pour conduire la lumière de la source jusqu\'au coffre.' },
  enigme: { label: 'Le Souffle qui demande', verb: 'Écouter', how: 'Une voix pose une question. Un seul mot suffit.' },
  tresor: { label: 'Un billet froissé', verb: 'Lire',     how: 'Suis les indications, puis cherche la terre remuée.' },
};
export const KIND_KEYS = Object.keys(KINDS);

/** Noms propres à chaque zone, dans l'ordre de KIND_KEYS, puis l'énigme et ses réponses acceptées (sans accent ni article). */
const TEXT = {
  lisiere: { names: ['Le Cercle des murmures', 'La Ronde de la lisière', 'Le Dallage oublié', 'La Souche creuse', 'La Voix sous les sapins', 'Le billet du cueilleur'],
    riddle: 'Plus la lanterne est vive, plus je suis noire. Je te suis sans bruit, et je te quitte dès que la nuit est complète.', answers: ['ombre'], hint: 'Regarde au sol, derrière toi.' },
  souches: { names: ['Le Chœur de bois', 'La Danse des souches', 'La Table aux anneaux', 'Le Nœud des racines', 'La Voix du vieux tronc', 'Le billet du bûcheron'],
    riddle: 'Compte mes cercles et tu sauras mon âge. J\'ai perdu la tête, mais je garde les pieds en terre.', answers: ['souche', 'souche d\'arbre'], hint: 'Cette zone en est pleine.' },
  gue: { names: ['Les Pierres mouillées', 'Les Feux du marais', 'Le Fond du gué', 'Les Vannes noyées', 'La Voix sur l\'eau', 'Le billet du passeur'],
    riddle: 'Je n\'ai pas de bouche et j\'ai toujours le dernier mot. Crie, je t\'imite. Tais-toi, je disparais.', answers: ['echo'], hint: 'Les pierres de cette carte portent mon nom.' },
  cairns: { names: ['Les Quatre veilleurs', 'La Course des cairns', 'Le Damier du doyen', 'Les Veines de pierre', 'La Voix sous le tas', 'Le billet du compteur'],
    riddle: 'Chaque passant me fait grandir d\'une pierre. Je montre la route sans jamais la prendre.', answers: ['cairn', 'tas de pierres', 'tas de cailloux'], hint: 'Le nom du champ où tu marches.' },
  cendres: { names: ['Les Braises qui chantent', 'La Flamme en fuite', 'Le Four éteint', 'Les Conduits du verger', 'La Voix dans la cendre', 'Le billet du verger'],
    riddle: 'Je dévore tout ce qu\'on me donne et j\'en redemande. Offre-moi à boire : je meurs.', answers: ['feu', 'flamme', 'incendie'], hint: 'Il a fait ces vergers.' },
  seuil: { names: ['Les Cristaux accordés', 'Les Lueurs du seuil', 'Le Miroir blanc', 'Les Fils de givre', 'La Voix de l\'autre côté', 'Le billet sans nom'],
    riddle: 'Je ne pèse rien et je cache des montagnes. Personne ne me tient, et ta lanterne me fait reculer.', answers: ['brume', 'brouillard'], hint: 'Elle recule à chaque zone ouverte.' },
};
export const SITES = ZONES.flatMap((z, zone) => KIND_KEYS.map((kind, i) => ({ id: `${z.id}-${kind}`, zone, kind, name: TEXT[z.id].names[i] })));
export const riddleOf = (site) => TEXT[ZONES[site.zone].id];

/** Difficulté par zone (0 à 5). */
export const LEVEL = {
  echo: (z) => 3 + Math.ceil(z / 2),                      // longueur de la suite : 3 à 6
  course: (z) => ({ n: 5 + Math.floor(z / 2), slack: 2.1 - z * 0.1 }),
  dalles: (z) => ({ size: z < 3 ? 3 : 4, mix: 3 + z }),
  canal: (z) => (z < 2 ? 4 : z < 4 ? 5 : 6),
};

/** Paliers de complétion d'une zone. */
export const PRIZES = [
  { at: 0.35, reward: { cles: 2, eclats: 80 } },
  { at: 0.7,  reward: { crystals: 120, armes: 3 } },
  { at: 1,    reward: { aube: 1, cles: 5, crystals: 200 } },
];
export const WORLD_PRIZE = { aube: 3, larmes: 1, crystals: 500 };   // toutes les zones à 100 %
