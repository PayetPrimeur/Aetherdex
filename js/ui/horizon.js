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
/** Ruban posé sur le sol : points du monde, largeur réelle. */
export function ribbon(pts, width, color, alpha) {
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / d * width / 2, ny = (b.x - a.x) / d * width / 2;
    const l = C.project(pts[i].x + nx, pts[i].y + ny), r = C.project(pts[i].x - nx, pts[i].y - ny);
    if (l && r) { L.push(l); R.unshift(r); }
  }
  if (L.length < 2) return;
  flat(); g.globalAlpha = alpha; g.fillStyle = color; g.beginPath(); [...L, ...R].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.y)); g.closePath(); g.fill(); g.globalAlpha = 1;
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
