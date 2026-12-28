// Runes à effets : création, équipement, amélioration, recyclage.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import { pick, weighted, uid } from '../core/rng.js';
import { RARITY } from '../data/types.js';
import * as R from '../data/runes-config.js';
import { byId } from '../data/catalog-provider.js';
import { roleOf } from '../data/skills.js';
import { pay, grant, track } from './progression.js';

export const runeList = () => Object.values(S.runes);
export const bagSize = () => runeList().length;
export const bagFull = () => bagSize() >= R.RUNE_CAP;

/** Crée une rune. Renvoie null si le sac est plein. */
export function createRune({ rarity = { commun: 1 }, kind } = {}) {
  if (bagFull()) return null;
  const rune = { uid: uid(), kind: kind || pick(R.FX_KEYS), rarity: weighted(rarity), lvl: 0, spent: 0, lock: false, on: null };
  S.runes[rune.uid] = rune;
  track('rune'); changed('runes');
  return rune;
}
/** Une créature ne porte jamais deux fois le même effet : la nouvelle rune prend la place de l'ancienne. */
export function equip(runeId, monId, slot = null) {
  const rune = S.runes[runeId], mon = S.mons[monId];
  if (!rune || !mon) return false;
  unequip(runeId, true);
  const same = mon.runes.findIndex((u) => u && S.runes[u].kind === rune.kind);
  let at = same >= 0 ? same : slot != null && slot >= 0 && slot < R.RUNE_SLOTS ? slot : mon.runes.indexOf(null);
  if (at < 0) at = 0;
  if (mon.runes[at]) S.runes[mon.runes[at]].on = null;
  mon.runes[at] = runeId; rune.on = mon.id;
  changed('runes', 'mons');
  return true;
}
export function unequip(runeId, silent = false) {
  const rune = S.runes[runeId];
  if (rune?.on == null) return;
  const m = S.mons[rune.on];
  if (m) m.runes = m.runes.map((u) => (u === runeId ? null : u));
  rune.on = null;
  if (!silent) changed('runes', 'mons');
}
/** Meilleures runes libres : l'effet conseillé pour le rôle compte autant que la force. */
export function autoEquip(monId) {
  const mon = S.mons[monId], want = R.FX_FOR[roleOf(byId(mon.id))], best = {};
  const score = (r) => (0.35 + R.runeForce(r)) * (want.includes(r.kind) ? 1.6 - want.indexOf(r.kind) * 0.12 : 0.5);
  for (const r of runeList()) if ((r.on == null || r.on === mon.id) && (!best[r.kind] || score(r) > score(best[r.kind]))) best[r.kind] = r;
  const next = Object.values(best).sort((a, b) => score(b) - score(a)).slice(0, R.RUNE_SLOTS).map((r) => r.uid);
  const swaps = next.filter((u) => !mon.runes.includes(u)).length;
  if (!swaps) return 0;
  for (const u of mon.runes) if (u) S.runes[u].on = null;
  mon.runes = Array.from({ length: R.RUNE_SLOTS }, (_, i) => next[i] || null);
  for (const u of next) S.runes[u].on = mon.id;
  changed('runes', 'mons');
  return swaps;
}
export function upgradeRune(runeId) {
  const r = S.runes[runeId];
  if (!r || r.lvl >= R.MAX_RUNE_LEVEL) return false;
  const cost = R.upgradeCost(r);
  if (!pay({ dust: cost })) return false;
  r.spent += cost; r.lvl++;
  track('runeUp'); changed('runes', 'mons');
  return true;
}
export function toggleLock(runeId) { const r = S.runes[runeId]; r.lock = !r.lock; changed('runes'); }
/** Recycle une liste de runes. Équipées et verrouillées sont toujours épargnées. */
export function recycle(ids) {
  let dust = 0, n = 0;
  for (const id of ids) {
    const r = S.runes[id];
    if (!r || r.lock || r.on != null) continue;
    dust += R.recycleValue(r); delete S.runes[id]; n++;
  }
  if (n) { grant({ dust }); track('recycle', n); changed('runes'); emit('key'); }
  return { n, dust };
}
export const massSelection = (maxRank) => runeList().filter((r) => !r.lock && r.on == null && r.lvl === 0 && RARITY[r.rarity].rank <= maxRank);
