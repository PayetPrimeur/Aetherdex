// Le héros : récit d'arrivée, classes de départ et bonus d'équipe.
// Le héros ne combat pas. Sa classe donne UN bonus à ses créatures ; `node tests/heros.mjs` vérifie que les cinq se valent.
import { isFront } from '../core/formulas.js';
import { CHAPTERS } from './story-config.js';

export const NAME_MIN = 2, NAME_MAX = 16;

// who : à qui va le bonus (physique, magie, avant ou tous). atk, def, hp, spd sont des hausses : 0.1 = +10 %.
// bloom : à chaque ultime de l'équipe, chacun récupère cette part de ses PV.
// chapter : chapitre de la classe, 0 = dès le départ. Les chapitres à venir restent cachés dans le jeu.
// quest : quête qui l'éveille, au milieu du chapitre, pour en profiter avant le gardien.
// talents : aux niveaux de TALENT_AT, un choix parmi deux, modifiable à tout moment. Même format que le bonus ; crit s'ajoute en points.
export const START_CLASS = 'rougeserment';
export const HEROES = {
  rougeserment: { job: 'Guerrier',   chapter: 0, who: 'physique', atk: 0.1, memory: 'La flamme te prête le serment du premier Appelé. Il n\'a jamais reculé d\'un pas.', talents: [
    [{ name: 'Élan', who: 'tous', spd: 0.03 }, { name: 'Main sûre', who: 'physique', crit: 0.06 }],
    [{ name: 'Premier rang', who: 'avant', atk: 0.12 }, { name: 'Serment tenu', who: 'avant', hp: 0.12 }]] },
  portecime:    { job: 'Défenseur',  chapter: 1, quest: 'pierres', who: 'avant', hp: 0.15, def: 0.15, memory: 'Sous le plus vieux cairn, un pavois intact. Celle qui le portait a tenu seule, tout un hiver. Il est à toi.', talents: [
    [{ name: 'Mur épais', who: 'avant', def: 0.12 }, { name: 'Abri', who: 'arriere', hp: 0.08 }],
    [{ name: 'Sève du pavois', who: 'tous', bloom: 0.04 }, { name: 'Contrecoup', who: 'avant', atk: 0.12 }]] },
  tissebraise:  { job: 'Mage',       chapter: 2, who: 'magie', atk: 0.14, memory: 'Au fond du gué, une braise brûle encore sous l\'eau. Quelqu\'un l\'y avait cachée pour toi.' },
  passebrume:   { job: 'Éclaireur',  chapter: 3, who: 'tous', spd: 0.07, memory: 'Entre les cairns, des pas dans la brume. Ils te précèdent, et ils connaissent le chemin.' },
  chanteracine: { job: 'Guérisseur', chapter: 4, who: 'tous', bloom: 0.07, memory: 'Dans les vergers de cendre, une seule racine est restée verte. Elle fredonne quand tu approches.' },
};
export const unlocked = (cls, done) => Object.hasOwn(HEROES, cls) && (!HEROES[cls].chapter || done.includes(HEROES[cls].quest));
/** Classes montrées au joueur : celles des chapitres sortis. */
export const released = () => Object.keys(HEROES).filter((k) => HEROES[k].chapter <= CHAPTERS.length);

/* ---------- Niveaux de classe ---------- */
export const TALENT_AT = [5, 10];
export const LEVEL_GAIN = 0.05;                              // le bonus grandit de 5 % de sa valeur par niveau
export const CLASS_XP = { win: 10, boss: 25, guardian: 100 };
export const CATCH_UP = 2;                                   // une classe en retard sur la meilleure apprend deux fois plus vite
/** Niveau maximum : chaque gardien vaincu le relève. */
export const classCap = (bosses) => 10 + 5 * bosses.length;
export const classNeed = (lvl) => 20 + 15 * (lvl - 1);
/** Niveau et avancement pour une expérience totale. */
export function classLevel(xp, cap) {
  let lvl = 1, left = xp;
  while (lvl < cap && left >= classNeed(lvl)) left -= classNeed(lvl++);
  return { lvl, max: lvl >= cap, ratio: lvl >= cap ? 1 : left / classNeed(lvl) };
}
export const xpFor = (lvl) => { let n = 0; for (let l = 1; l < lvl; l++) n += classNeed(l); return n; };

const LABEL = { hp: 'PV', def: 'défense', atk: 'attaque', spd: 'vitesse' };
const WHO = { physique: 'Créatures physiques', magie: 'Créatures magiques', avant: 'Ligne avant', arriere: 'Ligne arrière', tous: 'Toute l\'équipe' };
/** Une créature est magique si son attaque spéciale dépasse son attaque. */
export const isMagic = (sp) => sp.base.spa > sp.base.atk;
const reaches = (who, u) => ({ tous: () => true, avant: () => isFront(u.slot), arriere: () => !isFront(u.slot), magie: () => isMagic(u.sp), physique: () => !isMagic(u.sp) })[who]();
const pct = (v) => (Math.round(v * 1000) / 10).toString().replace('.', ',') + ' %';
/** Phrase affichée, toujours tirée des chiffres réels. */
export function effectText(e, k = 1) {
  if (e.bloom) return `À chaque ultime, toute l'équipe récupère ${pct(e.bloom * k)} de ses PV`;
  if (e.energy) return `${WHO[e.who]} : commence avec ${e.energy} d'énergie en plus`;
  if (e.crit) return `${WHO[e.who]} : +${pct(e.crit)} de chances de critique`;
  const up = Object.keys(LABEL).filter((s) => e[s]);
  return `${WHO[e.who]} : +${pct(e[up[0]] * k)} ${e.who === 'magie' ? 'puissance magique' : up.map((s) => LABEL[s]).join(' et ')}`;
}
const growth = (lvl) => 1 + LEVEL_GAIN * (lvl - 1);
export const bonusText = (cls, lvl = 1) => effectText(HEROES[cls], growth(lvl));
/** Applique le bonus de classe et les talents choisis à une créature prête au combat. */
export function withHero(unit, cls, lvl = 1, picks = []) {
  const h = Object.hasOwn(HEROES, cls || '') ? HEROES[cls] : null;
  if (!h) return unit;
  return applyEffects(applyEffects(unit, [h], growth(lvl)), TALENT_AT.map((at, i) => (lvl >= at ? h.talents?.[i]?.[picks[i]] : null)));
}
/** Applique une liste d'effets {who, atk, def, hp, spd, crit, bloom} : classe, talents, bénédictions d'expédition. */
export function applyEffects(unit, list, k = 1) {
  const out = { ...unit, bloom: unit.bloom || 0 };
  for (const e of list) {
    if (!e || !reaches(e.who, unit)) continue;
    for (const s of Object.keys(LABEL)) if (e[s]) out[s] *= 1 + e[s] * k;
    if (e.crit) out.crit = Math.min(1, out.crit + e.crit);
    if (e.bloom) out.bloom += e.bloom * k;
  }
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
  { light: 0.75, title: 'Le Mangeur d\'aubes', text: '« Neuf gardiens soufflent la brume, un par biome. Le nôtre dort au bout de celle-ci. Rallume les zones, une par une, jusqu\'à lui. »' },
  { light: 1, title: 'La flamme', text: 'Sa main s\'ouvre, et il n\'y a plus personne. La flamme, elle, brûle encore. Elle attend ton nom.' },
];
