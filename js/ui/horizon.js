// Ce qui n'est pas posé sur le sol : ciel, montagnes, sol en perspective, sentiers, brume.
import * as C from './camera.js';
import * as W from '../data/world-config.js';
import * as World from '../systems/world.js';
import * as Art from './world-art.js';
import { seeded } from '../core/rng.js';

const { cam } = C;
let g, dpr = 1;
export const use = (ctx, ratio) => { g = ctx; dpr = ratio; };
const flat = () => g.setTransform(dpr, 0, 0, dpr, 0, 0);

/* ---------- Ciel : un crépuscule sans fin, et le soleil que le Mangeur d'aubes a mordu, toujours plein nord ---------- */
const RIDGES = [[0.9, 74, '#6a5784'], [0.96, 46, '#4b4a72'], [1, 26, '#3a4663']].map(([k, h, color], i) => { const r = seeded(40 + i), pts = []; for (let a = -1.6; a <= 1.6; a += 0.05) pts.push([a, h * (0.35 + r() * 0.75)]); return { k, color, pts }; });
export function sky(clock) {
  flat();
  const hy = cam.horizon;
  if (hy < -90) return;
  const gr = g.createLinearGradient(0, Math.min(0, hy - 260), 0, hy + 8);
  gr.addColorStop(0, '#1b1d44'); gr.addColorStop(0.45, '#4d3a72'); gr.addColorStop(0.78, '#b56a8c'); gr.addColorStop(1, '#ffc79a');
  g.fillStyle = gr; g.fillRect(0, 0, cam.w, hy + 10);
  const at = (a) => cam.w / 2 + Math.tan(Math.max(-1.3, Math.min(1.3, a - cam.yaw))) * cam.F;
  g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { const x = at(((i * 97) % 200 - 100) / 90), y = (i * 53) % Math.max(20, hy * 0.7); g.globalAlpha = 0.25 + 0.3 * Math.sin(clock * 1.3 + i) ** 2; g.fillRect(x, y, 1.6, 1.6); }
  g.globalAlpha = 1;
  // Le soleil mordu
  const sx = at(0.05), r = Math.min(74, cam.F * 0.13), sy = hy - r * 0.62;
  const halo = g.createRadialGradient(sx, sy, r * 0.5, sx, sy, r * 3.4); halo.addColorStop(0, 'rgba(255,220,160,.75)'); halo.addColorStop(1, 'rgba(255,170,140,0)'); g.fillStyle = halo; g.fillRect(sx - r * 4, sy - r * 4, r * 8, r * 8);
  g.save(); g.beginPath(); g.rect(sx - r * 2, sy - r * 2, r * 4, r * 4); for (const [bx, by, br] of [[0.86, -0.72, 0.44], [0.42, -1.02, 0.3], [1.08, -0.2, 0.32]]) { g.moveTo(sx + (bx + br) * r, sy + by * r); g.arc(sx + bx * r, sy + by * r, br * r, 0, 7); } g.clip('evenodd');
  g.fillStyle = '#ffe2a0'; g.beginPath(); g.arc(sx, sy, r, 0, 7); g.fill(); g.fillStyle = '#fff4cf'; g.beginPath(); g.arc(sx - r * 0.08, sy, r * 0.8, 0, 7); g.fill(); g.restore();
  // Nuages étirés, puis trois chaînes de montagnes
  for (let i = 0; i < 6; i++) { const x = at(((i * 71 + clock * 0.25) % 200 - 100) / 85), y = hy - 34 - (i * 37) % 90; g.globalAlpha = 0.3; g.fillStyle = i % 2 ? '#ffb6a6' : '#7a5a94'; g.beginPath(); g.ellipse(x, y, 110, 5 + i % 3 * 3, 0, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  for (const { k, color, pts } of RIDGES) { g.fillStyle = color; g.beginPath(); g.moveTo(-10, hy + 12); for (const [a, h] of pts) { const x = at(a * k); if (x > -120 && x < cam.w + 120) g.lineTo(x, hy - h * Math.min(1.1, cam.F / 520)); } g.lineTo(cam.w + 10, hy + 12); g.closePath(); g.fill(); }
}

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
  const top = Math.max(0, cam.horizon), z = Math.max(0, World.zoneAt(cam.y)), k = Math.min(1, Math.max(0, (cam.y - (W.HEIGHT - W.CAMP_H) + 200) / 400));
  g.fillStyle = mix(W.ZONES[z].ground, '#33463e', k); g.fillRect(0, top, cam.w, cam.h - top);
  const im = Art.ground(W.ZONES[z].biome) || mossTile();
  if (patOf !== im) { pat = g.createPattern(im, 'repeat'); patOf = im; }
  g.fillStyle = pat;
  // Une bande de quelques pixels à la fois : fine au loin, plus large de près.
  for (let y = top + 5; y < cam.h;) { const h = Math.max(2, Math.min(7, (y - cam.horizon) * 0.016 + 1.4)); flat(); g.beginPath(); g.rect(0, y, cam.w, h + 0.6); C.band(g, dpr, C.rowV(y + h / 2)); g.fill(); y += h; }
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
export function paths(sides) {
  const color = W.ZONES[Math.max(0, World.zoneAt(cam.y))].path, pts = [], north = Math.max(World.fogY() - 40, cam.y - C.FAR);
  for (let y = Math.min(W.CAMP.y + 60, cam.y + 460); y > north; y -= 24) pts.push({ x: World.pathX(y), y });
  for (const o of sides) {
    if (Math.abs(o.y - cam.y) > C.FAR || !World.isOpen(World.zoneAt(o.y))) continue;
    const a = { x: World.pathX(o.y + 70), y: o.y + 70 }, m = { x: (o.x + World.pathX(o.y)) / 2, y: o.y + 60 }, side = [];
    for (let t = 0; t <= 1.001; t += 0.1) side.push({ x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * m.x + t * t * o.x, y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * m.y + t * t * (o.y + 6) });
    ribbon(side, 34, color, 0.38);
  }
  ribbon(pts, 118, color, 0.3); ribbon(pts, 88, color, 0.62); ribbon(pts, 52, '#a39a84', 0.28);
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
/** La brume mange le sol au loin. */
export function haze() {
  flat();
  const hy = cam.horizon, end = hy + (cam.cy - hy) * 0.62, gr = g.createLinearGradient(0, hy, 0, end);
  gr.addColorStop(0, 'rgba(214,150,160,.92)'); gr.addColorStop(0.2, 'rgba(146,118,156,.66)'); gr.addColorStop(1, 'rgba(110,110,150,0)'); g.fillStyle = gr; g.fillRect(0, hy, cam.w, end - hy);
  const up = g.createLinearGradient(0, hy - 34, 0, hy + 1); up.addColorStop(0, 'rgba(214,150,160,0)'); up.addColorStop(1, 'rgba(214,150,160,.92)'); g.fillStyle = up; g.fillRect(0, hy - 34, cam.w, 34.5);
}
/** Un voile à une certaine distance, glissé entre deux rangées d'arbres. */
export function veil(v, alpha) {
  flat();
  const y = C.rowY(v), gr = g.createLinearGradient(0, cam.horizon - 60, 0, y + 16); gr.addColorStop(0, 'rgba(170,130,165,0)'); gr.addColorStop(0.75, `rgba(150,128,168,${alpha})`); gr.addColorStop(1, 'rgba(130,125,165,0)');
  g.fillStyle = gr; g.fillRect(0, cam.horizon - 60, cam.w, y + 76 - cam.horizon);
}
/** Le mur de brume, au bord nord des zones ouvertes. Dressé sur sa ligne, il suit la perspective. */
export function wall(fog, clock, title) {
  const px = World.pathX(fog), p = C.project(px, fog) || C.project(cam.x, fog), q = p && C.project(px + 60, fog);
  if (!p || !q) return;
  flat();
  const tilt = Math.atan2(q.y - p.y, q.x - p.x), H = 250 * p.s, L = cam.w * 1.6;
  g.save(); g.translate(p.x, p.y); g.rotate(tilt);
  const gr = g.createLinearGradient(0, -H, 0, 26 * p.s); gr.addColorStop(0, 'rgba(206,196,220,0)'); gr.addColorStop(0.3, 'rgba(196,190,216,.86)'); gr.addColorStop(0.8, 'rgba(178,184,208,.96)'); gr.addColorStop(1, 'rgba(160,172,196,0)');
  g.fillStyle = gr; g.fillRect(-L, -H, L * 2, H + 26 * p.s);
  for (let i = 0; i < 14; i++) { const x = ((i * 173 + clock * (9 + i % 3 * 5)) % 1500 - 750) * p.s, y = (-24 - (i * 61) % 150 + Math.sin(clock * 0.6 + i) * 10) * p.s; g.globalAlpha = 0.34; g.fillStyle = i % 2 ? '#e2dcee' : '#a9b1cc'; g.beginPath(); g.ellipse(x, y, 150 * p.s, 46 * p.s, 0, 0, 7); g.fill(); }
  g.globalAlpha = 1; g.restore();
  if (title && p.s > 0.42) { const k = Math.min(1.2, Math.max(0.75, p.s)); g.textAlign = 'center'; g.fillStyle = '#232545'; g.font = `600 ${24 * k}px 'Chakra Petch', sans-serif`; g.fillText(title[0], p.x, p.y - H * 0.5); g.font = `600 ${14 * k}px 'Plus Jakarta Sans', sans-serif`; g.fillText(title[1], p.x, p.y - H * 0.5 + 23 * k); }
}
