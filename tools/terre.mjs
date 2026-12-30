// Construit la carte du monde et l'écrit dans js/data/land.js. À relancer si les zones, les lieux, les quêtes « find » ou les plantes changent (MAP_VERSION + 1),
// puis repeindre la carte et les ombres : tools/carte.py. Usage : node tools/terre.mjs [nombre d'essais] [première graine]
// 1. chaque zone reçoit un sentier principal sinueux ; 2. ses lieux se cachent dans des clairières loin de ce sentier ;
// 3. de petits chemins relient tout, sans jamais se croiser ; 4. la forêt remplit le reste. On essaie plusieurs tracés et on garde le plus net.
import fs from 'node:fs';
import * as W from '../js/data/world-config.js';
import { DETOURS, EXTRAS } from '../js/data/zones-config.js';
import { NPCS, QUESTS } from '../js/data/story-config.js';
import { GLOWS, KINDS, LEVEL, SITES } from '../js/data/explore-config.js';
import { seeded, weighted } from '../js/core/rng.js';
const file = new URL('../js/data/land.js', import.meta.url); if (!fs.existsSync(file)) fs.writeFileSync(file, 'export default {};\n');
const { FLOOR, GRID, NX, NY, LANE, ROAD, ROUTE, SENTE, STEP_V, THICK, groveAt, sample, zoneAt } = await import('../js/systems/terrain.js');

const dist = (a, b) => { const x = a.x - b.x, y = a.y - b.y; return Math.sqrt(x * x + y * y); };
const center = (i) => (i < 0 ? { x: W.CAMP.x, y: W.CAMP.y } : { x: W.ZONES[i].at[0], y: W.ZONES[i].at[1] });
/** Passage entre deux zones voisines : le point où l'on change de zone en allant d'un centre à l'autre. */
function gate(i, j) {
  const a = center(i), b = center(j);
  for (let t = 0; t <= 1; t += 0.01) { const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; if (zoneAt(p.x, p.y) !== i) return p; }
  return b;
}
/** Courbe douce passant par tous les points, un pas tous les 36 environ. */
function curve(pts) {
  const out = [], P = (i) => pts[Math.min(pts.length - 1, Math.max(0, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)], n = Math.max(2, Math.round(dist(b, c) / 36));
    for (let k = 0; k < n; k++) { const t = k / n, f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); out.push({ x: f('x'), y: f('y') }); }
  }
  out.push(pts.at(-1));
  return out;
}

const cut = (a, b, c, d) => { const f = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); return f(a, b, c) * f(a, b, d) < 0 && f(c, d, a) * f(c, d, b) < 0; };
/** Compte ce qui gêne : 10 par croisement, 1 par paire de chemins qui se longent. */
function tangle(l) {
  let n = 0; const box = l.map((t) => [Math.min(...t.pts.map((p) => p.x)), Math.max(...t.pts.map((p) => p.x)), Math.min(...t.pts.map((p) => p.y)), Math.max(...t.pts.map((p) => p.y))]);
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const A = l[i].pts, B = l[j].pts, a = box[i], b = box[j]; if ((l[i].spur || l[i].zone < 0) && (l[j].spur || l[j].zone < 0) || a[0] > b[1] + 300 || b[0] > a[1] + 300 || a[2] > b[3] + 300 || b[2] > a[3] + 300) continue;
    const ends = [A[0], A.at(-1), B[0], B.at(-1)]; let near = 0;
    for (let k = 1; k < A.length; k++) { const far = ends.every((e) => dist(e, A[k]) > 480); for (let m = 1; m < B.length; m++) { if (far && dist(A[k], B[m]) < 320) near++; if (k > 1 && k < A.length - 1 && m > 1 && m < B.length - 1 && cut(A[k - 1], A[k], B[m - 1], B[m])) n += 10; } }
    if (near > 30) n++;
  }
  return n;
}

/** Construit une carte entière. score : croisements et chemins trop proches qui restent, plus il est bas, mieux c'est. */
export function make(seed, limit = Infinity) {
  const rng = seeded(seed), field = new Float32Array(NX * NY).fill(FLOOR), wet = new Float32Array(NX * NY).fill(FLOOR), trails = [], discs = [], slots = {};
  const splat = (x, y, r, field_ = field) => {
    const reach = r + 400, x0 = Math.max(0, Math.floor((x - reach) / GRID)), x1 = Math.min(NX - 1, Math.ceil((x + reach) / GRID)), y0 = Math.max(0, Math.floor((y - reach) / GRID)), y1 = Math.min(NY - 1, Math.ceil((y + reach) / GRID));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const v = r - Math.hypot(i * GRID - x, j * GRID - y); if (v > field_[j * NX + i]) field_[j * NX + i] = v; }
  };
  const inside = (p, zone, m) => p.x > m && p.y > m && p.x < W.WIDTH - m && p.y < W.HEIGHT - m && zoneAt(p.x, p.y) === zone;

  /* Sentiers principaux */
  const main = W.ZONES.map((z, i) => {
    const from = gate(i - 1, i), to = i + 1 < W.ZONES.length ? gate(i, i + 1) : { x: z.at[0] + 400, y: z.at[1] - 2000 }, c = center(i), way = [from], sway = i % 2 ? 1 : -1;
    // Il part d'un côté, repasse de l'autre, et fait le tour du centre : jamais droit au but.
    const legs = [[0.24, 1800 * sway], [0.5, 0], [0.76, -1800 * sway]], dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy) || 1;
    for (const [t, side] of legs) {
      for (let k = 1; k > 0; k -= 0.1) {
        const bend = Math.sin(t * Math.PI), p = { x: from.x + dx * t + (c.x - (from.x + to.x) / 2) * bend - dy / len * side * k, y: from.y + dy * t + (c.y - (from.y + to.y) / 2) * bend + dx / len * side * k };
        if (inside(p, i, 520)) { way.push(p); break; }
      }
    }
    way.push(to);
    return curve(way);
  });
  main.forEach((pts, zone) => { trails.push({ zone, pts, w: ROAD, main: true }); });
  trails.push({ zone: -1, w: ROAD, main: true, pts: curve([{ x: W.CAMP.x, y: W.CAMP.y + 60 }, { x: W.CAMP.x + 90, y: W.CAMP.y - 420 }, main[0][0]]) });
  const glades = Object.entries(W.GLADES).map(([key, [x, y, r, bend]]) => ({ key, x: W.CAMP.x + x, y: W.CAMP.y + y, r, bend }));
  for (const g of glades) if (g.key !== 'place') { const a = { x: W.CAMP.x, y: W.CAMP.y + 60 }, d = dist(a, g) || 1, n = { x: -(g.y - a.y) / d, y: (g.x - a.x) / d }; trails.push({ zone: -1, w: 44, spur: g.key, pts: curve([a, { x: a.x + (g.x - a.x) * 0.36 + n.x * g.bend, y: a.y + (g.y - a.y) * 0.36 + n.y * g.bend }, { x: a.x + (g.x - a.x) * 0.72 - n.x * g.bend * 0.5, y: a.y + (g.y - a.y) * 0.72 - n.y * g.bend * 0.5 }, { x: g.x, y: g.y }]) }); }
  const along = (zone, t) => { const l = main[zone], k = Math.min(l.length - 1.001, Math.max(0, t * (l.length - 1))), i = Math.floor(k), f = k - i; return { x: l[i].x + (l[i + 1].x - l[i].x) * f, y: l[i].y + (l[i + 1].y - l[i].y) * f }; };
  /** Point au bord du sentier principal, à d du milieu. */
  const beside = (zone, t, d) => { const a = along(zone, t - 0.02), b = along(zone, t + 0.02), p = along(zone, t), n = dist(a, b) || 1; return { x: Math.round(p.x - (b.y - a.y) / n * d), y: Math.round(p.y + (b.x - a.x) / n * d) }; };

  const put = (key, p, r) => { slots[key] = { x: Math.round(p.x), y: Math.round(p.y), r }; discs.push({ ...slots[key], key }); };
  discs.push({ x: W.CAMP.x, y: W.CAMP.y, r: W.CAMP.r, key: 'camp' });
  for (const [id, c] of Object.entries(NPCS)) if (c.zone >= 0) put(`npc-${id}`, beside(c.zone, 0.1, 165), 105);
  for (const z of Object.keys(EXTRAS)) put(`lamp-${z}`, beside(W.ZONES.findIndex((k) => k.id === z), 0.9, 175), 110);
  put('gardien', along(W.ZONES.length - 1, 0.985), 250);

  /* Lieux cachés : loin du sentier principal, loin les uns des autres */
  W.ZONES.forEach((z, zone) => {
    const want = [[`mark-${z.id}`, 185], ...SITES.filter((s) => s.zone === zone).map((s) => [s.id, KINDS[s.kind].room]), ...DETOURS.filter((d) => d.zone === z.id).map((d) => [`det-${d.id}`, 125]), ...(EXTRAS[z.id] ? [[`exp-${z.id}`, 130]] : []),
      ...QUESTS.filter((q) => q.kind === 'find' && !q.at && NPCS[q.npc].zone === zone).flatMap((q) => q.spots.map((_, i) => [`find-${q.id}-${i}`, 75])), ...Array.from({ length: W.NODES_PER_ZONE.coffre }, (_, i) => [`${z.id}-coffre-${i}`, 62])].sort((a, b) => b[1] - a[1]);
    const c = center(zone);
    for (const [key, r] of want) {
      let best = null, score = -1;
      for (let t = 0, ok = 0; t < 2600 && ok < 26; t++) {
        const ease = Math.max(0.35, 1 - t / 2600), p = { x: c.x + (rng() - 0.5) * 11700, y: c.y + (rng() - 0.5) * 11700 };
        if (!inside(p, zone, 280 + r) || [0, 1, 2, 3, 4, 5].some((k) => zoneAt(p.x + Math.cos(k * 1.05) * (r + 60), p.y + Math.sin(k * 1.05) * (r + 60)) !== zone)) continue;
        const road = Math.min(...main[zone].map((q) => dist(q, p))) - r, room = Math.min(...discs.map((d) => dist(d, p) - d.r - r));
        if (road < 980 * ease || room < 860 * ease) continue;
        ok++;
        const v = Math.min(room, road * 1.2, 2000) - Math.max(0, dist(p, c) - 4400) * 0.4;
        if (!best || v > score) { best = p; score = v; }
      }
      if (!best) throw new Error(`aucune place pour ${key}`);
      put(key, best, r);
    }
    /* Les feux d'une course s'éloignent dans la forêt : chacun ouvre sa petite trouée. */
    for (const s of SITES.filter((k) => k.zone === zone && k.kind === 'course')) {
      let p = slots[s.id], a = rng() * 6.28; const fires = [];
      for (let i = 0; i < LEVEL.course(zone).n; i++) for (let t = 0; t < 400; t++) {
        const b = a + (rng() - 0.5) * (1.3 + t * 0.02), d = 185 + rng() * 60, q = { x: Math.round(p.x + Math.cos(b) * d), y: Math.round(p.y + Math.sin(b) * d) };
        if (!inside(q, zone, 260) || fires.some((f) => dist(f, q) < 130) || discs.some((k) => k.key !== s.id && dist(k, q) < k.r + (t < 250 ? 60 : 0))) continue;
        fires.push(q); trails.push({ zone, pts: curve([p, q]), w: 50, faint: true }); p = q; a = b; break;
      }
      slots[s.id].fires = fires;
    }
  });

  /* Petits chemins : chaque clairière rejoint le réseau, puis quelques boucles */
  /** Un chemin n'en croise jamais un autre et ne le longe pas : il ne le touche qu'à son départ et à son arrivée (demande de Romain). */
  const clash = (pts, gap = 700) => {
    const A = pts[0], B = pts.at(-1), xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), x0 = Math.min(...xs) - gap, x1 = Math.max(...xs) + gap, y0 = Math.min(...ys) - gap, y1 = Math.max(...ys) + gap; let bad = 0;
    for (const t of trails) { const g = t.main ? gap + 200 : gap; for (let i = 0; i < t.pts.length; i++) { const q = t.pts[i], r = t.pts[i - 1]; if (q.x < x0 || q.x > x1 || q.y < y0 || q.y > y1) continue; for (let k = 1; k < pts.length; k++) { const p = pts[k]; if (r && k > 1 && k < pts.length - 1 && cut(pts[k - 1], p, r, q)) bad += 50; if (Math.min(dist(p, A), dist(p, B)) > g * 1.5 && dist(p, q) < g) bad++; } } }
    for (const d of discs) if (d.key !== 'camp') for (const p of pts) if (dist(p, d) < d.r + 90 && dist(A, d) > d.r + 5 && dist(B, d) > d.r + 5) bad += 4;
    return bad;
  };
  const wiggle = (a, b, calm = 1) => { const n = Math.max(1, Math.round(dist(a, b) / 780)), pts = [a]; for (let i = 1; i < n; i++) { const t = i / n, o = (rng() - 0.5) * 420 * calm, d = dist(a, b); pts.push({ x: a.x + (b.x - a.x) * t - (b.y - a.y) / d * o, y: a.y + (b.y - a.y) * t + (b.x - a.x) / d * o }); } pts.push(b); return curve(pts); };
  // Les raccourcis d'abord : les petits chemins les éviteront
  for (const [a, b] of W.SHORTCUTS) {
    const g = gate(a, b), end = (i) => (i < 0 ? { x: W.CAMP.x, y: W.CAMP.y } : main[i].reduce((m, p) => (dist(p, g) < dist(m, g) ? p : m)));
    const from = a < 0 ? [{ x: W.CAMP.x + W.GLADES.tente[0] + 60, y: W.CAMP.y + W.GLADES.tente[1] }] : main[a].filter((_, i) => i % 6 === 0), to = main[b].filter((_, i) => i % 6 === 0); let best = null;
    for (let k = 0; k < 900; k++) { const p = from[Math.floor(rng() * from.length)], q = to[Math.floor(rng() * to.length)], pts = curve([p, { x: (p.x + q.x) / 2 + (rng() - 0.5) * 2000, y: (p.y + q.y) / 2 + (rng() - 0.5) * 2000 }, q]); if (pts.some((c) => ![a, b, ...(a < 0 ? [0] : [])].includes(zoneAt(c.x, c.y)) || c.x < 400 || c.y < 400 || c.x > W.WIDTH - 400 || c.y > W.HEIGHT - 400)) continue; const bad = clash(pts) + dist(p, q) / 4000; if (!best || bad < best.bad) best = { bad, pts }; if (bad < 1.2) break; }
    trails.push({ zone: b, pts: best ? best.pts : [...wiggle(end(a), g), ...wiggle(g, end(b))], w: 60, faint: true, link: [a, b] });
  }

  W.ZONES.forEach((_, zone) => {
    const mine = Object.entries(slots).filter(([k, s]) => k !== 'gardien' && !k.startsWith('npc-') && !k.startsWith('lamp-') && zoneAt(s.x, s.y) === zone).map(([key, s]) => ({ key, ...s }));
    const net = [...main[zone].filter((_, i) => i % 4 === 0), ...trails.filter((t) => t.link?.includes(zone)).flatMap((t) => t.pts.filter((p, i) => i % 6 === 3 && zoneAt(p.x, p.y) === zone))].map((p) => ({ ...p })), left = [...mine], forks = [];
    while (left.length) {
      const pairs = []; for (const s of left) for (const p of net) pairs.push({ d: dist(s, p) - s.r + (forks.some((f) => dist(f, p) < 1000) ? 1200 : 0), s, p }); pairs.sort((q, r) => q.d - r.d);
      let best = null; for (const { s, p } of pairs.slice(0, 420)) { for (const calm of [1, 0.6, 0.3, 0]) { const pts = wiggle(p, s, calm), bad = clash(pts); if (!best || bad < best.bad) best = { bad, s, p, pts }; if (!bad) break; } if (!best.bad) break; }
      const { s, p, pts } = best;
      forks.push(p); trails.push({ zone, pts, w: s.r > 100 ? 58 : 52, faint: true }); left.splice(left.indexOf(s), 1);
      net.push({ x: s.x, y: s.y }, ...pts.filter((_, i) => i % 5 === 2));
    }
    // Quelques boucles, seulement là où il y a la place
    let loops = 0; for (const s of mine) { if (loops >= 2) break; for (const o of mine.filter((k) => k !== s && dist(k, s) < 4300 && dist(k, s) > 1200).sort((a, b) => dist(a, s) - dist(b, s))) { const pts = wiggle(s, o, 0.6); if (!clash(pts)) { const was = tangle(trails); trails.push({ zone, pts, w: 52, faint: true }); if (tangle(trails) > was) { trails.pop(); continue; } loops++; break; } } }
  });
  const knots = tangle(trails); if (knots > limit) return { knots };

  /* ---------- Rivières : elles contournent les lieux, coupent les chemins, et chaque croisement reçoit son passage ---------- */
  const rivers = [], bridges = [];
  for (const spec of W.RIVERS) {
    const C = 100, N = W.WIDTH / C + 1, cost = new Float32Array(N * N), stops = spec.via.map((p) => (Array.isArray(p) ? { x: p[0], y: p[1] } : along(p.zone, p.t)));
    // Le prix de chaque chemin, posé d'avance sur la grille
    const toll = new Float32Array(N * N);
    for (const t of trails) { const R = t.main ? 270 : 130, v = t.main ? 9 : 4, done = new Set(); for (let k = 0; k < t.pts.length; k += 2) { const q = t.pts[k]; for (let j = Math.max(0, Math.ceil((q.y - R) / C)); j <= Math.min(N - 1, (q.y + R) / C); j++) for (let i = Math.max(0, Math.ceil((q.x - R) / C)); i <= Math.min(N - 1, (q.x + R) / C); i++) { const id = j * N + i; if (!done.has(id) && Math.hypot(i * C - q.x, j * C - q.y) < R) { done.add(id); toll[id] += v; } } } }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const p = { x: i * C, y: j * C }; let c = 1 + (Math.sin(i * 1.7 + j * 0.6) + Math.sin(j * 1.3 - i * 0.5) + 2) * 0.9;
      for (const d of discs) { const g = dist(d, p) - d.r - spec.w; if (g < 85) c += 400; else if (g < 170) c += 3; }
      for (const s of Object.values(slots)) for (const f of s.fires || []) if (dist(f, p) < 150 + spec.w) c += 300;
      c += toll[j * N + i];
      for (const r of rivers) for (const q of r.pts) if (dist(q, p) < 260) { c += 2; break; }
      cost[j * N + i] = c;
    }
    const pts = [stops[0]];
    for (let s = 1; s < stops.length; s++) {
      const id = (p) => Math.round(p.y / C) * N + Math.round(p.x / C), from = id(stops[s - 1]), to = id(stops[s]), best = new Float64Array(N * N).fill(Infinity), prev = new Int32Array(N * N).fill(-1), open = [[0, from]]; best[from] = 0;
      while (open.length) {
        const [d, k] = pop(open); if (k === to) break; if (d > best[k]) continue;
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const i = k % N + a, j = Math.floor(k / N) + b; if ((!a && !b) || i < 0 || j < 0 || i >= N || j >= N) continue; const q = j * N + i, n = d + cost[q] * Math.hypot(a, b); if (n < best[q]) { best[q] = n; prev[q] = k; push(open, [n, q]); } }
      }
      const leg = []; for (let k = to; k !== -1 && k !== from; k = prev[k]) leg.unshift({ x: k % N * C, y: Math.floor(k / N) * C });
      leg[leg.length - 1] = stops[s]; pts.push(...leg.filter((_, i) => i % 2 === 1 || i === leg.length - 1));
    }
    rivers.push({ w: spec.w, pts: curve(pts) });
  }
  for (const r of rivers) r.pts.forEach((p, i) => { p.w = r.w * (1 + 0.16 * Math.sin(i * 0.31)); splat(p.x, p.y, p.w, wet); splat(p.x, p.y, p.w + 34); });
  for (const t of trails) {
    let run = null; const w = t.main ? 92 : 54;
    const close = () => { if (run && run.length > 2 && !(run.deep < 4)) { const c = run[run.length >> 1], twin = bridges.find((b) => dist(b.pts[b.pts.length >> 1], c) < 110); bridges.push({ pts: run, w, main: !!t.main, kind: t.main ? 'pont' : dist(run[0], run.at(-1)) < 170 ? 'rondin' : twin ? 'gue' : t.main ? 'pont' : ['cordes', 'gue', 'rondin'][bridges.length % 3], zone: t.zone }); } run = null; };
    for (let i = 0; i < t.pts.length; i++) { const a = t.pts[i], b = t.pts[i + 1] || a; for (let k = 0; k < 2; k++) { const p = { x: a.x + (b.x - a.x) * k / 2, y: a.y + (b.y - a.y) * k / 2 }, q = sample(wet, p.x, p.y); if (q > -30) { run ||= Object.assign([], { deep: -99 }); run.deep = Math.max(run.deep, q); run.push(p); } else close(); } }
    close();
  }

  /* Trouées sans rien à y faire : la forêt respire, avec parfois une mare */
  const ponds = [];
  W.ZONES.forEach((_, zone) => {
    const roads = trails.filter((t) => t.zone === zone);
    for (let k = 0, n = 0; k < 1600 && n < 20; k++) {
      const t = roads[Math.floor(rng() * roads.length)], q = t.pts[Math.floor(rng() * t.pts.length)], r = 110 + rng() * 110, a = rng() * 6.28, p = { x: q.x + Math.cos(a) * (r + 190), y: q.y + Math.sin(a) * (r + 190), r };
      if (!inside(p, zone, 300) || sample(wet, p.x, p.y) > -r - 40 || discs.some((d) => dist(d, p) < d.r + r + 30) || ponds.some((d) => dist(d, p) < d.r + r + 200)) continue;
      ponds.push(p); n++;
    }
  });
  for (const d of ponds) for (let k = 0; k < 5; k++) splat(d.x + Math.cos(k * 1.3) * d.r * 0.35, d.y + Math.sin(k * 1.3) * d.r * 0.35, d.r * 0.75);
  // La prairie : large, avec des lisières qui avancent et reculent doucement. Elle se resserre au bout des chemins et chez les flammes d'une course.
  const lawn = (t) => (t.main ? ROAD : t.spur ? 90 : t.w <= 50 ? 95 : LANE), way = new Float32Array(NX * NY).fill(FLOOR);
  for (const t of trails) t.pts.forEach((p, i) => { splat(p.x, p.y, lawn(t) * (1 + 0.16 * Math.sin(i * 0.31 + p.x / 240) + 0.09 * Math.sin(i * 0.83 + p.y / 130))); splat(p.x, p.y, t.main ? ROUTE : SENTE, way); });
  for (const d of [...discs.filter((q) => q.key !== 'camp'), ...glades]) for (let k = 0; k < 7; k++) { const a = k * 0.9, o = k ? d.r * 0.22 : 0; splat(d.x + Math.cos(a) * o, d.y + Math.sin(a) * o, d.r * (k ? 0.86 : 1)); }
  for (const s of Object.values(slots)) for (const f of s.fires || []) splat(f.x, f.y, 66);

  /* ---------- Végétation ---------- */
  const at = (x, y) => sample(field, x, y), props = [], STEP = 74;
  for (let j = 0; j * STEP < W.HEIGHT; j++) for (let i = 0; i * STEP < W.WIDTH; i++) {
    const x = (i + (j % 2) / 2) * STEP + (rng() - 0.5) * 44, y = j * STEP + (rng() - 0.5) * 44, o = at(x, y), roll = rng(), zone = Math.max(0, zoneAt(x, y)), z = W.ZONES[zone], v = W.GROVES[groveAt(x, y)], under = { ...v.under, ...z.under }, river = sample(wet, x, y);
    let kind = null, s = 0.85 + rng() * 0.45;
    // Un bosquet clairsemé par endroits, pour que la forêt respire.
    const thin = Math.sin(x / 410 + 2) + Math.sin(y / 370) + Math.sin((x + y) / 620) > 1.5;
    if (river > -14) { if (river < 34 && roll < 0.1 && bridges.every((b) => b.pts.every((q) => dist(q, { x, y }) > 130))) props.push({ kind: 'nenuphars', x: Math.round(x), y: Math.round(y), s, v: Math.floor(rng() * 3) }); continue; }
    if (river > -52 && roll < 0.5) kind = weighted({ roseau: 5, lys: 2, hortensia: 1, fougere: 2, clochette: 1, rocher: 0.4 }, rng);
    else if (o < -34) { if (roll < (o < -390 ? 0.2 : o < -170 ? 0.5 : o < THICK ? 0.8 : thin ? 0.3 : 0.6)) { const deep = o < -78; kind = weighted(deep ? v.trees : { ...v.trees, geant: 0 }, rng); s = deep ? 0.95 + rng() * 0.55 + Math.min(0.25, -o / 1200) : 0.75 + rng() * 0.4; } else if (o > THICK - 40) kind = weighted(under, rng); }
    else if (o < 14) { if (roll < 0.66) kind = weighted(under, rng); }
    else if (sample(way, x, y) < 10 && roll < 0.1 + 0.26 * Math.max(0, Math.sin(x / 170 + Math.sin(y / 210) * 2) * Math.sin(y / 190 + 1))) kind = weighted(v.field, rng);      // des taches de fleurs, puis de l'herbe nue
    if (!kind) continue;
    // Les lieux restent praticables : rien au milieu, mais une couronne de verdure qui les cache.
    const spot = discs.find((d) => d.key !== 'camp' && dist(d, { x, y }) < d.r + 20) || (glades.some((d) => dist(d, { x, y }) < d.r + 20) ? { ...glades.find((d) => dist(d, { x, y }) < d.r + 20), key: 'camp' } : null);
    if (spot && (dist(spot, { x, y }) < spot.r * 0.86 || W.PROP_R[kind])) { if (spot.key !== 'camp' || W.PROP_R[kind] || rng() < 0.5) continue; }
    if (W.PROP_R[kind] && o > -26) continue;
    if (bridges.some((b) => b.pts.some((q) => dist(q, { x, y }) < b.w + 24))) continue;
    props.push({ kind, x: Math.round(x), y: Math.round(y), s, v: Math.floor(rng() * (W.VARS[kind] || 3)) });
  }

  /* La prairie n'est pas vide : des arbres seuls ou par deux, avec leur buisson et leur pierre, toujours à l'écart du chemin */
  const lone = [], hides = (x, y) => { for (let d = 20; d <= 330; d += 30) for (const e of [-110, -40, 40, 110]) if (sample(way, x + e, y - d) > -14) return true; return false; };
  for (let k = 0; k < 90000; k++) {
    const p = { x: rng() * W.WIDTH, y: rng() * W.HEIGHT }, o = at(p.x, p.y), far = -sample(way, p.x, p.y);
    if (o < 40 || far < 95 || sample(wet, p.x, p.y) > -110 || !inside(p, Math.max(0, zoneAt(p.x, p.y)), 200) || zoneAt(p.x, p.y) < 0 || lone.some((q) => Math.abs(q.x - p.x) < 330 && dist(q, p) < 330) || discs.some((d) => dist(d, p) < d.r + 90) || bridges.some((b) => b.pts.some((q) => dist(q, p) < 260))) continue;
    lone.push(p); const v = W.GROVES[groveAt(p.x, p.y)], add = (kind, dx, dy, s) => { const x = Math.round(p.x + dx), y = Math.round(p.y + dy); if (sample(way, x, y) < -60 && !(kind !== 'buisson' && kind !== 'rocher' && hides(x, y)) && discs.every((d) => dist(d, { x, y }) > d.r + 40)) props.push({ kind, x, y, s, v: 0 }); }, roll = rng(), a = rng() * 6.28;
    if (roll < 0.74) add(weighted({ ...v.trees, geant: 0 }, rng), 0, 0, 0.85 + rng() * 0.35); else add('rocher', 0, 0, 1.6 + rng() * 1.2);
    if (roll < 0.26) add(weighted({ ...v.trees, geant: 0 }, rng), Math.cos(a) * 150, Math.sin(a) * 120, 0.7 + rng() * 0.3);
    if (rng() < 0.65) add('buisson', Math.cos(a + 2) * 95, Math.sin(a + 2) * 80, 0.8 + rng() * 0.5);
    if (rng() < 0.4) add('rocher', Math.cos(a + 4) * 105, Math.sin(a + 4) * 90, 0.7 + rng() * 0.7);
  }

  // Une merveille par zone, dans la trouée la plus éloignée du sentier principal
  W.ZONES.forEach((z, zone) => {
    const kind = W.WONDERS[zone], far = (p) => Math.min(...main[zone].map((q) => dist(q, p))), mine = ponds.filter((p) => zoneAt(p.x, p.y) === zone).sort((a, b) => far(b) - far(a));
    for (const slack of [50, 24, 6, -25]) for (const p of mine) {
      const y = p.y + 20; if (trails.some((r) => r.pts.some((q) => dist(q, { x: p.x, y }) < W.PROP_R[kind] + slack))) continue;
      for (let i = props.length - 1; i >= 0; i--) if (dist(props[i], { x: p.x, y }) < W.PROP_R[kind] + 60 || (W.PROP_R[props[i].kind] && Math.abs(props[i].x - p.x) < 130 && props[i].y > y && props[i].y < y + 210)) props.splice(i, 1);
      props.push({ kind, x: Math.round(p.x), y: Math.round(y), s: 1, v: 0, wonder: true }); ponds.splice(ponds.indexOf(p), 1); return;
    }
  });
  // Une mare au fond d'une trouée, jamais en travers d'un chemin.
  for (const d of ponds) for (let t = 0; t < 40; t++) {
    const p = { x: d.x + (rng() - 0.5) * d.r * 2, y: d.y + (rng() - 0.5) * d.r * 2 }, s = 0.62 + rng() * 0.3;
    if (at(p.x, p.y) < 8 || trails.some((r) => r.pts.some((q) => dist(q, p) < 150 * s + (r.main ? 170 : 120))) || discs.some((k) => dist(k, p) < k.r + 160 * s)) continue;
    for (let i = props.length - 1; i >= 0; i--) if (Math.hypot(props[i].x - p.x, (props[i].y - p.y) * 1.7) < 158 * s) props.splice(i, 1);
    props.push({ kind: 'mare', x: Math.round(p.x), y: Math.round(p.y), s, v: 0 }); break;
  }

  /* ---------- Ressources et lucioles : au bord des chemins, à demi cachées ---------- */
  const nodes = [], glows = [], taken = [], calm = (p, r) => sample(wet, p.x, p.y) < -46 && discs.every((d) => d.key === 'camp' ? dist(d, p) > d.r : dist(d, p) > d.r * 0.8 + r) && taken.every((q) => dist(q, p) > 130) && props.every((q) => !W.PROP_R[q.kind] || Math.abs(q.x - p.x) > 46 || Math.abs(q.y - p.y) > 46);
  const edge = (zone, lo, hi, r) => {
    const roads = trails.filter((t) => t.zone === zone);
    for (let k = 0; k < 6000; k++) {
      const t = roads[Math.floor(rng() * roads.length)], q = t.pts[Math.floor(rng() * t.pts.length)], a = rng() * 6.28, d = 20 + rng() * (t.main ? 520 : 300), p = { x: Math.round(q.x + Math.cos(a) * d), y: Math.round(q.y + Math.sin(a) * d) }, o = at(p.x, p.y);
      if (o < lo || o > hi || zoneAt(p.x, p.y) !== zone || !inside(p, zone, 200) || !calm(p, r)) continue;
      taken.push(p); return p;
    }
    throw new Error(`aucun bord libre en zone ${zone}`);
  };
  W.ZONES.forEach((z, zone) => {
    for (const [kind, n] of Object.entries(W.NODES_PER_ZONE)) for (let k = 0; k < n; k++) { const id = `${z.id}-${kind}-${k}`; nodes.push({ id, kind, zone, ...(kind === 'coffre' ? { x: slots[id].x, y: slots[id].y } : edge(zone, -40, 26, 30)) }); }
    for (let i = 0; i < GLOWS; i++) glows.push({ id: `${z.id}-l${i}`, zone, ...edge(zone, -62, -14, 20) });
  });
  /* ---------- La vue d'abord (demande de Romain) ----------
     Toutes les plantes restent. Seuls les arbres qui passeraient au-dessus du personnage rapetissent, juste assez pour laisser voir le chemin :
     la caméra regarde depuis le sud, un arbre cache donc ce qui est au nord de lui, sur une longueur proportionnelle à sa taille. */
  const TALL = new Set(Object.values(W.GROVES).flatMap((v) => Object.keys(v.trees))), path = (x, y) => sample(way, x, y) > -14;
  for (const p of props) {
    if (!TALL.has(p.kind)) continue;
    let up = 999, near = 999;
    for (let d = 20; d <= 380 && up > 900; d += 20) for (const e of [-100, -50, 0, 50, 100]) if (path(p.x + e, p.y - d)) up = d;
    for (let r = 20; r <= 180 && near > 900; r += 20) for (let a = 0; a < 6.2; a += 0.785) if (path(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r)) near = r;
    p.s = Math.max(0.34, Math.min(p.s, up / 290, near / 135));
  }

  return { knots, field, wet, rivers, bridges, trails, discs, slots, props, nodes, glows, along, beside };
}
/** File de priorité : le plus petit d'abord. */
function push(h, v) { let i = h.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= v[0]) break; h[i] = h[p]; i = p; } h[i] = v; }
function pop(h) { const top = h[0], v = h.pop(); if (h.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= h.length) break; if (c + 1 < h.length && h[c + 1][0] < h[c][0]) c++; if (h[c][0] >= v[0]) break; h[i] = h[c]; i = c; } h[i] = v; } return top; }

/* ---------- Écriture ---------- */
const tries = Number(process.argv[2]) || 40, first = Number(process.argv[3]) || 90210; let best = null;
for (let i = 0; i < tries; i++) { try { const m = make(first + i, 0); if (!best || m.knots < best.knots) { best = { knots: m.knots, seed: first + i }; console.log('essai', i, 'graine', first + i, ':', m.knots); } if (!m.knots) break; } catch (e) { if (!/aucun/.test(e.message)) throw e; } }
const m = make(best.seed), b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'), grid = (f) => b64(Uint8Array.from(f, (v) => Math.max(0, Math.min(255, Math.round((v - FLOOR) / STEP_V))))), flat = (l) => l.flatMap((p) => [Math.round(p.x), Math.round(p.y)]), line = (t) => ({ ...t, deep: undefined, pts: flat(t.pts) });
const kinds = [...new Set(m.props.map((p) => p.kind))], raw = new Uint16Array(m.props.length * 5); m.props.forEach((p, i) => raw.set([kinds.indexOf(p.kind), p.x, p.y, Math.round(p.s * 1000), p.v || 0], i * 5));
const out = { field: grid(m.field), wet: grid(m.wet), kinds, props: b64(raw), wonders: m.props.flatMap((p, i) => (p.wonder ? [i] : [])), trails: m.trails.map(line), rivers: m.rivers.map((r) => ({ w: r.w, wide: r.pts.map((p) => Math.round(p.w)), pts: flat(r.pts) })), bridges: m.bridges.map(line), discs: m.discs, slots: m.slots, nodes: m.nodes, glows: m.glows };
fs.writeFileSync(file, `// Écrit par tools/terre.mjs, graine ${best.seed}. Ne pas modifier à la main.\nexport default ${JSON.stringify(out)};\n`);
console.log(`land.js : ${Math.round(fs.statSync(file).size / 1024)} Ko, ${m.props.length} plantes, ${m.trails.length} chemins, ${m.bridges.length} ponts, reste ${best.knots}`);
