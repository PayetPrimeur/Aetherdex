// Invocations : clés, taux, garanties, vedettes, chromatiques.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import { rand, chance, pick } from '../core/rng.js';
import { BANNERS, KEYS, TEN_MIN_RANK, featured } from '../data/banners.js';
import { eventMult } from '../data/events-config.js';
import { RARITIES, RARITY } from '../data/types.js';
import { all, pool } from '../data/catalog-provider.js';
import { GEAR, GEAR_CAP } from '../data/gear-config.js';
import { createGear, gearList } from './gear.js';
import { obtain, track } from './progression.js';

/** Les armes, présentées comme des espèces : { id, name, rarity, slot… }. */
export const WEAPONS = Object.entries(GEAR).filter(([, t]) => t.slot === 0).map(([id, t]) => ({ id, ...t }));
const stock = (key, rarity) => (BANNERS[key].weapons ? WEAPONS.filter((w) => w.rarity === rarity) : pool(rarity));

export const since = (key) => S.pity[key] || 0;
export const star = (key) => featured(key, BANNERS[key].weapons ? WEAPONS : all());

/** Taux réels du PROCHAIN tirage, garantie comprise : c'est ce que l'interface affiche. */
export function currentRates(key) {
  const b = BANNERS[key], n = since(key), r = { ...b.rates };
  if (n + 1 >= b.hard) return Object.fromEntries(RARITIES.map((k) => [k, k === b.goal ? 1 : 0]));
  r[b.goal] += Math.max(0, n + 1 - b.soft) * b.step;
  // Le surplus est retiré aux raretés basses, en commençant par la plus commune.
  let extra = RARITIES.reduce((s, k) => s + r[k], 0) - 1;
  for (const k of RARITIES) { if (k === b.goal) continue; const cut = Math.min(r[k], Math.max(0, extra)); r[k] -= cut; extra -= cut; }
  return r;
}
export const shinyRate = (key) => BANNERS[key].shiny * eventMult('shiny');

/** Prix de n tirages : les clés d'abord, le reste en cristaux. ok = payable. */
export function cost(key, n) {
  const k = BANNERS[key].key, keys = Math.min(n, S.res[k] || 0), miss = n - keys, price = KEYS[k].price;
  return { key: k, keys, crystals: miss * price, full: !!BANNERS[key].weapons && gearList().length + n > GEAR_CAP, ok: miss === 0 || (price > 0 && S.res.crystals >= miss * price) };
}

function single(key, minRank) {
  const b = BANNERS[key], rates = currentRates(key), late = since(key) + 1 >= b.soft;
  let x = rand(), rarity = RARITIES.find((k) => rates[k] > 0);
  for (const k of [...RARITIES].reverse()) { x -= rates[k]; if (x < 0) { rarity = k; break; } }
  if (RARITY[rarity].rank < minRank) rarity = RARITIES[minRank];
  const v = star(key), hit = rarity === b.goal;
  // Un tirage mieux que la rareté visée ne remet pas la garantie à zéro : elle reste due.
  S.pity[key] = hit ? 0 : since(key) + 1;
  const sp = hit && v && (late || chance(b.star)) ? v : pick(stock(key, rarity));
  if (b.weapons) { const isNew = !gearList().some((i) => i.tpl === sp.id); return { rarity, sp, star: sp === v, weapon: true, isNew, shiny: false, item: createGear({ tpl: sp.id }) }; }
  return { rarity, sp, star: sp === v, ...obtain(sp.id, chance(shinyRate(key))) };
}

/** Effectue 1 ou 10 tirages. Renvoie null si on ne peut pas payer. */
export function pull(key, n) {
  const c = cost(key, n);
  if (!c.ok || c.full) return null;
  S.res[c.key] -= c.keys; S.res.crystals -= c.crystals;
  const out = [];
  for (let i = 0; i < n; i++) out.push(single(key, n === 10 && i === 9 && !out.some((r) => RARITY[r.rarity].rank >= TEN_MIN_RANK) ? TEN_MIN_RANK : 0));
  track('pull', n);
  changed('res'); emit('key');
  return out;
}
