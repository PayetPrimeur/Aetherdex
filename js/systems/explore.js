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
    if (s.kind === 'course') { o.fires = at.fires; o.road = roadOf(at); }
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
/** Le coffre apparaît au bord : le mécanisme, lui, reste là, réparé. */
export const chestPos = (s) => ({ x: s.x, y: s.y + { echo: 212, course: 66, dalles: 152, miroirs: 205, offrande: 176, statues: 0 }[s.kind] });

/* ---------- Règles des puzzles ---------- */
const rngOf = (s, salt = 0) => seeded([...s.id].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 17) + salt);
/** Case (colonne, ligne) d'un lieu → position sur la carte. La grille est centrée sur le lieu. */
export const cellPos = (s, w, h, x, y) => ({ x: s.x + (x - (w - 1) / 2) * C, y: s.y + (y - (h - 1) / 2) * C });
export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];   // est, sud, ouest, nord
const shuffle = (l, rng) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

/* Les anneaux : chacun se tourne par crans. Un levier en entraîne parfois deux. On part de la solution et on brouille : elle existe toujours. */
export const NOTCH = 8;
export function anneauxOf(s) {
  const { rings, linked, turns } = X.LEVEL.echo(s.zone), rng = rngOf(s, 1), levers = Array.from({ length: rings }, (_, i) => [[i, 1]]);
  for (let k = 0; k < linked; k++) { const i = (k + 1) % rings; levers[i].push([(i + rings - 1) % rings, k % 2 ? -1 : 1]); }
  for (let t = 0; ; t++) {
    const at = Array(rings).fill(0), presses = levers.map(() => 0); for (let k = 0; k < turns; k++) { const i = Math.floor(rng() * rings); presses[i]++; }
    levers.forEach((l, i) => l.forEach(([r, d]) => { at[r] = (at[r] - d * presses[i] + NOTCH * 64) % NOTCH; }));
    if (at[0] && at.filter(Boolean).length >= Math.min(rings, 3) && Math.max(...presses) <= 5) return { at, levers, presses };
  }
}
export function pull(st, i) { for (const [r, d] of st.levers[i]) st.at[r] = (st.at[r] + d + NOTCH) % NOTCH; return st; }
/** Anneaux éclairés, en partant du cœur : la lumière s'arrête au premier qui n'est pas aligné. */
export const litRings = (st) => { const i = st.at.findIndex((a) => a !== 0); return i < 0 ? st.at.length : i; };
/** Leviers : autour du cercle, à gauche et à droite, jamais devant l'arche du sud. */
export const leverPos = (s, i, n) => { const a = { 3: [0.86, 1.5, 0.14], 4: [0.84, 1.24, 1.76, 0.16] }[n][i] * Math.PI; return { x: s.x + Math.cos(a) * 156, y: s.y + Math.sin(a) * 156, a }; };
/** Rayons d'un anneau, en pas : mêmes cotes que le modèle (ui3d/enigmes.js). */
export const ringSpan = (n, i) => { const w = 98 / n; return [33 + i * w, 31 + (i + 1) * w]; };

/* L'esprit : il file le long des feux, revient, et recommence. Un point tous les 12 pas. */
function roadOf(at) { const l = [at, ...at.fires], tour = [...l.slice(1), ...l.slice(0, -1).reverse()], back = [at, ...tour, ...tour], out = []; for (let i = 0; i < back.length - 1; i++) { const a = back[i], b = back[i + 1], d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.round(d / 12)); for (let k = 0; k < n; k++) out.push({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n }); } out.push({ x: at.x, y: at.y }); return out; }
export const roadAt = (road, d) => road[Math.max(0, Math.min(road.length - 1, Math.round(d / 12)))];
const STEP = 62;
/** Une poursuite : l'esprit sème des étoiles qui s'éteignent vite. chase() l'avance et dit ce qui vient de se passer : 'étoile', 'pris', 'perdu'. */
export function chaseOf(s) { const { share, speed } = X.LEVEL.course(s.zone), all = Math.floor((s.road.length * 12 - 260) / STEP); return { s, at: 130, speed: speed * W.SPEED, stars: [], next: 110, rush: 0, time: 0, got: 0, need: Math.round(all * share) }; }
export function chase(c, p, dt) {
  const { life } = X.LEVEL.course(c.s.zone), road = c.s.road, end = (road.length - 1) * 12; c.time += dt; c.at = Math.min(end, c.at + c.speed * (c.x && Math.hypot(c.x - p.x, c.y - p.y) < 120 ? 1.6 : 1) * dt);   /* serré de près, il bondit : on ne le dépasse jamais */ c.rush = Math.max(0, c.rush - dt * 0.05);
  while (c.next < c.at - 20 && c.next < end - 120) { const q = roadAt(road, c.next); c.stars.push({ x: q.x, y: q.y, t: 0 }); c.next += STEP; }
  let hit = null; for (const e of c.stars) { e.t += dt; if (!e.got && Math.hypot(e.x - p.x, e.y - p.y) < 46) { e.got = true; c.got++; c.rush = Math.min(0.6, c.rush + 0.07); hit = 'étoile'; } } c.stars = c.stars.filter((e) => !e.got && e.t < life);
  const q = roadAt(road, c.at); c.x = q.x; c.y = q.y; if (c.got >= c.need) return 'pris'; return c.at >= end && !c.stars.length ? 'perdu' : hit;
}

/* Les canaux : des pierres creusées que l'on tourne. L'eau entre à gauche, la fleur attend à droite. */
const MASK = { I: [0, 2], L: [0, 1] };                     // côtés ouverts d'une pierre non tournée
export const mouths = (t) => MASK[t.k].map((d) => (d + t.r) % 4);
export function canauxOf(s) {
  const { w, h, least } = X.LEVEL.dalles(s.zone), rng = rngOf(s, 2);
  for (;;) {
    const from = Math.floor(rng() * h), path = [from * w]; let end = false;
    while (!end) { const c = path.at(-1), x = c % w; if (x === w - 1 && path.length >= least && rng() < 0.55) { end = true; break; } const next = DIRS.map(([a, b]) => [x + a, Math.floor(c / w) + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < w && b < h).map(([a, b]) => b * w + a).filter((k) => !path.includes(k)); if (!next.length) break; path.push(pick(next, rng)); }
    if (path.at(-1) % w !== w - 1 || path.length < least) continue;
    const tiles = Array.from({ length: w * h }, () => ({ k: rng() < 0.45 ? 'I' : 'L', r: Math.floor(rng() * 4) })), side = (a, b) => DIRS.findIndex(([x, y]) => a % w + x === b % w && Math.floor(a / w) + y === Math.floor(b / w));
    path.forEach((c, i) => { const a = i ? side(c, path[i - 1]) : 2, b = i < path.length - 1 ? side(c, path[i + 1]) : 0, k = (a + 2) % 4 === b ? 'I' : 'L', good = k === 'I' ? a % 2 : (a + 1) % 4 === b ? a : b; tiles[c] = { k, good, r: (good + 1 + Math.floor(rng() * (k === 'I' ? 1 : 3))) % 4 }; });
    const st = { w, h, tiles, from: path[0], to: path.at(-1), path }; if (flow(st).done) continue; return st;
  }
}
/** Chemin de l'eau depuis la source : { wet: [cases, dans l'ordre], done }. */
export function flow(st) {
  const wet = []; let c = st.from, by = 2;
  for (let n = 0; n < 40; n++) {
    const m = mouths(st.tiles[c]); if (!m.includes(by) || wet.includes(c)) break; wet.push(c); const out = m.find((d) => d !== by); if (c === st.to && out === 0) return { wet, done: true };
    const x = c % st.w + DIRS[out][0], y = Math.floor(c / st.w) + DIRS[out][1]; if (x < 0 || y < 0 || x >= st.w || y >= st.h) break; c = y * st.w + x; by = (out + 2) % 4;
  }
  return { wet, done: false };
}

/* Les miroirs : deux positions, « / » ou « \ ». Le prisme, fixe, sépare le rayon en deux. Tous les cristaux doivent s'allumer. */
const MG = 5; export const MIRROR_GRID = MG;
const TURN = [[3, 2, 1, 0], [1, 0, 3, 2]];                 // sens de sortie selon le miroir : m.d = 0 « / », 1 « \ »
export function beams(st) {
  const rays = [], lit = new Set(), used = new Set(), todo = [[st.src.x, st.src.y, st.src.d]], seen = new Set();
  while (todo.length) {
    let [x, y, d] = todo.pop(); const ray = [[x, y]];
    for (;;) {
      x += DIRS[d][0]; y += DIRS[d][1]; if (x < 0 || y < 0 || x >= MG || y >= MG) { ray.push([x - DIRS[d][0] * 0.35, y - DIRS[d][1] * 0.35]); break; }
      const key = `${x},${y},${d}`; if (seen.has(key)) break; seen.add(key); const g = st.goals.findIndex((k) => k.x === x && k.y === y); if (g >= 0) lit.add(g);
      if (x === st.src.x && y === st.src.y) { ray.push([x, y]); break; }
      if (st.prism && st.prism.x === x && st.prism.y === y) { ray.push([x, y]); todo.push([x, y, (d + 1) % 4], [x, y, (d + 3) % 4]); break; }
      const m = st.mirrors.findIndex((k) => k.x === x && k.y === y); if (m >= 0) { used.add(m); ray.push([x, y]); d = TURN[st.mirrors[m].d][d]; }
    }
    rays.push(ray);
  }
  return { rays, lit, used, done: lit.size === st.goals.length };
}
export function miroirsOf(s) {
  const { mirrors, lures, crystals, prism } = X.LEVEL.miroirs(s.zone), rng = rngOf(s, 3), n = mirrors + lures;
  for (;;) {
    const cells = shuffle(Array.from({ length: MG * MG }, (_, i) => ({ x: i % MG, y: Math.floor(i / MG) })), rng), src = { x: 0, y: Math.floor(rng() * MG), d: 0 }, free = cells.filter((c) => c.x !== src.x || c.y !== src.y), st = { src, goals: [], mirrors: free.splice(0, n).map((c) => ({ ...c, d: rng() < 0.5 ? 0 : 1 })), prism: prism ? free.shift() : null };
    const b = beams(st); if (b.used.size < mirrors || (prism && b.rays.length < 3)) continue;
    // Les cristaux se posent au bout des rayons, après le dernier miroir
    const ends = []; for (const r of b.rays) { const [a, z] = [r.at(-2), r.at(-1)], x = Math.min(MG - 1, Math.max(0, Math.round(z[0]))), y = Math.min(MG - 1, Math.max(0, Math.round(z[1]))); if (!a || Math.abs(x - a[0]) + Math.abs(y - a[1]) < 1 || (x === src.x && y === src.y) || st.mirrors.some((m) => m.x === x && m.y === y) || (st.prism && st.prism.x === x && st.prism.y === y)) continue; if (!ends.some((e) => e.x === x && e.y === y)) ends.push({ x, y }); }
    if (!ends.length) continue; st.goals = ends.slice(0, crystals); if (st.goals.length < crystals) { const mid = free.find((c) => b.rays.some((r) => r.some((q, i) => i && ((q[0] === c.x && r[i - 1][0] === c.x && (c.y - q[1]) * (c.y - r[i - 1][1]) < 0) || (q[1] === c.y && r[i - 1][1] === c.y && (c.x - q[0]) * (c.x - r[i - 1][0]) < 0)))) && !st.goals.some((g) => g.x === c.x && g.y === c.y)); if (!mid) continue; st.goals.push({ x: mid.x, y: mid.y }); }
    const good = st.mirrors.map((m) => m.d); let ways = 0; const hard = []; for (let k = 0; k < 2 ** n; k++) { st.mirrors.forEach((m, i) => { m.d = k >> i & 1; }); if (beams(st).done) ways++; else if (st.mirrors.filter((m, i) => m.d !== good[i]).length >= Math.min(3, mirrors - 1)) hard.push(k); }
    if (!ways || ways > 2 + lures * 2 || !hard.length) continue; const k = pick(hard, rng); st.mirrors.forEach((m, i) => { m.d = k >> i & 1; m.good = good[i]; }); return st;
  }
}

/* La balance : à gauche, une pierre scellée ; autour, des poids. Une seule réunion fait le compte. */
export function balanceOf(s) {
  const { n, pick: take, max } = X.LEVEL.offrande(s.zone), rng = rngOf(s, 4);
  for (;;) {
    const w = shuffle(Array.from({ length: max }, (_, i) => i + 1), rng).slice(0, n), goal = w.slice(0, take).reduce((a, b) => a + b, 0); let ways = 0; for (let k = 1; k < 2 ** n; k++) if (w.reduce((a, b, i) => a + (k >> i & 1 ? b : 0), 0) === goal) ways++;
    if (ways !== 1) continue; const list = shuffle([...w], rng); return { goal, items: list.map((v, i) => { const a = Math.PI * (0.06 + 0.88 * i / (n - 1)); return { w: v, x: s.x + Math.cos(a) * 138, y: s.y + 20 + Math.sin(a) * 104, on: false }; }) };
  }
}
/** Penchant de la balance, de -1 (la pierre l'emporte) à 1 (les poids l'emportent). 0 = juste. */
export const lean = (st) => { const d = st.items.reduce((a, o) => a + (o.on ? o.w : 0), 0) - st.goal; return d ? Math.sign(d) * Math.min(1, 0.14 + Math.abs(d) * 0.11) : 0; };

/* Les ombres : la lanterne du héros éclaire des pierres levées. Là où toutes leurs ombres couvrent les rainures gravées, le sol s'ouvre. */
export const SHADE = 104, CLOSE = 0.15;                    // longueur d'une ombre, écart permis (en radians)
export function ombresOf(s) {
  const { stones, rounds } = X.LEVEL.statues(s.zone), rng = rngOf(s, 5);
  for (;;) {
    const list = []; for (let i = 0, a = rng() * 6.28; i < stones; i++) { const t = a + (i / stones) * 6.28 + (rng() - 0.5) * 0.7, r = 62 + rng() * 34; list.push({ x: s.x + Math.cos(t) * r, y: s.y + Math.sin(t) * r }); }
    const spots = []; for (let t = 0; spots.length < rounds && t < 200; t++) { const a = rng() * 6.28, r = Math.sqrt(rng()) * 168, p = { x: s.x + Math.cos(a) * r, y: s.y + Math.sin(a) * r }; if (list.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 62) || spots.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 130) || !World.free(p.x, p.y)) continue; const an = list.map((q) => Math.atan2(q.y - p.y, q.x - p.x)); let wide = 0; for (const u of an) for (const v of an) wide = Math.max(wide, Math.abs(Math.sin(u - v))); if (wide > 0.7) spots.push(p); }
    if (spots.length === rounds) return { stones: list, rounds: spots.map((p) => ({ ...p, marks: list.map((q) => Math.atan2(q.y - p.y, q.x - p.x)) })) };
  }
}
/** Écart de chaque ombre avec sa rainure, pour quelqu'un placé en p. */
export const gaps = (st, k, p) => st.stones.map((q, i) => { const d = Math.atan2(q.y - p.y, q.x - p.x) - st.rounds[k].marks[i]; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); });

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
