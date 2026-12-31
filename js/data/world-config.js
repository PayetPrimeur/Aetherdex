// Le monde de la Dernière Lanterne : une grande forêt vue de haut. Le campement est au sud, les zones l'entourent, la brume couvre celles qui sont fermées.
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
// from = premier palier de campagne de la zone. at : centre sur la carte. landmark : monument, qui sert aussi de point de voyage.
export const ZONES = [
  { id: 'lisiere',  name: 'La Lisière pâle',        from: 1,  at: [13240, 18440], landmark: { name: 'La Porte de sève' } },
  { id: 'souches',  name: 'Les Souches chantantes', from: 6,  at: [5360, 17360], landmark: { name: 'La Souche-mère' } },
  { id: 'gue',      name: 'Le Gué sans fond',       from: 11, at: [5540, 8420], landmark: { name: 'La Cloche noyée' } },
  { id: 'cairns',   name: 'Le Champ des cairns',    from: 21, at: [13960, 10020], landmark: { name: 'Le Doyen assis' } },
  { id: 'cendres',  name: 'Les Vergers de cendre',  from: 36, at: [22020, 14680], landmark: { name: 'Le Soleil mordu' } },
  { id: 'seuil',    name: 'Le Seuil blanc',         from: 51, at: [20580, 4840], landmark: { name: 'L\'Arche d\'aurore' } },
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
export const SPAWN = { x: CAMP.x, y: CAMP.y + 190 };
export const HOUSE = 0.8;                                    // taille des bâtiments
/** Lieux du campement. name : écrit au-dessus du lieu, en un mot simple. view = écran ouvert ; r = collision ; reach = distance d'interaction. */
export const PLACES = [
  { id: 'lanterne', name: 'Coffre', view: 'arene',      x: 0,    y: -40,    r: 40, spot: [-46, 100] },
  { id: 'cercle',   name: 'Invoquer', view: 'spheres',    x: -455, y: -440, r: 0 },
  { id: 'tente',    name: 'Équipe', view: 'collection', x: 575,  y: 90,  r: 56 },
  { id: 'forge',    name: 'Forge', view: 'equipement', x: -570, y: 205,  r: 46 },
  { id: 'arche',    name: 'Donjons', view: 'donjons',    x: 500, y: -480,  r: 44 },
  { id: 'tableau',  name: 'Quêtes', view: 'quetes',     x: 235,  y: 150,  r: 30 },
].map((p) => ({ ...p, x: CAMP.x + p.x, y: CAMP.y + p.y, r: p.r * HOUSE }));
/** Le hameau : une place sous l'arbre-lanterne, et des clairières au bout de petits sentiers. [dx, dy, rayon, détour du sentier] */
export const GLADES = { place: [0, 60, 290, 0], cercle: [-455, -395, 215, 70], arche: [500, -425, 205, -60], tente: [575, 130, 205, 60], forge: [-570, 215, 225, -70], sud: [40, 520, 200, 40], ouest: [-300, 585, 150, 60], est: [385, 560, 150, -60] };
/** Ce qui fait vivre le hameau : [modèle, dx, dy, angle, échelle, rayon solide]. */
export const HAMLET = [['maison1', -330, 540, 0.35, 0.8, 100], ['maison2', 420, 515, -0.4, 0.78, 100], ['puits', 60, 560, 0, 1, 34], ['etal', -215, 170, 0.5, 1, 48], ['charrette', -400, 330, 1.9, 0.9, 40], ['lampadaire', -170, -250, 0, 1, 10], ['lampadaire', 255, -250, 0, 1, 10], ['lampadaire', 330, 60, 0, 1, 10], ['lampadaire', -330, 100, 0, 1, 10], ['lampadaire', 60, 350, 0, 1, 10], ['cloture', -690, 330, 0.25, 1, 0], ['cloture', -590, 375, 0.1, 1, 0], ['cloture', -490, 380, -0.15, 1, 0], ['linge', 500, 640, 0.2, 1, 0], ['banc', 130, 215, 2.6, 1, 16], ['banc', -120, 215, -2.7, 1, 16], ['jardin', -200, 640, 0.2, 1, 0], ['jardin', 300, 650, -0.1, 1, 0], ['bois', -720, 160, 0.4, 1, 30], ['tonneaux', -455, 130, 0, 1, 24], ['tonneaux', 700, 200, 1, 1, 24]];
/** Murs des bâtiments : cercles [dx, dy, rayon] autour du lieu. */
export const WALLS = { forge: [[28, -95, 78], [112, 8, 34], [-68, 26, 24], [40, 30, 20]], cercle: [[-10, -14, 92]], arche: [[-44, -52, 74], [40, -52, 74]], tente: [[0, -44, 96]], lanterne: [[52, -40, 40], [-46, 14, 40], [-46, 82, 36]], tableau: [[0, 0, 40]] };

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
