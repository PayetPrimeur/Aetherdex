// Invocations : taux, pity, bannières, chromatiques.
import { S } from '../core/state.js';
import { emit } from '../core/events.js';
import { rand, chance, pick } from '../core/rng.js';
import { BANNERS, PULL_COST, PITY, focusTypes, featured } from '../data/banners.js';
import { eventMult } from '../data/events-config.js';
import { RARITIES, RARITY } from '../data/types.js';
import { all, pool } from '../data/catalog-provider.js';
import { pay, obtain, track } from './progression.js';

const P = (key) => { const p = S.pity[key]; p.sinceLegendaire ||= 0; p.sinceMythique ||= 0; return p; };

/** Taux réels du PROCHAIN tirage, pity comprise : c'est ce que l'interface affiche. */
export function currentRates(key) {
  const p = P(key), r = { ...BANNERS[key].rates };
  const soft = (rar, since) => Math.max(0, since + 1 - PITY[rar].soft) * PITY[rar].step;
  r.legendaire += soft('legendaire', p.sinceLegendaire);
  r.mythique += soft('mythique', p.sinceMythique);
  if (p.sinceMythique + 1 >= PITY.mythique.hard) return { commun: 0, rare: 0, epique: 0, legendaire: 0, mythique: 1 };
  if (p.sinceLegendaire + 1 >= PITY.legendaire.hard) return { commun: 0, rare: 0, epique: 0, legendaire: 1 - r.mythique, mythique: r.mythique };
  // Le surplus est retiré aux raretés basses, en commençant par la plus commune.
  let extra = RARITIES.reduce((s, k) => s + r[k], 0) - 1;
  for (const k of RARITIES) { const cut = Math.min(r[k], Math.max(0, extra)); r[k] -= cut; extra -= cut; }
  return r;
}
export const shinyRate = (key) => BANNERS[key].shiny * eventMult('shiny');

function rollRarity(key, minRank) {
  const rates = currentRates(key);
  let x = rand();
  let found = 'commun';
  for (const k of [...RARITIES].reverse()) { x -= rates[k]; if (x < 0) { found = k; break; } }
  return RARITY[found].rank < minRank ? RARITIES[minRank] : found;
}

function rollCreature(key, rarity) {
  if (key === 'focus' && chance(BANNERS.focus.focusChance)) return pick(pool(rarity, focusTypes()));
  if (key === 'event' && (rarity === 'legendaire' || rarity === 'mythique')) {
    const star = featured(all())[rarity], p = P(key);
    const owed = rarity === 'legendaire' ? 'owedLegendaire' : 'owedMythique';
    if (star && (p[owed] || chance(BANNERS.event.featuredChance))) { p[owed] = false; return star; }
    p[owed] = true;                                              // raté : le prochain est garanti
    return pick(pool(rarity).filter((s) => s !== star));
  }
  return pick(pool(rarity));
}

function single(key, minRank) {
  const rarity = rollRarity(key, minRank), p = P(key);
  // Un mythique remet les deux compteurs à zéro ; un légendaire seulement le sien.
  if (rarity === 'mythique') { p.sinceMythique = 0; p.sinceLegendaire = 0; }
  else { p.sinceMythique++; p.sinceLegendaire = rarity === 'legendaire' ? 0 : p.sinceLegendaire + 1; }
  const sp = rollCreature(key, rarity);
  return { rarity, sp, ...obtain(sp.id, chance(shinyRate(key))) };
}

/** Effectue 1 ou 10 tirages. Un ×10 garantit au moins une épique. Renvoie null si cristaux insuffisants. */
export function pull(key, n) {
  if (!pay({ crystals: PULL_COST[n] })) return null;
  const out = [];
  for (let i = 0; i < n; i++) {
    const needEpic = n === 10 && i === 9 && !out.some((r) => RARITY[r.rarity].rank >= 2);
    out.push(single(key, needEpic ? 2 : 0));
  }
  track('pull', n);
  emit('key');
  return out;
}

export const pityInfo = (key) => {
  const p = P(key);
  return {
    legendaire: { now: p.sinceLegendaire, ...PITY.legendaire },
    mythique: { now: p.sinceMythique, ...PITY.mythique },
    owed: { legendaire: !!p.owedLegendaire, mythique: !!p.owedMythique },
  };
};
