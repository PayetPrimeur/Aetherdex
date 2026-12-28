// Ce qui n'est pas un objet debout : sol en perspective, sentiers, brume.
import * as C from './camera.js';
import * as W from '../data/world-config.js';
import * as World from '../systems/world.js';
import * as Art from './world-art.js';
import { seeded } from '../core/rng.js';

const { cam } = C;
let g, dpr = 1;
export const use = (ctx, ratio) => { g = ctx; dpr = ratio; };
const flat = () => g.setTransform(dpr, 0, 0, dpr, 0, 0);

/* ---------- Sol ---------- */
/** Motif provisoire : mousse et terre, sans raccord. Remplacé par art/monde/sol-<biome> dès qu'il existe. */
let moss = null;
function mossTile() {
  if (moss) return moss;
  const c = moss = document.createElement('canvas'), n = c.width = c.height = 512, t = c.getContext('2d'), r = seeded(77);
  for (let i = 0; i < 420; i++) {
    const x = r() * n, y = r() * n, a = 14 + r() * 52, b = a * (0.4 + r() * 0.5), k = r();
    t.fillStyle = k < 0.42 ? '#0d1f24' : k < 0.8 ? '#8fb48a' : '#e6c79a'; t.globalAlpha = k < 0.42 ? 0.13 : 0.075;
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { t.beginPath(); t.ellipse(x + ox, y + oy, a, b, k * 6, 0, 7); t.fill(); }
  }
  for (let i = 0; i < 900; i++) { t.globalAlpha = 0.16 + r() * 0.16; t.strokeStyle = r() < 0.5 ? '#a8cf9c' : '#16302c'; t.lineWidth = 2; const x = 6 + r() * (n - 12), y = 12 + r() * (n - 14); t.beginPath(); t.moveTo(x, y); t.lineTo(x + r() * 6 - 3, y - 5 - r() * 6); t.stroke(); }
  return moss;
}
let pat = null, patOf = null;
const mix = (a, b, k) => { const n = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return `rgb(${[0, 1, 2].map((i) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * k)).join(',')})`; };
export function land() {
  flat();
  const im = Art.ground(W.BIOMES[0].id) || mossTile();
  g.fillStyle = W.BIOMES[0].ground; g.fillRect(0, 0, cam.w, cam.h);
  if (patOf !== im) { pat = g.createPattern(im, 'repeat'); patOf = im; }
  g.fillStyle = pat;
  // Une bande de quelques pixels à la fois : fine au loin, plus large de près.
  for (let y = 0; y < cam.h;) { const h = 3 + 5 * y / cam.h; flat(); g.beginPath(); g.rect(0, y, cam.w, h + 0.6); C.band(g, dpr, C.rowV(y + h / 2)); g.fill(); y += h; }
  flat();
}
/** Ruban posé sur le sol : points du monde, largeur réelle (nombre, ou fonction du point), hauteur facultative selon l'avancée. */
export function ribbon(pts, width, color, alpha, lift = null) {
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, w = typeof width === 'function' ? width(pts[i]) : width, nx = -(b.y - a.y) / d * w / 2, ny = (b.x - a.x) / d * w / 2, h = lift ? lift(i / (pts.length - 1)) : 0;
    const l = C.project(pts[i].x + nx, pts[i].y + ny, h), r = C.project(pts[i].x - nx, pts[i].y - ny, h);
    if (l && r) { L.push(l); R.unshift(r); }
  }
  if (L.length < 2) return;
  flat(); g.globalAlpha = alpha; g.fillStyle = color; g.beginPath(); [...L, ...R].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.y)); g.closePath(); g.fill(); g.globalAlpha = 1;
}
/** Tache douce, pour teinter le sol d'un bosquet à l'autre. */
const spots = {};
export function patch(x, y, r, color, alpha) {
  const p = C.project(x, y); if (!p) return;
  const c = spots[color] ||= (() => { const k = document.createElement('canvas'); k.width = k.height = 64; const t = k.getContext('2d'), gr = t.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, color); gr.addColorStop(0.5, color + '99'); gr.addColorStop(1, color + '00'); t.fillStyle = gr; t.fillRect(0, 0, 64, 64); return k; })();
  flat(); g.globalAlpha = alpha; g.drawImage(c, p.x - r * p.s, p.y - r * p.s * 0.8, r * 2 * p.s, r * 1.6 * p.s); g.globalAlpha = 1;
}
/* ---------- Eau et passages ---------- */
let reaches = null;
const close = (p, m = 0) => Math.abs(p.x - cam.x) < 1500 + m && p.y > cam.y - C.FAR - 200 && p.y < cam.y + 900;
export function rivers(clock) {
  const [deep, water, light] = W.BIOMES[0].water;
  reaches ||= World.map().rivers.flatMap((r) => { const out = []; for (let i = 0; i < r.pts.length - 1; i += 10) out.push({ pts: r.pts.slice(i, i + 11), from: i }); return out; });
  const near = reaches.filter((r) => close(r.pts[r.pts.length >> 1], 300));
  for (const [w, c, a] of [[(p) => p.w * 2 + 58, '#a89f7c', 0.32], [(p) => p.w * 2 + 22, '#2a4a48', 0.75], [(p) => p.w * 2, deep, 1], [(p) => p.w * 1.62, water, 0.75], [(p) => p.w * 0.8, light, 0.3]]) for (const r of near) ribbon(r.pts, w, c, a);
  // Reflets qui descendent le courant
  flat(); g.lineCap = 'round'; g.strokeStyle = '#eafffb';
  for (const r of near) for (let i = 0; i < r.pts.length - 1; i++) for (let n = 0; n < 2; n++) {
    const k = r.from + i, t = (clock * 0.55 + k * 0.37 + n * 0.5) % 1, a = r.pts[i], b = r.pts[i + 1], side = Math.sin(k * 12.9 + n * 4) * a.w * 0.72, d = Math.hypot(b.x - a.x, b.y - a.y) || 1, ox = -(b.y - a.y) / d * side, oy = (b.x - a.x) / d * side;
    const p = C.project(a.x + (b.x - a.x) * t + ox, a.y + (b.y - a.y) * t + oy), q = C.project(a.x + (b.x - a.x) * (t + 0.55) + ox, a.y + (b.y - a.y) * (t + 0.55) + oy); if (!p || !q) continue;
    g.globalAlpha = Math.sin(t * 3.14) * 0.5; g.lineWidth = 2.6 * p.s; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke();
  }
  g.globalAlpha = 1;
}
const WOOD = { pont: ['#4a3227', '#a47850', '#c79b6c'], cordes: ['#3d3129', '#8d7257', '#ab8f6d'], rondin: ['#3a2c24', '#7a5a42', '#8fb067'] };
/** Ponts, passerelles de corde, troncs couchés et gués. Les garde-corps reviennent dans items : on passe entre eux. */
export function bridges(items, lights) {
  for (const b of World.map().bridges) {
    const c = b.pts[b.pts.length >> 1]; if (!close(c)) continue;
    const n = b.pts.length - 1, up = (k) => World.rise(b, k);
    if (b.kind === 'gue') {
      World.stones(b).forEach((p, i) => { const dip = p.dip || 0, q = C.project(p.x, p.y); if (!q) return; const r = (25 + (i * 7) % 6) * q.s; flat(); for (const [dx, dy, m, col, a] of [[0, 4, 1.3 + dip * 0.5, '#d6fbff', 0.32 + dip * 0.3], [0, 6, 1.05, '#2f3a38', 1], [0, -4 + dip * 7, 1, '#7c857c', 1], [-3, -7 + dip * 7, 0.7, '#a3ab9c', 1], [6, -3 + dip * 7, 0.3, '#5f8a4c', 1]]) { g.globalAlpha = a; g.fillStyle = col; g.beginPath(); g.ellipse(q.x + dx * q.s, q.y + dy * q.s, r * m, r * m * 0.66, 0, 0, 7); g.fill(); } g.globalAlpha = 1; });
      continue;
    }
    const [dark, mid, lit] = WOOD[b.kind];
    ribbon(b.pts, b.w * 2 + 10, '#04141a', 0.38); ribbon(b.pts, b.w * 2 + 4, dark, 1, (k) => up(k) - 9); ribbon(b.pts, b.w * 2, mid, 1, up);
    flat(); g.lineCap = 'butt';
    const edge = (i, f, side) => { const a = b.pts[i], z = b.pts[Math.min(n, i + 1)], e = b.pts[Math.max(0, i - 1)], d = Math.hypot(z.x - e.x, z.y - e.y) || 1, k = Math.min(1, (i + f) / n); return { x: a.x + (z.x - a.x) * f - (z.y - e.y) / d * b.w * side, y: a.y + (z.y - a.y) * f + (z.x - e.x) / d * b.w * side, h: up(k) }; };
    if (b.kind === 'rondin') { for (const [s, w] of [[-0.62, 7], [-0.1, 5], [0.45, 7]]) for (let i = 0; i < n; i++) { const p = edge(i, 0, s), q = edge(i, 1, s), P = C.project(p.x, p.y, p.h), Q = C.project(q.x, q.y, q.h); if (P && Q) { g.strokeStyle = s < 0 ? lit : dark; g.globalAlpha = 0.6; g.lineWidth = w * P.s; g.beginPath(); g.moveTo(P.x, P.y); g.lineTo(Q.x, Q.y); g.stroke(); } } g.globalAlpha = 1; continue; }
    for (let i = 0; i < n; i++) for (const f of [0, 0.5]) { const l = edge(i, f, 1), r = edge(i, f, -1), P = C.project(l.x, l.y, l.h), Q = C.project(r.x, r.y, r.h); if (!P || !Q) continue; g.strokeStyle = dark; g.globalAlpha = 0.85; g.lineWidth = 2.6 * P.s; g.beginPath(); g.moveTo(P.x, P.y); g.lineTo(Q.x, Q.y); g.stroke(); g.strokeStyle = lit; g.globalAlpha = 0.4; g.lineWidth = 3 * P.s; g.beginPath(); g.moveTo(P.x, P.y + 4 * P.s); g.lineTo(Q.x, Q.y + 4 * P.s); g.stroke(); }
    g.globalAlpha = 1;
    // Garde-corps : poteaux tous les quelques pas, corde ou main courante, lanternes aux entrées
    const step = b.kind === 'pont' ? 2 : 3;
    for (const side of [1, -1]) for (let i = 0; i <= n; i += step) {
      const p = edge(Math.min(i, n), 0, side), j = Math.min(n, i + step), q = edge(j, 0, side), end = i === 0 || i + step > n, H = b.kind === 'pont' ? 34 : 28;
      items.push([p.y + (side > 0 ? 1 : 0), () => {
        const x = p.x, y = p.y - p.h, X = q.x, Y = q.y - q.h; g.lineCap = 'round';
        if (j > i) { const sag = b.kind === 'pont' ? -2 : 11; for (const [o, w] of [[H, b.kind === 'pont' ? 6 : 3], [H * 0.5, 3]]) { g.strokeStyle = b.kind === 'pont' ? mid : '#d9c6a0'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y - o); g.quadraticCurveTo((x + X) / 2, (y + Y) / 2 - o + sag, X, Y - o); g.stroke(); } }
        g.strokeStyle = dark; g.lineWidth = 8; g.beginPath(); g.moveTo(x, y + 6); g.lineTo(x, y - H - 5); g.stroke(); g.strokeStyle = lit; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x - 2, y + 4); g.lineTo(x - 2, y - H - 4); g.stroke();
        if (end && b.kind === 'pont') { g.globalAlpha = 0.28; g.fillStyle = '#ffd98a'; g.beginPath(); g.arc(x, y - H - 14, 19, 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = '#ffeeb8'; g.beginPath(); g.ellipse(x, y - H - 14, 6, 8, 0, 0, 7); g.fill(); }
      }, p.x]);
      if (end && b.kind === 'pont') lights.push([p.x, p.y, 170, 0.8, 50]);
    }
  }
}
let roads = null;
/** Sentiers visibles seulement : le principal est tracé, les petits chemins ne sont qu'une herbe couchée. */
export function paths() {
  roads ||= World.map().trails.flatMap((t) => { const out = []; for (let i = 0; i < t.pts.length - 1; i += 12) { const pts = t.pts.slice(i, i + 13); out.push({ ...t, pts, x: pts[pts.length >> 1].x, y: pts[pts.length >> 1].y }); } return out; });
  const color = W.BIOMES[0].path, near = roads.filter((t) => Math.abs(t.x - cam.x) < 1500 && t.y > cam.y - C.FAR - 200 && t.y < cam.y + 900);
  for (const t of near) if (!t.main) ribbon(t.pts, 40, color, 0.2);
  for (const [w, c, a] of [[112, color, 0.3], [84, color, 0.55], [48, '#b0a58c', 0.26]]) for (const t of near) if (t.main) ribbon(t.pts, w, c, a);
}
/** Tache ronde sur le sol, en vraie perspective même quand elle passe sous la caméra. */
export function disc(x, y, r, color, alpha) {
  flat(); g.globalAlpha = alpha; g.fillStyle = color; g.beginPath();
  for (let i = 0; i < 40; i++) {
    const [u, v0] = C.local(x + Math.cos(i * 0.157) * r, y + Math.sin(i * 0.157) * r), v = Math.max(-cam.D * 0.8, v0), k = cam.F / (cam.D + v * Math.cos(C.PITCH));
    g[i ? 'lineTo' : 'moveTo'](cam.w / 2 + u * k, C.rowY(v));
  }
  g.closePath(); g.fill(); g.globalAlpha = 1;
}
/** Un voile à une certaine distance, glissé entre deux rangées d'arbres : on devine, on ne voit pas tout. */
export function veil(v, alpha) {
  flat();
  const y = C.rowY(v), gr = g.createLinearGradient(0, 0, 0, Math.max(1, y)); gr.addColorStop(0, `rgba(92,84,128,${alpha})`); gr.addColorStop(1, 'rgba(92,90,130,0)');
  if (y > 0) { g.fillStyle = gr; g.fillRect(0, 0, cam.w, y); }
}
/** Bouffée de brume, dessinée une fois. */
let puffs = null;
export function puff(p, i, clock, alpha) {
  if (!puffs) puffs = ['#c9c6de', '#a9b0cf'].map((color) => { const c = document.createElement('canvas'); c.width = c.height = 128; const t = c.getContext('2d'), gr = t.createRadialGradient(64, 64, 8, 64, 64, 64); gr.addColorStop(0, color); gr.addColorStop(0.55, color + 'd0'); gr.addColorStop(1, color + '00'); t.fillStyle = gr; t.fillRect(0, 0, 128, 128); return c; });
  const w = 470 * p.s, h = 300 * p.s, dx = Math.sin(clock * 0.35 + i * 1.7) * 26 * p.s;
  g.globalAlpha = alpha; g.drawImage(puffs[i & 1], p.x - w / 2 + dx, p.y - h * 0.72, w, h); g.globalAlpha = 1;
}
