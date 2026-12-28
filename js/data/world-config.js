// Le monde de la Dernière Lanterne. Le campement est au sud ; la brume recule vers le nord.
// Ajouter une contrée = une ligne dans ZONES : décor, ressources, ennemis et brume suivent.
export const WIDTH = 1500;
export const CAMP_H = 1000;
export const ZONE_H = 1100;

// from = premier palier de campagne de la contrée : elle s'ouvre quand ce palier est atteint.
export const ZONES = [
  { id: 'lisiere',  name: 'La Lisière pâle',        from: 1,  ground: '#29403a', path: '#4a5a4c', props: { sapin: 6, buisson: 4, souche: 2 } },
  { id: 'souches',  name: 'Les Souches chantantes', from: 6,  ground: '#33402f', path: '#575a42', props: { souche: 6, arbre: 4, buisson: 3 } },
  { id: 'gue',      name: 'Le Gué sans fond',       from: 11, ground: '#26414d', path: '#4d6467', props: { roseau: 6, rocher: 4, arbre: 2 } },
  { id: 'cairns',   name: 'Le Champ des cairns',    from: 21, ground: '#3c3b46', path: '#5d5a62', props: { cairn: 5, rocher: 5, arbre: 2 } },
  { id: 'cendres',  name: 'Les Vergers de cendre',  from: 36, ground: '#46332f', path: '#6b5148', props: { arbre: 7, rocher: 2, souche: 2 } },
  { id: 'seuil',    name: 'Le Seuil blanc',         from: 51, ground: '#465260', path: '#77838c', props: { cristal: 5, sapin: 3, rocher: 3 } },
];
export const HEIGHT = CAMP_H + ZONES.length * ZONE_H;

// Rayon de collision de chaque décor (0 = on passe à travers).
export const PROP_R = { sapin: 19, arbre: 17, souche: 17, rocher: 25, cairn: 21, cristal: 20, buisson: 0, roseau: 0 };

export const CAMP = { x: WIDTH / 2, y: HEIGHT - 470 };
export const SPAWN = { x: CAMP.x, y: CAMP.y + 170 };
/** Lieux du campement. view = écran ouvert ; r = collision ; reach = distance d'interaction. */
export const PLACES = [
  { id: 'lanterne', name: 'La Dernière Lanterne', verb: 'Veiller',       view: 'arene',      x: 0,    y: 0,    r: 40 },
  { id: 'cercle',   name: 'Le Cercle d\'appel',   verb: 'Invoquer',      view: 'spheres',    x: -235, y: -105, r: 0 },
  { id: 'tente',    name: 'La Grande Tente',      verb: 'Voir l\'équipe', view: 'collection', x: 250,  y: -95,  r: 56 },
  { id: 'graveur',  name: 'Le Graveur de runes',  verb: 'Graver',        view: 'runes',      x: 265,  y: 130,  r: 46 },
  { id: 'forge',    name: 'La Forge',             verb: 'Forger',        view: 'equipement', x: -150, y: 262,  r: 46 },
  { id: 'arche',    name: 'L\'Arche des profonds', verb: 'Descendre',     view: 'donjons',    x: -270, y: 120,  r: 44 },
  { id: 'tableau',  name: 'Le Mur des promesses', verb: 'Lire',          view: 'quetes',     x: 118,  y: 235,  r: 30 },
].map((p) => ({ ...p, x: CAMP.x + p.x, y: CAMP.y + p.y }));

// Ressources à ramasser. every = heures avant de repousser.
export const NODES = {
  or:       { label: 'or',        every: 6 },
  poudre:   { label: 'poussière', every: 6 },
  fleur:    { label: 'essences',  every: 6 },
  eclat:    { label: 'fragments', every: 12 },
  coffre:   { label: 'clé',       every: Infinity },      // une seule fois par partie
};
export const NODES_PER_ZONE = { or: 5, poudre: 3, fleur: 4, eclat: 2, coffre: 2 };
export const SPEED = 215;                                   // pixels du monde par seconde
export const PICK = 40;                                     // distance de ramassage
export const REACH = 106;
