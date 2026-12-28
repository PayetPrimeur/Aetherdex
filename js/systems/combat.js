// Orchestration des combats : rencontres, campagne, donjons, tour, raid, récompenses, balayage.
// Les règles du combat lui-même sont dans battle.js.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import { rand, chance, pick, randInt, seeded } from '../core/rng.js';
import * as F from '../core/formulas.js';
import { RARITY, STATS } from '../data/types.js';
import { roleOf, ROLES } from '../data/skills.js';
import * as D from '../data/dungeons.js';
import { VEINS, veinOf, naturalRes, gearTiers, qualityOf } from '../data/gear-config.js';
import { all, regionList } from '../data/catalog-provider.js';
import { eventMult, dayKey, monthKey } from '../data/events-config.js';
import { teamStats, playerXp, grant, track, tryCapture } from './progression.js';
import { createRune, bagFull } from './runes.js';
import { createGear, gearFull } from './gear.js';
import * as B from './battle.js';

const WILD_SHINY = 0.008;            // par combat, un des ennemis est chromatique

/** Combat en cours (jamais sauvegardé). */
export const C = { battle: null, ctx: null, wait: 0 };
export const regionOf = (stage) => (Math.floor((stage - 1) / 10) % Math.max(1, regionList().length)) + 1;

/* ---------- Rencontres ---------- */
function foe(sp, slot, mult, boss = false) {
  const st = {};
  for (const k of STATS) st[k] = (sp.base[k] + 10) * (k === 'spe' ? 1 : mult);
  const b = F.battleStats(st);
  if (boss) { b.hp *= F.BOSS.hp; b.atk *= F.BOSS.atk; }
  const own = veinOf(sp.types[0]);
  const u = { ...b, sp, slot, role: roleOf(sp), boss, shiny: false, skill: 1, id: null, own, res: naturalRes(own), pts: {}, weapon: null, fam: null, heal: 0 };
  return { ...u, power: F.powerOf(u) };
}

/** Composition ennemie, toujours la même pour un palier donné : on peut donc s'y préparer. */
const cache = new Map();
export function encounter(key, floor, type = null) {
  const id = `${key}/${floor}/${type}`;
  if (cache.has(id)) return cache.get(id);
  const d = D.DUNGEONS[key], rng = seeded(floor * 7919 + key.length * 131 + (type ? type.charCodeAt(0) * 17 + type.length : 0));
  const mult = d ? d.mult(floor) : F.foeMult(floor);
  const boss = key === 'raid' || (d ? key !== 'tour' || floor % 10 === 0 : F.isBossStage(floor));
  const region = d ? 1 + (floor % 4) : regionOf(floor);
  const types = type ? VEINS[type]?.types || [type] : d?.types;
  const from = all().filter((c) => (types ? c.types.some((t) => types.includes(t)) : c.region === region));
  const choose = (ranks, row) => {
    const ok = (from.length ? from : all()).filter((c) => ranks.includes(RARITY[c.rarity].rank));
    const placed = ok.filter((c) => ROLES[roleOf(c)].row === row);
    return pick(placed.length ? placed : ok.length ? ok : all(), rng);
  };
  let units;
  if (key === 'raid') units = [foe(choose([4, 3], 'front'), 1, mult, true)];
  else if (boss) {
    const adds = d || floor >= 20 ? [0, 2, 3, 5] : floor >= 10 ? [3, 5] : [4];
    units = [foe(choose([2, 3], 'front'), 1, mult, true), ...adds.map((s) => foe(choose([0, 1], s < 3 ? 'front' : 'back'), s, mult * 0.75))];
  } else {
    const n = d ? 6 : Math.min(6, floor === 1 ? 2 : 2 + Math.ceil(floor / 3));
    units = [1, 4, 0, 5, 2, 3].slice(0, n).map((s) => foe(choose(floor > 30 ? [1, 2] : [0, 1], s < 3 ? 'front' : 'back'), s, mult));
  }
  const out = { units, boss, region, power: Math.round(units.reduce((s, u) => s + u.power, 0)) };
  if (cache.size > 300) cache.clear();
  cache.set(id, out);
  return out;
}

/* ---------- Accès ---------- */
export const maxFloor = (key) => (key === 'tour' ? S.tower.floor : key === 'raid' ? 1 : Math.min(D.DUNGEONS[key].floors, S.dungeons[key]));
export const isUnlocked = (key) => S.campaign.best > D.DUNGEONS[key].unlock;
export const isCleared = (key, floor) => !!D.DUNGEONS[key].sweep && floor < S.dungeons[key];

/** Remet à zéro la tour (mois) et les essais de raid (jour). */
export function rollSeasons(now = Date.now()) {
  const m = monthKey(now), d = dayKey(now);
  if (S.tower.season !== m) { S.tower.season = m; S.tower.floor = 1; changed('dungeons'); }
  if (S.raid.day !== d) { S.raid.day = d; S.raid.tries = 0; changed('dungeons'); }
}
export const triesLeft = () => D.DUNGEONS.raid.tries - S.raid.tries;

/** Pourquoi un combat est impossible, ou null. */
export function blocker(key, floor) {
  if (!teamStats().members.length) return 'Équipe vide';
  if (key === 'campaign') return floor === S.campaign.best ? null : 'Palier déjà franchi';
  const d = D.DUNGEONS[key];
  if (!isUnlocked(key)) return `Bats le boss du palier ${d.unlock}`;
  if (key === 'tour' && floor > d.floors) return 'Tour terminée ce mois-ci';
  if (key === 'tour' && floor !== S.tower.floor) return floor < S.tower.floor ? 'Palier déjà gagné' : 'Étage verrouillé';
  if (floor > maxFloor(key)) return 'Étage verrouillé';
  if (key === 'raid' && triesLeft() <= 0) return 'Plus d\'essai aujourd\'hui';
  if (S.res.energy < d.energy) return 'Énergie insuffisante';
  if (key === 'runes' && bagFull()) return 'Sac de runes plein';
  if (key === 'forge' && gearFull()) return 'Coffre d\'objets plein';
  return null;
}

/* ---------- Déroulement ---------- */
export function startBattle(key = 'campaign', floor = S.campaign.best, type = null) {
  if (C.battle && !C.battle.over) return false;
  if (blocker(key, floor)) return false;
  const d = D.DUNGEONS[key], enc = encounter(key, floor, type);
  const foes = enc.units.map((u) => ({ ...u }));
  const wild = foes.filter((u) => !u.boss);
  if (wild.length && chance(WILD_SHINY * eventMult('shiny'))) pick(wild).shiny = true;
  if (key === 'raid') { S.raid.tries++; changed('dungeons'); }
  C.ctx = { key, floor, type, region: enc.region, boss: enc.boss, power: enc.power };
  C.battle = B.createBattle({ allies: teamStats().members, foes, time: d?.time || 90, endless: !!d?.endless });
  C.battle.auto = S.settings.autoUlt;
  C.wait = 0.5;
  emit('battleStart', C);
  return true;
}
/** Appelé par la boucle de jeu. */
export function tick(dt) {
  const b = C.battle;
  if (!b || b.over) return;
  if (C.wait > 0) { C.wait -= dt; return; }
  b.auto = S.settings.autoUlt;
  for (let left = dt * S.settings.speed; left > 1e-6 && !b.over; left -= 0.05) B.step(b, Math.min(0.05, left));
  if (b.out.length) { emit('battle', b.out); b.out = []; }
  if (b.over) finish();
}
export function castUlt(uid) {
  if (!C.battle || !B.castUlt(C.battle, uid)) return false;
  track('skill');
  return true;
}
export const setFocus = (uid) => C.battle && B.setFocus(C.battle, uid);
/** Abandon : rien n'est perdu, sauf un essai de raid déjà entamé. */
export function leaveBattle() { C.battle = null; C.ctx = null; }

function finish() {
  const b = C.battle, x = C.ctx;
  const win = b.over === 'win' || x.key === 'raid';
  const loot = { gold: 0, crystals: 0, frags: 0, dust: 0, eclats: 0, essence: {}, runes: [], gear: [], mons: [] };
  if (win) {
    track('battle');
    if (x.boss && x.key !== 'raid') track('boss');
    for (const u of b.units.filter((v) => v.side === B.FOE && !v.boss)) {
      const got = tryCapture(u.sp, u.shiny);
      if (got) loot.mons.push({ sp: u.sp, ...got });
    }
    if (x.key === 'campaign') winCampaign(x.floor, loot); else rewards(x.key, x.floor, x.type, loot, b.score);
  }
  const mvp = b.units.filter((u) => u.side === B.ALLY).sort((p, q) => q.dealt + q.healed - p.dealt - p.healed);
  changed('res', 'dungeons', 'stage');
  emit('battleEnd', { ...x, win, reason: b.over, time: b.t, loot, score: b.score, mvp, tier: x.key === 'raid' ? D.raidTier(b.score) : 0, record: x.record });
  emit('key');
}

function take(loot, reward) {
  grant(reward);
  for (const [k, v] of Object.entries(reward)) {
    if (k === 'essence') for (const [t, n] of Object.entries(v)) loot.essence[t] = (loot.essence[t] || 0) + n;
    else loot[k] += v;
  }
}
function winCampaign(stage, loot) {
  const t = teamStats(), boss = F.isBossStage(stage);
  take(loot, {
    gold: F.winGold(stage) * (boss ? 3 : 1) * (1 + S.upgrades.gold * 0.05) * (1 + t.gold) * (1 + t.loot) * eventMult('gold'),
    crystals: F.firstClearCrystals(stage), dust: boss ? 20 + stage : 4,
  });
  if (boss) {
    const rune = createRune({ grades: [1, Math.min(5, 1 + Math.floor(stage / 20))], rarity: { rare: 50, epique: 35, legendaire: 13, mythique: 2 } });
    if (rune) loot.runes.push(rune);
    const top = Math.min(6, 1 + Math.floor(stage / 22)), item = stage >= 10 && chance(0.6) ? createGear({ tiers: [Math.max(1, top - 1), top] }) : null;
    if (item) loot.gear.push(item);
  }
  playerXp((boss ? 20 : 6) * eventMult('xp'));
  S.campaign.best = stage + 1;
  track('stage');
  for (const d of Object.values(D.DUNGEONS)) if (d.unlock === stage) emit('toast', { text: `${d.label} débloqué`, rarity: 'epique' });
}

/** Récompenses d'un donjon gagné (combat ou balayage). */
function rewards(key, floor, type, loot, score = 0) {
  const d = D.DUNGEONS[key], bonus = 1 + teamStats().loot;
  S.res.energy -= d.energy;                                   // une défaite ne coûte pas d'énergie
  if (key === 'raid') {
    if (score > S.raid.best) { S.raid.best = score; if (C.ctx) C.ctx.record = true; }
    take(loot, D.raidReward(D.raidTier(score)));
    playerXp(20 * eventMult('xp')); track('raid');
    return;
  }
  track('dungeon');
  playerXp((6 + floor * 2) * eventMult('xp'));
  if (key === 'runes') {
    for (let i = 0; i < Math.min(3, eventMult('runes')); i++) {
      const rune = createRune({ grades: D.runeGrades(floor), rarity: D.runeRarity(floor) });
      if (rune) loot.runes.push(rune);
    }
    take(loot, { dust: Math.round((4 + floor * 4) * bonus), crystals: chance(0.25) ? 5 : 0 });
  }
  if (key === 'forge') {
    const item = createGear({ tiers: gearTiers(floor), vein: type });
    if (item) loot.gear.push(item);
    take(loot, { eclats: Math.round((2 + floor * 1.5) * bonus) });
  }
  if (key === 'eveil') {
    take(loot, {
      essence: { [type]: Math.round(D.essenceGain(floor) * (0.85 + rand() * 0.3) * bonus * eventMult('essence')) },
      frags: chance(0.3 + floor * 0.04) ? randInt(1, 1 + Math.ceil(floor / 2)) : 0,
    });
  }
  if (key === 'tour') {
    take(loot, D.towerReward(floor));
    S.tower.floor = floor + 1; S.tower.best = Math.max(S.tower.best, floor);
    track('tower');
    return;
  }
  if (floor === S.dungeons[key]) {
    S.dungeons[key]++;
    take(loot, { crystals: 30 });
    if (floor < d.floors) emit('toast', { text: `${d.label} : étage ${floor + 1} débloqué, étage ${floor} balayable`, rarity: 'epique' });
  }
}

/** Balayage : rejoue instantanément un étage déjà gagné. S'arrête selon les mêmes conditions qu'une série. */
export function sweep(key, floor, runs, { type = null, stopRare = false } = {}) {
  if (!isCleared(key, floor)) return null;
  const loot = { gold: 0, crystals: 0, frags: 0, dust: 0, eclats: 0, essence: {}, runes: [], gear: [], mons: [] };
  let done = 0, reason = 'Série terminée';
  while (done < runs) {
    const why = blocker(key, floor);
    if (why) { reason = why; break; }
    const before = loot.runes.length, had = loot.gear.length;
    rewards(key, floor, type, loot);
    done++;
    if (stopRare && loot.gear.slice(had).some((g) => qualityOf(g).q >= 0.75)) { reason = 'Objet superbe ou parfait'; break; }
    if (stopRare && loot.runes.slice(before).some((r) => RARITY[r.rarity].rank >= 3)) { reason = 'Rune légendaire ou mieux'; break; }
  }
  if (done) { changed('res', 'dungeons'); emit('key'); }
  return { key, floor, done, reason, loot };
}
