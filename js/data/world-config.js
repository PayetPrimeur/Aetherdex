// Le monde de la Dernière Lanterne : une grande forêt vue de haut. La ville est au sud (plan dans city.js), les zones l'entourent, la brume couvre celles qui sont fermées.
// Ajouter une zone = une ligne dans ZONES avec son centre : sentiers, clairières, décor, ennemis et brume se construisent autour (systems/terrain.js).
export const WIDTH = 27200;
export const HEIGHT = 27200;
/** Change quand la carte est redessinée : les positions enregistrées sur l'ancienne sont oubliées. */
export const MAP_VERSION = 6;

/**
 * Un seul décor par biome, tiré de son world boss. Les zones d'un biome le partagent : seules les traces du boss
 * et la nuit augmentent à mesure qu'on approche de lui.
 * Les plantes, elles, viennent des bosquets (GROVES), qui se succèdent dans toutes les zones.
 * night : teinte et force de la nuit (première zone, dernière zone). air : ce qui flotte. traces : décors laissés par le boss.
 */
export const BIOMES = [
  { id: 'aube', name: 'La terre pâle', boss: 'Le Mangeur d\'aubes', ground: '#4a7355', path: '#96866a', water: ['#1f5f78', '#37a0b4', '#a6f0ee'], night: [[16, 24, 58, 0.2], [30, 16, 64, 0.38]], air: 'aube',
    traces: { morsure: 0.6, soleil: 0.7 } },
];
/**
 * Bosquets : le même biome change de visage tous les quelques pas. ground : teinte du sol. trees : ce qui bouche la vue.
 * under : sous-bois et lisières. field : ce qui pousse là où l'on marche. air : ce qui flotte.
 */
export const GROVES = [
  { id: 'vieux-bois', tint: '#3f6b45', air: 'lucioles', trees: { chene: 6, hetre: 3, bouleau: 1, geant: 0.3, sapin: 0.6 }, under: { fougere: 7, buisson: 5, herbe: 5, spores: 1.5, tronc: 0.7, souche: 0.7, rocher: 0.5 }, field: { herbe: 7, fougere: 2, fleurs: 3 } },
  { id: 'vergers', tint: '#6f7a4c', air: 'petales', trees: { pommier: 6, cerisier: 2, bouleau: 1.5, chene: 1 }, under: { rosier: 3, herbe: 6, buisson: 4, lys: 2, hortensia: 2 }, field: { fleurs: 8, herbe: 6, lys: 1 } },
  { id: 'hetraie', tint: '#5a7a4a', air: 'feuilles', trees: { hetre: 7, chene: 1.5, bouleau: 1 }, under: { fougere: 5, clochette: 5, herbe: 4, buisson: 3, spores: 1, tronc: 0.5 }, field: { clochette: 4, herbe: 6, fleurs: 2 } },
  { id: 'erabliere', tint: '#8a7d46', air: 'feuilles', trees: { erable: 6, bouleau: 3, hetre: 1.5 }, under: { baies: 5, buisson: 4, herbe: 5, fougere: 3, spores: 1.5, champignon: 0.5 }, field: { herbe: 7, fleurs: 4 } },
  { id: 'saulaie', tint: '#4c7d58', air: 'lucioles', trees: { saule: 6, peuplier: 3, bouleau: 1.5 }, under: { hortensia: 3, roseau: 3, fougere: 4, baies: 2, herbe: 5, lys: 2 }, field: { herbe: 6, fleurs: 5, tournelune: 0.6 } },
  { id: 'pinede', tint: '#5d7350', air: 'lucioles', trees: { pin: 6, sapin: 1, chene: 2, bouleau: 1 }, under: { bruyere: 5, rocher: 1.5, fougere: 4, herbe: 5, buisson: 3 }, field: { bruyere: 4, herbe: 6, fleurs: 2 } },
];
/** Une merveille par zone, sans rien à y gagner : juste l'envie d'être allé voir. */
export const WONDERS = ['barque', 'geantdort', 'source', 'horloge', 'escalier', 'aurore'];
/** Rivière : elle passe par ces points. [zone, avancée] = elle coupe le sentier de cette zone. Un pont naît à chaque chemin croisé. */
export const RIVERS = [
  { w: 112, via: [[0, 13000], { zone: 3, t: 0.78 }, { zone: 4, t: 0.8 }, [27200, 11000]] },
  { w: 92, via: [[8600, 9800], { zone: 0, t: 0.24 }, [21200, 27200]] },
];
// from = premier palier de campagne de la zone. at : centre sur la carte. landmark : monument géant, aussi point de voyage. at : où il se dresse par rapport à sa clairière ; walls : ses murs [dx, dy, rayon].
export const ZONES = [
  { id: 'lisiere',  name: 'La Lisière pâle',        from: 1,  at: [13240, 18440], landmark: { name: 'La Porte de sève', at: [-290, -215], walls: [[-200, 0, 80], [200, 0, 80], [0, 45, 125], [-110, 10, 60], [110, 10, 60]] } },
  { id: 'souches',  name: 'Les Souches chantantes', from: 6,  at: [5360, 17360], landmark: { name: 'La Souche-mère', at: [-145, -320], walls: [[0, 0, 262], [0, 270, 62]] } },
  { id: 'gue',      name: 'Le Gué sans fond',       from: 11, at: [5540, 8420], landmark: { name: 'La Cloche noyée', at: [285, -240], walls: [[0, 0, 285]] } },
  { id: 'cairns',   name: 'Le Champ des cairns',    from: 21, at: [13960, 10020], landmark: { name: 'Le Doyen assis', at: [-145, -320], walls: [[0, 0, 282], [-245, 165, 40], [245, 160, 40]] } },
  { id: 'cendres',  name: 'Les Vergers de cendre',  from: 36, at: [22020, 14680], landmark: { name: 'Le Soleil mordu', at: [0, -425], walls: [[-180, 0, 110], [-60, 20, 130], [60, 20, 130], [190, 20, 115], [120, 130, 75]] } },
  { id: 'seuil',    name: 'Le Seuil blanc',         from: 51, at: [20580, 4840], landmark: { name: 'L\'Arche d\'aurore', at: [-105, -290], walls: [[-250, -40, 70], [250, -40, 70], [-170, 0, 80], [170, 0, 80], [0, 70, 185]] } },
].map((z, i, all) => {
  const b = BIOMES[0], k = i / (all.length - 1), traces = Object.fromEntries(Object.entries(b.traces).map(([t, n]) => [t, n * (0.4 + k * 4)]));
  return { ...z, biome: b.id, ground: b.ground, path: b.path, air: b.air, night: b.night[0].map((v, j) => v + (b.night[1][j] - v) * k), under: traces };
});
/** Passages en plus du chemin principal, d'une zone (ou du campement, -1) à une autre : des raccourcis à découvrir. */
export const SHORTCUTS = [[0, 3], [-1, 4], [3, 5]];

// Rayon de collision de chaque décor (0 = on passe à travers).
export const PROP_R = { morsure: 0, soleil: 17, sapinneige: 19, calcine: 15, champignon: 16, colonne: 20, fougere: 0, fleurs: 0, flaque: 0, nenuphar: 0, bruyere: 0, fissure: 0, congere: 0, herbe: 0, tronc: 0, mare: 96, chene: 18, bouleau: 13, sapin: 17, arbre: 15, souche: 17, rocher: 22, cairn: 21, cristal: 14, buisson: 0, roseau: 0, cerisier: 16, saule: 17, arbrelune: 15, erable: 16, tordu: 17, geant: 44, champigeant: 20, hetre: 18, pommier: 15, peuplier: 12, pin: 14, hortensia: 0, rosier: 0, baies: 0, clochette: 0, lys: 0, tournelune: 0, spores: 0, nenuphars: 0, voute: 0, geantdort: 96, escalier: 52, barque: 82, horloge: 36, source: 88, aurore: 74 };

/** Versions dessinées de chaque plante, 3 par défaut (js/ui/flora.js). */
export const VARS = { fleurs: 6, hortensia: 4, rosier: 4, baies: 4, buisson: 4, herbe: 4, spores: 4 };
export const CAMP = { x: 13600, y: 25200, r: 800 };
export const SPAWN = { x: CAMP.x - 20, y: CAMP.y + 330 };
/** Lieux de la ville (plan complet dans city.js). name : écrit au-dessus, en un mot simple. view = écran ouvert ; model : son modèle et sa taille (rien = un grand bâtiment du plan) ;
    spot : où l'on se place pour s'en servir. */
export const PLACES = [
  { id: 'lanterne', name: 'Coffre', view: 'arene',      x: 0,     y: -60,   r: 50, spot: [-76, 210], model: ['blanterne', 1.5] },
  { id: 'cercle',   name: 'Invoquer', view: 'spheres',  x: -1330, y: -790,  r: 0, spot: [0, 330], model: ['bcercle', 2] },
  { id: 'tente',    name: 'Équipe', view: 'collection', x: 1300,  y: 150,   r: 20, spot: [0, 20] },
  { id: 'forge',    name: 'Forge', view: 'equipement',  x: -1462, y: 190,   r: 20, spot: [0, 20] },
  { id: 'arche',    name: 'Donjons', view: 'donjons',   x: 830,   y: -1060, r: 0, spot: [0, 190], model: ['barche', 1.9] },
  { id: 'tableau',  name: 'Quêtes', view: 'quetes',     x: 300,   y: 235,   r: 30, model: ['btableau', 1.25] },
].map((p) => ({ ...p, x: CAMP.x + p.x, y: CAMP.y + p.y }));
/** Murs des lieux : cercles [dx, dy, rayon] autour du lieu. Ceux des maisons et des remparts sont dans city.js. */
export const WALLS = { forge: [], tente: [], cercle: [[0, 0, 262]], arche: [[-205, -50, 105], [205, -50, 105], [0, -190, 200], [-300, -40, 60], [300, -40, 60]], lanterne: [[86, -66, 66], [-68, 128, 50]], tableau: [[0, 0, 50]] };

// Ressources à ramasser. every = heures avant de repousser.
export const NODES = {
  or:       { label: 'or',        every: 6, verb: 'Ramasser' },
  poudre:   { label: 'poussière', every: 6, verb: 'Ramasser' },
  fleur:    { label: 'essences',  every: 6, verb: 'Cueillir' },
  eclat:    { label: 'fragments', every: 12, verb: 'Ramasser' },
  coffre:   { label: 'clé',       every: Infinity, verb: 'Ouvrir' },      // une seule fois par partie
};
export const NODES_PER_ZONE = { or: 5, poudre: 3, fleur: 4, eclat: 2, coffre: 2 };
export const SPEED = 330;                                   // pixels du monde par seconde
export const PICK = 66;                                     // portée du geste. Rien ne se prend en marchant dessus (décision de Romain)
export const REACH = 96;
