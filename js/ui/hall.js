// Le sanctuaire d'appel : la peinture, et tout ce qui vit par-dessus (Sphères, anneaux, bougies, rai de lumière, poussière d'or).
// Coordonnées : fraction de la peinture (largeur, hauteur), au format 2:3.
import { all } from '../data/characters.js';
import { ART } from '../data/art-list.js';
import { faceOf, ultOf } from './sprites.js';

const SRC = ART['lieux/sanctuaire'], TAU = Math.PI * 2, calm = matchMedia('(prefers-reduced-motion: reduce)');
export const painted = () => !!SRC;
export const markup = () => `<div class="hall"><div class="hall-in"><img src="${SRC}" alt=""><canvas></canvas></div></div>`;
const CANDLES = [[0.043, 0.708, 1.2], [0.022, 0.735, 0.7], [0.145, 0.812, 1.2], [0.175, 0.812, 1.2], [0.196, 0.84, 0.9], [0.07, 0.621, 1], [0.125, 0.572, 1], [0.875, 0.624, 1], [0.98, 0.715, 1.3], [0.957, 0.742, 1], [0.93, 0.766, 0.8], [0.845, 0.868, 0.8], [0.2, 0.545, 0.6], [0.91, 0.593, 0.6]];
const RINGS = [[0.55, 0.492, 0.33, 0.058, -0.16, 0.22], [0.5, 0.165, 0.3, 0.03, -0.05, -0.17], [0.62, 0.085, 0.27, 0.036, 0.09, 0.13]];
const FACES = all().filter((c) => faceOf(c)), pics = new Map(); const pic = (src) => { if (!pics.has(src)) { const i = new Image(); i.src = src; pics.set(src, i); } return pics.get(src); };
const BALLS = [[0.12, 0.42, 0.075], [0.86, 0.36, 0.08], [0.24, 0.3, 0.05], [0.77, 0.24, 0.045], [0.3, 0.55, 0.04], [0.7, 0.53, 0.045], [0.1, 0.22, 0.05], [0.9, 0.52, 0.055]];
/** Fait vivre un hall déjà dans la page. set(couleur, élan) : l'autel réagit pendant un appel. */
export function wake(box) {
  const c = box.querySelector('canvas'), g = c.getContext('2d'), inn = box.querySelector('.hall-in'), t0 = performance.now(); let W = 0, H = 0, k = 0, want = 0, color = '#ffd98a', born = 0;
  const glow = (x, y, r, col, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, 'transparent'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  function ball(x, y, r, face, t, a = 1) { const q = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.34)'); q.addColorStop(0.45, 'rgba(190,180,255,.10)'); q.addColorStop(0.86, 'rgba(255,220,160,.12)'); q.addColorStop(1, 'rgba(255,232,190,.62)'); g.globalAlpha = a; g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip(); if (face && pic(face).complete && pic(face).width) { g.globalAlpha = a * (0.62 + 0.2 * Math.sin(t)); g.drawImage(pic(face), x - r * 0.95, y - r * 0.8, r * 1.9, r * 1.9); } g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); g.strokeStyle = 'rgba(255,240,210,.75)'; g.lineWidth = Math.max(1, r * 0.035); g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(x - r * 0.42, y - r * 0.5, r * 0.17, r * 0.08, -0.7, 0, TAU); g.fill(); g.globalAlpha = 1; }
  (function loop(now) {
    if (!c.isConnected) return; const t = (now - t0) / 1000, d = Math.min(1.75, devicePixelRatio || 1), w = Math.round(inn.clientWidth * d), h = Math.round(inn.clientHeight * d); if (w && (w !== W || h !== H)) { W = c.width = w; H = c.height = h; } k += (want - k) * 0.045; if (!W) return requestAnimationFrame(loop);
    g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
    // Rai de lumière et autel
    const ray = g.createLinearGradient(0, 0, 0, H * 0.7); ray.addColorStop(0, 'rgba(255,226,160,.30)'); ray.addColorStop(1, 'rgba(255,210,130,.03)'); g.fillStyle = ray; for (let i = 0; i < 4; i++) { const o = Math.sin(t * 0.33 + i * 1.9) * 0.02; g.globalAlpha = 0.35 + 0.3 * Math.sin(t * 0.5 + i * 2) + k * 0.4; g.beginPath(); g.moveTo(W * (0.5 + i * 0.03 + o), 0); g.lineTo(W * (0.54 + i * 0.03 + o), 0); g.lineTo(W * (0.42 + i * 0.075 + o), H * 0.69); g.lineTo(W * (0.33 + i * 0.075 + o), H * 0.69); g.fill(); }
    glow(W * 0.5, H * 0.665, W * (0.3 + k * 0.28), color, 0.34 + 0.09 * Math.sin(t * 1.3) + k * 0.55); glow(W * 0.5, H * 0.84, W * 0.34, '#ffbf62', 0.13 + 0.05 * Math.sin(t * 0.9));
    for (const [i, [x, y, s]] of CANDLES.entries()) { const f = 0.75 + 0.16 * Math.sin(t * 9 + i * 3) + 0.1 * Math.sin(t * 23 + i); glow(W * x, H * y, W * 0.055 * s * f, '#ffb347', 0.6 * f); glow(W * x, H * y, W * 0.014 * s, '#fff3c8', 0.9 * f); }
    // Perles de lumière qui courent sur les anneaux d'or
    for (const [x, y, a, b, tilt, v] of RINGS) for (let i = 0; i < 3; i++) for (let q = 0; q < 9; q++) { const an = t * v * (1 + k * 7) + i * TAU / 3 - q * 0.035 * Math.sign(v), X = Math.cos(an) * a, Y = Math.sin(an) * b; glow(W * (x + X * Math.cos(tilt) - Y * Math.sin(tilt) * 0.67), H * (y + Y * Math.cos(tilt) + X * Math.sin(tilt) * 0.67), W * (0.016 - q * 0.0013), '#ffe7ac', (1 - q / 9) * 0.75); }
    // Poussière d'or : elle monte, puis tournoie vers l'autel pendant un appel
    for (let i = 0; i < 46; i++) { const s = (i * 0.618) % 1, p = (t * (0.035 + s * 0.04) + i * 0.137) % 1; let x = ((i * 0.271) % 1) + Math.sin(t * 0.5 + i) * 0.015, y = 1 - p; if (k > 0.02) { const an = i * 2.4 + t * (2 + k * 5), r = 0.32 * ((1 - (t * 0.8 + s) % 1)); x += (0.5 + Math.cos(an) * r - x) * Math.min(1, k * 1.3); y += (0.6 + Math.sin(an) * r * 0.45 - y) * Math.min(1, k * 1.3); } glow(W * x, H * y, W * (0.004 + s * 0.006), k > 0.3 ? color : '#ffe2a0', Math.sin(p * Math.PI) * 0.9); }
    g.globalCompositeOperation = 'source-over';
    BALLS.forEach(([x, y, r], i) => { const f = FACES.length ? faceOf(FACES[i % FACES.length]) : null; ball(W * (x + Math.sin(t * 0.32 + i * 1.7) * 0.012), H * (y + Math.sin(t * 0.62 + i * 2.3) * 0.012), W * r, f, t + i, 0.95 - k * 0.5); });
    // La Sphère appelée naît au-dessus de l'autel
    if (born) { const p = Math.min(1, Math.max(0.01, (now - born) / 1500)), r = W * 0.17 * (1 - (1 - p) ** 3) * (1 + 0.03 * Math.sin(t * 22) * p), x = W * 0.5, y = H * (0.6 - p * 0.13); g.globalCompositeOperation = 'lighter'; glow(x, y, r * 2.6, color, 0.75 * p); glow(x, y, r * 1.15, '#ffffff', 0.5 * p); for (let i = 0; i < 9; i++) { g.globalAlpha = p * 0.8; g.strokeStyle = i % 2 ? color : '#fff6da'; g.lineWidth = Math.max(1, W * 0.003); g.beginPath(); g.ellipse(x, y, r * (1.25 + i * 0.05), r * (0.25 + 0.12 * (i % 4)), t * (0.8 + i * 0.13) * (i % 2 ? 1 : -1), 0, TAU); if (i < 4) g.stroke(); } g.globalCompositeOperation = 'source-over'; ball(x, y, r, null, t, 1); if (p > 0.55) { g.strokeStyle = '#fffdf0'; g.lineWidth = Math.max(1.5, r * 0.03); g.globalAlpha = 1; for (let i = 0; i < Math.floor((p - 0.5) * 16); i++) { let a = i * 2.4, X = x, Y = y; g.beginPath(); g.moveTo(X, Y); for (let j = 1; j < 6; j++) { a += Math.sin(i * 7 + j * 3) * 0.6; X = x + Math.cos(a) * r * j / 5.2; Y = y + Math.sin(a) * r * j / 5.2; g.lineTo(X, Y); } g.stroke(); } } }
    if (calm.matches) return; requestAnimationFrame(loop);
  })(t0);
  return { charge(col) { color = col; want = 1; born ||= performance.now(); inn.classList.add('zoom'); }, calm() { want = 0; born = 0; color = '#ffd98a'; inn.classList.remove('zoom'); } };
}
/** Entrée d'un grand personnage : décor de son élément, silhouette noire, puis la couleur. rank 3 légendaire, 4 mythique. */
export const grand = (sp, rank, o) => `<div class="entry r${rank} e-${sp.types[0]}" style="--el:${o.color}">${o.fond ? `<img class="sky-i" src="${o.fond}" alt="">` : ''}<span class="shaft"></span>${rank > 3 && ART[`ultimes/${sp.key}`] ? `<img class="ult-i" src="${ultOf(sp)}" alt="">` : ''}<img class="body-i" src="${o.src}" alt=""><span class="flash"></span>${Array.from({ length: 22 }, (_, i) => `<i style="--a:${i * 137 % 360}deg;--d:${30 + (i * 53) % 60}vmin;--w:${(i % 6) * 0.05}s;--s:${4 + i % 7}px"></i>`).join('')}<div class="name-i"><h1>${o.name}</h1><em>${o.title}</em></div></div>`;
