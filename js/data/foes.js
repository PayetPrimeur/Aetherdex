// Les adversaires. Jamais dans une invocation, jamais dans la collection.
// Égarés : des gens que la brume a pris, sans visage. Titans : les boss, humanoïdes eux aussi.
import { baseOf, slug } from './characters.js';
import { CLASSES } from './classes.js';
import { RARITIES, TYPE_KEYS } from './types.js';

const OF = { terre: 'des pierres', air: 'des vents', feu: 'des cendres', eau: 'des eaux', ombre: 'de la nuit', lumiere: 'du jour' };
const JOB = { portecime: 'Garde', ossuaire: 'Fossoyeur', ferrelune: 'Faucheur', rougeserment: 'Soldat', tissebraise: 'Mage', scribevoile: 'Scribe', passebrume: 'Rôdeur', corvarcher: 'Archer', chanteracine: 'Chantre', lanternier: 'Veilleur' };
const HAIR = ['court', 'long', 'carre', 'meches'];
/** Un Égaré par élément, classe et rareté (commun à épique). */
export const LOST = TYPE_KEYS.flatMap((el, e) => Object.keys(CLASSES).flatMap((cls, c) => [0, 1, 2].map((r) => {
  const id = 2000 + e * 100 + c * 10 + r;
  return { id, key: `egare-${el}-${cls}-${r}`, name: `${JOB[cls]} ${OF[el]}`, lost: true, cls, rarity: RARITIES[r], types: [el], base: baseOf(cls, RARITIES[r], id), look: { sex: c % 2 ? 'f' : 'm', skin: 7, hair: HAIR[(e + c) % 4], tint: 'gris', marks: r === 2 ? ['capuche', 'cornes'] : ['capuche'] }, art: `ennemis/${JOB[cls].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')}` };
})));

// Titans : [élément, nom, classe, rareté, vrai = ramure au lieu de la couronne d'élément]. Des seigneurs que la brume a gonflés.
const TITANS_RAW = [
  ['terre', 'Le Carrier', 'ossuaire', 'epique'], ['terre', 'La Reine Humus', 'chanteracine', 'legendaire', true],
  ['feu', 'Cornebraise', 'rougeserment', 'epique'], ['feu', 'Le Maître de forge', 'ossuaire', 'legendaire'],
  ['eau', 'Le Noyeur', 'ossuaire', 'epique'], ['eau', 'La Dame des vannes', 'portecime', 'legendaire'],
  ['air', 'Hurle-Cime', 'ferrelune', 'epique'], ['air', 'La Bourrasque', 'portecime', 'legendaire'],
  ['ombre', 'Sans-Visage', 'rougeserment', 'epique'], ['ombre', 'Mâche-Nuit', 'ossuaire', 'legendaire', true],
  ['lumiere', 'Lune-Pâle', 'portecime', 'epique'], ['lumiere', 'Le Plein Midi', 'rougeserment', 'legendaire'],
];
const LOOK = { sex: 'm', skin: 7, hair: 'crane', tint: 'gris', marks: [] };
const titan = (id, name, el, cls, rarity, antlers) => ({ id, key: `titan-${slug(name)}`, name, boss: true, antlers: !!antlers, cls, rarity, types: [el], base: baseOf(cls, rarity, id), look: LOOK, art: `boss/${slug(name)}` });
export const TITANS = TITANS_RAW.map(([el, name, cls, rarity, antlers], i) => titan(3000 + i, name, el, cls, rarity, antlers));
// Boss de l'histoire : la tenue de chacun. Sans ligne ici, un boss nommé est un « ossuaire » épique.
const NAMED = { 'Vieille-Écorce': ['chanteracine', true], 'Mère-Racine': ['chanteracine', true], 'La Chorale creuse': ['scribevoile'], 'Dame Vase': ['chanteracine'], 'Le Compte-pierres': ['ossuaire'], 'Cœur-de-suie': ['rougeserment'], 'Le Mangeur d\'aubes': ['ossuaire'] };
/** Boss nommé. Sa force ne dépend pas de sa tenue : toujours le même profil, solide et lent. */
export function namedBoss(type, name, art, guardian) {
  const [cls, antlers] = NAMED[name] || ['ossuaire'], id = 3100 + [...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 800, 7), rarity = guardian ? 'legendaire' : 'epique';
  return { ...titan(id, name, type, cls, rarity, antlers), base: baseOf('ossuaire', rarity, id), sun: guardian, art: `boss/${art || slug(name)}` };
}
