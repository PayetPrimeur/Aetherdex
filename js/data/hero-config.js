// Le héros : récit d'arrivée, classes de départ et bonus d'équipe.
// Le héros ne combat pas. Sa classe donne UN bonus à ses créatures ; `node tests/heros.mjs` vérifie que les cinq se valent.
import { isFront } from '../core/formulas.js';

export const NAME_MIN = 2, NAME_MAX = 16;

// who : à qui va le bonus (physique, magie, avant ou tous). atk, def, hp, spd sont des hausses : 0.1 = +10 %.
// bloom : à chaque ultime de l'équipe, chacun récupère cette part de ses PV.
// from : palier où la classe s'éveille. Il correspond à l'ouverture d'une contrée (world-config.js).
export const START_CLASS = 'rougeserment';
export const HEROES = {
  rougeserment: { job: 'Guerrier',   from: 1,  who: 'physique', atk: 0.1, memory: 'La flamme te prête le serment du premier Appelé. Il n\'a jamais reculé d\'un pas.' },
  portecime:    { job: 'Défenseur',  from: 6,  who: 'avant', hp: 0.15, def: 0.15, memory: 'Les souches se souviennent d\'une femme qui a tenu seule la lisière, tout un hiver.' },
  tissebraise:  { job: 'Mage',       from: 11, who: 'magie', atk: 0.14, memory: 'Au fond du gué, une braise brûle encore sous l\'eau. Quelqu\'un l\'y avait cachée pour toi.' },
  passebrume:   { job: 'Éclaireur',  from: 21, who: 'tous', spd: 0.07, memory: 'Entre les cairns, des pas dans la brume. Ils te précèdent, et ils connaissent le chemin.' },
  chanteracine: { job: 'Guérisseur', from: 36, who: 'tous', bloom: 0.07, memory: 'Dans les vergers de cendre, une seule racine est restée verte. Elle fredonne quand tu approches.' },
};
export const unlocked = (cls, best) => Object.hasOwn(HEROES, cls) && best >= HEROES[cls].from;

const LABEL = { hp: 'PV', def: 'défense', atk: 'attaque', spd: 'vitesse' };
const WHO = { physique: 'Créatures physiques', magie: 'Créatures magiques', avant: 'Ligne avant', tous: 'Toute l\'équipe' };
/** Une créature est magique si son attaque spéciale dépasse son attaque. */
export const isMagic = (sp) => sp.base.spa > sp.base.atk;
const reaches = (who, u) => who === 'tous' || (who === 'avant' ? isFront(u.slot) : isMagic(u.sp) === (who === 'magie'));
/** Phrase affichée, toujours tirée des chiffres réels. */
export function bonusText(cls) {
  const h = HEROES[cls], up = Object.keys(LABEL).filter((k) => h[k]);
  if (h.bloom) return `À chaque ultime, toute l'équipe récupère ${Math.round(h.bloom * 100)} % de ses PV`;
  return `${WHO[h.who]} : +${Math.round(h[up[0]] * 100)} % ${h.who === 'magie' ? 'puissance magique' : up.map((k) => LABEL[k]).join(' et ')}`;
}
/** Applique le bonus de classe à une créature prête au combat. */
export function withHero(unit, cls) {
  const h = Object.hasOwn(HEROES, cls || '') ? HEROES[cls] : null;
  if (!h || !reaches(h.who, unit)) return unit;
  const out = { ...unit, bloom: h.bloom || 0 };
  for (const k of Object.keys(LABEL)) if (h[k]) out[k] *= 1 + h[k];
  return out;
}

/** Nom saisi : lettres, chiffres, espaces, tirets et apostrophes. Renvoie '' s'il est trop court. */
export function cleanName(v) {
  const s = [...String(v ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} '’-]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').trim();
  return [...s].length >= NAME_MIN ? s : '';
}

// Récit d'arrivée. light : taille de la lumière à l'écran, de 0 à 1.
export const PROLOGUE = [
  { light: 0.08, title: 'Panne de courant', text: 'Ta rue est noire d\'un bout à l\'autre. Il reste une lumière, tout au fond, que tu n\'avais jamais remarquée.' },
  { light: 0.25, title: 'Tu marches vers elle', text: 'Le goudron devient de l\'herbe. L\'air sent la pluie et la cendre. Quand tu te retournes, il n\'y a plus de rue.' },
  { light: 0.5, title: 'Le dernier Veilleur', text: 'Un vieil homme tient debout contre une lanterne immense. « J\'ai appelé aussi loin que j\'ai pu. D\'autres viendront peut-être. Toi, tu es là. »' },
  { light: 0.75, title: 'Le Mangeur d\'aubes', text: '« La brume a pris ce pays. Celui qui l\'a répandue dort au bout du continent. Rallume les contrées, une par une, jusqu\'à lui. »' },
  { light: 1, title: 'La flamme', text: 'Sa main s\'ouvre, et il n\'y a plus personne. La flamme, elle, brûle encore. Elle attend ton nom.' },
];
