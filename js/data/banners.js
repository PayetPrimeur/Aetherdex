// Bannières d'invocation et rotation. Tout est piloté par données.
import { TYPE_KEYS } from './types.js';
import { seeded, pick } from '../core/rng.js';
import { dayIndex } from './events-config.js';

export const PULL_COST = { 1: 100, 10: 900 };
export const BASE_RATES = { commun: 0.60, rare: 0.25, epique: 0.11, legendaire: 0.035, mythique: 0.005 };

// Pity : « soft » augmente la chance à chaque tirage, « hard » garantit.
export const PITY = {
  legendaire: { soft: 40, hard: 60, step: 0.03 },
  mythique:   { soft: 220, hard: 280, step: 0.008 },
};

export const BANNERS = {
  standard: { label: 'Standard',         shiny: 0.005, rates: BASE_RATES, desc: 'Toutes les créatures, sans préférence.' },
  focus:    { label: 'Focus éléments',   shiny: 0.008, rates: BASE_RATES, desc: 'Un tirage sur deux vise les trois types du jour.', focusChance: 0.5 },
  event:    { label: 'Événement',        shiny: 0.015, rates: BASE_RATES, desc: 'Un légendaire et un mythique mis en avant. Si un tirage les rate, le suivant de même rareté est garanti.', featuredChance: 0.5 },
};

/** Trois types mis en avant, renouvelés chaque jour. */
export function focusTypes(now = Date.now()) {
  const rng = seeded(dayIndex(now) * 7919 + 13);
  const bag = [...TYPE_KEYS];
  return [0, 1, 2].map(() => bag.splice(Math.floor(rng() * bag.length), 1)[0]);
}

/** Créatures vedettes, renouvelées chaque semaine. pool = catalogue complet. */
export function featured(pool, now = Date.now()) {
  const rng = seeded(Math.floor((dayIndex(now) + 3) / 7) * 104729 + 5);
  const of = (r) => { const l = pool.filter((s) => s.rarity === r); return l.length ? pick(l, rng) : null; };
  return { legendaire: of('legendaire'), mythique: of('mythique') };
}
