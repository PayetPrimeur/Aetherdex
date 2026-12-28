// Exploration : où se cachent les choses, règles des puzzles, coffres et complétion. Sans affichage.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import { pick, seeded } from '../core/rng.js';
import * as W from '../data/world-config.js';
import * as X from '../data/explore-config.js';
import { DETOURS, EXTRAS } from '../data/zones-config.js';
import { NPCS, QUESTS } from '../data/story-config.js';
import { STATS, armorRarity } from '../data/gear-config.js';
import * as World from './world.js';
import * as Zones from './zones.js';
import { npcPos, spotsOf } from './story.js';
import { winGold } from '../core/formulas.js';
import { grant, track } from './progression.js';
import { createGear } from './gear.js';
import { createRune } from './runes.js';

const { SEEN, OPENABLE, DONE } = X, C = X.CELL;

/* ---------- Emplacements, toujours les mêmes ---------- */
let made = null;
function build() {
  const rng = seeded(4409), nodes = World.map().nodes;
  // Tout ce qui occupe déjà la carte, avec la distance à garder.
  const busy = [...Object.keys(NPCS).filter((k) => NPCS[k].zone >= 0).map(npcPos), ...QUESTS.filter((q) => q.kind === 'find').flatMap(spotsOf), ...DETOURS.map(Zones.detourPos), ...Object.keys(EXTRAS).flatMap((z) => [Zones.expedPos(z), Zones.lampPos(z)])].map((p) => ({ x: p.x, y: p.y, r: 100 })).concat(World.landmarks.map((l) => ({ x: l.x, y: l.y - 50, r: 130 })));
  const free = (x, y, r) => busy.every((b) => Math.hypot(b.x - x, b.y - y) > b.r + r);
  /** Point libre d'une zone : à l'écart du sentier et des lieux déjà placés. Plus on cherche, moins on est exigeant. */
  const spot = (zone, r, off, y0 = 90) => {
    const top = World.zoneTop(zone);
    for (let t = 0; t < 900; t++) {
      const ease = 1 - t / 1400, y = top + y0 + rng() * (W.ZONE_H - y0 - 90), x = 100 + rng() * (W.WIDTH - 200);
      if (Math.abs(x - World.pathX(y)) < off * ease || x < 60 + r || x > W.WIDTH - 60 - r || !free(x, y, r * ease)) continue;
      return { x: Math.round(x), y: Math.round(y) };
    }
    throw new Error(`aucune place en zone ${zone}`);
  };
  const sites = {}, glows = [], carve = [];
  for (const s of X.SITES) {
    const big = X.KINDS[s.kind].room, at = spot(s.zone, big, big + 60, big + 50), o = { ...s, ...at };
    busy.push({ ...at, r: big }); carve.push({ ...at, r: s.kind === 'course' ? 75 : big });
    if (s.kind === 'echo') o.stones = [[-1, -0.55], [1, -0.55], [-1, 0.65], [1, 0.65]].map(([a, b]) => ({ x: at.x + a * 98, y: at.y + b * 98 }));
    if (s.kind === 'course') {
      const { n } = X.LEVEL.course(s.zone), top = World.zoneTop(s.zone); let p = at, a = rng() * 6.28; o.fires = [];
      for (let i = 0; i < n; i++) {
        // Chaque feu est à portée du précédent, sans quitter la zone.
        for (let t = 0; t < 40; t++) { const b = a + (rng() - 0.5) * (1.6 + t * 0.15), d = 150 + rng() * 70, q = { x: Math.round(p.x + Math.cos(b) * d), y: Math.round(p.y + Math.sin(b) * d * 0.8) }; if (q.x > 90 && q.x < W.WIDTH - 90 && q.y > top + 70 && q.y < top + W.ZONE_H - 60 && o.fires.every((f) => Math.hypot(f.x - q.x, f.y - q.y) > 110)) { o.fires.push(q); p = q; a = b; break; } }
      }
      let len = 0, from = at; for (const f of o.fires) { len += Math.hypot(f.x - from.x, f.y - from.y); from = f; }
      o.time = Math.round(len / W.SPEED * X.LEVEL.course(s.zone).slack + 2);
    }
    for (const q of [...(o.stones || []), ...(o.fires || [])]) carve.push({ ...q, r: 48 });
    sites[s.id] = o;
  }
  W.ZONES.forEach((z, zone) => { for (let i = 0; i < X.GLOWS; i++) { const p = spot(zone, 30, 130); glows.push({ id: `${z.id}-l${i}`, zone, ...p }); busy.push({ ...p, r: 70 }); carve.push({ ...p, r: 30 }); } });
  // Une ressource posée sur un lieu se décale, sans changer d'identifiant.
  for (const n of nodes) for (const s of Object.values(sites)) {
    const need = s.kind === 'course' ? 80 : X.KINDS[s.kind].room + 20, d = Math.hypot(n.x - s.x, n.y - s.y) || 1;
    if (d < need) { n.x = Math.round(Math.min(W.WIDTH - 80, Math.max(80, s.x + (n.x - s.x) / d * need))); n.y = Math.round(s.y + (n.y - s.y) / d * need); }
  }
  World.carve(carve);
  return { sites, glows };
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
/** Détail d'une zone : { rows: [{label, n, of}], n, of, ratio }. */
export function progress(zone) {
  const z = W.ZONES[zone].id, chests = World.map().nodes.filter((n) => n.zone === zone && n.kind === 'coffre'), extra = EXTRAS[z];
  const rows = [
    { label: 'Puzzles et énigmes', n: sites().filter((s) => s.zone === zone && isDone(s.id)).length, of: X.KIND_KEYS.length },
    { label: 'Lucioles perdues', n: glows().filter((g) => g.zone === zone && S.world.glows.includes(g.id)).length, of: X.GLOWS },
    { label: 'Coffres cachés', n: chests.filter((n) => S.world.nodes[n.id]).length, of: chests.length },
  ];
  if (extra) rows.push({ label: 'Détours', n: extra.detours.filter((d) => Zones.isDone(d.id)).length, of: extra.detours.length }, { label: 'Expédition', n: S.exped.best[z] ? 1 : 0, of: 1 }, { label: 'Lanterne', n: Zones.isLit(z) ? 1 : 0, of: 1 });
  const n = rows.reduce((a, r) => a + r.n, 0), of = rows.reduce((a, r) => a + r.of, 0);
  return { rows, n, of, ratio: n / of };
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
export const total = () => { const l = W.ZONES.map((_, i) => progress(i)); return l.reduce((a, p) => a + p.n, 0) / l.reduce((a, p) => a + p.of, 0); };
export const worldPrizeReady = () => !S.world.prizes.monde && total() >= 1;
export function claimWorld() { if (!worldPrizeReady()) return null; S.world.prizes.monde = 1; grant(X.WORLD_PRIZE); changed('world'); emit('key'); return X.WORLD_PRIZE; }
export const prizesReady = () => W.ZONES.filter((_, i) => World.isOpen(i) && nextPrize(i)?.ready).length + (worldPrizeReady() ? 1 : 0);
