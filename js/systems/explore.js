// Exploration : où se cachent les choses, règles des puzzles, coffres et complétion. Sans affichage.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import { pick, seeded } from '../core/rng.js';
import * as W from '../data/world-config.js';
import * as X from '../data/explore-config.js';
import { EXTRAS } from '../data/zones-config.js';
import { STATS, armorRarity } from '../data/gear-config.js';
import * as World from './world.js';
import * as Zones from './zones.js';
import { winGold } from '../core/formulas.js';
import { grant, track } from './progression.js';
import { createGear } from './gear.js';
import { createRune } from './runes.js';

const { SEEN, OPENABLE, DONE } = X, C = X.CELL;

/* ---------- Emplacements, toujours les mêmes ---------- */
let made = null;
function build() {
  const sites = {};
  for (const s of X.SITES) {
    const at = World.slot(s.id), o = { ...s, x: at.x, y: at.y };
    if (s.kind === 'echo') o.stones = [[-1, -0.75], [1, -0.6], [-0.9, 0.7], [1.05, 0.8]].map(([a, b]) => ({ x: at.x + a * 98, y: at.y + b * 98 }));
    if (s.kind === 'course') {
      o.fires = at.fires;
      let len = 0, from = at; for (const f of o.fires) { len += Math.hypot(f.x - from.x, f.y - from.y); from = f; }
      o.time = Math.round(len / W.SPEED * X.LEVEL.course(s.zone).slack + 3);
    }
    sites[s.id] = o;
  }
  return { sites, glows: World.map().glows };
}
const all = () => (made ||= build());
export const sites = () => Object.values(all().sites);
export const site = (id) => (Object.hasOwn(all().sites, id) ? made.sites[id] : undefined);
export const glows = () => all().glows;
export const state = (id) => S.world.sites[id];
export const isDone = (id) => state(id) === DONE;
/** Lieux des zones ouvertes, pas encore terminés. */
export const open = () => sites().filter((s) => World.isOpen(s.zone) && !isDone(s.id));
export function see(id) { if (!(id in S.world.sites)) { S.world.sites[id] = SEEN; changed('world'); } }
export const chestPos = (s) => ({ x: s.x, y: s.y + (s.kind === 'course' ? 52 : 10) });

/* ---------- Règles des puzzles ---------- */
const rngOf = (s, salt = 0) => seeded([...s.id].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 17) + salt);
/** Suite des pierres d'écho, sans répétition immédiate. */
export function echoOf(s) { const rng = rngOf(s), out = []; while (out.length < X.LEVEL.echo(s.zone)) { const k = Math.floor(rng() * 4); if (k !== out.at(-1)) out.push(k); } return out; }

/** Case (colonne, ligne) d'un lieu → position sur la carte. La grille est centrée sur le lieu. */
export const cellPos = (s, w, h, x, y) => ({ x: s.x + (x - (w - 1) / 2) * C, y: s.y + (y - (h - 1) / 2) * C });

/** Dalles : chaque dalle une seule fois, de proche en proche. Un vrai parcours est tiré d'abord, donc il existe toujours une solution. */
export function dallesOf(s) {
  const { w, h, holes } = X.LEVEL.dalles(s.zone), rng = rngOf(s), want = w * h - holes;
  for (;;) {
    const path = [Math.floor(rng() * w * h)];
    for (;;) {
      const c = path.at(-1), next = near(c, w, h).filter((k) => !path.includes(k));
      if (!next.length || path.length === want) break;
      path.push(pick(next, rng));
    }
    if (path.length === want) return { w, h, path, tiles: [...path].sort((a, b) => a - b), start: path[0] };
  }
}
export const near = (c, w, h) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [c % w + a, Math.floor(c / w) + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < w && b < h).map(([a, b]) => b * w + a);

export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];   // est, sud, ouest, nord
const MG = 5;                                              // grille des statues à rayon
/** Miroirs : une source, des statues à tourner, un cristal. Chaque statue renvoie la lumière là où elle regarde. */
export function miroirsOf(s) {
  const n = X.LEVEL.miroirs(s.zone), rng = rngOf(s);
  for (;;) {
    const used = new Set(), key = (x, y) => y * MG + x; let x = 0, y = Math.floor(rng() * MG), d = 0; const src = { x, y, d }, list = []; used.add(key(x, y)); let ok = true;
    for (let k = 0; ok && k <= n; k++) {
      const len = 1 + Math.floor(rng() * 3); let step = 0;
      while (step < len) { const a = x + DIRS[d][0], b = y + DIRS[d][1]; if (a < 0 || b < 0 || a >= MG || b >= MG || used.has(key(a, b))) break; x = a; y = b; used.add(key(x, y)); step++; }
      if (!step) { ok = false; break; }
      if (k < n) { const turn = rng() < 0.5 ? 1 : 3; d = (d + turn) % 4; list.push({ x, y, good: d }); }
    }
    if (!ok) continue;
    const goal = { x, y }, statues = list.map((m) => ({ x: m.x, y: m.y, d: (m.good + 1 + Math.floor(rng() * 3)) % 4, good: m.good }));
    if (beam({ src, goal, statues }).hit) continue;
    return { src, goal, statues };
  }
}
/** Trajet du rayon : { cells: [[x, y]…], lit: [indices], hit }. */
export function beam({ src, goal, statues }) {
  let { x, y, d } = src; const cells = [[x, y]], lit = [];
  for (let guard = 0; guard < 60; guard++) {
    x += DIRS[d][0]; y += DIRS[d][1];
    if (x < 0 || y < 0 || x >= MG || y >= MG) { cells.push([x - DIRS[d][0] * 0.4, y - DIRS[d][1] * 0.4]); break; }
    const i = statues.findIndex((m) => m.x === x && m.y === y);
    cells.push([x, y]);
    if (x === goal.x && y === goal.y) return { cells, lit, hit: true };
    if (i >= 0) { if (lit.includes(i)) break; lit.push(i); d = statues[i].d; }
  }
  return { cells, lit, hit: false };
}
export const MIRROR_GRID = MG;

/** Autel : quatre objets autour, un seul convient. */
export function offrandeOf(s) {
  const rng = rngOf(s), good = X.riddleOf(s).item, rest = X.ITEMS.filter((k) => k !== good), list = [good];
  while (list.length < 4) list.push(rest.splice(Math.floor(rng() * rest.length), 1)[0]);
  list.sort(() => rng() - 0.5);
  return list.map((item, i) => ({ item, x: s.x + [-118, 118, -88, 88][i], y: s.y + [-48, -48, 92, 92][i] }));
}

const SG = 5;                                              // terrain des statues à pousser
/** Peut-on pousser la statue i dans la direction d ? Le terrain est ouvert : on peut en faire le tour. */
export function canPush(st, i, d) {
  const b = st.boxes[i], x = b.x + DIRS[d][0], y = b.y + DIRS[d][1];
  return x >= 0 && y >= 0 && x < SG && y < SG && !st.rocks.some((k) => k.x === x && k.y === y) && !st.boxes.some((k) => k.x === x && k.y === y);
}
/** Statues : on part de la solution et on tire les statues en arrière. Une solution existe donc toujours. */
export function statuesOf(s) {
  const { boxes, rocks, pushes } = X.LEVEL.statues(s.zone), rng = rngOf(s), cell = () => ({ x: Math.floor(rng() * SG), y: Math.floor(rng() * SG) }), same = (a, b) => a.x === b.x && a.y === b.y;
  for (;;) {
    const goals = [], rk = [];
    while (goals.length < boxes) { const c = { x: 1 + Math.floor(rng() * 3), y: 1 + Math.floor(rng() * 3) }; if (!goals.some((g) => same(g, c))) goals.push(c); }
    while (rk.length < rocks) { const c = cell(); if (![...goals, ...rk].some((g) => same(g, c))) rk.push(c); }
    const st = { goals, rocks: rk, boxes: goals.map((g) => ({ ...g })) }, taken = (x, y) => [...rk, ...st.boxes].some((k) => k.x === x && k.y === y);
    for (let k = 0, t = 0; k < pushes && t < 80; t++) {
      const b = pick(st.boxes, rng), [a, c] = pick(DIRS, rng), x = b.x + a, y = b.y + c;
      // Pour tirer d'une case, il faut deux cases libres derrière : celle de la statue et celle du joueur.
      if (x < 0 || y < 0 || x >= SG || y >= SG || taken(x, y) || taken(x + a, y + c)) continue;
      b.x = x; b.y = y; k++;
    }
    const far = st.boxes.reduce((n, b, i) => n + Math.abs(b.x - goals[i].x) + Math.abs(b.y - goals[i].y), 0);
    if (far >= boxes * 2 + 1 && st.boxes.every((b) => !goals.some((g) => same(g, b)))) return st;
  }
}
export const solvedStatues = (st) => st.goals.every((g) => st.boxes.some((b) => b.x === g.x && b.y === g.y));
export const STATUE_GRID = SG;

/* ---------- Réussite, coffres et lucioles ---------- */
/** Le puzzle est résolu : son coffre apparaît sur la carte. */
export function solve(id) {
  const s = site(id);
  if (!s || !World.isOpen(s.zone) || [OPENABLE, DONE].includes(state(id))) return false;
  S.world.sites[id] = OPENABLE;
  track('puzzle'); changed('world'); emit('key');
  return true;
}
/** Ouvre le coffre d'un lieu résolu. Renvoie le butin, ou null. */
export function openChest(id) {
  const s = site(id);
  if (!s || state(id) !== OPENABLE) return null;
  const z = s.zone, loot = { gold: Math.round(winGold(Math.max(1, S.campaign.best - 1)) * 2), crystals: 20, cles: 1, eclats: 20 + z * 15, essence: {}, poincons: {}, runes: [], gear: [] };
  if (s.kind === 'course' || s.kind === 'statues') loot.armes = 1;
  for (let i = 0; i < 2; i++) { const k = pick(Object.keys(STATS)); loot.poincons[k] = (loot.poincons[k] || 0) + 1; }
  const { runes, gear, ...plainLoot } = loot; grant(plainLoot);
  if (['miroirs', 'offrande'].includes(s.kind)) { const r = createRune({ rarity: { rare: 60, epique: 30 + z * 4, legendaire: 6 + z * 2 } }); if (r) runes.push(r); }
  for (let i = 0; i < (s.kind === 'dalles' || s.kind === 'echo' ? 2 : 1); i++) { const it = createGear({ rarity: armorRarity(2 + z * 1.4) }); if (it) gear.push(it); }
  S.world.sites[id] = DONE;
  track('explore'); changed('world'); emit('key');
  return loot;
}
export const glowFree = (g) => World.isOpen(g.zone) && !S.world.glows.includes(g.id);
export function takeGlow(g) {
  if (!glowFree(g)) return null;
  S.world.glows.push(g.id);
  const r = { crystals: 5 };
  grant(r); track('glow'); changed('world');
  return { reward: r, n: glows().filter((x) => x.zone === g.zone && S.world.glows.includes(x.id)).length };
}

/* ---------- Complétion ---------- */
/** Cases de brume où l'on peut mettre le pied, zone par zone : elles mesurent ce que le joueur a parcouru. */
let ground = null;
function cells() {
  if (ground) return ground;
  ground = W.ZONES.map(() => []); const F = World.FOG_CELL;
  for (let j = 0; j < World.FOG_N; j++) for (let i = 0; i < World.FOG_N; i++) {
    const z = World.zoneAt((i + 0.5) * F, (j + 0.5) * F); if (z < 0 || !ground[z]) continue;
    if ([0.2, 0.5, 0.8].some((a) => [0.2, 0.5, 0.8].some((b) => World.zoneAt((i + a) * F, (j + b) * F) === z && World.dry((i + a) * F, (j + b) * F)))) ground[z].push([i, j]);
  }
  return ground;
}
export const groundOf = (zone) => cells()[zone];
/** Part de la zone déjà parcourue, de 0 à 1. */
export const roamed = (zone) => { const l = cells()[zone]; return l.length ? l.filter(([i, j]) => World.seen(i, j)).length / l.length : 1; };
/** Détail d'une zone : { rows: [{label, n, of}], n, of, ratio }. Le total vaut pour moitié la carte parcourue, pour moitié tout ce qui s'y trouve
 *  (règle de Romain, jamais montrée telle quelle). Chaque famille compte autant, les puzzles deux fois. */
export function progress(zone) {
  const z = W.ZONES[zone].id, mine = World.map().nodes.filter((n) => n.zone === zone), chests = mine.filter((n) => n.kind === 'coffre'), finds = mine.filter((n) => n.kind !== 'coffre'), extra = EXTRAS[z];
  const rows = [
    { label: 'Puzzles et énigmes', n: sites().filter((s) => s.zone === zone && isDone(s.id)).length, of: X.KIND_KEYS.length },
    { label: 'Lucioles perdues', n: glows().filter((g) => g.zone === zone && S.world.glows.includes(g.id)).length, of: X.GLOWS },
    { label: 'Coffres cachés', n: chests.filter((n) => S.world.nodes[n.id]).length, of: chests.length },
    { label: 'Récoltes', n: finds.filter((n) => S.world.nodes[n.id]).length, of: finds.length },
  ];
  if (extra) rows.push({ label: 'Détours', n: extra.detours.filter((d) => Zones.isDone(d.id)).length, of: extra.detours.length }, { label: 'Expédition', n: S.exped.best[z] ? 1 : 0, of: 1 }, { label: 'Lanterne', n: Zones.isLit(z) ? 1 : 0, of: 1 });
  const n = rows.reduce((a, r) => a + r.n, 0), of = rows.reduce((a, r) => a + r.of, 0), walked = roamed(zone), w = (r, i) => (i ? 1 : 2);
  const found = rows.reduce((a, r, i) => a + r.n / r.of * w(r, i), 0) / rows.reduce((a, r, i) => a + w(r, i), 0);
  return { rows, n, of, walked, ratio: n === of && walked === 1 ? 1 : Math.min(0.999, walked / 2 + found / 2) };
}
export const claimed = (zone) => S.world.prizes[W.ZONES[zone].id] || 0;
/** Palier suivant d'une zone : { i, at, reward, ready }, ou null si tout est pris. */
export function nextPrize(zone) { const i = claimed(zone), p = X.PRIZES[i]; return p ? { i, ...p, ready: progress(zone).ratio >= p.at } : null; }
export function claimPrize(zone) {
  const p = nextPrize(zone);
  if (!p?.ready) return null;
  S.world.prizes[W.ZONES[zone].id] = p.i + 1;
  grant(p.reward); changed('world'); emit('key');
  return p.reward;
}
export const total = () => { const l = W.ZONES.map((_, i) => progress(i).ratio); return l.every((r) => r === 1) ? 1 : Math.min(0.999, l.reduce((a, r) => a + r, 0) / l.length); };
export const worldPrizeReady = () => !S.world.prizes.monde && total() >= 1;
export function claimWorld() { if (!worldPrizeReady()) return null; S.world.prizes.monde = 1; grant(X.WORLD_PRIZE); changed('world'); emit('key'); return X.WORLD_PRIZE; }
export const prizesReady = () => W.ZONES.filter((_, i) => World.isOpen(i) && nextPrize(i)?.ready).length + (worldPrizeReady() ? 1 : 0);
