// La carte du monde, peinte comme une page du livre (demandes de Romain, 31 déc. et 2 janv. : une vraie carte, de belles formes, grande, jamais un carré plat).
// Le fond (mer, côte, relief, cimes) est peint à l'avance depuis la vraie carte par tools/atlas.py ; ici, tout ce qui doit rester net de près :
// côte à l'encre, montagnes, bosquets, chemins, ponts, monuments, brume. On la fait glisser, on pince pour s'approcher ou voir toutes les zones.
import * as W from '../data/world-config.js';
import * as World from '../systems/world.js';
import { AREA, SY, COAST, PEAKS, TREES, WAVES } from '../data/atlas.js';
import { artUrl } from './stage-art.js';

const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), h = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const INK = '#5d3f2a', NEAR = 0.13, [X0, Y0, X1, Y1] = AREA, AW = X1 - X0, AH = (Y1 - Y0) * SY, MID = { x: 13600, y: 14300 * SY };
const pics = {}, many = (flat, n) => { const o = []; for (let i = 0; i < flat.length; i += n) o.push(flat.slice(i, i + n)); return o; };
const peaks = many(PEAKS, 5), waves = many(WAVES, 2), trees = many(TREES, 4).map(([x, y, k, l]) => ({ x, y, k, l, z: World.zoneAt(x, y), s: 0.82 + h(x, y) * 0.5 }));
let view = null, live = null;

/** Petits arbres à l'encre, un dessin par famille. */
const TONE = [['#4f8a55', '#8dbb62', '#bfd97a'], ['#2f6d66', '#4f9580', '#84bd94'], ['#c57a93', '#eab3bd', '#fbdcd8'], ['#b86a35', '#e09a4c', '#f6c877'], ['#7b9f4a', '#b3c968', '#dfe59a']];
function stamp(k) {
  const id = 't' + k; if (pics[id]) return pics[id]; const c = pics[id] = document.createElement('canvas'), q = c.getContext('2d'); c.width = c.height = 96; q.scale(2, 2); q.lineJoin = q.lineCap = 'round';
  const [a, b, l] = TONE[k]; q.fillStyle = '#24402f55'; q.beginPath(); q.ellipse(27, 42, 15, 4, 0, 0, TAU); q.fill(); q.strokeStyle = INK; q.lineWidth = 2.6; q.stroke(new Path2D('M24 43V32'));
  const p = new Path2D(k === 1 ? 'M24 4C22 12 17 16 14 19L18 19C15 25 11 28 8 31L15 31C13 34 10 36 8 38 18 41 30 41 40 38 38 36 35 34 33 31L40 31C37 28 33 25 30 19L34 19C31 16 26 12 24 4Z' : 'M13 35C5 35 4 25 11 22 8 14 16 8 22 11 26 5 37 9 36 17 44 19 44 31 36 34 31 39 18 39 13 35Z');
  q.fillStyle = a; q.fill(p); q.save(); q.clip(p); const oval = (col, x, y, r, t) => { q.fillStyle = col; q.beginPath(); q.ellipse(x, y, r, t, 0.3, 0, TAU); q.fill(); };
  if (k === 1) { oval(b, 17, 22, 8, 22); oval(l, 16, 16, 3.4, 12); } else { oval(b, 19, 19, 13.5, 11); oval(b, 34, 23, 6, 5); oval(l, 16, 15.5, 6.5, 4.6); oval(l, 27, 12, 4.4, 3); } q.restore(); q.lineWidth = 1.3; q.stroke(p); return c;
}
/** Une montagne : pans éclairés à gauche, à l'ombre à droite, neige en dents, pied qui se fond dans la forêt. */
const MASSIF = [[[150, 196, 104], [78, 124, 70], [226, 138, 72]], [[118, 180, 92], [204, 158, 84]], [[168, 204, 112], [84, 150, 78]], [[92, 138, 78], [160, 190, 92], [232, 110, 62]]];
const ROCK = [['#8f8b9c', '#d6cfc8', '#615e74'], ['#8f8a86', '#d9cdb6', '#625a5a'], ['#7f8f9b', '#cdd8d6', '#55647a'], ['#938b9f', '#dcd2cf', '#665e78'], ['#9a7668', '#e0b896', '#6a4a48'], ['#93a0b3', '#e6ecf0', '#66768f']];
function mount3(v, z) {
  const id = `m${v}${z}`; if (pics[id]) return pics[id]; const c = pics[id] = document.createElement('canvas'), q = c.getContext('2d'); c.width = 600; c.height = 460; q.scale(2, 2); q.lineJoin = q.lineCap = 'round';
  const [mid, lit, dark] = ROCK[z] || ROCK[0], B = 224, snow = z === 5 ? 0.62 : z === 4 ? 0 : 0.34;
  const list = MASSIF[v].map(([x, H, w], n) => ({ x, H, w, n })).sort((a, b) => b.H - a.H).reverse().sort((a, b) => (a.H > 170) - (b.H > 170) || 0).reverse();
  for (const { x, H, w, n } of list) {
    const r = (i) => h(v * 7 + n * 3.1 + 1, i), side = (e) => [0, 0.14, 0.27, 0.42, 0.58, 0.74, 0.88, 1].map((t, i) => [x + e * w * (t ** 0.86) + (i && i < 7 ? (r(i + (e > 0 ? 20 : 0)) - 0.5) * 13 : 0), B - H * (1 - t) ** 1.06]), L = side(-1), R = side(1);
    const spine = [0, 0.16, 0.32, 0.5, 0.7, 1].map((t, i) => [x + (i % 2 ? 1 : -1) * (i ? 5 + r(i + 40) * 8 : 0) * (0.5 + t) + t * w * 0.2, B - H * (1 - t)]);
    const draw = (pts, col) => { q.beginPath(); pts.forEach((p, i) => q[i ? 'lineTo' : 'moveTo'](...p)); q.closePath(); q.fillStyle = col; q.fill(); };
    const gl = q.createLinearGradient(0, B - H, 0, B), gd = q.createLinearGradient(0, B - H, 0, B); gl.addColorStop(0, lit); gl.addColorStop(0.75, mid); gl.addColorStop(1, mid); gd.addColorStop(0, dark); gd.addColorStop(1, mid);
    draw([...L, ...[...spine].reverse()], gl); draw([...R, ...[...spine].reverse()], gd);
    // Arêtes secondaires : des facettes, comme les rochers du jeu
    for (const [e, t0, t1, col] of [[-1, 0.3, 0.95, '#ffffff38'], [-1, 0.55, 1, '#00000016'], [1, 0.28, 0.9, '#00000024'], [1, 0.55, 1, '#ffffff1c']]) { const a = [x + (t0 * 0.2) * w, B - H * (1 - t0)], m = x + e * w * (0.35 + r(t0 * 90) * 0.3); draw([a, [m, B - H * (1 - t1) * 0.9], [m + e * 20, B], [x + e * 8 + w * 0.15, B]], col); }
    if (snow) { const y1 = B - H * (1 - snow), z1 = []; for (let i = 0; i <= 8; i++) { const t = i / 8, xx = x + (t * 2 - 1) * w * snow ** 0.86 * 1.02; z1.push([xx, y1 + (i % 2 ? 11 + r(i + 60) * 9 : -7 - r(i + 60) * 8)]); } q.save(); q.beginPath(); [...L, ...[...R].reverse()].forEach((p, i) => q[i ? 'lineTo' : 'moveTo'](...p)); q.closePath(); q.clip(); draw([[x - 90, B - H - 20], ...z1, [x + 90, B - H - 20]], '#fbfaf4'); draw([spine[0], ...spine.slice(1, 4), ...z1.slice(5), [x + 90, B - H - 20]], '#c3cfe288'); q.restore(); }
    q.strokeStyle = INK; q.lineWidth = 2; for (const l of [L, R]) { q.beginPath(); l.slice(0, 7).forEach((p, i) => q[i ? 'lineTo' : 'moveTo'](...p)); q.stroke(); } q.lineWidth = 1.1; q.globalAlpha = 0.6; q.beginPath(); spine.slice(0, 5).forEach((p, i) => q[i ? 'lineTo' : 'moveTo'](...p)); q.stroke(); q.globalAlpha = 1;
  }
  const f = q.createLinearGradient(0, B - 42, 0, B); f.addColorStop(0, '#0000'); f.addColorStop(1, '#000'); q.globalCompositeOperation = 'destination-out'; q.fillStyle = f; q.fillRect(0, B - 42, 300, 60); return c;
}
let roads = null, roadsAt = -1;
/** Les chemins, coupés là où commence la brume ; celui de la prochaine zone reste en pointillé. */
function ways() {
  if (roadsAt === World.openCount()) return roads; roadsAt = World.openCount(); const next = roadsAt; roads = { on: [], next: [] };
  for (const t of World.map().trails) { if (t.spur) continue; let cur = null, kind = null; for (const [i, p] of t.pts.entries()) { const z = World.zoneAt(p.x, p.y), k = World.isOpen(z) ? 'on' : z === next && t.main ? 'next' : null; if (k !== kind) { cur?.pts.push(p); cur = k ? { main: t.main, pts: i ? [t.pts[i - 1]] : [] } : null; if (cur) roads[k].push(cur); kind = k; } cur?.pts.push(p); } }
  return roads;
}
/** Une image du jeu, qui fait redessiner la carte en arrivant. */
const img = (key) => { if (!pics[key]) { const i = pics[key] = new Image(); i.onload = () => live?.draw(); i.src = artUrl(key) || `art/${key}.webp`; } return pics[key]; };
let veil = null, veilAt = -1, puffs = [];
/** Les zones fermées : la terre y reste un croquis pâle, sous quelques bancs de nuages. */
function mist() {
  if (veilAt === World.openCount()) return veil; veilAt = World.openCount(); const C = 130, w = Math.ceil(AW / C), n = Math.ceil((Y1 - Y0) / C), c = document.createElement('canvas'), q = c.getContext('2d'); c.width = w; c.height = n; const im = q.createImageData(w, n), shut = (x, y) => { const z = World.zoneAt(x + Math.sin(y / 830) * 420 + Math.sin(y / 310 + x / 700) * 230, y + Math.sin(x / 910 + 2) * 420 + Math.sin(x / 290 + y / 600) * 210); return z >= 0 && !World.isOpen(z); };
  for (let j = 0; j < n; j++) for (let i = 0; i < w; i++) { const l = (j * w + i) * 4; im.data[l] = 240; im.data[l + 1] = 226; im.data[l + 2] = 198; im.data[l + 3] = shut(X0 + (i + 0.5) * C, Y0 + (j + 0.5) * C) ? 255 : 0; } q.putImageData(im, 0, 0);
  // Découpé une fois pour toutes sur la côte : rien à recouper à chaque image
  const big = veil = document.createElement('canvas'), g = big.getContext('2d'), e = 1000 / AW; big.width = 1000; big.height = Math.round(AH * e); g.setTransform(e, 0, 0, e, -X0 * e, -Y0 * SY * e); g.clip(shore()); g.imageSmoothingQuality = 'high'; g.drawImage(c, X0, Y0 * SY, AW, AH);
  puffs = []; for (let i = 0; i < 260 && puffs.length < 46; i++) { const x = h(i, 1) * W.WIDTH, y = h(i, 2) * W.HEIGHT, s = 2100 + h(i, 3) ** 2 * 4300, z = World.zoneAt(x, y); if (!shut(x, y) || !shut(x - s * 0.3, y) || !shut(x + s * 0.3, y)) continue; const [a, b] = W.ZONES[z].at; if (Math.hypot(x - a, (y - b + 200) * 1.5) < 1500 + s * 0.45 || puffs.some((p) => Math.hypot(p.x - x, (p.y - y) * 2.4) < (p.s + s) * 0.3)) continue; puffs.push({ x, y, s, flip: h(i, 4) > 0.5 }); }
  for (let i = 0; i < 60 && puffs.length < 64; i++) { const x = X0 + h(i, 11) * AW, y = Y0 + h(i, 12) * 9000, s = 3200 + h(i, 13) * 3600; if (x < 2500 || puffs.some((p) => Math.hypot(p.x - x, (p.y - y) * 2.2) < (p.s + s) * 0.32)) continue; puffs.push({ x, y, s, flip: h(i, 14) > 0.5 }); }
  puffs.sort((a, b) => a.y - b.y); return veil;
}
let shores = null;
const shore = () => { if (!shores) { shores = new Path2D(); for (const c of COAST) { for (let i = 0; i < c.length; i += 2) shores[i ? 'lineTo' : 'moveTo'](c[i], c[i + 1] * SY); shores.closePath(); } } return shores; };

/** La page : marks = [{ x, y, html, far }] ; far : visible seulement de près. */
export const page = (marks, foot = '') => `<div class="scene carte"><header><h1>Carte</h1></header><canvas class="sol" aria-hidden="true"></canvas><div class="marques">${marks.map((m, i) => `<div class="mq ${m.far ? 'pres' : ''}" data-m="${i}">${m.html}</div>`).join('')}</div>${foot}<div class="loupe"><button class="icon-btn" data-z="1" aria-label="S'approcher">+</button><button class="icon-btn" data-z="-1" aria-label="S'éloigner">−</button><button class="icon-btn" data-z="0" aria-label="Me retrouver"><svg viewBox="0 0 24 24" width="17" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg></button></div></div>`;

/** Branche une page déjà affichée. again : garde la vue d'avant (l'écran vient d'être redessiné). */
export function mount(root, marks, again) {
  if (!root || root.dataset.set) return; root.dataset.set = 1; live?.off(); const cv = root.querySelector('.sol'), q = cv.getContext('2d'), els = [...root.querySelectorAll('.mq')], at = marks.find((m) => m.me) || marks[0];
  let w = 0, hh = 0, dpr = 1, min = 0.01, raf = 0, fly = null, light = false, lag = 0, then = 0, calm = 0;
  const TOP = 28, size = () => { w = root.clientWidth; hh = root.clientHeight; dpr = light ? 1 : Math.min(2, devicePixelRatio || 1); cv.width = w * dpr; cv.height = hh * dpr; min = hh > w ? Math.max(w / AW, (hh - 56) / AH) : (hh - 70) / 56000; };
  const lock = (v, a, b, span, c) => (b - a <= span * 2 ? c : clamp(v, a + span, b - span)), hold = () => { view.k = clamp(view.k, min, NEAR); view.x = lock(view.x, X0, X1, w / 2 / view.k, (X0 + X1) / 2); view.y = lock(view.y, Y0 * SY, Y1 * SY, (hh / 2 - TOP) / view.k, (Y0 + Y1) / 2 * SY); };
  /** Si le téléphone peine pendant un geste, on dessine plus simplement, puis tout redevient net dès qu'on s'arrête. */
  const pace = () => { const t = performance.now(), d = t - then; then = t; if (d < 700) lag = lag * 0.75 + d * 0.25; if (lag > 27 && !light) { light = true; size(); } clearTimeout(calm); if (light) calm = setTimeout(() => { light = false; lag = 0; then = 0; size(); draw(); calm = 0; }, 170); };
  function paint() {
    raf = 0; if (!cv.isConnected) return off(); pace(); hold(); const { k } = view, X = (x) => (x - view.x) * k + w / 2, V = (v) => (v - view.y) * k + hh / 2 + TOP, Y = (y) => V(y * SY), seen = (x, y, m) => x > -m && y > -m && x < w + m && y < hh + m, near = k / min;
    q.setTransform(dpr, 0, 0, dpr, 0, 0); q.fillStyle = '#ecdab6'; q.fillRect(0, 0, w, hh); q.imageSmoothingEnabled = true; q.imageSmoothingQuality = light ? 'low' : 'high'; q.lineJoin = q.lineCap = 'round';
    const bg = img('lieux/monde'); if (bg.naturalWidth) q.drawImage(bg, X(X0), Y(Y0), AW * k, AH * k); if (X(X0) > 0 || Y(Y0) > 56) { q.strokeStyle = '#a9713f'; q.lineWidth = 3; q.strokeRect(X(X0), Y(Y0), AW * k, AH * k); }
    // Vagues, voiliers, rose des vents
    q.strokeStyle = '#eefaf4'; q.globalAlpha = 0.5; q.lineWidth = 1.3; q.beginPath(); for (const [x, y] of waves) { const a = X(x), b = Y(y), s = clamp(k * 260, 3, 9); if (!seen(a, b, 20)) continue; q.moveTo(a - s * 2, b); q.quadraticCurveTo(a - s, b - s, a, b); q.quadraticCurveTo(a + s, b - s, a + s * 2, b); } q.stroke(); q.globalAlpha = 1;
    for (const [x, y, e] of [[28600, 2600, 1], [-2300, 24200, -1], [20500, 33800, 1]]) boat(X(x), Y(y), clamp(k * 1150, 13, 46), e); rose(X(5200), Y(33200), clamp(k * 2900, 34, 110));
    // Côte à l'encre, nette à toute distance
    q.save(); q.translate(X(0), V(0)); q.scale(k, k); q.strokeStyle = '#6b4a31'; q.lineWidth = clamp(near * 0.6, 0.9, 1.8) / k; q.stroke(shore()); q.restore();
    const ms = mist();
    // Chemins : un trait d'encre, puis la terre crème
    const r = ways(), trace = (l) => { q.beginPath(); for (const t of l) t.pts.forEach((p, i) => (i ? q.lineTo(X(p.x), Y(p.y)) : q.moveTo(X(p.x), Y(p.y)))); q.stroke(); };
    for (const main of [false, true]) { if (!main && near < 1.5) continue; const l = r.on.filter((t) => !!t.main === main), b = Math.max(main ? 2.4 : 1.3, (main ? 170 : 105) * k); q.strokeStyle = '#8a6140'; q.lineWidth = b + (main ? 1.8 : 1.3); trace(l); q.strokeStyle = '#fbedc8'; q.lineWidth = b; trace(l); }
    // Ponts : deux traits en travers
    q.strokeStyle = INK; q.lineWidth = 1.6; for (const b of World.map().bridges) { const a = b.pts[0], c = b.pts.at(-1), x = X((a.x + c.x) / 2), y = Y((a.y + c.y) / 2); if (!seen(x, y, 30) || !World.isOpen(World.zoneAt(a.x, a.y)) || near < 1.6) continue; const g = Math.atan2((c.y - a.y) * SY, c.x - a.x), L = Math.max(7, Math.hypot(c.x - a.x, (c.y - a.y) * SY) * k * 0.5), e = Math.max(3.4, 110 * k); q.save(); q.translate(x, y); q.rotate(g); q.fillStyle = '#c79a62'; q.fillRect(-L, -e, L * 2, e * 2); q.strokeRect(-L, -e, L * 2, e * 2); q.beginPath(); for (let i = -L + 4; i < L; i += 5) { q.moveTo(i, -e); q.lineTo(i, e); } q.lineWidth = 0.9; q.stroke(); q.restore(); q.lineWidth = 1.6; }
    // Montagnes et bosquets, du fond vers l'avant. Les bosquets se remplissent à mesure qu'on s'approche.
    const lv = near < 1.35 ? 0 : near < 2.2 ? 1 : near < 4 ? 2 : 3 - light, px = clamp(10 + (near - 1) * 3.4, 10, 38); let n = 0;
    const hill = ([x, y, s, v, z]) => { const a = X(x), b = Y(y), m = s * k * 1.12; if (!seen(a, b, m)) return; if (z < -1 && s < 1400) return; q.globalAlpha = z < -1 ? 0.5 : 1; const c = mount3(v, z < -1 ? 1 : z), e = h(x, y) > 0.5 ? -1 : 1, t = m * (0.66 + h(y, x) * 0.22); q.save(); q.translate(a, b); q.scale(e, 1); q.drawImage(c, -m / 2, -t * 0.94, m, t); q.restore(); q.globalAlpha = 1; };
    for (const t of trees) { while (n < peaks.length && peaks[n][1] <= t.y) hill(peaks[n++]); if (t.l > lv || !World.isOpen(t.z)) continue; const x = X(t.x), y = Y(t.y); if (!seen(x, y, 30)) continue; const s = px * t.s; q.drawImage(stamp(t.k), x - s / 2, y - s * 0.86, s, s); } while (n < peaks.length) hill(peaks[n++]);
    // Zones fermées : croquis pâle, puis bancs de nuages
    q.globalAlpha = 0.6; q.drawImage(ms, X(X0), Y(Y0), AW * k, AH * k); q.globalAlpha = 1;
    q.setLineDash([1, 7]); q.strokeStyle = '#b4511c'; q.lineWidth = 3; trace(r.next); q.setLineDash([]);
    const cl = img('ui/nuage'); if (cl.naturalWidth) for (const p of puffs) { const s = p.s * k, x = X(p.x), y = Y(p.y); if (!seen(x, y, s)) continue; q.save(); q.translate(x, y); if (p.flip) q.scale(-1, 1); q.globalAlpha = 0.16; q.fillStyle = '#4a3a5a'; q.beginPath(); q.ellipse(0, s * 0.3, s * 0.4, s * 0.07, 0, 0, TAU); q.fill(); q.globalAlpha = 0.93; q.drawImage(cl, -s / 2, -s * 0.24, s, s * 0.48); q.restore(); } q.globalAlpha = 1;
    root.classList.toggle('loin', near < 1.9); els.forEach((e, i) => { const m = marks[i], x = X(m.x), y = Y(m.y); e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; e.style.visibility = seen(x, y, 90) ? '' : 'hidden'; });
  }
  /** Un petit voilier. */
  function boat(x, y, s, e) { if (!seenAt(x, y, s)) return; q.save(); q.translate(x, y); q.scale(s / 30 * e, s / 30); q.strokeStyle = INK; q.lineWidth = 1.4; const d = (p, c) => { const l = new Path2D(p); q.fillStyle = c; q.fill(l); q.stroke(l); }; q.stroke(new Path2D('M0 6V-22')); d('M1-20C12-16 14-6 11 2L1 2Z', '#fdf3dc'); d('M-1-17C-9-12-12-4-12 2L-1 2Z', '#c9582c'); d('M0-22L8-25 0-27Z', '#24427c'); d('M-15 5H15C13 12 9 14 4 14H-6C-11 14-14 10-15 5Z', '#8a5a36'); q.strokeStyle = '#f2fbf6'; q.stroke(new Path2D('M-19 15C-14 12-10 18-5 15S5 18 9 15 16 17 20 14')); q.restore(); }
  const seenAt = (x, y, m) => x > -m && y > -m && x < w + m && y < hh + m;
  /** Rose des vents, au large. */
  function rose(x, y, R) { if (y > hh + R * 2 || y < -R) return; q.save(); q.translate(x, y); q.strokeStyle = '#f3e2bb'; q.lineWidth = 1.2; for (const r of [R * 0.62, R * 0.7]) { q.beginPath(); q.arc(0, 0, r, 0, TAU); q.stroke(); } for (let i = 0; i < 8; i++) { const L = i % 2 ? R * 0.55 : R; q.save(); q.rotate(i * TAU / 8); for (const e of [1, -1]) { q.beginPath(); q.moveTo(0, -L); q.lineTo(e * L * 0.17, -L * 0.2); q.lineTo(0, 0); q.closePath(); q.fillStyle = e > 0 ? '#24427c' : '#e6c48a'; q.fill(); q.stroke(); } q.restore(); } q.restore(); }
  const draw = () => { raf ||= requestAnimationFrame(paint); };
  /** Change d'échelle autour d'un point de l'écran. */
  const zoom = (k, x = w / 2, y = hh / 2) => { const k0 = view.k; view.k = clamp(k, min, NEAR); const d = 1 / k0 - 1 / view.k; view.x += (x - w / 2) * d; view.y += (y - hh / 2 - TOP) * d; };
  const glide = (to, ms = 380) => { cancelAnimationFrame(fly); const a = { ...view }, t0 = performance.now(), run = (t) => { if (!cv.isConnected) return; const u = clamp((t - t0) / ms), e = 1 - (1 - u) ** 3; view.k = a.k * (to.k / a.k) ** e; view.x = a.x + (to.x - a.x) * e; view.y = a.y + (to.y - a.y) * e; draw(); if (u < 1) fly = requestAnimationFrame(run); }; fly = requestAnimationFrame(run); };
  // Doigts : un pour glisser (avec de l'élan), deux pour pincer
  const on = new Map(); let last = null, moved = 0, v = { x: 0, y: 0 }, tap = 0;
  const mid = () => { const [a, b] = [...on.values()]; return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) } : { ...a, d: 0 }; };
  const down = (e) => { if (e.target.closest('.loupe, header button, .world-p button')) return; const r = root.getBoundingClientRect(); on.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top }); cancelAnimationFrame(fly); last = { ...mid(), t: performance.now() }; if (on.size === 1) { moved = 0; v = { x: 0, y: 0 }; } };
  const move = (e) => { if (!on.has(e.pointerId)) return; const r = root.getBoundingClientRect(); on.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top }); const m = mid(), dx = m.x - last.x, dy = m.y - last.y, t = performance.now(), dt = Math.max(8, t - last.t); moved += Math.hypot(dx, dy) + Math.abs(m.d - last.d); if (moved > 7 && !root.hasPointerCapture?.(e.pointerId)) try { root.setPointerCapture(e.pointerId); } catch { /* le doigt vient de se lever */ } if (m.d && last.d) zoom(view.k * m.d / last.d, m.x, m.y); view.x -= dx / view.k; view.y -= dy / view.k; v = { x: v.x * 0.6 + dx / dt * 0.4, y: v.y * 0.6 + dy / dt * 0.4 }; last = { ...m, t }; draw(); };
  const up = (e) => { if (!on.delete(e.pointerId)) return; if (on.size) { last = { ...mid(), t: performance.now() }; return; } const now = performance.now(), p = last; if (moved < 7) { if (now - tap < 320 && !e.target.closest('button')) { const k = clamp(view.k * 2, min, NEAR), d = 1 / view.k - 1 / k; glide({ k, x: view.x + (p.x - w / 2) * d, y: view.y + (p.y - hh / 2 - TOP) * d }); } tap = now; } else if (now - p.t < 60 && Math.hypot(v.x, v.y) > 0.15) glide({ k: view.k, x: view.x - v.x * 190 / view.k, y: view.y - v.y * 190 / view.k }, 520); };
  const wheel = (e) => { e.preventDefault(); const r = root.getBoundingClientRect(); zoom(view.k * Math.exp(-e.deltaY * 0.0016), e.clientX - r.left, e.clientY - r.top); draw(); };
  const click = (e) => { if (moved >= 7 && e.detail) { e.stopPropagation(); e.preventDefault(); return; } const z = e.target.closest('[data-z]'), s = e.target.closest('[data-vers]'); if (z) { const n = Number(z.dataset.z); glide(n ? { ...view, k: clamp(view.k * (n > 0 ? 1.9 : 1 / 1.9), min, NEAR) } : { x: at.x, y: at.y * SY, k: Math.max(view.k, min * 3) }); } else if (s) { const m = marks[Number(s.closest('.mq').dataset.m)]; glide({ x: m.x, y: m.y * SY, k: Math.max(view.k, min * 2.4) }); } };
  const again2 = () => { size(); draw(); };
  root.addEventListener('pointerdown', down); root.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) root.addEventListener(n, up); root.addEventListener('wheel', wheel, { passive: false }); root.addEventListener('click', click, true); addEventListener('resize', again2);
  const off = () => { removeEventListener('resize', again2); cancelAnimationFrame(raf); cancelAnimationFrame(fly); clearTimeout(calm); if (live?.root === root) live = null; }; live = { root, draw, off };
  size(); if (!view || !again) view = { x: at.x, y: at.y * SY - hh * 0.17 / (min * 2.6), k: min * 2.6 }; paint();
  // On arrive de haut, puis on descend vers le héros
  if (!again && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const to = { ...view }; view = { ...MID, k: min }; paint(); setTimeout(() => cv.isConnected && !on.size && glide(to, 900), 260); }
}
