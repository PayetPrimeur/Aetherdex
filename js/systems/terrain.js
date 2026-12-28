// Construction de la carte : zones, sentiers, clairières, forêt. Toujours la même (graine fixe), sans affichage ni sauvegarde.
// 1. chaque zone reçoit un sentier principal sinueux ; 2. ses lieux se cachent dans des clairières loin de ce sentier ;
// 3. de petits chemins relient tout, avec des boucles ; 4. la forêt remplit le reste.
import * as W from '../data/world-config.js';
import { DETOURS, EXTRAS } from '../data/zones-config.js';
import { NPCS, QUESTS } from '../data/story-config.js';
import { GLOWS, KINDS, LEVEL, SITES } from '../data/explore-config.js';
import { seeded, weighted } from '../core/rng.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** Zone d'un point : -1 = campement. La plus proche, avec des frontières ondulées. */
export function zoneAt(x, y) {
  if (Math.hypot(x - W.CAMP.x, y - W.CAMP.y) < W.CAMP.r + 150 + Math.sin(x / 130) * 25) return -1;
  const a = x + Math.sin(y / 290) * 90 + Math.sin(y / 97) * 25, b = y + Math.sin(x / 330) * 90 + Math.sin(x / 110) * 25;
  let best = 0, gap = Infinity;
  W.ZONES.forEach((z, i) => { const d = (z.at[0] - a) ** 2 + (z.at[1] - b) ** 2; if (d < gap) { gap = d; best = i; } });
  return best;
}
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

/* ---------- Champ d'ouverture : positif = dégagé, négatif = profondeur dans la forêt ---------- */
export const GRID = 40, THICK = -88;                       // au-delà de THICK, la forêt ne se traverse plus
const NX = W.WIDTH / GRID + 1, NY = W.HEIGHT / GRID + 1, FLOOR = -400;

function make() {
  const rng = seeded(90210), field = new Float32Array(NX * NY).fill(FLOOR), trails = [], discs = [], slots = {};
  const splat = (x, y, r) => {
    const reach = r + 280, x0 = Math.max(0, Math.floor((x - reach) / GRID)), x1 = Math.min(NX - 1, Math.ceil((x + reach) / GRID)), y0 = Math.max(0, Math.floor((y - reach) / GRID)), y1 = Math.min(NY - 1, Math.ceil((y + reach) / GRID));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const v = r - Math.hypot(i * GRID - x, j * GRID - y); if (v > field[j * NX + i]) field[j * NX + i] = v; }
  };
  const inside = (p, zone, m) => p.x > m && p.y > m && p.x < W.WIDTH - m && p.y < W.HEIGHT - m && zoneAt(p.x, p.y) === zone;

  /* Sentiers principaux */
  const main = W.ZONES.map((z, i) => {
    const from = gate(i - 1, i), to = i + 1 < W.ZONES.length ? gate(i, i + 1) : { x: z.at[0] + 250, y: z.at[1] - 620 }, c = center(i), way = [from], sway = i % 2 ? 1 : -1;
    // Il part d'un côté, repasse de l'autre, et fait le tour du centre : jamais droit au but.
    const legs = [[0.22, 620 * sway], [0.42, -120 * sway], [0.6, -640 * sway], [0.82, 260 * sway]], dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy) || 1;
    for (const [t, side] of legs) {
      for (let k = 1; k > 0; k -= 0.1) {
        const bend = Math.sin(t * Math.PI), p = { x: from.x + dx * t + (c.x - (from.x + to.x) / 2) * bend - dy / len * side * k, y: from.y + dy * t + (c.y - (from.y + to.y) / 2) * bend + dx / len * side * k };
        if (inside(p, i, 330)) { way.push(p); break; }
      }
    }
    way.push(to);
    return curve(way);
  });
  main.forEach((pts, zone) => { trails.push({ zone, pts, w: 62, main: true }); });
  trails.push({ zone: -1, w: 62, main: true, pts: curve([{ x: W.CAMP.x, y: W.CAMP.y + 60 }, { x: W.CAMP.x + 90, y: W.CAMP.y - 420 }, main[0][0]]) });
  const along = (zone, t) => { const l = main[zone], k = Math.min(l.length - 1.001, Math.max(0, t * (l.length - 1))), i = Math.floor(k), f = k - i; return { x: l[i].x + (l[i + 1].x - l[i].x) * f, y: l[i].y + (l[i + 1].y - l[i].y) * f }; };
  /** Point au bord du sentier principal, à d du milieu. */
  const beside = (zone, t, d) => { const a = along(zone, t - 0.02), b = along(zone, t + 0.02), p = along(zone, t), n = dist(a, b) || 1; return { x: Math.round(p.x - (b.y - a.y) / n * d), y: Math.round(p.y + (b.x - a.x) / n * d) }; };

  const put = (key, p, r) => { slots[key] = { x: Math.round(p.x), y: Math.round(p.y), r }; discs.push({ ...slots[key], key }); };
  discs.push({ x: W.CAMP.x, y: W.CAMP.y, r: W.CAMP.r, key: 'camp' });
  for (const [id, c] of Object.entries(NPCS)) if (c.zone >= 0) put(`npc-${id}`, beside(c.zone, 0.1, 74), 105);
  for (const z of Object.keys(EXTRAS)) put(`lamp-${z}`, beside(W.ZONES.findIndex((k) => k.id === z), 0.9, 78), 110);
  put('gardien', along(W.ZONES.length - 1, 0.985), 250);

  /* Lieux cachés : loin du sentier principal, loin les uns des autres */
  W.ZONES.forEach((z, zone) => {
    const want = [[`mark-${z.id}`, 185], ...SITES.filter((s) => s.zone === zone).map((s) => [s.id, KINDS[s.kind].room]), ...DETOURS.filter((d) => d.zone === z.id).map((d) => [`det-${d.id}`, 125]), ...(EXTRAS[z.id] ? [[`exp-${z.id}`, 130]] : []),
      ...QUESTS.filter((q) => q.kind === 'find' && NPCS[q.npc].zone === zone).flatMap((q) => q.spots.map((_, i) => [`find-${q.id}-${i}`, 75])), ...Array.from({ length: W.NODES_PER_ZONE.coffre }, (_, i) => [`${z.id}-coffre-${i}`, 62])].sort((a, b) => b[1] - a[1]);
    const c = center(zone);
    for (const [key, r] of want) {
      let best = null, score = -1;
      for (let t = 0, ok = 0; t < 2600 && ok < 26; t++) {
        const ease = Math.max(0.35, 1 - t / 2600), p = { x: c.x + (rng() - 0.5) * 3300, y: c.y + (rng() - 0.5) * 3300 };
        if (!inside(p, zone, 280 + r) || [0, 1, 2, 3, 4, 5].some((k) => zoneAt(p.x + Math.cos(k * 1.05) * (r + 60), p.y + Math.sin(k * 1.05) * (r + 60)) !== zone)) continue;
        const road = Math.min(...main[zone].map((q) => dist(q, p))) - r, room = Math.min(...discs.map((d) => dist(d, p) - d.r - r));
        if (road < 170 * ease || room < 130 * ease) continue;
        ok++;
        const v = Math.min(room, road * 1.3, 520) - Math.max(0, dist(p, c) - 1300) * 0.4;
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
  const wiggle = (a, b) => { const n = Math.max(1, Math.round(dist(a, b) / 260)), pts = [a]; for (let i = 1; i < n; i++) { const t = i / n, o = (rng() - 0.5) * 170, d = dist(a, b); pts.push({ x: a.x + (b.x - a.x) * t - (b.y - a.y) / d * o, y: a.y + (b.y - a.y) * t + (b.x - a.x) / d * o }); } pts.push(b); return curve(pts); };
  W.ZONES.forEach((_, zone) => {
    const mine = Object.entries(slots).filter(([k, s]) => k !== 'gardien' && !k.startsWith('npc-') && !k.startsWith('lamp-') && zoneAt(s.x, s.y) === zone).map(([key, s]) => ({ key, ...s }));
    const net = main[zone].filter((_, i) => i % 4 === 0).map((p) => ({ ...p })), left = [...mine];
    while (left.length) {
      let pickd = null;
      for (const s of left) for (const p of net) { const d = dist(s, p) - s.r; if (!pickd || d < pickd.d) pickd = { d, s, p }; }
      const { s, p } = pickd, pts = wiggle(p, s);
      trails.push({ zone, pts, w: s.r > 100 ? 40 : 34, faint: true }); left.splice(left.indexOf(s), 1);
      net.push({ x: s.x, y: s.y }, ...pts.filter((_, i) => i % 5 === 2));
    }
    for (const s of mine) { const o = mine.filter((k) => k !== s && dist(k, s) < 1000).sort((a, b) => dist(a, s) - dist(b, s))[1]; if (o && rng() < 0.6) trails.push({ zone, pts: wiggle(s, o), w: 36, faint: true }); }
  });
  for (const [a, b] of W.SHORTCUTS) {
    const g = gate(a, b), end = (i) => (i < 0 ? { x: W.CAMP.x, y: W.CAMP.y } : main[i].reduce((m, p) => (dist(p, g) < dist(m, g) ? p : m)));
    trails.push({ zone: b, pts: [...wiggle(end(a), g), ...wiggle(g, end(b))], w: 40, faint: true, link: [a, b] });
  }

  /* Trouées sans rien à y faire : la forêt respire, avec parfois une mare */
  const ponds = [];
  W.ZONES.forEach((_, zone) => {
    const roads = trails.filter((t) => t.zone === zone);
    for (let k = 0, n = 0; k < 400 && n < 7; k++) {
      const t = roads[Math.floor(rng() * roads.length)], q = t.pts[Math.floor(rng() * t.pts.length)], r = 110 + rng() * 110, a = rng() * 6.28, p = { x: q.x + Math.cos(a) * r * 0.8, y: q.y + Math.sin(a) * r * 0.8, r };
      if (!inside(p, zone, 300) || discs.some((d) => dist(d, p) < d.r + r + 30) || ponds.some((d) => dist(d, p) < d.r + r + 200)) continue;
      ponds.push(p); n++;
    }
  });
  for (const d of ponds) for (let k = 0; k < 5; k++) splat(d.x + Math.cos(k * 1.3) * d.r * 0.35, d.y + Math.sin(k * 1.3) * d.r * 0.35, d.r * 0.75);
  for (const t of trails) t.pts.forEach((p, i) => splat(p.x, p.y, t.w * (1 + 0.22 * Math.sin(i * 0.7 + p.x / 90))));
  for (const d of discs) for (let k = 0; k < 7; k++) { const a = k * 0.9, o = k ? d.r * 0.22 : 0; splat(d.x + Math.cos(a) * o, d.y + Math.sin(a) * o, d.r * (k ? 0.86 : 1)); }
  for (const s of Object.values(slots)) for (const f of s.fires || []) splat(f.x, f.y, 66);

  /* ---------- Végétation ---------- */
  const at = (x, y) => sample(field, x, y), props = [], STEP = 74;
  for (let j = 0; j * STEP < W.HEIGHT; j++) for (let i = 0; i * STEP < W.WIDTH; i++) {
    const x = (i + (j % 2) / 2) * STEP + (rng() - 0.5) * 44, y = j * STEP + (rng() - 0.5) * 44, o = at(x, y), roll = rng(), zone = Math.max(0, zoneAt(x, y)), z = W.ZONES[zone];
    let kind = null, s = 0.85 + rng() * 0.45;
    // Un bosquet clairsemé par endroits, pour que la forêt respire.
    const thin = Math.sin(x / 410 + 2) + Math.sin(y / 370) + Math.sin((x + y) / 620) > 1.5;
    if (o < -34) { if (roll < (o < THICK ? 0.95 : thin ? 0.34 : 0.72)) { const deep = o < -78; kind = weighted(deep ? z.trees : { ...z.trees, chene: 0 }, rng); s = deep ? 0.95 + rng() * 0.55 + Math.min(0.25, -o / 1200) : 0.75 + rng() * 0.4; } else if (o > THICK - 40) kind = weighted(z.under, rng); }
    else if (o < 14) { if (roll < 0.72) kind = weighted(z.under, rng); }
    else if (roll < 0.3) kind = weighted(z.field, rng);
    if (!kind) continue;
    // Les lieux restent praticables : rien au milieu, mais une couronne de verdure qui les cache.
    const spot = discs.find((d) => dist(d, { x, y }) < d.r + 20);
    if (spot && (dist(spot, { x, y }) < spot.r * 0.86 || W.PROP_R[kind])) { if (spot.key !== 'camp' || W.PROP_R[kind] || rng() < 0.5) continue; }
    if (W.PROP_R[kind] && o > -26) continue;
    props.push({ kind, x: Math.round(x), y: Math.round(y), s, v: Math.floor(rng() * 3) });
  }

  // Une mare au fond d'une trouée, jamais en travers d'un chemin.
  for (const d of ponds) for (let t = 0; t < 40; t++) {
    const p = { x: d.x + (rng() - 0.5) * d.r * 2, y: d.y + (rng() - 0.5) * d.r * 2 }, s = 0.62 + rng() * 0.3;
    if (at(p.x, p.y) < 8 || trails.some((r) => r.pts.some((q) => dist(q, p) < 150 * s + (r.main ? 62 : 44))) || discs.some((k) => dist(k, p) < k.r + 160 * s)) continue;
    for (let i = props.length - 1; i >= 0; i--) if (Math.hypot(props[i].x - p.x, (props[i].y - p.y) * 1.7) < 158 * s) props.splice(i, 1);
    props.push({ kind: 'mare', x: Math.round(p.x), y: Math.round(p.y), s, v: 0 }); break;
  }

  /* ---------- Ressources et lucioles : au bord des chemins, à demi cachées ---------- */
  const nodes = [], glows = [], taken = [], calm = (p, r) => discs.every((d) => d.key === 'camp' ? dist(d, p) > d.r : dist(d, p) > d.r * 0.8 + r) && taken.every((q) => dist(q, p) > 130) && props.every((q) => !W.PROP_R[q.kind] || Math.abs(q.x - p.x) > 46 || Math.abs(q.y - p.y) > 46);
  const edge = (zone, lo, hi, r) => {
    const roads = trails.filter((t) => t.zone === zone);
    for (let k = 0; k < 6000; k++) {
      const t = roads[Math.floor(rng() * roads.length)], q = t.pts[Math.floor(rng() * t.pts.length)], a = rng() * 6.28, d = 20 + rng() * 130, p = { x: Math.round(q.x + Math.cos(a) * d), y: Math.round(q.y + Math.sin(a) * d) }, o = at(p.x, p.y);
      if (o < lo || o > hi || zoneAt(p.x, p.y) !== zone || !inside(p, zone, 200) || !calm(p, r)) continue;
      taken.push(p); return p;
    }
    throw new Error(`aucun bord libre en zone ${zone}`);
  };
  W.ZONES.forEach((z, zone) => {
    for (const [kind, n] of Object.entries(W.NODES_PER_ZONE)) for (let k = 0; k < n; k++) { const id = `${z.id}-${kind}-${k}`; nodes.push({ id, kind, zone, ...(kind === 'coffre' ? { x: slots[id].x, y: slots[id].y } : edge(zone, -40, 26, 30)) }); }
    for (let i = 0; i < GLOWS; i++) glows.push({ id: `${z.id}-l${i}`, zone, ...edge(zone, -62, -14, 20) });
  });
  return { field, trails, discs, slots, props, nodes, glows, along, beside };
}
function sample(f, x, y) {
  const a = Math.min(NX - 1.001, Math.max(0, x / GRID)), b = Math.min(NY - 1.001, Math.max(0, y / GRID)), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = j * NX + i;
  return (f[k] * (1 - u) + f[k + 1] * u) * (1 - v) + (f[k + NX] * (1 - u) + f[k + NX + 1] * u) * v;
}
let made = null;
export const land = () => (made ||= make());
/** Ouverture en un point : 60 au milieu d'un sentier, 0 à la lisière, -88 et moins dans les fourrés. */
export const openness = (x, y) => sample(land().field, x, y);
export const slot = (key) => land().slots[key];
