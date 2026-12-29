// Les personnages. 60 pour la bêta : 6 éléments × 10 classes, un seul par case. Tout le contenu jouable se lit ici.
// Pour en ajouter un : une ligne de plus, sans jamais réutiliser ni déplacer un numéro (les sauvegardes les gardent).
import { CLASSES } from './classes.js';
import { RARITIES, TYPE_KEYS } from './types.js';
import { seeded } from '../core/rng.js';

const K = ['portecime', 'ossuaire', 'ferrelune', 'rougeserment', 'tissebraise', 'scribevoile', 'passebrume', 'corvarcher', 'chanteracine', 'lanternier'];
// numéro de classe | rareté | nom | titre | ultime | apparence | phrase
// Apparence : f ou m, peau 0-6, coiffure, couleur de cheveux, puis signes particuliers (voir js/ui/figures.js).
const LIST = {
  terre: `
0|mythique|Orsalde|La Montagne debout|Le jour où rien ne passa|f 2 tresses argent cornes couronne|Le col s'est effondré derrière elle. Elle est restée là, à la place du col.
1|rare|Grevin|Fossoyeur du vieux mont|Dernière pelletée|m 1 court gris barbe|Il creuse droit, il parle peu, et il n'a jamais oublié un nom.
2|commun|Maelin|Faucheur d'orge|Moisson d'un trait|m 3 meches brun paille|Avant la brume, il fauchait des champs. Le geste est resté le même.
3|legendaire|Varoc|L'Épée du tremblement|Faille|m 4 crane noir barbe balafre|Quand il plante sa lame, le village d'à côté range sa vaisselle.
4|rare|Ocrine|Potière des golems|Four à ciel ouvert|f 4 chignon noir bandeau|Ses pots marchent. Certains reviennent.
5|epique|Stélian|Archiviste des strates|Mille ans en une page|m 0 long blanc lunettes|Il lit la roche comme d'autres le journal, et il en connaît la fin.
6|commun|Sorbe|Chapardeuse des vergers|Panier renversé|f 2 couettes roux capuche|On ne l'a jamais prise. On a seulement retrouvé les noyaux.
7|rare|Rouvre|Archer des cimes|Pluie de glands ferrés|m 3 queue brun oreilles|Il a grandi dans un arbre, au sens strict.
8|epique|Édrine|La Voix des mousses|Tapis de mille ans|f 5 long vert fleurs|Elle chante bas. Les blessures se penchent pour écouter.
9|legendaire|Ambrun|Porteur du miel fossile|Un été sous la pierre|m 4 boucles blond barbe|Sa lanterne brûle un été vieux de dix mille ans.`,
  feu: `
0|rare|Fornac|Forgeron sans patron|Enclume portative|m 4 crane noir barbe lunettes|Son bouclier est la porte de son premier four.
1|epique|Morvane|Gardienne du bûcher|Dernière étincelle|f 3 carre noir masque|Elle veille les feux que tout le monde a quittés.
2|legendaire|Ardane|Danseuse des braises|Trois pas dans la fournaise|f 3 queue roux couronne|Personne n'a vu le troisième pas. Pas longtemps, en tout cas.
3|mythique|Vaelric|Le Roi sans couronne|Que tout brûle avec moi|m 0 long roux barbe cornes|Il a fondu sa couronne pour en faire une lame. Il ne regrette que le poids.
4|rare|Escarine|Allumeuse de tempêtes|Mèche courte|f 0 pics roux lunettes|Elle dit toujours « juste une petite ». Toujours.
5|commun|Théobald|Copiste roussi|Page en feu|m 1 court roux lunettes|Trois bibliothèques, trois incendies. Une coïncidence, dit-il.
6|legendaire|Kessia|L'Ombre de l'incendie|Fumée noire|f 5 carre blanc capuche masque|On la voit après. Jamais pendant.
7|rare|Tarquin|Archer du phare|Flèche de détresse|m 2 meches noir bandeau|Il tirait des fusées pour sauver les bateaux. Il vise mieux, maintenant.
8|epique|Romaric|Guérisseur des cendres|Chaud comme un foyer|m 2 long brun fleurs|Il soigne par la chaleur. Ça pique un peu.
9|commun|Lucette|Fille du four|Pain du matin|f 1 chignon blond bandeau|Sa lanterne sent la brioche, et l'équipe la suivrait n'importe où.`,
  eau: `
0|commun|Barnabé|Docker du vieux port|Amarrage|m 3 court brun barbe bandeau|Il a porté des navires. Des petits, précise-t-il.
1|legendaire|Néréval|Gardien des noyés|La cloche du fond|m 5 long blanc couronne branchies|Ceux que la mer a pris marchent derrière lui, en silence.
2|rare|Marilis|Lame des marées|Ressac|f 1 queue bleu|Elle frappe, elle recule, elle frappe. La mer lui a appris.
3|epique|Haldor|Le Harponneur|Ligne tendue|m 1 tresses blond barbe balafre|Il cherche une baleine. Il ne dit pas ce qu'elle lui a pris.
4|commun|Perline|Souffleuse de bulles|Bulle de savon noir|f 0 couettes bleu|Ses bulles éclatent toujours au bon moment. Surtout pour elle.
5|rare|Isidore|Cartographe des fonds|Carte sans rivage|m 4 crane blanc lunettes barbe|Il a dessiné tout ce qui se trouve sous l'eau, et refuse de nager.
6|epique|Saphie|Contrebandière|Rien à déclarer|f 4 pics bleu masque|Elle passerait une horloge devant un douanier. À minuit.
7|legendaire|Naëlle|L'Œil du récif|Coup de fond|f 3 long vert branchies|Elle retient son souffle avant de tirer. Le record est de deux heures.
8|mythique|Ondeline|La Mère des sources|Là où naît la pluie|f 0 vagues bleu couronne branchies|Chaque rivière porte un de ses noms. Elle répond à tous.
9|rare|Corentin|Gardien de phare|Feu tournant|m 1 meches brun capuche|Il a quitté son phare pour la première fois. La lumière est venue avec lui.`,
  air: `
0|legendaire|Aldebrand|Le Bouclier du haut vent|Mur de tempête|m 0 tresses blond barbe plumes|Il s'adosse au vent, et c'est le vent qui fatigue.
1|rare|Carille|Sonneuse de cloches|Douze coups|f 2 carre brun bandeau|Sa masse est un battant de cloche. Midi sonne quand elle veut.
2|epique|Zéphora|Faucheuse de nuages|Ciel dégagé|f 4 queue blanc plumes|Le ciel était trop chargé, elle a commencé par là.
3|commun|Martinet|Chevalier des girouettes|Vent contraire|m 1 pics blond|Il change souvent d'avis, mais toujours avec panache.
4|rare|Élior|Attrapeur d'éclairs|Bocal ouvert|m 2 pics blanc lunettes|Il garde ses orages dans des bocaux. Il a oublié lequel est lequel.
5|epique|Sylvaire|Poète des courants|Vers libre|m 0 vagues vert plumes|Ses mots ne pèsent rien. Ils frappent fort quand même.
6|legendaire|Ivanelle|La Foudre à pied|Avant le tonnerre|f 1 pics blond masque|Quand on l'entend arriver, elle est déjà repartie.
7|mythique|Éolan|La Flèche sans retour|Horizon percé|m 0 long argent oreilles couronne|Il a tiré une flèche il y a sept ans. Elle vole encore, et il sait où.
8|rare|Briséa|Chanteuse d'altitude|Air pur|f 3 vagues roux plumes|En haut, il n'y a presque plus d'air. Elle a appris à le partager.
9|commun|Colombe|Messagère|Lettre recommandée|f 1 couettes brun capuche|Elle livre par tous les temps, et la brume n'est qu'un temps de plus.`,
  ombre: `
0|epique|Grimaud|Le Porte-tombe|Ci-gît|m 6 long noir capuche|Son bouclier est une dalle. Le nom est encore à graver.
1|commun|Osselin|Apprenti fossoyeur|Pelle à deux mains|m 6 meches noir|Il a peur du noir. Il a choisi ce métier pour se soigner.
2|rare|Velda|Moissonneuse de minuit|Minuit et une|f 6 carre violet|Elle ne travaille qu'une minute par jour. Elle suffit.
3|epique|Adhémar|Le Duelliste déchu|Révérence|m 0 queue noir balafre|Il a perdu un seul duel, contre son propre reflet.
4|legendaire|Ombeline|Fileuse de cauchemars|Berceuse à l'envers|f 6 vagues noir cornes|Elle tisse ce dont tu rêveras. Elle est navrée d'avance.
5|mythique|Sépharin|L'Auteur des ténèbres|Point final|m 6 long blanc cornes couronne|Il écrit la nuit, et la nuit fait ce qui est écrit.
6|rare|Mirabelle|Voleuse de reflets|Miroir vide|f 2 pics violet masque|Vérifie ton miroir. S'il est vide, elle est passée.
7|commun|Lothar|Braconnier de lune|Tir au jugé|m 4 crane noir capuche balafre|Il a touché la lune une fois. Elle a gardé la marque.
8|legendaire|Belladone|Jardinière des poisons|Bouquet final|f 5 long violet fleurs|Tout est dans la dose. Elle, elle est du bon côté de la dose.
9|rare|Ansgar|Le Veilleur aveugle|Lumière noire|m 5 long gris bandeau-yeux barbe|Il porte la lanterne pour les autres. Lui n'en a jamais eu besoin.`,
  lumiere: `
0|epique|Auréane|Le Mur de l'aube|Lever de rideau|f 2 tresses blond couronne|Elle jure que le matin est juste derrière elle, et qu'il attend son tour.
1|legendaire|Célestin|Gardien des reliques|Poids des saints|m 4 crane blanc barbe halo|Il porte les reliques de mille saints, et connaît leurs petits défauts.
2|mythique|Liorelle|Le Croissant d'aurore|Première lueur|f 0 long blond halo couronne|Sa lame a coupé la nuit en deux. L'autre moitié la cherche encore.
3|rare|Galéran|Chevalier du serment|Parole tenue|m 1 vagues brun|Il a promis tellement de choses qu'il n'a plus le temps de mourir.
4|commun|Miro|Faiseur d'arcs-en-ciel|Sept d'un coup|m 5 boucles roux lunettes|Il cherche une huitième couleur. Il en a presque deux.
5|legendaire|Théodora|Scribe des étoiles|Constellation nouvelle|f 4 chignon noir halo|Elle relie les étoiles entre elles. Parfois, elles bougent pour lui faire plaisir.
6|rare|Lysandre|Le Rayon furtif|Clin d'œil|m 2 queue blond|On ne se cache jamais aussi bien que dans la lumière.
7|epique|Vespérine|Archère du couchant|Dernier rayon|f 3 vagues roux oreilles|Elle tire à l'heure où les ombres sont longues, et vise les ombres.
8|commun|Blandine|Cueilleuse de rosée|Goutte à goutte|f 1 tresses blond fleurs|Il lui faut une matinée pour remplir une fiole. Et une seconde pour te la donner.
9|rare|Honorin|Allumeur de lanternes|Toute la rue|m 3 court gris barbe chapeau|Il en a rallumé quatre mille. Il se souvient surtout de la première.`,
};

/* ---------- Statistiques ---------- */
// Forme par classe : ce qui distingue deux classes de même rôle.
const SHAPE = {
  portecime:    [1.32, 0.80, 1.45, 0.68, 1.22, 0.53], ossuaire:     [1.30, 1.02, 1.22, 0.72, 1.16, 0.58],
  ferrelune:    [0.98, 1.38, 0.88, 0.62, 0.82, 1.02], rougeserment: [1.12, 1.42, 1.02, 0.58, 0.80, 0.80],
  tissebraise:  [0.86, 0.60, 0.78, 1.52, 1.00, 1.02], scribevoile:  [0.96, 0.60, 0.84, 1.38, 1.12, 0.98],
  passebrume:   [0.84, 1.20, 0.74, 0.92, 0.76, 1.54], corvarcher:   [0.78, 1.32, 0.68, 0.88, 0.76, 1.42],
  chanteracine: [1.02, 0.88, 0.96, 1.22, 1.04, 0.88], lanternier:   [1.00, 1.04, 1.04, 1.02, 0.98, 0.98],
};
const KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
const TOTAL = { commun: 300, rare: 365, epique: 440, legendaire: 545, mythique: 650 };
/** Stats de base, toujours les mêmes pour un personnage donné. */
export function baseOf(cls, rarity, seed) {
  const rng = seeded(seed), total = TOTAL[rarity] * (0.97 + rng() * 0.06);
  return Object.fromEntries(SHAPE[cls].map((w, i) => [KEYS[i], Math.round((total / 6) * w * (0.95 + rng() * 0.1))]));
}
export const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** « f 2 tresses argent cornes » → { sex, skin, hair, tint, marks } */
export const lookOf = (txt) => { const [sex, skin, hair, tint, ...marks] = txt.split(' '); return { sex, skin: Number(skin), hair, tint, marks }; };

/** Premier numéro : au-dessus des 493 anciens, pour ne jamais les confondre. */
const FIRST = 501;
export const CHARACTERS = TYPE_KEYS.flatMap((el, e) => LIST[el].trim().split('\n').map((line) => {
  const [c, rarity, name, title, ult, look, lore] = line.split('|'), id = FIRST + e * 10 + Number(c), cls = K[c];
  return { id, key: slug(name), name, title, ult, lore, cls, rarity, types: [el], base: baseOf(cls, rarity, id), look: lookOf(look), art: `personnages/${slug(name)}` };
}));
if (CHARACTERS.some((c) => !CLASSES[c.cls] || !RARITIES.includes(c.rarity))) throw new Error('personnage mal écrit');

const index = new Map(CHARACTERS.map((c) => [c.id, c]));
export const all = () => CHARACTERS;
export const byId = (id) => index.get(Number(id)) || null;
/** Personnages d'une rareté et, en option, de certains éléments. */
export function pool(rarity, types = null) {
  const list = CHARACTERS.filter((c) => c.rarity === rarity);
  const sub = types ? list.filter((c) => types.includes(c.types[0])) : list;
  return sub.length ? sub : list;
}
