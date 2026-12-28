// Objets : Veines, armes, parures, reliques et panoplies. Système propre à AetherDex.
//
// Un objet = un modèle (ci-dessous) × un palier (1 à 6) × des jets (0 à 1 par stat).
// Les modèles sont écrits en POIDS : 10 points environ, un malus rend des points ailleurs.
// Tous les chiffres viennent de UNIT et TIER : équilibrer ne demande pas de retoucher 60 objets.

/** Les 18 types se répartissent en 5 Veines. weak = Veine qui lui fait plus mal. */
export const VEINS = {
  sang:   { label: 'Sang',   color: '#d8685f', weak: 'ombre',  types: ['normal', 'combat', 'acier', 'roche'] },
  braise: { label: 'Braise', color: '#ee9350', weak: 'maree',  types: ['feu', 'electrique', 'dragon'] },
  maree:  { label: 'Marée',  color: '#5fa9e6', weak: 'seve',   types: ['eau', 'glace', 'vol'] },
  seve:   { label: 'Sève',   color: '#7cc26a', weak: 'braise', types: ['plante', 'insecte', 'sol', 'fee'] },
  ombre:  { label: 'Ombre',  color: '#a488dc', weak: 'sang',   types: ['tenebres', 'spectre', 'poison', 'psy'] },
};
export const VEIN_KEYS = Object.keys(VEINS);
const BY_TYPE = Object.fromEntries(VEIN_KEYS.flatMap((v) => VEINS[v].types.map((t) => [t, v])));
export const veinOf = (type) => BY_TYPE[type];
/** Résistances naturelles d'un ennemi : +20 % à sa Veine, -20 % à sa faiblesse. */
export const naturalRes = (vein) => ({ [vein]: 20, [VEINS[vein].weak]: -20 });
/** Une arme d'une autre Veine détourne cette part des coups. */
export const WEAPON_SHARE = 0.4;
export const RES_CAP = 60;

// Valeur d'UN point de poids, au palier 6, pour un jet parfait.
export const UNIT = {
  ...Object.fromEntries(VEIN_KEYS.map((v) => [v, 4.5])),
  ...Object.fromEntries(VEIN_KEYS.map((v) => ['r' + v, 3.5])),
  dmg: 3.2, vit: 4.6, def: 3.6, spd: 1.5, crit: 0.012, heal: 0.03, loot: 0.012,
};
export const STAT_NAME = {
  ...Object.fromEntries(VEIN_KEYS.map((v) => [v, `Puissance ${VEINS[v].label}`])),
  ...Object.fromEntries(VEIN_KEYS.map((v) => ['r' + v, `Résistance ${VEINS[v].label}`])),
  dmg: 'Dégâts', vit: 'Vitalité', def: 'Armure', spd: 'Vitesse', crit: 'Critique', heal: 'Soins', loot: 'Butin',
};
const PCT = new Set(['crit', 'heal', 'loot']);
export function statText(k, v) {
  const s = v < 0 ? '-' : '+', a = Math.abs(v);
  return PCT.has(k) ? `${s}${(a * 100).toFixed(1).replace('.', ',')} %` : `${s}${Math.round(a)}${k[0] === 'r' ? ' %' : ''}`;
}
export const TIER = [0, 0.25, 0.4, 0.55, 0.7, 0.85, 1];
export const REQ_LEVEL = [0, 1, 8, 16, 24, 34, 44];
export const GEAR_CAP = 200;
export const SLOTS = [{ key: 'arme', label: 'Arme' }, { key: 'parure', label: 'Parure' }, { key: 'relique', label: 'Relique' }];

// Familles d'armes : chacune change l'attaque de base. who = qui peut la porter.
// n = force de l'effet, lue par battle.js : c'est ici qu'on équilibre les armes (node tests/armes.mjs).
const P = (x) => `${Math.round(x * 100)} %`;
const fam = (label, n, fx, beast = false) => ({ label, n, fx: fx(n), beast });
export const FAMILIES = {
  pavois:    fam('Pavois', 0.25, (n) => `Chaque attaque donne un bouclier de ${P(n)} des PV`),
  masse:     fam('Masse', 0.6, (n) => `${P(n)} de chance de briser l'armure`),
  croissant: fam('Croissant', 0.95, (n) => `Touche aussi un voisin, à ${P(n)}`),
  espadon:   fam('Espadon', 0.6, (n) => `Attaque de base +${P(n)}`),
  orbe:      fam('Orbe', 14, (n) => `+${n} énergie par attaque`),
  livre:     fam('Grimoire', 0.35, (n) => `Attaque de base +${P(n)}, et tous les coups ignorent la moitié des résistances`),
  dagues:    fam('Dagues', 0.7, (n) => `${P(n)} de chance de frapper une deuxième fois`),
  arc:       fam('Arc', 1, (n) => `Attaque +${P(n)} contre la ligne arrière`),
  baton:     fam('Bâton', 0.55, (n) => `Soigne l'allié le plus blessé de ${P(n)} des dégâts`),
  lanterne:  fam('Lanterne', 12, (n) => `+${n} énergie à l'allié qui en a le moins`),
  griffes:   fam('Griffes', 0.7, (n) => `${P(n)} de chance d'empoisonner`, true),
  crocs:     fam('Crocs', 1.1, (n) => `Rend ${P(n)} des dégâts en PV`, true),
};
/** Bonus quand un humanoïde porte l'arme de sa classe. */
export const MASTERY = { points: 12, label: 'Arme de prédilection' };

// Panoplies : Veine, arme, trois pièces, bonus à 2 puis 3 pièces (en poids, au palier le plus bas porté).
const SETS_RAW = {
  belvedere: ['Belvédère',        'sang',   ['Pan de falaise', 'pavois', 'vit4 def4 rsang2 rombre2 spd-2'], ['Col du guetteur', 'vit4 def3 rbraise2 loot1'], ['Pierre qui regarde', 'vit3 def3 rmaree2 rseve2'], 'vit4', 'def6 vit4'],
  veillee:   ['Veillée froide',   'ombre',  ['Fémur du doyen', 'masse', 'ombre4 dmg3 vit3'], ['Linceul brodé', 'ombre3 vit3 rsang3 spd1'], ['Dent du dernier roi', 'ombre3 dmg3 def3 crit1'], 'ombre3', 'dmg4 vit4'],
  sanslune:  ['Nuit sans lune',   'ombre',  ['Quartier perdu', 'croissant', 'ombre5 dmg3 crit2'], ['Écharpe d\'encre', 'ombre3 spd3 crit3 vit1'], ['Astre éteint', 'ombre5 dmg4 vit-2 crit3'], 'crit3', 'ombre6 spd2'],
  parjure:   ['Le Parjure',       'sang',   ['Serment brisé', 'espadon', 'sang5 dmg6 spd-2 vit1'], ['Gantelet repenti', 'sang4 dmg3 def2 vit1'], ['Sceau fendu', 'sang4 dmg5 rombre-2 crit3'], 'dmg4', 'sang6 crit2'],
  cendrier:  ['Cendrier des rois','braise', ['Cœur de cheminée', 'orbe', 'braise6 dmg2 crit2'], ['Manteau de suie', 'braise4 vit3 rmaree3'], ['Dernière bûche', 'braise5 spd2 dmg3'], 'braise4', 'dmg4 spd2'],
  marges:    ['Notes en marge',   'maree',  ['Registre noyé', 'livre', 'maree5 dmg3 spd2'], ['Lunettes de sel', 'maree4 crit3 rseve3'], ['Encre des abysses', 'maree6 vit-2 dmg4 crit2'], 'maree4', 'crit3 maree4'],
  brumaire:  ['Brumaire',         'maree',  ['Paire de givre', 'dagues', 'maree4 spd3 crit3'], ['Semelles muettes', 'spd5 maree3 vit2'], ['Souffle en bouteille', 'maree4 spd2 crit4'], 'spd3', 'maree4 crit3'],
  volee:     ['Longue volée',     'braise', ['Arc des orages', 'arc', 'braise4 dmg3 crit3'], ['Carquois sans fond', 'braise3 spd3 dmg3 loot1'], ['Plume fulminée', 'braise4 crit4 spd2'], 'dmg4', 'braise5 crit3'],
  sousbois:  ['Sous-bois',        'seve',   ['Branche marraine', 'baton', 'seve3 heal4 vit3'], ['Couronne de mousse', 'heal4 vit3 rbraise3'], ['Graine têtue', 'seve3 heal3 def2 vit2'], 'heal3', 'vit4 heal4'],
  passeur:   ['Le Passeur',       'ombre',  ['Lampe du gué', 'lanterne', 'ombre3 heal3 spd4'], ['Capote du passeur', 'vit4 spd2 rombre2 rsang2'], ['Obole trouée', 'heal3 spd3 loot4'], 'spd2', 'heal4 spd3'],
  meute:     ['La Meute',         'seve',   ['Griffes de ronce', 'griffes', 'seve4 dmg3 spd3'], ['Collier d\'épines', 'seve3 vit3 dmg2 def2'], ['Mue de l\'aïeul', 'seve4 def3 rbraise3'], 'seve3', 'dmg4 spd3'],
  festin:    ['Festin rouge',     'sang',   ['Mâchoire de fer', 'crocs', 'sang4 dmg4 vit2'], ['Harnais mordu', 'vit5 sang3 def2'], ['Os de moelle', 'sang4 vit4 crit2'], 'vit4', 'sang5 dmg4'],
};
// Pièces hors panoplie : plus fortes seules, sans bonus de groupe.
const SINGLES = [
  ['Porte de cave', 'pavois', 'maree', 'def6 vit5 rbraise3 rmaree3 spd-4'], ['Cloche fêlée', 'masse', 'sang', 'sang5 dmg4 spd2 def1'],
  ['Virgule', 'croissant', 'braise', 'braise6 crit4 dmg2'], ['Longue rancune', 'espadon', 'braise', 'braise6 dmg7 rmaree-3 spd-1'],
  ['Œil de vase', 'orbe', 'seve', 'seve6 spd3 dmg3'], ['Traité des ronces', 'livre', 'ombre', 'ombre7 crit3 dmg2'],
  ['Deux mensonges', 'dagues', 'ombre', 'ombre5 crit5 spd4 vit-2'], ['Branche courbée', 'arc', 'seve', 'seve6 dmg4 crit2'],
  ['Canne du puits', 'baton', 'maree', 'maree3 heal6 spd3'], ['Phare de poche', 'lanterne', 'braise', 'braise4 heal4 spd4'],
  ['Serres du grain', 'griffes', 'maree', 'maree6 spd4 dmg2'], ['Crocs de braise', 'crocs', 'braise', 'braise6 dmg5 def-2 vit3'],
  ['Broche du colporteur', 'parure', 'sang', 'loot7 sang3 vit2'], ['Ceinture trop large', 'parure', 'braise', 'vit8 braise3 spd-2 def3'],
  ['Capuche de pluie', 'parure', 'maree', 'maree5 rbraise3 rmaree3 spd1'], ['Tablier d\'écorce', 'parure', 'seve', 'def5 seve4 rsang3'],
  ['Gants de velours noir', 'parure', 'ombre', 'ombre5 crit5 spd2'], ['Bottes à l\'envers', 'parure', 'maree', 'spd9 maree3 def-2'],
  ['Clou de la première maison', 'relique', 'sang', 'sang6 dmg4 def2'], ['Allumette éternelle', 'relique', 'braise', 'braise8 crit4 vit-2'],
  ['Coquille bavarde', 'relique', 'maree', 'maree5 heal4 vit3'], ['Noyau d\'or', 'relique', 'seve', 'seve4 loot6 vit2'],
  ['Miroir sans tain', 'relique', 'ombre', 'rsang3 rbraise3 rmaree3 rseve3 rombre3 vit-3'], ['Sablier retourné', 'relique', 'seve', 'spd6 seve4 heal2'],
];

const parse = (txt) => txt.split(' ').map((p) => { const m = p.match(/^([a-z]+?)(-?\d+)$/); return [m[1], Number(m[2])]; });
export const GEAR = {};
export const GEAR_SETS = {};
for (const [id, [label, vein, arme, parure, relique, two, three]] of Object.entries(SETS_RAW)) {
  GEAR_SETS[id] = { label, vein, two: parse(two), three: parse(three) };
  GEAR[id + 'A'] = { name: arme[0], slot: 0, fam: arme[1], vein, set: id, stats: parse(arme[2]) };
  GEAR[id + 'P'] = { name: parure[0], slot: 1, fam: null, vein, set: id, stats: parse(parure[1]) };
  GEAR[id + 'R'] = { name: relique[0], slot: 2, fam: null, vein, set: id, stats: parse(relique[1]) };
}
SINGLES.forEach(([name, kind, vein, stats], i) => {
  const slot = kind === 'parure' ? 1 : kind === 'relique' ? 2 : 0;
  GEAR['x' + i] = { name, slot, fam: slot ? null : kind, vein, set: null, stats: parse(stats) };
});

/** Valeur d'une stat : un jet nul vaut la moitié, un jet parfait vaut tout. Pour un malus, un bon jet l'allège. */
export const gearValue = (k, w, tier, roll) => w * UNIT[k] * TIER[tier] * (w > 0 ? 0.5 + 0.5 * roll : 1 - 0.5 * roll);
export const setValue = (k, w, tier) => w * UNIT[k] * TIER[tier];

const QUALITY = [[0.95, 'Parfait', 'mythique'], [0.75, 'Superbe', 'legendaire'], [0.55, 'Beau', 'epique'], [0.35, 'Correct', 'rare'], [-1, 'Terne', 'commun']];
export const qualityOf = (item) => { const r = item.rolls, q = r.reduce((a, b) => a + b, 0) / r.length; const [, label, rar] = QUALITY.find(([min]) => q >= min); return { q, label, rar }; };

// Accordage : viser une stat précise, au risque d'en abîmer une autre.
export const TUNE = { chance: 0.65, gain: 0.08, loss: 0.04 };
export const tuneCost = (item) => Math.round(3 * item.tier * 1.07 ** item.tune);
export const gearRecycle = (item) => item.tier * 2 + Math.floor(item.spent * 0.5);
export const gearTiers = (floor) => [Math.max(1, Math.floor(floor / 2)), Math.min(6, 1 + Math.ceil(floor / 2))];
