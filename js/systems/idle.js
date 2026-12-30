// Coffre de veille : l'équipe récolte en continu, jeu ouvert ou fermé.
// Tout vient d'un horodatage : aucune boucle, aucun calcul en arrière-plan.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import { chance } from '../core/rng.js';
import * as F from '../core/formulas.js';
import { TYPE_KEYS } from '../data/types.js';
import { dayKey, eventMult } from '../data/events-config.js';
import { byId } from '../data/characters.js';
import { teamStats, grant, playerXp, track, pay } from './progression.js';
import { createRune } from './runes.js';
import { createGear } from './gear.js';
import { armorRarity } from '../data/gear-config.js';

export const lastWon = () => Math.max(1, S.campaign.best - 1);

/** Rendement horaire réel, bonus compris. */
export function rates() {
  const t = teamStats(), r = F.idleRates(lastWon()), b = F.chestBonus(S.upgrades.beacon);
  return {
    gold: r.gold * b * (1 + S.upgrades.gold * 0.05) * (1 + t.gold) * (1 + t.loot) * eventMult('gold'),
    exp: r.exp * b * eventMult('xp'), dust: r.dust * b, crystals: r.crystals * b, essence: r.essence * b * eventMult('essence'), runes: r.runes * b, gear: r.gear * b, eclats: r.eclats * b,
  };
}
/** Débit du coffre avant et après la victoire d'un palier, par heure. */
export function step(stage) { const a = F.idleRates(Math.max(1, stage - 1)), b = F.idleRates(stage), r = rates(), now = F.idleRates(lastWon()); return ['gold', 'exp'].map((k) => [k, r[k] * a[k] / now[k], r[k] * b[k] / now[k]]); }
export function chest(now = Date.now()) {
  if (now < S.idle.at) S.idle.at = now;                       // horloge reculée
  const cap = F.chestHours(S.upgrades.beacon) * 3600, sec = Math.min(cap, (now - S.idle.at) / 1000);
  return { sec, cap, ratio: sec / cap, full: sec >= cap, gold: rates().gold * sec / 3600, exp: rates().exp * sec / 3600 };
}

/** Une quantité fractionnaire devient entière par tirage : 2,3 donne 2 ou 3, juste en moyenne. */
const whole = (x) => Math.floor(x) + (chance(x % 1) ? 1 : 0);
function harvest(hours) {
  const r = rates(), loot = { gold: r.gold * hours, exp: Math.round(r.exp * hours), dust: whole(r.dust * hours), crystals: whole(r.crystals * hours), eclats: whole(r.eclats * hours), essence: {}, runes: [], gear: [] };
  // Les essences suivent les types de l'équipe : le coffre nourrit ce que l'on joue.
  const types = [...new Set(S.team.flatMap((id) => byId(id)?.types || []))];
  const pool = types.length ? types : TYPE_KEYS;
  let left = whole(r.essence * hours);
  const share = Math.ceil(left / pool.length);
  for (const t of pool) { const n = Math.min(share, left); if (n > 0) loot.essence[t] = n; left -= n; }
  for (let i = whole(r.runes * hours); i > 0; i--) { const rune = createRune({ rarity: { commun: 40, rare: 40, epique: 16, legendaire: 4 } }); if (rune) loot.runes.push(rune); }
  for (let i = whole(r.gear * hours); i > 0; i--) { const it = createGear({ rarity: armorRarity(1 + Math.min(6, lastWon() / 20)) }); if (it) loot.gear.push(it); }
  grant({ gold: loot.gold, exp: loot.exp, dust: loot.dust, crystals: loot.crystals, eclats: loot.eclats, essence: loot.essence });
  playerXp(hours * (4 + lastWon() * 0.15) * eventMult('xp'));
  return loot;
}

/** Ouvre le coffre. Renvoie null s'il contient moins d'une minute. */
export function openChest(now = Date.now()) {
  const c = chest(now);
  if (c.sec < 60) return null;
  const loot = harvest(c.sec / 3600);
  S.idle.at = now;
  track('chest');
  changed('res', 'idle'); emit('key');
  return { ...loot, sec: c.sec, full: c.full };
}

/* ---------- Veille accélérée : 2 h de coffre immédiatement, la première du jour est gratuite ---------- */
export function quick(now = Date.now()) {
  if (S.idle.day !== dayKey(now)) { S.idle.day = dayKey(now); S.idle.quick = 0; }
  const left = F.QUICK_COST.length - S.idle.quick;
  return { left, cost: left > 0 ? F.QUICK_COST[S.idle.quick] : 0 };
}
export function useQuick() {
  const q = quick();
  if (q.left <= 0 || !pay({ crystals: q.cost })) return null;
  S.idle.quick++;
  const loot = harvest(F.QUICK_HOURS);
  track('chest');
  changed('res', 'idle'); emit('key');
  return { ...loot, sec: F.QUICK_HOURS * 3600 };
}
