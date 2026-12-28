// Le monde de la Dernière Lanterne : une grande forêt vue de haut. Le campement est au sud, les zones l'entourent, la brume couvre celles qui sont fermées.
// Ajouter une zone = une ligne dans ZONES avec son centre : sentiers, clairières, décor, ennemis et brume se construisent autour (systems/terrain.js).
export const WIDTH = 7600;
export const HEIGHT = 7600;
/** Change quand la carte est redessinée : les positions enregistrées sur l'ancienne sont oubliées. */
export const MAP_VERSION = 2;

/**
 * Un seul décor par biome, tiré de son world boss. Les zones d'un biome le partagent : seules les traces du boss
 * et la nuit augmentent à mesure qu'on approche de lui.
 * night : teinte et force de la nuit (première zone, dernière zone). air : ce qui flotte. traces : décors laissés par le boss.
 */
export const BIOMES = [
  { id: 'aube', name: 'La terre pâle', boss: 'Le Mangeur d\'aubes', ground: '#3b5650', path: '#7a7466', night: [[14, 18, 48, 0.4], [26, 10, 52, 0.54]], air: 'aube',
    trees: { sapin: 7, chene: 5, bouleau: 2, arbre: 1 }, under: { buisson: 5, fougere: 6, herbe: 8, tronc: 1, rocher: 2, champignon: 1 }, field: { herbe: 9, fleurs: 6, fougere: 2, buisson: 1 }, traces: { morsure: 1, soleil: 1 } },
];
// from = premier palier de campagne de la zone. at : centre sur la carte. landmark : monument, qui sert aussi de point de voyage.
export const ZONES = [
  { id: 'lisiere',  name: 'La Lisière pâle',        from: 1,  at: [3700, 5150], landmark: { name: 'La Porte de sève' } },
  { id: 'souches',  name: 'Les Souches chantantes', from: 6,  at: [1500, 4850], landmark: { name: 'La Souche-mère' } },
  { id: 'gue',      name: 'Le Gué sans fond',       from: 11, at: [1550, 2350], landmark: { name: 'La Cloche noyée' } },
  { id: 'cairns',   name: 'Le Champ des cairns',    from: 21, at: [3900, 2800], landmark: { name: 'Le Doyen assis' } },
  { id: 'cendres',  name: 'Les Vergers de cendre',  from: 36, at: [6150, 4100], landmark: { name: 'Le Soleil mordu' } },
  { id: 'seuil',    name: 'Le Seuil blanc',         from: 51, at: [5750, 1350], landmark: { name: 'L\'Arche d\'aurore' } },
].map((z, i, all) => {
  const b = BIOMES[0], k = i / (all.length - 1), traces = Object.fromEntries(Object.entries(b.traces).map(([t, n]) => [t, n * (0.4 + k * 4)]));
  return { ...z, biome: b.id, ground: b.ground, path: b.path, air: b.air, night: b.night[0].map((v, j) => v + (b.night[1][j] - v) * k), trees: b.trees, under: { ...b.under, ...traces }, field: b.field };
});
/** Passages en plus du chemin principal, d'une zone (ou du campement, -1) à une autre : des raccourcis à découvrir. */
export const SHORTCUTS = [[0, 3], [-1, 4], [3, 5]];

// Rayon de collision de chaque décor (0 = on passe à travers).
export const PROP_R = { morsure: 0, soleil: 17, sapinneige: 19, calcine: 15, champignon: 16, colonne: 20, fougere: 0, fleurs: 0, flaque: 0, nenuphar: 0, bruyere: 0, fissure: 0, congere: 0, herbe: 0, tronc: 0, mare: 96, chene: 18, bouleau: 13, sapin: 17, arbre: 15, souche: 17, rocher: 22, cairn: 21, cristal: 20, buisson: 0, roseau: 0 };

export const CAMP = { x: 3800, y: 6600, r: 560 };
export const SPAWN = { x: CAMP.x, y: CAMP.y + 190 };
export const HOUSE = 0.8;                                    // taille des bâtiments
/** Lieux du campement. view = écran ouvert ; r = collision ; reach = distance d'interaction. */
export const PLACES = [
  { id: 'lanterne', name: 'La Dernière Lanterne', verb: 'Veiller',       view: 'arene',      x: 0,    y: 0,    r: 40 },
  { id: 'cercle',   name: 'Le Cercle d\'appel',   verb: 'Invoquer',      view: 'spheres',    x: -235, y: -105, r: 0 },
  { id: 'tente',    name: 'La Grande Tente',      verb: 'Voir l\'équipe', view: 'collection', x: 250,  y: -95,  r: 56 },
  { id: 'graveur',  name: 'Le Graveur de runes',  verb: 'Graver',        view: 'runes',      x: 265,  y: 130,  r: 46 },
  { id: 'forge',    name: 'La Forge',             verb: 'Forger',        view: 'equipement', x: -150, y: 262,  r: 46 },
  { id: 'arche',    name: 'L\'Arche des profonds', verb: 'Descendre',     view: 'donjons',    x: -270, y: 120,  r: 44 },
  { id: 'tableau',  name: 'Le Mur des promesses', verb: 'Lire',          view: 'quetes',     x: 118,  y: 235,  r: 30 },
].map((p) => ({ ...p, x: CAMP.x + p.x * 1.4, y: CAMP.y + p.y * 1.4, r: p.r * HOUSE }));

// Ressources à ramasser. every = heures avant de repousser.
export const NODES = {
  or:       { label: 'or',        every: 6 },
  poudre:   { label: 'poussière', every: 6 },
  fleur:    { label: 'essences',  every: 6 },
  eclat:    { label: 'fragments', every: 12 },
  coffre:   { label: 'clé',       every: Infinity },      // une seule fois par partie
};
export const NODES_PER_ZONE = { or: 5, poudre: 3, fleur: 4, eclat: 2, coffre: 2 };
export const SPEED = 250;                                   // pixels du monde par seconde
export const PICK = 40;                                     // distance de ramassage
export const REACH = 96;
