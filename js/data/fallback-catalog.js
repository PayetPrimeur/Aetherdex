// Catalogue local procédural : 493 Aethermons originaux, toujours identiques (graine fixe).
// Aucune donnée externe : noms, stats et silhouettes sont générés à partir de règles.
import { TYPE_KEYS, RARITIES } from './types.js';
import { seeded, pick, weighted } from '../core/rng.js';

export const REGIONS = [
  { id: 1, name: 'Rives d\'Ambre',    size: 130 },
  { id: 2, name: 'Canopée Basse',     size: 115 },
  { id: 3, name: 'Hauts-Givres',      size: 128 },
  { id: 4, name: 'Plaines Voltées',   size: 120 },
]; // total : 493

// Racines par type ; combinées à une liaison et à un suffixe de stade.
const ROOTS = {
  normal: 'Bram Fouj Molb Trev Cagn Dorl Pelv', feu: 'Tis Brulv Cendr Fourn Escarb Ignol Fumb',
  eau: 'Ondr Marv Clap Ecum Lagun Rivl Embr', plante: 'Ramul Sylv Mouss Feuj Lian Bosq Verdr',
  electrique: 'Voltr Etinc Ampr Dyn Fulm Crepl Galv', glace: 'Givr Frim Névr Glaç Neij Banq Froidl',
  combat: 'Cogn Bagar Poinj Lutr Rixl Torg Heurt', poison: 'Vénr Toxl Fiel Acrel Purg Ciguv Morv',
  sol: 'Argil Tunl Limr Dunv Glaisl Terj Sablr', vol: 'Plumr Alizr Zéphl Rémij Nuagr Essorl Planv',
  psy: 'Songl Oracl Mentr Eidr Lucidr Onirv Psal', insecte: 'Élytr Chitr Mandl Larvr Bourdj Antenl Soiv',
  roche: 'Granl Silv Caillr Basalv Schistr Rochl Gresv', spectre: 'Lémur Ombrl Hantv Suairl Brumv Feufl Spirl',
  dragon: 'Drakl Wyvr Écaillv Serpr Tarasv Guivrl Ryvr', tenebres: 'Nocl Sombrv Rusar Ténébl Corvr Fourbl Goulv',
  acier: 'Ferl Rivetr Forjv Enclul Chromv Boulonr Lamr', fee: 'Féerl Lutinv Charmr Rosél Clochv Pétalr Mirlv',
};
const LINKS = ['a', 'o', 'i', 'u'];
const ENDS = [
  ['bin', 'lou', 'net', 'pic', 'tille', 'mi', 'quin'],
  ['dard', 'nore', 'zane', 'gorn', 'velle', 'masque', 'lier'],
  ['raxe', 'thorn', 'nyx', 'gloire', 'dûr', 'mandre', 'zarque'],
];
const TITLES = ['vael', 'thyr', 'zeph', 'maar', 'oriel', 'kaïr', 'soléan', 'drôm'];

// Répartition des stats selon le profil de la lignée.
const PROFILES = {
  brute:     { hp: 1.05, atk: 1.40, def: 0.95, spa: 0.60, spd: 0.80, spe: 0.90 },
  mage:      { hp: 0.90, atk: 0.60, def: 0.80, spa: 1.45, spd: 1.05, spe: 1.00 },
  eclair:    { hp: 0.80, atk: 1.15, def: 0.70, spa: 1.00, spd: 0.75, spe: 1.50 },
  muraille:  { hp: 1.30, atk: 0.90, def: 1.35, spa: 0.70, spd: 1.20, spe: 0.55 },
  polyvalent:{ hp: 1.00, atk: 1.05, def: 1.00, spa: 1.05, spd: 1.00, spe: 0.95 },
};
const TOTAL = { commun: 300, rare: 365, epique: 440, legendaire: 545, mythique: 650 };

export function buildFallbackCatalog() {
  const rng = seeded(493);
  const list = [];
  const names = new Set();
  let id = 1, line = 0;

  for (const region of REGIONS) {
    let left = region.size;
    // Une poignée de solitaires légendaires/mythiques fixes par région.
    const uniques = ['mythique', 'mythique', 'legendaire', 'legendaire', 'legendaire', 'legendaire', 'legendaire'];
    while (left > 0) {
      const solo = left <= uniques.length ? uniques[left - 1] : null;
      const len = solo ? 1 : Math.min(left - uniques.length, Number(weighted({ 1: 22, 2: 38, 3: 40 }, rng)));
      const start = solo ? null : weighted({ commun: 70, rare: 24, epique: 6 }, rng);
      const t1 = TYPE_KEYS[(line * 7 + region.id) % TYPE_KEYS.length];   // répartition homogène des types
      const second = rng() < 0.42 ? pick(TYPE_KEYS.filter((t) => t !== t1), rng) : null;
      const profile = pick(Object.keys(PROFILES), rng);
      const roots = ROOTS[t1].split(' ');
      let stem, tries = 0;
      do { stem = pick(roots, rng) + pick(LINKS, rng); } while (names.has(stem) && ++tries < 60);
      names.add(stem);
      const look = Math.floor(rng() * 1e9);

      for (let stage = 0; stage < len; stage++) {
        const rarity = solo || RARITIES[Math.min(3, RARITIES.indexOf(start) + stage)];
        let name = stem + (solo ? pick(TITLES, rng) : pick(ENDS[len === 1 ? 1 : stage], rng));
        while (names.has(name)) name += pick(['s', 'n', 'x'], rng);
        names.add(name);
        const total = TOTAL[rarity] * (0.94 + rng() * 0.12);
        const base = {};
        for (const [k, w] of Object.entries(PROFILES[profile])) base[k] = Math.round((total / 6) * w * (0.92 + rng() * 0.16));
        list.push({
          id: id++, name, region: region.id, rarity, base,
          types: second && (stage > 0 || len === 1) ? [t1, second] : [t1],
          line, stage: len === 1 ? (solo ? 2 : 1) : stage, look, sprite: null,
        });
        left--;
      }
      line++;
    }
  }
  return { regions: REGIONS.map(({ id: rid, name }) => ({ id: rid, name })), creatures: list };
}
