// Le monde de la Dernière Lanterne : une grande forêt vue de haut. Le campement est au sud, les zones l'entourent, la brume couvre celles qui sont fermées.
// Ajouter une zone = une ligne dans ZONES avec son centre : sentiers, clairières, décor, ennemis et brume se construisent autour (systems/terrain.js).
export const WIDTH = 7600;
export const HEIGHT = 7600;
/** Change quand la carte est redessinée : les positions enregistrées sur l'ancienne sont oubliées. */
export const MAP_VERSION = 2;

/**
 * Un seul décor par biome, tiré de son world boss. Les zones d'un biome le partagent : seules les traces du boss
 * et la nuit augmentent à mesure qu'on approche de lui.
 * Les plantes, elles, viennent des bosquets (GROVES), qui se succèdent dans toutes les zones.
 * night : teinte et force de la nuit (première zone, dernière zone). air : ce qui flotte. traces : décors laissés par le boss.
 */
export const BIOMES = [
  { id: 'aube', name: 'La terre pâle', boss: 'Le Mangeur d\'aubes', ground: '#47736a', path: '#8f8672', water: ['#1f5f78', '#37a0b4', '#a6f0ee'], night: [[16, 24, 58, 0.2], [30, 16, 64, 0.38]], air: 'aube',
    traces: { morsure: 0.6, soleil: 0.7 } },
];
/**
 * Bosquets : le même biome change de visage tous les quelques pas. ground : teinte du sol. trees : ce qui bouche la vue.
 * under : sous-bois et lisières. field : ce qui pousse là où l'on marche. air : ce qui flotte.
 */
export const GROVES = [
  { id: 'vieux-bois', tint: '#3c7a5c', air: 'lucioles', trees: { chene: 6, bouleau: 2, geant: 0.35, sapin: 1, tordu: 0.6 }, under: { fougere: 6, buisson: 5, herbe: 5, spores: 2, champignon: 1, tronc: 0.6, souche: 0.6 }, field: { herbe: 7, fougere: 2, fleurs: 4 } },
  { id: 'vergers', tint: '#7a6f7e', air: 'petales', trees: { cerisier: 7, bouleau: 2, chene: 1 }, under: { hortensia: 5, rosier: 4, herbe: 5, buisson: 2, lys: 3 }, field: { fleurs: 8, lys: 3, herbe: 5 } },
  { id: 'vallon-lune', tint: '#3f6a92', air: 'lueurs', trees: { arbrelune: 5, saule: 3, champigeant: 1.1, tordu: 1 }, under: { clochette: 5, spores: 4, fougere: 3, tournelune: 2, herbe: 3, cristal: 0.5 }, field: { clochette: 3, herbe: 5, spores: 1.5, fleurs: 2 } },
  { id: 'bois-dore', tint: '#8b8a4e', air: 'feuilles', trees: { erable: 6, bouleau: 3, chene: 1 }, under: { baies: 5, buisson: 3, herbe: 5, fougere: 2, tournelune: 1.5, champignon: 1 }, field: { herbe: 6, fleurs: 5, tournelune: 1 } },
  { id: 'saulaie', tint: '#4a8f7c', air: 'lucioles', trees: { saule: 6, bouleau: 2, chene: 2 }, under: { hortensia: 3, roseau: 3, fougere: 4, baies: 2, herbe: 4, lys: 2 }, field: { herbe: 6, fleurs: 5, clochette: 1 } },
  { id: 'cercle-fee', tint: '#5d5a92', air: 'lueurs', trees: { champigeant: 4, tordu: 2, arbrelune: 2, chene: 1.5 }, under: { spores: 6, champignon: 3, clochette: 2, fougere: 3, rosier: 2 }, field: { spores: 2.5, fleurs: 4, herbe: 5 } },
];
/** Une merveille par zone, sans rien à y gagner : juste l'envie d'être allé voir. */
export const WONDERS = ['barque', 'geantdort', 'source', 'horloge', 'escalier', 'aurore'];
/** Rivière : elle passe par ces points. [zone, avancée] = elle coupe le sentier de cette zone. Un pont naît à chaque chemin croisé. */
export const RIVERS = [
  { w: 74, via: [[0, 3650], { zone: 3, t: 0.78 }, { zone: 4, t: 0.8 }, [7600, 3100]] },
  { w: 58, via: [[2420, 2760], { zone: 0, t: 0.24 }, [5900, 7600]] },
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
  return { ...z, biome: b.id, ground: b.ground, path: b.path, air: b.air, night: b.night[0].map((v, j) => v + (b.night[1][j] - v) * k), under: traces };
});
/** Passages en plus du chemin principal, d'une zone (ou du campement, -1) à une autre : des raccourcis à découvrir. */
export const SHORTCUTS = [[0, 3], [-1, 4], [3, 5]];

// Rayon de collision de chaque décor (0 = on passe à travers).
export const PROP_R = { morsure: 0, soleil: 17, sapinneige: 19, calcine: 15, champignon: 16, colonne: 20, fougere: 0, fleurs: 0, flaque: 0, nenuphar: 0, bruyere: 0, fissure: 0, congere: 0, herbe: 0, tronc: 0, mare: 96, chene: 18, bouleau: 13, sapin: 17, arbre: 15, souche: 17, rocher: 22, cairn: 21, cristal: 14, buisson: 0, roseau: 0, cerisier: 16, saule: 17, arbrelune: 15, erable: 16, tordu: 17, geant: 44, champigeant: 20, hortensia: 0, rosier: 0, baies: 0, clochette: 0, lys: 0, tournelune: 0, spores: 0, nenuphars: 0, voute: 0, geantdort: 96, escalier: 52, barque: 82, horloge: 36, source: 88, aurore: 74 };

/** Versions dessinées de chaque plante, 3 par défaut (js/ui/flora.js). */
export const VARS = { fleurs: 6, hortensia: 4, rosier: 4, baies: 4, buisson: 4, herbe: 4, spores: 4 };
export const CAMP = { x: 3800, y: 6600, r: 560 };
export const SPAWN = { x: CAMP.x, y: CAMP.y + 190 };
export const HOUSE = 0.8;                                    // taille des bâtiments
/** Lieux du campement. name : écrit au-dessus du lieu, en un mot simple. view = écran ouvert ; r = collision ; reach = distance d'interaction. */
export const PLACES = [
  { id: 'lanterne', name: 'Coffre', view: 'arene',      x: 0,    y: 0,    r: 40 },
  { id: 'cercle',   name: 'Invoquer', view: 'spheres',    x: -235, y: -105, r: 0 },
  { id: 'tente',    name: 'Équipe', view: 'collection', x: 250,  y: -95,  r: 56 },
  { id: 'forge',    name: 'Forge', view: 'equipement', x: -150, y: 262,  r: 46 },
  { id: 'arche',    name: 'Donjons', view: 'donjons',    x: -270, y: 120,  r: 44 },
  { id: 'tableau',  name: 'Quêtes', view: 'quetes',     x: 118,  y: 235,  r: 30 },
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
