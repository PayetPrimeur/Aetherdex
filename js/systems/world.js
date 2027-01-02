// Règles du monde : zones ouvertes, collisions, découverte, ressources. La carte elle-même est construite dans terrain.js. Sans affichage.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import { randInt } from '../core/rng.js';
import * as W from '../data/world-config.js';
import * as City from '../data/city.js';
import * as T from './terrain.js';
import { EXTRAS } from '../data/zones-config.js';
import { idleRates } from '../core/formulas.js';
import { TYPE_KEYS } from '../data/types.js';
import { byId } from '../data/characters.js';
import { eventMult } from '../data/events-config.js';
import { grant, track } from './progression.js';

export const zoneAt = T.zoneAt;
/** Une zone s'ouvre quand son palier est atteint et, si la précédente a une lanterne, quand elle est rallumée. */
export const isOpen = (i) => i < 0 || (S.campaign.best >= W.ZONES[i].from && (i === 0 || !EXTRAS[W.ZONES[i - 1].id]?.lamp || S.zones.lit.includes(W.ZONES[i - 1].id)) && isOpen(i - 1));
export const openCount = () => W.ZONES.filter((_, i) => isOpen(i)).length;
export const map = T.land;
export const slot = T.slot;
export const openness = T.openness;
export const water = T.depthOf;
export const groveAt = T.groveAt;
/** Point du sentier principal d'une zone, de son entrée (0) à sa sortie (1). */
export const along = (zone, t) => T.land().along(zone, t);

/** Position du groupe ennemi d'un palier : chaque victoire le fait reculer le long du sentier. */
export function stagePos(stage) {
  const i = W.ZONES.findLastIndex((z) => stage >= z.from), z = W.ZONES[i], next = W.ZONES[i + 1];
  const n = next ? next.from - z.from : 25, k = next ? stage - z.from : (stage - z.from) % n;
  // Jamais sur l'eau : le groupe attend un peu plus loin.
  let t = 0.17 + 0.66 * (n > 1 ? k / (n - 1) : 1); for (let j = 0; j < 14; j++, t += t > 0.8 ? -0.012 : 0.012) { const p = along(i, t); if (T.depthOf(p.x, p.y) < -150 && !City.inCity(p.x, p.y, 1.25)) return p; }
  return along(i, t);
}
/** Monument de chaque zone, caché dans sa clairière. L'avoir trouvé permet d'y revenir depuis la carte. */
export const landmarks = W.ZONES.map((z, zone) => { const p = slot(`mark-${z.id}`); return { zone, id: z.id, name: z.landmark.name, x: p.x, y: p.y - 30, gx: p.x + z.landmark.at[0], gy: p.y + z.landmark.at[1], walls: z.landmark.walls }; });

/* ---------- Rangement par cases : on ne regarde que ce qui est autour ---------- */
const BIN = 256, binOf = (x, y) => Math.floor(y / BIN) * 64 + Math.floor(x / BIN);
let bins = null;
function shelves() {
  if (bins) return bins;
  bins = new Map();
  for (const p of map().props) { const k = binOf(p.x, p.y); if (!bins.has(k)) bins.set(k, []); bins.get(k).push(p); }
  return bins;
}
/** Décors dans un rectangle du monde. */
export function propsIn(x0, y0, x1, y1, fn) {
  const b = shelves();
  for (let j = Math.floor(Math.max(0, y0) / BIN); j <= Math.floor(y1 / BIN); j++) for (let i = Math.floor(Math.max(0, x0) / BIN); i <= Math.floor(x1 / BIN); i++) { const l = b.get(j * 64 + i); if (l) for (const p of l) fn(p); }
}

/* ---------- Déplacement ---------- */
const fixed = [...W.PLACES.flatMap((p) => W.WALLS[p.id].map(([x, y, r]) => ({ x: p.x + x, y: p.y + y, r }))), ...landmarks.flatMap((l) => l.walls.map(([x, y, r]) => ({ x: l.gx + x, y: l.gy + y, r })))];
/** Maisons et remparts : des rectangles tournés ; on glisse le long. */
function houses(p) {
  if (!City.inCity(p.x, p.y, 1.2)) return;
  for (const b of City.BOXES) { const dx = p.x - b.x, dy = p.y - b.y; if (dx * dx + dy * dy > (b.r + 30) ** 2) continue; const u = dx * b.c - dy * b.s, v = dx * b.s + dy * b.c, eu = b.w + 12 - Math.abs(u), ev = b.d + 12 - Math.abs(v); if (eu <= 0 || ev <= 0) continue; const su = eu < ev ? Math.sign(u) * eu || eu : 0, sv = eu < ev ? 0 : Math.sign(v) * ev || ev; p.x += su * b.c + sv * b.s; p.y += -su * b.s + sv * b.c; }
}
/** Obstacles qui bougent : statues à pousser, piliers des épreuves. Remplis par l'écran d'exploration. */
export const moving = [];
const allowed = (x, y) => x > 130 && y > 130 && x < W.WIDTH - 130 && y < W.HEIGHT - 130 && isOpen(zoneAt(x, y));
/** Déplace un point en glissant contre les obstacles, les fourrés et la brume. Renvoie la distance réellement parcourue. */
export function move(p, dx, dy) {
  const ox = p.x, oy = p.y;
  let x = p.x + dx, y = p.y + dy;
  const push = (o, r) => {
    const ex = x - o.x, ey = (y - o.y) * 1.25, need = r + 12, d = Math.hypot(ex, ey);
    if (d >= need) return;
    if (d < 0.01) { x += need; return; }
    x = o.x + ex / d * need; y = o.y + ey / d * need / 1.25;
  };
  propsIn(x - 60, y - 60, x + 60, y + 60, (o) => { if (W.PROP_R[o.kind]) push(o, W.PROP_R[o.kind] * o.s); });
  for (const o of fixed) push(o, o.r);
  if (City.inCity(x, y, 1.2)) { for (const o of City.ROUNDS) push(o, o.r); const q = { x, y }; houses(q); houses(q); x = q.x; y = q.y; }
  for (const o of moving) push(o, o.r);
  // La rivière ne se traverse que par ses passages.
  if (T.depthOf(x, y) > -14) {
    const on = T.deckAt(x, y, -8);
    if (!on) {
      const was = T.depthOf(ox, oy) > -14 && T.deckAt(ox, oy, 6);
      if (was) { const q = T.deckAt(x, y, 60), k = q && (q.b.w - 9) / (q.d || 1); if (q) { x = q.x + (x - q.x) * k; y = q.y + (y - q.y) * k; } else { x = ox; y = oy; } }
      else for (let k = 0; k < 4 && T.depthOf(x, y) > -14; k++) { const gx = T.depthOf(x + 12, y) - T.depthOf(x - 12, y), gy = T.depthOf(x, y + 12) - T.depthOf(x, y - 12), n = Math.hypot(gx, gy) || 1, m = Math.min(14, T.depthOf(x, y) + 14.5); x -= gx / n * m; y -= gy / n * m; }
    }
  }
  // Les fourrés repoussent vers la lisière : on glisse le long au lieu de s'arrêter net.
  for (let k = 0; k < 3; k++) {
    const o = openness(x, y); if (o >= T.THICK) break;
    const gx = openness(x + 12, y) - openness(x - 12, y), gy = openness(x, y + 12) - openness(x, y - 12), n = Math.hypot(gx, gy);
    if (n < 0.5) { x = ox; y = oy; break; }
    x += gx / n * Math.min(14, T.THICK - o + 0.5); y += gy / n * Math.min(14, T.THICK - o + 0.5);
  }
  if (!allowed(x, y)) { if (allowed(x, oy)) y = oy; else if (allowed(ox, y)) x = ox; else { x = ox; y = oy; } }
  p.x = x; p.y = y;
  return Math.hypot(p.x - ox, p.y - oy);
}
/** Hauteur du tablier sous les pieds : un pont est bombé, un gué est au ras de l'eau. */
export function lift(x, y) { if (T.depthOf(x, y) < -40) return 0; const q = T.deckAt(x, y, 4); return q ? rise(q.b, q.k) : 0; }
export const rise = (b, k) => (({ pont: 24, cordes: -5, rondin: 13, gue: 4 })[b.kind] + (b.wave || 0)) * Math.sin(Math.PI * Math.min(1, Math.max(0, k)));
/** Pierres d'un gué : bien espacées, en léger zigzag. On les passe en sautant de l'une à l'autre. */
export function stones(b) {
  if (b.stones) return b.stones;
  const run = [0]; for (let i = 1; i < b.pts.length; i++) run.push(run[i - 1] + Math.hypot(b.pts[i].x - b.pts[i - 1].x, b.pts[i].y - b.pts[i - 1].y));
  const len = run.at(-1), at = (d) => { const i = Math.max(1, run.findIndex((v) => v >= d)), k = (d - run[i - 1]) / (run[i] - run[i - 1] || 1), p = b.pts[i - 1], q = b.pts[i]; return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k }; }, m = Math.max(3, Math.round((len - 44) / 56));
  const u = b.pts[0], v = b.pts.at(-1), d = Math.hypot(v.x - u.x, v.y - u.y) || 1, nx = -(v.y - u.y) / d, ny = (v.x - u.x) / d;
  b.stones = Array.from({ length: m }, (_, i) => { const p = at(28 + (len - 56) * (m === 1 ? 0.5 : i / (m - 1))), o = (i % 2 ? 9 : -9); return { x: p.x + nx * o, y: p.y + ny * o }; });
  // La rive : on prolonge le chemin dans son propre sens, jusqu'à la terre ferme.
  const bank = (e, from) => { const l = Math.hypot(e.x - from.x, e.y - from.y) || 1, ux = (e.x - from.x) / l, uy = (e.y - from.y) / l; let best = null; for (const turn of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) { const c = Math.cos(turn), z = Math.sin(turn), x = ux * c - uy * z, y = ux * z + uy * c; for (let k = 14; k < 110; k += 8) { const q = { x: e.x + x * k, y: e.y + y * k }; if (T.depthOf(q.x, q.y) < -34 && T.openness(q.x, q.y) > -30) { if (!best || k < best.k) best = { ...q, k }; break; } } } return best || e; };
  b.banks = [bank(u, b.pts[2]), bank(v, b.pts.at(-3))];
  return b.stones;
}
/** Vrai si on peut se tenir là. */
/** Terrain où l'on tient debout, que la zone soit ouverte ou non. */
export const dry = (x, y) => openness(x, y) > -40 && T.depthOf(x, y) <= -13;
export const free = (x, y) => { const p = { x, y }; return allowed(x, y) && (T.depthOf(x, y) <= -13 || !!T.deckAt(x, y, -8)) && move(p, 0, 0) < 0.6; };
export function home() { S.world.x = W.SPAWN.x; S.world.y = W.SPAWN.y; changed(); }
/** Position de départ valide, même après une mise à jour de la carte. */
export function place() { if (!S.world.x || !allowed(S.world.x, S.world.y) || openness(S.world.x, S.world.y) < T.THICK - 5) home(); move(S.world, 0, 0); }

/* ---------- Découverte : la carte se dessine en marchant ---------- */
export const FOG_CELL = 340, FOG_N = W.WIDTH / FOG_CELL;
export const seen = (i, j) => S.world.seen.charCodeAt(j * FOG_N + i) === 49;
/** Éclaire les alentours du héros. Renvoie vrai si quelque chose de nouveau apparaît. */
export function discover() {
  const ci = S.world.x / FOG_CELL, cj = S.world.y / FOG_CELL, fresh = [];
  for (let j = Math.max(0, Math.floor(cj) - 2); j <= Math.min(FOG_N - 1, cj + 2); j++) for (let i = Math.max(0, Math.floor(ci) - 2); i <= Math.min(FOG_N - 1, ci + 2); i++) if (Math.hypot(i + 0.5 - ci, j + 0.5 - cj) < 2.1 && !seen(i, j)) fresh.push(j * FOG_N + i);
  if (!fresh.length) return false;
  const t = [...S.world.seen]; for (const k of fresh) t[k] = '1'; S.world.seen = t.join('');
  return true;
}
/** Monuments trouvés : on peut y voyager. */
export const found = (id) => S.world.marks.includes(id);
export function meet(l) { if (found(l.id)) return false; S.world.marks.push(l.id); changed('world'); emit('key'); return true; }
export function travel(id) { if (id === 'ville') { S.world.x = W.SPAWN.x; S.world.y = W.SPAWN.y; move(S.world, 0, 0); changed(); return true; } const l = landmarks.find((k) => k.id === id); if (!l || !found(id) || !isOpen(l.zone)) return false; S.world.x = l.x; S.world.y = l.y + 120; move(S.world, 0, 0); changed(); return true; }

/* ---------- Ramassage ---------- */
export function readyIn(node, now = Date.now()) {
  const at = S.world.nodes[node.id];
  if (!at) return 0;
  const every = W.NODES[node.kind].every;
  return every === Infinity ? Infinity : Math.max(0, at + every * 3600e3 - now);
}
export const isReady = (node, now) => isOpen(node.zone) && readyIn(node, now) <= 0;
export function pickNode(node, now = Date.now()) {
  if (!isReady(node, now)) return null;
  S.world.nodes[node.id] = now;
  const best = Math.max(1, S.campaign.best - 1), z = node.zone + 1, r = {};
  if (node.kind === 'or') r.gold = Math.round(idleRates(best).gold * 0.07 * (1 + S.upgrades.gold * 0.05) * eventMult('gold'));
  if (node.kind === 'poudre') r.dust = 3 + z * 2;
  if (node.kind === 'eclat') r.frags = 1 + z;
  if (node.kind === 'coffre') r.cles = 1;
  if (node.kind === 'fleur') {
    const types = S.team.flatMap((id) => byId(id)?.types || []), list = types.length ? types : TYPE_KEYS;
    r.essence = { [list[randInt(0, list.length - 1)]]: Math.round((1 + z) * eventMult('essence')) };
  }
  grant(r);
  track('pick');
  changed('world');
  if (node.kind === 'coffre') emit('key');
  return r;
}
