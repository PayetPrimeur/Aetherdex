// La carte : zones, sentiers, clairières, forêt. Lecture seule, sans affichage ni sauvegarde.
// Elle est construite à l'avance par tools/terre.mjs (trop long pour un téléphone) et rangée dans js/data/land.js.
import * as W from '../data/world-config.js';
import LAND from '../data/land.js';
import * as City from '../data/city.js';
import { KINDS, SITES } from '../data/explore-config.js';

/** Bosquet d'un point : grandes taches irrégulières d'environ 1000 de large, jamais deux semblables côte à côte. */
export function groveAt(x, y) {
  const C = 1500, a = x + Math.sin(y / 260) * 130, b = y + Math.sin(x / 300) * 130, i0 = Math.floor(a / C), j0 = Math.floor(b / C); let best = 0, gap = Infinity;
  for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) { const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5, k = Math.sin(i * 269.5 + j * 183.3) * 24634.6, d = ((i + 0.2 + (h - Math.floor(h)) * 0.6) * C - a) ** 2 + ((j + 0.2 + (k - Math.floor(k)) * 0.6) * C - b) ** 2; if (d < gap) { gap = d; best = (((i + j * 2) % 6) + 6) % 6; } }
  return best;
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** Zone d'un point : -1 = la ville. La plus proche, avec des frontières ondulées. */
export function zoneAt(x, y) {
  if (City.ring(x, y) < 1.05 + Math.sin(x / 130) * 0.008) return -1;
  const a = x + Math.sin(y / 290) * 90 + Math.sin(y / 97) * 25, b = y + Math.sin(x / 330) * 90 + Math.sin(x / 110) * 25;
  let best = 0, gap = Infinity;
  W.ZONES.forEach((z, i) => { const d = (z.at[0] - a) ** 2 + (z.at[1] - b) ** 2; if (d < gap) { gap = d; best = i; } });
  return best;
}
/* ---------- Champ d'ouverture : positif = dégagé, négatif = profondeur dans la forêt ---------- */
/** De la place autour des chemins (demande de Romain : se balader sans se sentir enfermé). Demi-largeur de prairie de la route principale et des petits chemins ;
    ROUTE, SENTE : demi-largeur de terre, au milieu. La forêt ne commence qu'au-delà de la prairie. */
export const ROAD = 470, LANE = 250, ROUTE = 100, SENTE = 62;
export const GRID = 40, THICK = -88;                       // au-delà de THICK, la forêt ne se traverse plus
export const NX = W.WIDTH / GRID + 1, NY = W.HEIGHT / GRID + 1, FLOOR = -400, STEP_V = 2.6;

/** Remet la carte en état : octets → hauteurs, plantes et points. */
function open() {
  const bytes = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0)), grid = (b) => { const u = bytes(b), f = new Float32Array(u.length); for (let i = 0; i < u.length; i++) f[i] = FLOOR + u[i] * STEP_V; return f; };
  const pts = (l) => { const out = []; for (let i = 0; i < l.length; i += 2) out.push({ x: l[i], y: l[i + 1] }); return out; }, line = (t) => ({ ...t, pts: pts(t.pts) });
  const raw = new Uint16Array(bytes(LAND.props).buffer), props = []; for (let i = 0; i < raw.length; i += 5) props.push({ kind: LAND.kinds[raw[i]], x: raw[i + 1], y: raw[i + 2], s: raw[i + 3] / 1000, v: raw[i + 4] }); for (const i of LAND.wonders) props[i].wonder = true;
  const trails = LAND.trails.map(line), main = W.ZONES.map((_, i) => trails[i].pts);
  const along = (zone, t) => { const l = main[zone], k = Math.min(l.length - 1.001, Math.max(0, t * (l.length - 1))), i = Math.floor(k), f = k - i; return { x: l[i].x + (l[i + 1].x - l[i].x) * f, y: l[i].y + (l[i + 1].y - l[i].y) * f }; };
  /** Point au bord du sentier principal, à d du milieu. */
  const beside = (zone, t, d) => { const a = along(zone, t - 0.02), b = along(zone, t + 0.02), p = along(zone, t), n = dist(a, b) || 1; return { x: Math.round(p.x - (b.y - a.y) / n * d), y: Math.round(p.y + (b.x - a.x) / n * d) }; };
  // La ville (data/city.js) se pose sur la carte : sol dégagé, forêt repoussée, arbres de jardin, rues à la place des anciens sentiers
  const field = grid(LAND.field), C = City.CITY, TALL = new Set(['chene', 'hetre', 'bouleau', 'pommier', 'cerisier', 'pin', 'sapin', 'erable', 'saule', 'peuplier', 'geant']), BULKY = new Set(['buisson', 'hortensia', 'rosier', 'baies', 'bruyere', 'rocher']), kept = props.filter((p) => City.ring(p.x, p.y) > (TALL.has(p.kind) && p.y > C.y + 500 ? 1.3 : 1.075));   // rien de haut au sud : la caméra regarde par là
  for (let j = Math.floor((C.y - C.b * 1.3) / GRID); j <= Math.min(NY - 1, (C.y + C.b * 1.3) / GRID); j++) for (let i = Math.floor((C.x - C.a * 1.3) / GRID); i <= (C.x + C.a * 1.3) / GRID; i++) { const o = (1.045 - City.ring(i * GRID, j * GRID)) * C.b, k = j * NX + i; field[k] = Math.max(field[k], Math.min(260, o)); }
  kept.push(...City.GREEN.map((g) => ({ kind: g.kind, x: Math.round(City.CENTER.x + g.x), y: Math.round(City.CENTER.y + g.y), s: g.s, v: g.v })));
  // Un parvis devant chaque monument géant : la forêt s'écarte autour de lui, on n'en fait pas le tour par derrière
  for (const z of W.ZONES) { const s = LAND.slots[`mark-${z.id}`], x = s.x + z.landmark.at[0], y = s.y + z.landmark.at[1], far = (px, py) => Math.hypot(px - x, (py - y) * (py < y ? 2.6 : 1)); for (let j = Math.floor((y - 300) / GRID); j <= (y + 520) / GRID; j++) for (let i = Math.floor((x - 520) / GRID); i <= (x + 520) / GRID; i++) { const k = j * NX + i, o = 430 - far(i * GRID, j * GRID); if (o > -60) field[k] = Math.max(field[k], Math.min(180, o)); } for (let i = kept.length - 1; i >= 0; i--) { const p = kept[i], d = Math.hypot(p.x - x, p.y - y); if (d < 330 || (TALL.has(p.kind) && p.y > y && d < 1000 && Math.abs(p.x - x) < 470) || (d < 430 && TALL.has(p.kind))) kept.splice(i, 1); } }
  // Chaque mécanisme se voit en entier : rien dessus, aucun arbre juste au sud
  for (const s of SITES) { const q = LAND.slots[s.id], R = KINDS[s.kind].room; for (let i = kept.length - 1; i >= 0; i--) { const p = kept[i], dx = Math.abs(p.x - q.x), dy = p.y - q.y; if (Math.hypot(dx, dy) < R * 0.98 || (TALL.has(p.kind) && dx < R + 170 && dy > -90 && dy < R + 620) || (BULKY.has(p.kind) && dx < R + 30 && dy > 0 && dy < R + 90)) kept.splice(i, 1); } }
  const roads = trails.filter((t) => !t.spur); for (const w of City.WAYS) { if (w.key === 'nord' || w.key === 'est') continue; const l = []; for (let i = 0; i < w.pts.length - 1; i++) { const [a, b] = [w.pts[i], w.pts[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 36)); for (let k = 0; k < n; k++) l.push({ x: City.CENTER.x + a[0] + (b[0] - a[0]) * k / n, y: City.CENTER.y + a[1] + (b[1] - a[1]) * k / n }); } roads.push({ zone: -1, w: w.w, spur: w.key, pts: l }); }
  return { field, wet: grid(LAND.wet), rivers: LAND.rivers.map((r) => ({ w: r.w, pts: pts(r.pts).map((p, i) => ({ ...p, w: r.wide[i] })) })), bridges: LAND.bridges.map(line), trails: roads, discs: LAND.discs.filter((d) => d.key !== 'camp'), slots: { ...LAND.slots, ...City.SPOTS }, props: kept, nodes: LAND.nodes, glows: LAND.glows, along, beside };
}
export function sample(f, x, y) {
  const a = Math.min(NX - 1.001, Math.max(0, x / GRID)), b = Math.min(NY - 1.001, Math.max(0, y / GRID)), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = j * NX + i;
  return (f[k] * (1 - u) + f[k + 1] * u) * (1 - v) + (f[k + NX] * (1 - u) + f[k + NX + 1] * u) * v;
}
let made = null;
export const land = () => (made ||= open());
/** Ouverture en un point : 60 au milieu d'un sentier, 0 à la lisière, -88 et moins dans les fourrés. */
export const openness = (x, y) => sample(land().field, x, y);
/** Eau : positif dans la rivière, négatif sur la berge. */
export const depthOf = (x, y) => sample(land().wet, x, y);
/** Passage sur lequel on se trouve : { b, x, y, d, k }, d = écart à son axe, k = avancée de 0 à 1. */
export function deckAt(x, y, margin = 0) {
  let best = null;
  for (const b of land().bridges) { const c = b.pts[b.pts.length >> 1]; if (Math.abs(c.x - x) > 700 || Math.abs(c.y - y) > 700) continue; for (let i = 0; i < b.pts.length - 1; i++) { const p = b.pts[i], q = b.pts[i + 1], ux = q.x - p.x, uy = q.y - p.y, t = Math.max(0, Math.min(1, ((x - p.x) * ux + (y - p.y) * uy) / (ux * ux + uy * uy || 1))), X = p.x + ux * t, Y = p.y + uy * t, d = Math.hypot(x - X, y - Y); if (d <= b.w + margin && (!best || d < best.d)) best = { b, x: X, y: Y, d, k: (i + t) / (b.pts.length - 1) }; } }
  return best;
}
export const slot = (key) => land().slots[key];
