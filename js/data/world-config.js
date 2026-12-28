// Le monde de la Dernière Lanterne. Le campement est au sud ; la brume recule vers le nord.
// Ajouter une zone = une ligne dans ZONES : décor, ressources, ennemis et brume suivent.
export const WIDTH = 1500;
export const CAMP_H = 1000;
export const ZONE_H = 1100;

/**
 * Un seul décor par biome, tiré de son world boss. Les zones d'un biome le partagent : seules les traces du boss
 * et la nuit augmentent à mesure qu'on approche de lui.
 * night : teinte et force de la nuit (première zone, dernière zone). air : ce qui flotte. traces : décors laissés par le boss.
 */
export const BIOMES = [
  { id: 'aube', name: 'La terre pâle', boss: 'Le Mangeur d\'aubes', ground: '#3b5650', path: '#7a7466', night: [[14, 18, 48, 0.42], [26, 10, 52, 0.56]], air: 'aube',
    props: { sapin: 5, arbre: 3, souche: 3, rocher: 3, cairn: 2, buisson: 3, fougere: 6, fleurs: 6, champignon: 2 }, traces: { morsure: 1, soleil: 1 } },
];
// from = premier palier de campagne de la zone. landmark : monument repère, f = hauteur (0 = nord), side = côté du sentier.
export const ZONES = [
  { id: 'lisiere',  name: 'La Lisière pâle',        from: 1,  landmark: { name: 'La Porte de sève', f: 0.09, side: -1 } },
  { id: 'souches',  name: 'Les Souches chantantes', from: 6,  landmark: { name: 'La Souche-mère', f: 0.14, side: 1 } },
  { id: 'gue',      name: 'Le Gué sans fond',       from: 11, landmark: { name: 'La Cloche noyée', f: 0.12, side: -1 } },
  { id: 'cairns',   name: 'Le Champ des cairns',    from: 21, landmark: { name: 'Le Doyen assis', f: 0.13, side: 1 } },
  { id: 'cendres',  name: 'Les Vergers de cendre',  from: 36, landmark: { name: 'Le Soleil mordu', f: 0.12, side: -1 } },
  { id: 'seuil',    name: 'Le Seuil blanc',         from: 51, landmark: { name: 'L\'Arche d\'aurore', f: 0.42, side: 1 } },
].map((z, i, all) => {
  const b = BIOMES[0], k = i / (all.length - 1), traces = Object.fromEntries(Object.entries(b.traces).map(([t, n]) => [t, Math.round(n * (0.6 + k * 7))]));
  return { ...z, biome: b.id, ground: b.ground, path: b.path, air: b.air, night: b.night[0].map((v, j) => v + (b.night[1][j] - v) * k), props: { ...b.props, ...traces } };
});
export const HEIGHT = CAMP_H + ZONES.length * ZONE_H;

// Rayon de collision de chaque décor (0 = on passe à travers).
export const PROP_R = { morsure: 0, soleil: 17, sapinneige: 19, calcine: 15, champignon: 16, colonne: 20, fougere: 0, fleurs: 0, flaque: 0, nenuphar: 0, bruyere: 0, fissure: 0, congere: 0, sapin: 19, arbre: 17, souche: 17, rocher: 25, cairn: 21, cristal: 20, buisson: 0, roseau: 0 };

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
