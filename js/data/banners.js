// Bannières d'invocation, clés et garanties. Tout est piloté par données.
import { seeded, pick } from '../core/rng.js';
import { dayIndex } from './events-config.js';

/** Clé manquante : complétée en cristaux si price existe. La clé d'aube ne s'achète jamais. */
export const KEYS = {
  cles:  { label: 'Clé pâle',   price: 90 },
  armes: { label: 'Clé de forge', price: 90 },
  aube:  { label: 'Clé d\'aube', price: 0 },
};
// goal : rareté garantie au tirage « hard ». soft : la chance monte de « step » par tirage, et la vedette est assurée.
// star : part de vedette quand la rareté visée tombe avant soft.
export const BANNERS = {
  perso: {
    label: 'Personnages', key: 'cles', shiny: 0.008, goal: 'legendaire', soft: 60, hard: 80, step: 0.05, star: 0.5,
    rates: { commun: 0.556, rare: 0.32, epique: 0.11, legendaire: 0.012, mythique: 0.002 },
    desc: 'La vedette de la semaine est garantie au plus tard au 80ᵉ tirage.',
  },
  aube: {
    label: 'Aube', key: 'aube', shiny: 0.02, goal: 'mythique', soft: 30, hard: 40, step: 0.08, star: 0.6,
    rates: { commun: 0, rare: 0.52, epique: 0.36, legendaire: 0.1, mythique: 0.02 },
    desc: 'Les personnages les plus puissants. Vedette mythique garantie au plus tard au 40ᵉ tirage.',
  },
  armes: {
    label: 'Armes', key: 'armes', shiny: 0, goal: 'legendaire', soft: 60, hard: 80, step: 0.05, star: 0.5, weapons: true,
    rates: { commun: 0.556, rare: 0.32, epique: 0.11, legendaire: 0.012, mythique: 0.002 },
    desc: 'L\'arme vedette est garantie au plus tard au 80ᵉ tirage. Tous les personnages peuvent la porter.',
  },
};
/** Cinématiques d'invocation : chemin d'une vidéo par meilleure rareté du tirage, ou null. base sert quand la rareté n'a pas la sienne. Voir docs/CINEMATIQUE.md. */
export const FILMS = { base: null, epique: null, legendaire: null, mythique: null };
export const TEN_MIN_RANK = 2;                               // un ×10 contient au moins une épique

/** Vedette de chaque bannière, renouvelée chaque lundi. pool = catalogue complet. */
export function featured(key, pool, now = Date.now()) {
  const rng = seeded(Math.floor((dayIndex(now) + 3) / 7) * 104729 + key.length * 97 + 5);
  const l = pool.filter((s) => s.rarity === BANNERS[key].goal);
  return l.length ? pick(l, rng) : null;
}
