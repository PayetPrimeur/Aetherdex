// Orchestration des combats : rencontres, campagne, donjons, tour, raid, récompenses, balayage.
// Les règles du combat lui-même sont dans battle.js.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import { rand, chance, pick, randInt, seeded } from '../core/rng.js';
import * as F from '../core/formulas.js';
import { RARITY, STATS, TYPE_KEYS } from '../data/types.js';
import { roleOf, ROLES } from '../data/skills.js';
import * as D from '../data/dungeons.js';
import { TITANS, LOST, namedBoss } from '../data/foes.js';
import { byId } from '../data/characters.js';
import { CHAPTERS } from '../data/story-config.js';
import { MINIBOSS } from '../data/zones-config.js';
import * as Exp from './expedition.js';
import * as Zones from './zones.js';
import { isOpen } from './world.js';
import { ZONES } from '../data/world-config.js';
import { CLASS_XP, classCap } from '../data/hero-config.js';
import { beaten, guardian } from './story.js';
import { eventMult, dayKey, monthKey } from '../data/events-config.js';
import { classXp, teamStats, playerXp, grant, pay, track } from './progression.js';
import { createRune, bagFull } from './runes.js';
import { createGear, gearFull } from './gear.js';
import { armorRarity } from '../data/gear-config.js';
import * as B from './battle.js';

/** Combat en cours (jamais sauvegardé). */
export const C = { battle: null, ctx: null, wait: 0, hold: false };      // hold : tout s'arrête, quelqu'un parle
export const regionOf = (stage) => (Math.floor((stage - 1) / 10) % 4) + 1;

/* ---------- Rencontres ---------- */
function foe(sp, slot, mult, boss = false, stage = 999) {
  const st = {};
  for (const k of STATS) st[k] = (sp.base[k] + 10) * (k === 'spe' ? 1 : mult);
  const b = F.battleStats(st);
  for (const m of [F.foeStart(stage), boss && F.bossMult(stage)]) if (m) { b.hp *= m.hp; b.atk *= m.atk; }
  const u = { ...b, sp, slot, role: roleOf(sp), boss, shiny: false, skill: 1, id: null };
  return { ...u, power: F.powerOf(u) };
}

/** Rencontres écrites à la main : gardien, mini-boss de zone, détour, expédition. Renvoie null pour les autres. */
function special(key, floor, type) {
  if (key === 'gardien') { const c = CHAPTERS.find((x) => x.id === floor); return { level: c.level, boss: true, name: c.boss, art: c.art, type: c.type, trait: c.trait, adds: 4, title: c.boss }; }
  if (key === 'campaign' && MINIBOSS[floor]) { const m = MINIBOSS[floor]; return { ...m, boss: true, adds: floor >= 20 ? 4 : floor >= 10 ? 3 : 2, title: m.name }; }
  if (key === 'detour') { const d = Zones.detour(type); return { level: d.level, boss: !!d.elite, adds: 2, title: d.name, region: 1, seed: d.level * 977 + d.f * 1000 }; }
  if (key === 'exped') return Exp.foeSpec(floor);
  if (key === 'vague') { const level = D.rushLevel(floor, S.campaign.best); return { level, boss: floor % 10 === 0, adds: 3, seed: floor * 577 + S.campaign.best, region: 1 + (floor % 4) }; }
  return null;
}
/** Composition ennemie, toujours la même pour un palier donné : on peut donc s'y préparer. */
const cache = new Map();
export function encounter(key, floor, type = null) {
  const id = `${key}/${floor}/${type}${key === 'vague' ? `/${S.campaign.best}` : ''}`;
  if (cache.has(id)) return cache.get(id);
  const sp = special(key, floor, type), lvl = sp ? sp.level : floor;
  if (sp) type = sp.type || null;
  const d = key === 'vague' ? null : D.DUNGEONS[key], rng = seeded(sp?.seed ? Math.round(sp.seed) : floor * 7919 + key.length * 131 + (type ? type.charCodeAt(0) * 17 + type.length : 0));
  const mult = d ? d.mult(floor) : F.foeMult(lvl);
  const boss = key === 'raid' || (sp ? sp.boss : d ? key !== 'tour' || floor % 10 === 0 : F.isBossStage(floor));
  const region = d ? 1 + (floor % 4) : sp?.region || regionOf(Math.max(1, Math.floor(lvl)));
  // Trois éléments par rencontre au plus : l'équipe à opposer se lit d'un coup d'œil.
  const types = type ? [type] : d?.types || [0, 1, 2].map(() => pick(TYPE_KEYS, rng));
  const from = LOST.filter((c) => types.includes(c.types[0])), wild = TITANS.filter((c) => types.includes(c.types[0]));
  const choose = (ranks, row) => {
    const ok = from.filter((c) => ranks.includes(RARITY[c.rarity].rank));
    const placed = ok.filter((c) => ROLES[roleOf(c)].row === row);
    return pick(placed.length ? placed : ok, rng);
  };
  let units;
  const row = (s) => (F.isFront(s) ? 'front' : 'back');
  if (sp?.boss) {
    const body = sp.name ? namedBoss(type, sp.name, sp.art, key === 'gardien') : pick(wild.filter((x) => x.rarity === 'epique'), rng);
    const ranks = lvl > 40 ? [1, 2] : [0, 1];
    units = [{ ...foe(body, 0, mult, true, lvl), trait: sp.trait || null }, ...[3, 1, 4, 2].slice(0, sp.adds).map((k) => foe(choose(ranks, row(k)), k, mult * 0.75, false, lvl))];
  } else if (key === 'raid') units = [foe(pick(TITANS.filter((x) => x.rarity === 'legendaire'), rng), 0, mult, true)];
  else if (boss) {
    const adds = d || floor >= 20 ? [1, 2, 3, 4] : floor >= 10 ? [2, 4] : [3];
    units = [foe(pick(wild, rng), 0, mult, true, d ? 999 : floor), ...adds.map((s) => foe(choose([0, 1], row(s)), s, mult * 0.75, false, d ? 999 : floor))];
  } else {
    const n = d ? F.TEAM_SIZE : Math.min(F.TEAM_SIZE, lvl === 1 ? 2 : 2 + Math.ceil(lvl / 3));
    units = [0, 3, 1, 4, 2].slice(0, n).map((s) => foe(choose(lvl > 30 ? [1, 2] : [0, 1], row(s)), s, mult, false, d ? 999 : lvl));
  }
  const out = { units, boss, region, title: sp?.title || null, trait: sp?.trait || null, power: Math.round(units.reduce((s, u) => s + u.power, 0)) };
  if (cache.size > 300) cache.clear();
  cache.set(id, out);
  return out;
}

/* ---------- Accès ---------- */
export const maxFloor = (key) => (key === 'tour' ? S.tower.floor : key === 'raid' ? 1 : key === 'vague' ? S.vague.n + 1 : Math.min(D.DUNGEONS[key].floors, S.dungeons[key]));
export const isUnlocked = (key) => S.campaign.best > D.DUNGEONS[key].unlock;
export const isCleared = (key, floor) => !!D.DUNGEONS[key].sweep && floor < S.dungeons[key];

/** Remet à zéro la tour (mois) et les essais de raid (jour). */
export function rollSeasons(now = Date.now()) {
  const m = monthKey(now), d = dayKey(now);
  if (S.tower.season !== m) { S.tower.season = m; S.tower.floor = 1; changed('dungeons'); }
  if (S.raid.day !== d) { S.raid.day = d; S.raid.tries = 0; changed('dungeons'); }
  if (S.tries.day !== d) { S.tries = { day: d, forge: 0, runes: 0, eveil: 0, forgePlus: 0, runesPlus: 0, eveilPlus: 0 }; changed('dungeons'); }
}
/** Essais restants aujourd'hui, ou Infinity si le mode n'a pas de limite. */
export const triesLeft = (key = 'raid') => (key === 'raid' ? D.DUNGEONS.raid.tries - S.raid.tries : D.DUNGEONS[key].tries ? D.DUNGEONS[key].tries + (S.tries[key + 'Plus'] || 0) - (S.tries[key] || 0) : Infinity);
/** Prix d'un essai de plus, ou null : seulement quand il n'en reste plus, deux fois par jour. */
export const extraPrice = (key) => (!D.DUNGEONS[key].sweep || !isUnlocked(key) || triesLeft(key) > 0 ? null : D.EXTRA_TRIES[S.tries[key + 'Plus']] ?? null);
export function buyTry(key) {
  const p = extraPrice(key);
  if (p == null || !pay({ crystals: p })) return false;
  S.tries[key + 'Plus']++; changed('dungeons'); emit('key');
  return true;
}

/** Pourquoi un combat est impossible, ou null. */
export function blocker(key, floor, type = null) {
  if (!teamStats().members.length) return 'Équipe vide';
  if (key === 'campaign') {
    if (floor !== S.campaign.best) return 'Palier déjà franchi';
    return isOpen(ZONES.findLastIndex((z) => floor >= z.from)) ? null : 'Rallume d\'abord la lanterne de la zone';
  }
  if (key === 'detour') return Zones.isDone(type) ? 'Déjà nettoyé' : null;
  if (key === 'exped') return !Exp.run() || Exp.run().door !== floor ? 'Aucune expédition en cours' : Exp.allies().length ? null : 'Toute l\'équipe est à terre : place d\'autres créatures';
  if (key === 'gardien') return beaten(floor) ? 'Gardien déjà vaincu' : guardian()?.ready ? null : 'Quelqu\'un doit d\'abord te parler de lui';
  const d = D.DUNGEONS[key];
  if (!isUnlocked(key)) return `Bats le boss du palier ${d.unlock}`;
  if (key === 'vague') return floor !== S.vague.n + 1 ? 'Combat déjà gagné' : floor % D.RUSH === 0 && gearFull() ? 'Coffre d\'équipement plein' : null;
  if (key === 'tour' && floor > d.floors) return 'Tour terminée ce mois-ci';
  if (key === 'tour' && floor !== S.tower.floor) return floor < S.tower.floor ? 'Palier déjà gagné' : 'Étage verrouillé';
  if (floor > maxFloor(key)) return 'Étage verrouillé';
  if (triesLeft(key) <= 0) return 'Plus d\'essai aujourd\'hui';
  if (key === 'runes' && bagFull()) return 'Sac de runes plein';
  if (key === 'forge' && gearFull()) return 'Coffre d\'équipement plein';
  return null;
}

/* ---------- Déroulement ---------- */
export function startBattle(key = 'campaign', floor = S.campaign.best, type = null) {
  if (C.battle && !C.battle.over) return false;
  if (blocker(key, floor, type)) return false;
  const d = D.DUNGEONS[key], enc = encounter(key, floor, type);
  const foes = enc.units.map((u) => ({ ...u }));
  if (key === 'raid') { S.raid.tries++; changed('dungeons'); }
  C.ctx = { key, floor, type, region: enc.region, boss: enc.boss, power: enc.power, title: enc.title };
  C.battle = B.createBattle({ allies: key === 'exped' ? Exp.allies() : teamStats().members, foes, time: d?.time || CHAPTERS.find((c) => key === 'gardien' && c.id === floor)?.time || 90, endless: !!d?.endless });
  C.battle.auto = S.settings.autoUlt;
  C.wait = 0.5;
  emit('battleStart', C);
  return true;
}
/** Le combat du prologue : cinq légendes contre le gardien. Mis en scène par ui/prologue.js, sans butin ni conséquence. */
export function startPrologue(ids) {
  const c = CHAPTERS[0], body = namedBoss(c.type, c.boss, c.art, true), adds = [1, 3, 4].map((k) => foe(LOST.filter((l) => l.types[0] === 'ombre')[k], k, 6));
  const allies = ids.map((id, slot) => { const u = foe(byId(id), slot, 90); return { ...u, id, spd: u.spd * 1.25, skill: 2 }; }), big = { ...foe(body, 0, 40, true), trait: null };
  big.hp = allies.reduce((n, u) => n + u.atk, 0) * 60; for (const u of adds) { u.hp = allies[1].atk * 5; u.atk = allies[0].hp * 0.012; } big.atk = allies[0].hp * 0.03;
  C.ctx = { key: 'prologue', floor: 1, type: null, region: 1, boss: true, power: 0, title: c.boss };
  C.battle = B.createBattle({ allies, foes: [big, ...adds], time: 9999 }); C.wait = 0.5; C.hold = false;
  emit('battleStart', C);
}
/** Appelé par la boucle de jeu. */
export function tick(dt) {
  const b = C.battle;
  if (!b || b.over || C.hold) return;
  if (C.wait > 0) { C.wait -= dt; return; }
  b.auto = C.ctx.key !== 'prologue' && S.settings.autoUlt;
  for (let left = dt * S.settings.speed; left > 1e-6 && !b.over; left -= 0.05) B.step(b, Math.min(0.05, left));
  if (b.out.length) { emit('battle', b.out); b.out = []; }
  if (b.over) finish();
}
export function castUlt(uid) {
  if (!C.battle || !B.castUlt(C.battle, uid)) return false;
  if (C.ctx.key !== 'prologue') track('skill');
  return true;
}
export const setFocus = (uid) => C.battle && B.setFocus(C.battle, uid);
/** Abandon : rien n'est perdu, sauf un essai de raid déjà entamé. */
export function leaveBattle() { C.battle = null; C.ctx = null; C.hold = false; }

const emptyLoot = () => ({ gold: 0, exp: 0, crystals: 0, cles: 0, armes: 0, aube: 0, larmes: 0, frags: 0, dust: 0, eclats: 0, essence: {}, runes: [], gear: [] });
/** Ajoute des pièces d'armure au butin. */
function dropGear(loot, n, rarity) { for (let i = 0; i < n; i++) { const it = createGear({ rarity }); if (it) loot.gear.push(it); } }
function finish() {
  const b = C.battle, x = C.ctx;
  const win = b.over === 'win' || x.key === 'raid';
  const loot = emptyLoot();
  if (x.key === 'exped') {
    const out = Exp.afterFight(b.units.filter((u) => u.side === B.ALLY), win);
    x.done = out.done;
    if (out.reward) take(loot, out.reward);
    if (out.rune) { const rune = createRune(out.rune); if (rune) loot.runes.push(rune); }
    if (out.gear) dropGear(loot, 2, out.gear);
    if (win) { take(loot, fightExp(x.boss ? 4 : 2)); playerXp((x.boss ? 12 : 4) * eventMult('xp')); }
  }
  if (win) {
    track('battle');
    if (x.boss && x.key !== 'raid') track('boss');
    if (x.key === 'campaign') winCampaign(x.floor, loot); else if (x.key === 'gardien') winGuardian(x.floor, loot); else if (x.key === 'detour') winDetour(x.type, loot); else if (x.key === 'vague') winRush(x.floor, loot); else if (x.key !== 'exped') rewards(x.key, x.floor, x.type, loot, b.score);
    classXp(x.key === 'vague' ? 3 : x.key === 'gardien' ? CLASS_XP.guardian : x.boss ? CLASS_XP.boss : CLASS_XP.win);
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
/** Expérience d'un combat hors histoire, à la hauteur du dernier palier gagné. */
const fightExp = (k) => ({ exp: Math.round(F.winExp(Math.max(1, S.campaign.best - 1)) * k * eventMult('xp')) });
function winDetour(id, loot) {
  S.zones.cleared.push(id);
  take(loot, Zones.detour(id).reward);
  take(loot, fightExp(4));
  playerXp(10 * eventMult('xp'));
  changed('zone');
}
/** Déferlante : un peu de tout à chaque combat, une arme rare au bout de la série. */
function winRush(n, loot) {
  S.vague.n = n; const chief = n % 10 === 0;
  take(loot, { ...D.rushReward(n), gold: Math.round(F.winGold(D.rushLevel(n, S.campaign.best)) * (chief ? 1.5 : 0.5) * eventMult('gold')), exp: Math.round(F.winExp(D.rushLevel(n, S.campaign.best)) * (chief ? 1.5 : 0.5) * eventMult('xp')), essence: chief ? { [pick(TYPE_KEYS)]: 20 } : {} });
  if (n % D.RUSH === 0) { const it = createGear({ slot: 0, rarity: D.RUSH_WEAPON }); if (it) loot.gear.push(it); take(loot, { crystals: 50 }); }
  playerXp(2 * eventMult('xp'));
}
function winGuardian(chapter, loot) {
  S.story.bosses.push(chapter);
  take(loot, CHAPTERS.find((c) => c.id === chapter).reward);
  playerXp(60);
  emit('toast', { text: `Tes classes peuvent monter jusqu'au niveau ${classCap(S.story.bosses)}`, rarity: 'mythique' });
  changed('story');
}
function winCampaign(stage, loot) {
  const t = teamStats(), boss = F.isBossStage(stage);
  take(loot, {
    gold: F.winGold(stage) * (boss ? 3 : 1) * (1 + S.upgrades.gold * 0.05) * (1 + t.gold) * (1 + t.loot) * eventMult('gold'), exp: Math.round(F.winExp(stage) * (boss ? 3 : 1) * eventMult('xp')),
    crystals: F.firstClearCrystals(stage), cles: MINIBOSS[stage] ? 3 : boss ? 1 : 0, armes: MINIBOSS[stage] ? 3 : boss ? 1 : 0, aube: MINIBOSS[stage] ? 1 : 0, dust: boss ? 20 + stage : 4, eclats: boss ? 15 + stage : 3,
  });
  if (boss) {
    dropGear(loot, 2, armorRarity(1 + Math.min(9, stage / 12)));
    const rune = chance(0.5) && createRune({ rarity: { commun: 20, rare: 45, epique: 27, legendaire: 7, mythique: 1 } });
    if (rune) loot.runes.push(rune);
  } else if (stage <= 4 || chance(0.3)) dropGear(loot, 1, armorRarity(1 + Math.min(9, stage / 12)));
  playerXp((boss ? 20 : 6) * eventMult('xp'));
  S.campaign.best = stage + 1;
  track('stage');
  for (const d of Object.values(D.DUNGEONS)) if (d.unlock === stage) emit('toast', { text: `${d.label} débloqué`, rarity: 'epique' });
}

/** Récompenses d'un donjon gagné (combat ou balayage). */
function rewards(key, floor, type, loot, score = 0) {
  const d = D.DUNGEONS[key], bonus = 1 + teamStats().loot;
  if (key in S.tries) S.tries[key]++;                         // une défaite ne coûte pas d'essai
  if (key === 'raid') {
    if (score > S.raid.best) { S.raid.best = score; if (C.ctx) C.ctx.record = true; }
    take(loot, D.raidReward(D.raidTier(score)));
    playerXp(20 * eventMult('xp')); track('raid');
    return;
  }
  track('dungeon');
  playerXp((6 + floor * 2) * eventMult('xp'));
  if (key === 'forge') {
    dropGear(loot, D.GEAR_PER_RUN, armorRarity(floor));
    take(loot, { eclats: Math.round(D.eclatGain(floor) * bonus), armes: chance(0.5) ? 1 : 0 });
  }
  if (key === 'runes') {
    for (let i = 0; i < Math.round(D.RUNES_PER_RUN * eventMult('runes')); i++) {
      const rune = createRune({ rarity: D.runeRarity(floor) });
      if (rune) loot.runes.push(rune);
    }
    take(loot, { dust: Math.round((50 + floor * 45) * bonus), cles: chance(0.3) ? 1 : 0 });
  }
  if (key === 'eveil') {
    take(loot, {
      essence: { [type]: Math.round(D.essenceGain(floor) * (0.85 + rand() * 0.3) * bonus * eventMult('essence')) },
      frags: randInt(4, 6 + floor * 2), cles: chance(0.3) ? 1 : 0,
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
    take(loot, key === 'forge' ? { armes: 2 } : { cles: 1 });
    if (floor < d.floors) emit('toast', { text: `${d.label} : étage ${floor + 1} débloqué, étage ${floor} balayable`, rarity: 'epique' });
  }
}

/** Balayage : rejoue instantanément un étage déjà gagné. S'arrête selon les mêmes conditions qu'une série. */
export function sweep(key, floor, runs, { type = null, stopRare = false } = {}) {
  if (!isCleared(key, floor)) return null;
  const loot = emptyLoot();
  let done = 0, reason = 'Série terminée';
  while (done < runs) {
    const why = blocker(key, floor);
    if (why) { reason = why; break; }
    const before = loot.runes.length;
    rewards(key, floor, type, loot);
    done++;
    if (stopRare && loot.runes.slice(before).some((r) => RARITY[r.rarity].rank >= 3)) { reason = 'Rune légendaire ou mieux'; break; }
  }
  if (done) { changed('res', 'dungeons'); emit('key'); }
  return { key, floor, done, reason, loot };
}
