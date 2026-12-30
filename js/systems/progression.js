// Progression : collection, niveaux, fusion, équipe, améliorations de compte.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import { randInt, pick } from '../core/rng.js';
import * as F from '../core/formulas.js';
import { RARITY, STATS, NATURES } from '../data/types.js';
import { byId } from '../data/characters.js';
import { ROLES, roleOf } from '../data/skills.js';
import { FX, RUNE_SLOTS, fxValue, runeForce } from '../data/runes-config.js';
import { SLOTS, tplOf, weaponFx } from '../data/gear-config.js';
import { CATCH_UP, HEROES, START_CLASS, TALENT_AT, classCap, classLevel, unlocked, withHero, xpFor } from '../data/hero-config.js';

export const track = (type, n = 1) => {
  S.stats[type] = (S.stats[type] || 0) + n;
  emit('track', { type, n });
};

/* ---------- Ressources ---------- */
export function canPay(cost) {
  return Object.entries(cost).every(([k, n]) => (S.res[k] || 0) >= n);
}
export function pay(cost) {
  if (!canPay(cost)) return false;
  for (const [k, n] of Object.entries(cost)) S.res[k] -= n;
  changed('res');
  return true;
}
/** Récompense générique : {gold, crystals, dust, frags, essence:{type:n}, poincons:{stat:n}}. */
export function grant(reward) {
  for (const [k, n] of Object.entries(reward)) {
    if (k === 'essence' || k === 'poincons') for (const [t, v] of Object.entries(n)) S.res[k][t] = (S.res[k][t] || 0) + v;
    else S.res[k] = (S.res[k] || 0) + n;
  }
  changed('res');
}

/* ---------- Collection ---------- */
export const ownedList = () => Object.values(S.mons).filter((m) => byId(m.id));

/**
 * Règle des doublons : la première fois, le personnage rejoint la collection ; ensuite, chaque doublon est un exemplaire en réserve.
 * On le fusionne (rang) ou on le brise (fragments, pour les niveaux). Rien n'est converti sans que le joueur le demande.
 * Un doublon garde toujours le meilleur potentiel de chaque stat, et transmet la tenue dorée.
 */
export function obtain(id, shiny = false) {
  const sp = byId(id);
  const iv = Object.fromEntries(STATS.map((k) => [k, randInt(0, 20)]));
  const own = S.mons[id];
  track('obtain');
  if (shiny) track('shiny');
  if (!own) {
    S.mons[id] = {
      id, lvl: 1, rank: 1, copies: 0, iv, shiny,
      nat: pick(Object.keys(NATURES)), runes: Array(RUNE_SLOTS).fill(null), gear: SLOTS.map(() => null), fav: false,
    };
    const free = freeSlot(sp);
    if (free >= 0) { S.team[free] = id; changed('team'); }
    changed('mons');
    return { id, shiny, isNew: true };
  }
  const res = { id, shiny, isNew: false, newShiny: false };
  for (const k of STATS) if (iv[k] > own.iv[k]) own.iv[k] = iv[k];
  if (shiny && !own.shiny) { own.shiny = true; res.newShiny = true; }
  own.copies++;
  changed('mons');
  return res;
}

export function levelUp(id, times = 1) {
  const m = S.mons[id], sp = byId(id);
  let done = 0;
  while (done < times && m.lvl < F.levelCap(m.rank)) {
    const cost = F.levelCost(m.lvl, sp.rarity);
    if (!canPay(cost)) break;
    for (const [k, n] of Object.entries(cost)) S.res[k] -= n;
    m.lvl++; done++;
  }
  if (done) { track('levelUp', done); changed('res', 'mons'); }
  return done;
}

/** Monter l'équipe : le plus bas niveau d'abord, tant qu'on peut payer. Renvoie le plan sans rien dépenser. */
export function teamPlan() {
  const list = S.team.map((id) => S.mons[id]).filter(Boolean).map((m) => ({ id: m.id, lvl: m.lvl, n: 0, cap: F.levelCap(m.rank), rarity: byId(m.id).rarity })), cost = {};
  for (let n = 0; n < 400; n++) {
    const next = list.filter((m) => m.lvl < m.cap).sort((a, b) => a.lvl - b.lvl).find((m) => canPay(added(cost, F.levelCost(m.lvl, m.rarity))));
    if (!next) break;
    Object.assign(cost, added(cost, F.levelCost(next.lvl, next.rarity))); next.lvl++; next.n++;
  }
  return { list, cost, n: list.reduce((s, m) => s + m.n, 0), full: list.length > 0 && list.every((m) => m.lvl >= m.cap && !m.n) };
}
const added = (a, b) => { const o = { ...a }; for (const [k, n] of Object.entries(b)) o[k] = (o[k] || 0) + n; return o; };
export function levelTeam() {
  const p = teamPlan();
  if (!p.n || !pay(p.cost)) return 0;
  for (const m of p.list) S.mons[m.id].lvl = m.lvl;
  track('levelUp', p.n); changed('mons');
  return p.n;
}

/* ---------- Fusion et doublons ---------- */
/** État de la prochaine fusion. missing = exemplaires manquants, frags = leur prix en fragments. */
export function fuseCheck(m) {
  if (m.rank >= F.MAX_RANK) return { max: true };
  const sp = byId(m.id), type = sp.types[0], c = F.fuseCost(m.rank), have = S.res.essence[type] || 0;
  const missing = Math.max(0, c.copies - m.copies), frags = missing * F.copyPrice(sp.rarity), levelOk = m.lvl >= F.levelCap(m.rank);
  return { ...c, type, have, missing, frags, levelOk, ok: levelOk && have >= c.essence && S.res.frags >= frags && S.res.larmes >= c.larmes };
}
export function fuse(id) {
  const m = S.mons[id], c = m && fuseCheck(m);
  if (!c?.ok) return false;
  S.res.essence[c.type] -= c.essence; S.res.frags -= c.frags; S.res.larmes -= c.larmes;
  m.copies -= c.copies - c.missing; m.rank++;
  track('fuse'); changed('res', 'mons'); emit('key');
  return true;
}
/** Brise n exemplaires en réserve. Renvoie les fragments gagnés. Le personnage lui-même n'est jamais touché. */
export function breakCopies(id, n = 1) {
  const m = S.mons[id], k = Math.min(m?.copies || 0, n);
  if (k <= 0) return 0;
  const frags = k * RARITY[byId(id).rarity].frags;
  m.copies -= k; S.res.frags += frags;
  track('break', k); changed('res', 'mons'); emit('key');
  return frags;
}
/** Exemplaires dont aucune fusion n'aura besoin. */
export const spare = (m) => { let need = 0; for (let k = m.rank; k < F.MAX_RANK; k++) need += F.fuseCost(k).copies; return Math.max(0, m.copies - need); };
/** Doublons communs et rares, plus ceux devenus inutiles : { n, frags }. apply = les briser vraiment. */
export function breakSurplus(apply = false) {
  let n = 0, frags = 0;
  for (const m of ownedList()) {
    const sp = byId(m.id), k = m.fav || S.team.includes(m.id) ? spare(m) : RARITY[sp.rarity].rank <= 1 ? m.copies : spare(m);
    if (!k) continue;
    n += k; frags += k * RARITY[sp.rarity].frags;
    if (apply) m.copies -= k;
  }
  if (apply && n) { S.res.frags += frags; track('break', n); changed('res', 'mons'); emit('key'); }
  return { n, frags };
}
export function toggleFav(id) { S.mons[id].fav = !S.mons[id].fav; changed('mons'); }

/* ---------- Équipe ----------
   Formation : emplacements 0-1 à l'avant, 2-4 à l'arrière. */
/** Place libre, de préférence sur la ligne du rôle. */
function freeSlot(sp) {
  const order = ROLES[roleOf(sp)].row === 'front' ? [0, 1, 3, 2, 4] : [3, 2, 4, 0, 1];
  return order.find((i) => S.team[i] == null) ?? -1;
}
export function setSlot(slot, id) {
  const from = S.team.indexOf(id);
  if (id != null && from >= 0) S.team[from] = S.team[slot];      // déjà dans l'équipe : échange
  S.team[slot] = id;
  changed('team');
}
export function swapSlots(a, b) { [S.team[a], S.team[b]] = [S.team[b], S.team[a]]; changed('team'); }
export function toggleTeam(id) {
  const i = S.team.indexOf(id);
  if (i >= 0) {
    if (S.team.filter(Boolean).length === 1) return 'last';
    S.team[i] = null;
  } else {
    const free = freeSlot(byId(id));
    if (free < 0) return 'full';
    S.team[free] = id;
  }
  changed('team');
  return 'ok';
}
/** Les personnages sont jugés sans équipement, puisqu'il passe librement de l'un à l'autre.
 * Meilleure équipe : puissance et synergies, avec un gardien et un soutien quand c'est rentable, puis placement par rôle. */
export function autoTeam(skip = () => false) {
  const solo = new Map(ownedList().filter((m) => !skip(m.id)).map((m) => [m.id, F.powerOf(monStats(m, []).battle)]));
  if (!solo.size) return;
  const best = [...solo.keys()].sort((a, b) => solo.get(b) - solo.get(a)).slice(0, 24);
  const score = (ids) => {
    const roles = ids.map((id) => roleOf(byId(id)));
    return teamStatsOf(ids, true).power * (roles.includes('gardien') ? 1.12 : 1) * (roles.includes('soutien') ? 1.12 : 1);
  };
  let team = best.slice(0, F.TEAM_SIZE), top = score(team);
  for (let pass = 0, better = true; better && pass < 4; pass++) {
    better = false;
    for (let i = 0; i < team.length; i++) for (const id of best) {
      if (team.includes(id)) continue;
      const next = [...team]; next[i] = id;
      const v = score(next);
      if (v > top * 1.001) { team = next; top = v; better = true; }
    }
  }
  S.team = F.emptyTeam();
  const tough = (id) => { const b = monStats(S.mons[id]).battle; return b.hp + b.def * 7; };
  const rank = { gardien: 0, lame: 1, soutien: 2, traqueur: 3, arcaniste: 4 };
  team.sort((a, b) => rank[roleOf(byId(a))] - rank[roleOf(byId(b))] || tough(b) - tough(a));
  team.forEach((id, i) => { S.team[[0, 1, 3, 2, 4][i]] = id; });
  changed('team');
}
export function savePreset(i) { S.presets[i].team = [...S.team]; changed('team'); emit('key'); }
export function loadPreset(i) {
  if (!S.presets[i].team) return false;
  S.team = S.presets[i].team.map((id) => (S.mons[id] ? id : null));
  if (!S.team.some(Boolean)) autoTeam();
  changed('team');
  return true;
}

export const resonanceLevel = () => F.resonance(ownedList().map((m) => m.lvl));
export const levelOf = (m) => F.effectiveLevel(m, resonanceLevel());
/** gear : identifiants, ou objets directement pour essayer une tenue sans la porter. */
export const monStats = (m, gear = m.gear) =>
  F.computeMon(m, byId(m.id), gear.map((u) => (typeof u === 'string' ? S.gear[u] : u)), levelOf(m));
/** Effets de combat : trois runes et l'arme. Deux sources du même effet s'additionnent, jusqu'à 1,3 fois le maximum d'une rune. */
export function monFx(m) {
  const fx = {}, add = (k, v) => { fx[k] = Math.min(FX[k].hi * 1.3, (fx[k] || 0) + v); };
  for (const u of m.runes) if (u) add(S.runes[u].kind, fxValue(S.runes[u].kind, runeForce(S.runes[u])));
  const w = m.gear[0] && S.gear[m.gear[0]], k = w && tplOf(w).fx;
  if (k) add(k, fxValue(k, weaponFx(w)));
  return fx;
}
export const monPower = (m) => F.powerOf(monStats(m).battle);

/** Équipe prête au combat : stats finales avec synergies, auras, classe du héros et améliorations de compte. */
export function teamStatsOf(ids, bare = false) {
  const list = ids.map((id, slot) => ({ m: S.mons[id], slot })).filter((x) => x.m && byId(x.m.id));
  const syn = F.synergies(list.map((x) => byId(x.m.id).types));
  const aura = {};
  for (const { m } of list) for (const t of byId(m.id).types) aura[t] = (aura[t] || 0) + F.passiveAura(m.rank);
  const atkUp = 1.04 ** S.upgrades.train, lifeUp = 1.04 ** S.upgrades.guard;
  let loot = 0;
  const members = list.map(({ m, slot }) => {
    const sp = byId(m.id), c = monStats(m, bare ? [] : m.gear), b = c.battle;
    const best = Math.max(...sp.types.map((t) => (syn.byType[t] || 0) + (aura[t] || 0)));
    loot += c.loot;
    const unit = withHero({
      id: m.id, sp, slot, role: roleOf(sp), shiny: m.shiny, skill: F.skillPower(m.rank),
      hp: b.hp * (1 + syn.end) * lifeUp, atk: b.atk * (1 + best + syn.dps) * atkUp, def: b.def * lifeUp,
      spd: b.spd, crit: Math.min(1, b.crit + syn.crit), cdmg: b.cdmg, heal: b.heal, res: b.res, fx: monFx(m),
    }, S.hero.cls, heroLevel().lvl, S.hero.tal[S.hero.cls]);
    return { ...unit, power: F.powerOf(unit) };
  });
  return { members, gold: syn.gold, loot: Math.max(0, loot), syn, power: members.reduce((s, u) => s + u.power, 0) };
}
let cache = null;
export const teamStats = () => (cache ||= teamStatsOf(S.team));
export const invalidateTeam = () => { cache = null; };

/* ---------- Classe du héros ---------- */
const awake = () => Object.keys(HEROES).filter((k) => unlocked(k, S.story.done));
export function setClass(cls) {
  if (!unlocked(cls, S.story.done)) return false;
  S.hero.cls = cls; invalidateTeam(); changed('hero', 'team'); emit('key');
  return true;
}
/** Fin du récit. Les classes déjà éveillées ne seront pas annoncées une deuxième fois. */
export function firstClass(name) { S.hero = { ...S.hero, name, cls: START_CLASS, seen: awake() }; invalidateTeam(); changed('hero', 'team'); }
export const heroLevel = (cls = S.hero.cls) => classLevel(S.hero.xp[cls] || 0, classCap(S.story.bosses));
/** Expérience de la classe portée. Une classe en retard rattrape plus vite. */
export function classXp(n) {
  const k = S.hero.cls;
  if (!k) return;
  const cap = classCap(S.story.bosses), before = heroLevel(k).lvl, top = Math.max(...awake().map((c) => heroLevel(c).lvl));
  S.hero.xp[k] = Math.min(xpFor(cap), (S.hero.xp[k] || 0) + n * (before < top ? CATCH_UP : 1));
  const { lvl } = heroLevel(k);
  if (lvl === before) return;
  const pick = TALENT_AT.some((at) => at > before && at <= lvl) && HEROES[k].talents;
  emit('toast', { text: `${HEROES[k].job} niveau ${lvl}${pick ? ' : un talent à choisir' : ''}`, rarity: 'legendaire' });
  invalidateTeam(); changed('hero');
}
/** Choisit un talent (0 ou 1) d'un palier. Modifiable librement. */
export function setTalent(cls, tier, i) {
  if (!unlocked(cls, S.story.done) || !HEROES[cls].talents?.[tier]?.[i] || heroLevel(cls).lvl < TALENT_AT[tier]) return false;
  const t = (S.hero.tal[cls] ||= [null, null]);
  t[tier] = i; invalidateTeam(); changed('hero', 'team'); emit('key');
  return true;
}
/** Nombre de talents à choisir pour la classe portée. */
export const talentsLeft = (cls = S.hero.cls) => (HEROES[cls]?.talents || []).filter((_, i) => heroLevel(cls).lvl >= TALENT_AT[i] && S.hero.tal[cls]?.[i] == null).length;
/** Classe éveillée et pas encore annoncée : la renvoie une seule fois. */
export function freshClass() {
  const k = awake().find((c) => !S.hero.seen.includes(c));
  if (k) { S.hero.seen.push(k); changed('hero'); }
  return k || null;
}

/* ---------- Améliorations de compte (or) ---------- */
const times = (n) => `×${(1.04 ** n).toFixed(2).replace('.', ',')}`;
export const UPGRADES = {
  train:  { label: 'Maîtrise des armes', base: 150, growth: 1.26, desc: () => `Attaque d'équipe ${times(S.upgrades.train)}` },
  guard:  { label: 'Trempe',             base: 150, growth: 1.26, desc: () => `PV et défense d'équipe ${times(S.upgrades.guard)}` },
  gold:   { label: 'Prospection',        base: 200, growth: 1.30, desc: () => `Or +${S.upgrades.gold * 5} %` },
  beacon: { label: 'Lanterne de veille', base: 800, growth: 1.60, max: 24, desc: () => `Coffre : ${String(F.chestHours(S.upgrades.beacon)).replace('.', ',')} h, contenu +${S.upgrades.beacon * 4} %` },
};
/** Coût groupé. amount = 1, 10 ou 'max'. */
export function upgradeQuote(key, amount = S.settings.buy) {
  const u = UPGRADES[key], lvl = S.upgrades[key], room = (u.max ?? Infinity) - lvl;
  if (room <= 0) return { n: 0, cost: 0, max: true };
  let n = 0, cost = 0;
  const want = amount === 0 ? 500 : amount;                    // 0 = « max »
  while (n < Math.min(want, room)) {
    const c = Math.round(u.base * u.growth ** (lvl + n));
    if (amount === 0 && cost + c > S.res.gold && n > 0) break;
    cost += c; n++;
    if (amount === 0 && cost > S.res.gold) break;
  }
  return { n, cost, max: false, ok: S.res.gold >= cost };
}
export function buyUpgrade(key) {
  const q = upgradeQuote(key);
  if (!q.ok || !pay({ gold: q.cost })) return false;
  S.upgrades[key] += q.n;
  track('upgrade', q.n);
  changed('upgrades');
  return true;
}

/* ---------- Compte ---------- */
export function playerXp(n) {
  S.player.xp += n;
  while (S.player.xp >= F.playerXpNeed(S.player.lvl)) {
    S.player.xp -= F.playerXpNeed(S.player.lvl);
    S.player.lvl++;
    S.res.crystals += 20;
    emit('toast', { text: `Niveau de compte ${S.player.lvl} : +20 cristaux`, rarity: 'legendaire' });
    changed('res');
  }
}
