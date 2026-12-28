// Parties d'avant la version 6 : 493 créatures à 18 types. Elles deviennent des personnages de même rareté (voir convert() dans core/state.js).
import { RARITIES } from './types.js';
import { all } from './characters.js';

// Une lettre par ancien numéro, de 1 à 493 : rareté, puis élément le plus proche.
const RAR =
  '01212301212300121230101212201001123120101012012012301012012010121201011201201212301010101212123012233011212301201211210120133' +
  '33344012331212012001201011232330101010100101212312012012012123010123230121230101120012010110120111201012012230123333334412010' +
  '10101012012123020112301201201201201222301201120010101220121231201210120101123001010120101201201201211230121201010001333334401' +
  '2010123012000120120101201230100120101012012012010120123120010122301012012012101230120012010120120012312301212303333344';
const EL =
  'ffftttoooaaataaaooofftttlllffoeeaaatteettffftttoaaattaaaooofftttllllffooeeeaaattteettfftttooaaatttaaaoofftttllllllfooeatteetf' +
  'toatattoooaattaaaofffttlllllfffooeeaattettffftttooaaatttaaaoooffttllllfffoooeeaattetttffttoaaattaoofftttlllllffooeatetfttteet' +
  'tffttoooaaatttaofftttllllllfffoooeeeatteeettfftoattaaaofttlllllfffoeeeaatteeetffttoooaatttaaaoooffftllllllffoeaatettftoataooo' +
  'oaattaaoooftllllffooeaateeettftttooaatttaaaooofftttllllffoeeaaatteetttffftttoatttaaaofffttllllllfoeeeaaattteeetftoatao';
const NAME = { t: 'terre', a: 'air', f: 'feu', e: 'eau', o: 'ombre', l: 'lumiere' };
export const LEGACY = RAR.length;
export const legacyRarity = (id) => RARITIES[RAR[id - 1]] || null;
/** Anciens types et anciennes veines vers les six éléments : essences, poinçons, lignes d'équipement. */
export const OLD_TYPE = { feu: 'feu', combat: 'feu', dragon: 'feu', eau: 'eau', glace: 'eau', plante: 'terre', sol: 'terre', roche: 'terre', insecte: 'terre', acier: 'terre', vol: 'air', electrique: 'air', normal: 'air', spectre: 'ombre', tenebres: 'ombre', poison: 'ombre', psy: 'lumiere', fee: 'lumiere' };
const VEIN = { sang: 'air', braise: 'feu', maree: 'eau', seve: 'terre', ombre: 'ombre' };
export const oldStat = (k) => String(k).replace(/^([pr])_([a-z]+)$/, (m, a, v) => (Object.hasOwn(VEIN, v) ? `${a}_${VEIN[v]}` : m));
/** Personnage qui remplace une ancienne créature. taken : ceux déjà attribués, pour garder autant de personnages que possible. */
export function heir(id, taken) {
  const rar = legacyRarity(id), el = NAME[EL[id - 1]], same = all().filter((c) => c.rarity === rar), free = same.filter((c) => !taken.has(c.id));
  const pick = (l) => l[id % l.length], close = free.filter((c) => c.types[0] === el);
  return pick(close.length ? close : free.length ? free : same).id;
}
