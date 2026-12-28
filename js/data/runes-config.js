// Runes : 3 par personnage. Une rune donne un EFFET de combat, jamais une statistique : la force vient de l'équipement.
export const RUNE_SLOTS = 3;
export const RUNE_CAP = 200;
export const MAX_RUNE_LEVEL = 10;

// lo, hi : valeur de l'effet pour une force de 0 puis de 1. {v} est remplacé dans le texte.
export const FX = {
  rempart:  { label: 'Rempart',        lo: 0.1, hi: 0.5,  text: 'Commence le combat avec un bouclier de {v} de ses PV' },
  etincelle:{ label: 'Étincelle',      lo: 10,   hi: 55,   raw: true, text: 'Commence avec {v} d\'énergie en plus' },
  moisson:  { label: 'Moisson',        lo: 0.12, hi: 0.6, text: 'Quand elle abat un ennemi, récupère {v} de ses PV' },
  epines:   { label: 'Épines',         lo: 0.08, hi: 0.4,  text: 'Renvoie {v} des dégâts reçus' },
  sangsue:  { label: 'Sangsue',        lo: 0.08, hi: 0.4, text: 'Récupère {v} des dégâts qu\'elle inflige' },
  acharne:  { label: 'Acharnement',    lo: 0.15, hi: 0.8,  text: 'Inflige {v} de dégâts en plus aux cibles sous 40 % de PV' },
  premier:  { label: 'Premier geste',  lo: 0.25, hi: 1.3,  text: 'Sa première action inflige {v} de dégâts en plus' },
  souffle:  { label: 'Second souffle', lo: 0.12, hi: 0.55, text: 'Une fois par combat, sous 30 % de PV, récupère {v} de ses PV' },
  veille:   { label: 'Veille',         lo: 6,    hi: 30,   raw: true, text: 'Son ultime donne {v} d\'énergie à ses alliés' },
  traque:   { label: 'Traque',         lo: 0.12, hi: 0.6, text: 'Inflige {v} de dégâts en plus à la ligne arrière' },
  ecorce:   { label: 'Écorce',         lo: 0.25, hi: 1, text: '{v} de chances d\'ignorer une altération' },
  lanterne: { label: 'Garde',          lo: 0.03, hi: 0.18, text: 'Tant qu\'elle est debout, la ligne avant subit {v} de dégâts en moins' },
};
export const FX_KEYS = Object.keys(FX);
export const fxValue = (k, force) => FX[k].lo + (FX[k].hi - FX[k].lo) * Math.min(1, Math.max(0, force));
export const fxText = (k, force) => FX[k].text.replace('{v}', FX[k].raw ? Math.round(fxValue(k, force)) : `${(fxValue(k, force) * 100).toFixed(fxValue(k, force) < 0.1 ? 1 : 0).replace('.', ',')} %`);

/** Effets conseillés par rôle, du plus utile au moins utile. */
export const FX_FOR = {
  gardien: ['lanterne', 'rempart', 'souffle', 'epines', 'ecorce', 'etincelle'], lame: ['sangsue', 'acharne', 'souffle', 'moisson', 'premier', 'rempart'],
  arcaniste: ['etincelle', 'acharne', 'premier', 'veille', 'sangsue', 'traque'], traqueur: ['traque', 'acharne', 'premier', 'etincelle', 'moisson', 'sangsue'],
  soutien: ['veille', 'etincelle', 'ecorce', 'souffle', 'rempart', 'lanterne'],
};
const BASE = { commun: 0, rare: 0.12, epique: 0.24, legendaire: 0.38, mythique: 0.5 };
/** Force de 0 à 1 : la rareté fixe le départ, le niveau fait la moitié du chemin. */
export const runeForce = (r) => BASE[r.rarity] + 0.5 * r.lvl / MAX_RUNE_LEVEL;
const COST = { commun: 1, rare: 1.4, epique: 2, legendaire: 3, mythique: 4.5 };
export const upgradeCost = (r) => Math.round(25 * 1.5 ** r.lvl * COST[r.rarity]);
export const recycleValue = (r) => Math.round(12 * COST[r.rarity] + r.spent * 0.6);

/** Anciennes runes de statistiques (avant la version 5) : chaque famille devient l'effet le plus proche. */
export const FROM_SET = { attaque: 'acharne', rage: 'premier', rapidite: 'etincelle', energie: 'veille', precision: 'moisson', vie: 'rempart' };
