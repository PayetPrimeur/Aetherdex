// La carte du monde, dessinée comme une page du livre : parchemin, lavis et encre (demande de Romain, 31 déc. : une vraie carte, plus une image).
// On la fait glisser, on pince pour s'approcher ou voir toutes les zones. Tout vient de la vraie carte (systems/terrain.js) : rien n'est une photo.
import * as W from '../data/world-config.js';
import * as World from '../systems/world.js';
import { GRID, NX, NY } from '../systems/terrain.js';
import { artUrl } from './stage-art.js';

const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), h = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), ramp = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const PAPER = [246, 230, 204], INK = '#6d4b30', NEAR = 0.15;
const sheet = { open: -1, img: null }, lod = new Map(), pics = {};
let view = null, live = null;

/** Bruit doux, pour que le lavis ne soit jamais uni. */
const soft = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };

/** Le lavis : un point tous les 40 pas, lissé à l'affichage. Refait seulement quand une zone s'ouvre. */
function wash() {
  if (sheet.open === World.openCount()) return sheet.img; sheet.open = World.openCount();
  const c = document.createElement('canvas'), q = c.getContext('2d'), im = (c.width = NX, c.height = NY, q.createImageData(NX, NY)), { field, wet } = World.map(), open = W.ZONES.map((_, i) => World.isOpen(i));
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const k = j * NX + i, o = field[k], w = wet[k], n = soft(i / 9, j / 9) * 0.6 + soft(i / 3.1, j / 3.1) * 0.4, z = World.zoneAt(i * GRID, j * GRID), on = z < 0 || open[z];
    let p = mixc([222, 214, 156], [205, 206, 138], n); p = mixc(p, mixc([163, 185, 122], [110, 150, 118], clamp(n * 0.7 + ramp(-90, -330, o) * 0.5)), ramp(14, -62, o));
    p = mixc(p, [120, 146, 100], 0.4 * ramp(26, 0, Math.abs(o + 34)));                                   // le lavis se dépose au bord
    if (w > -30) { p = mixc(p, [88, 140, 152], 0.85 * ramp(-26, -8, w)); p = mixc(p, mixc([150, 201, 205], [122, 180, 194], n), ramp(-6, 14, w)); }
    if (!on) p = mixc(PAPER, p, 0.2);
    const e = Math.min(i, j, NX - 1 - i, NY - 1 - j) + (n - 0.5) * 26, a = ramp(1, 20, e), l = k * 4; im.data[l] = p[0]; im.data[l + 1] = p[1]; im.data[l + 2] = p[2]; im.data[l + 3] = a * 255;
  }
  q.putImageData(im, 0, 0); return (sheet.img = c);
}
/** Petits arbres à l'encre, un dessin par famille. */
const LEAF = { sapin: 1, pin: 1, cerisier: 2, pommier: 3, erable: 3, bouleau: 4, saule: 4, peuplier: 4 }, TREE = ['chene', 'hetre', 'geant', 'bouleau', 'pommier', 'cerisier', 'erable', 'saule', 'peuplier', 'sapin', 'pin'];
const TONE = [['#6f9a63', '#a3bf72'], ['#4f8070', '#7fa886'], ['#cf8fa0', '#f0c3c4'], ['#c98a4e', '#eebf76'], ['#8fae5e', '#c6cf7c'], ['#8f8aa6', '#c0b9cf']];
function stamp(k) {
  if (pics[k]) return pics[k]; const c = pics[k] = document.createElement('canvas'), q = c.getContext('2d'); c.width = c.height = 72; q.scale(1.5, 1.5); q.lineJoin = q.lineCap = 'round'; q.strokeStyle = INK; q.lineWidth = 1.7;
  const [a, b] = TONE[k], fill = (p, col) => { q.fillStyle = col; q.fill(p); };
  if (k === 5) { const p = new Path2D('M7 38 12 22 21 15 31 19 39 30 41 38Z'), l = new Path2D('M12 22 21 15 31 19 22 26Z'); fill(p, a); fill(l, b); q.stroke(p); q.stroke(new Path2D('M12 22 22 26 31 19M22 26 21 38')); return c; }
  q.stroke(new Path2D('M24 44V32'));
  const p = new Path2D(k === 1 ? 'M24 4C22 12 17 16 14 19L18 19C15 25 11 28 8 31L15 31C13 34 10 36 8 38 18 41 30 41 40 38 38 36 35 34 33 31L40 31C37 28 33 25 30 19L34 19C31 16 26 12 24 4Z' : 'M13 35C5 35 4 25 11 22 8 14 16 8 22 11 26 5 37 9 36 17 44 19 44 31 36 34 31 39 18 39 13 35Z');
  fill(p, a); q.save(); q.clip(p); q.fillStyle = b; q.beginPath(); q.ellipse(k === 1 ? 17 : 18, k === 1 ? 20 : 17, k === 1 ? 7 : 12, k === 1 ? 20 : 10, 0.3, 0, TAU); q.fill(); q.restore(); q.stroke(p); if (k !== 1) { q.lineWidth = 1.2; q.stroke(new Path2D('M17 27C20 30 24 29 25 26M28 21C31 23 34 22 35 19')); } return c;
}
/** Un arbre par case seulement : plus on s'éloigne, plus les cases sont grandes. Rangés du fond vers l'avant. */
function woods(cell) {
  const key = `${cell}|${World.openCount()}`; if (lod.has(key)) return lod.get(key);
  const m = new Map(); for (const p of World.map().props) { const rock = p.kind === 'rocher', t = TREE.includes(p.kind); if (!t && !rock) continue; if (t && World.openness(p.x, p.y) > (cell > 500 ? -46 : 6)) continue; const z = World.zoneAt(p.x, p.y); if (!World.isOpen(z)) continue; const id = `${Math.floor(p.x / cell)},${Math.floor(p.y / cell)}`; if (!m.has(id) || (rock && h(p.x, p.y) > 0.6)) m.set(id, { x: p.x, y: p.y, k: rock ? 5 : LEAF[p.kind] || 0, s: 0.85 + h(p.x, p.y) * 0.35 }); }
  const l = [...m.values()].sort((a, b) => a.y - b.y); if (lod.size > 5) lod.clear(); lod.set(key, l); return l;
}
let roads = null, roadsAt = -1;
/** Les chemins, coupés là où commence la brume ; celui de la prochaine zone reste en pointillé. */
function ways() {
  if (roadsAt === World.openCount()) return roads; roadsAt = World.openCount(); const next = roadsAt; roads = { on: [], next: [] };
  for (const t of World.map().trails) { let cur = null, kind = null; for (const [i, p] of t.pts.entries()) { const z = World.zoneAt(p.x, p.y), k = World.isOpen(z) ? 'on' : z === next && t.main ? 'next' : null; if (k !== kind) { cur?.pts.push(p); cur = k ? { main: t.main, pts: i ? [t.pts[i - 1]] : [] } : null; if (cur) roads[k].push(cur); kind = k; } cur?.pts.push(p); } }
  return roads;
}
const clouds = () => { if (!pics.cloud) { pics.cloud = new Image(); pics.cloud.onload = () => live?.draw(); pics.cloud.src = artUrl('ui/nuage') || 'art/ui/nuage.webp'; } return pics.cloud; };
const paper = () => { if (!pics.paper) { pics.paper = new Image(); pics.paper.onload = () => live?.draw(); pics.paper.src = artUrl('livre/papier') || 'art/livre/papier.webp'; } return pics.paper; };
let streams = null, streamsAt = -1;
/** Les rivières, en tronçons courts pour suivre leur largeur, sans déborder sur la brume. */
function flows() {
  if (streamsAt === World.openCount()) return streams; streamsAt = World.openCount(); streams = [];
  for (const r of World.map().rivers) for (let i = 0; i < r.pts.length - 1; i += 6) { const s = r.pts.slice(i, i + 7); if (World.isOpen(World.zoneAt(s[0].x, s[0].y))) streams.push(s); } return streams;
}
let puffs = null, puffsAt = -1;
function mist() {
  if (puffsAt === World.openCount()) return puffs; puffsAt = World.openCount(); puffs = []; const C = 1500;
  for (let j = 0; j * C < W.HEIGHT + C; j++) for (let i = 0; i * C * 1.25 < W.WIDTH + C; i++) { const x = (i + h(i, j) * 0.8) * C * 1.25, y = (j + h(j, i + 9) * 0.7) * C, z = World.zoneAt(clamp(x, 0, W.WIDTH), clamp(y, 0, W.HEIGHT)); if (z < 0 || World.isOpen(z)) continue; const [zx, zy] = W.ZONES[z].at; puffs.push({ x, y, s: 2300 + h(i + 3, j) * 1300, flip: h(i, j + 5) > 0.5, thin: Math.hypot(x - zx, (y - zy) * 1.4) < 2100 }); }
  return puffs;
}

/** La page : marks = [{ x, y, html, far }] ; far : visible seulement de près. */
export const page = (marks, foot = '') => `<div class="scene carte"><header><h1>Carte</h1></header><canvas class="sol" aria-hidden="true"></canvas><div class="marques">${marks.map((m, i) => `<div class="mq ${m.far ? 'pres' : ''}" data-m="${i}">${m.html}</div>`).join('')}</div>${foot}<div class="loupe"><button class="icon-btn" data-z="1" aria-label="S'approcher">+</button><button class="icon-btn" data-z="-1" aria-label="S'éloigner">−</button><button class="icon-btn" data-z="0" aria-label="Me retrouver"><svg viewBox="0 0 24 24" width="17" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg></button></div></div>`;

/** Branche une page déjà affichée. again : garde la vue d'avant (l'écran vient d'être redessiné). */
export function mount(root, marks, again) {
  if (!root || root.dataset.set) return; root.dataset.set = 1; live?.off(); const cv = root.querySelector('.sol'), q = cv.getContext('2d'), els = [...root.querySelectorAll('.mq')], at = marks.find((m) => m.me) || marks[0];
  let w = 0, hh = 0, dpr = 1, min = 0.01, raf = 0, fly = null;
  const size = () => { w = root.clientWidth; hh = root.clientHeight; dpr = Math.min(2, devicePixelRatio || 1); cv.width = w * dpr; cv.height = hh * dpr; min = Math.min((w - 8) / W.WIDTH, (hh - 150) / W.HEIGHT); };
  const hold = () => { view.k = clamp(view.k, min, NEAR); const a = clamp((view.k / min - 1) / 1.2), mx = W.WIDTH * 0.5 * (1 - a), my = W.HEIGHT * 0.5 * (1 - a); view.x = clamp(view.x, mx, W.WIDTH - mx); view.y = clamp(view.y, my, Math.max(my, W.HEIGHT - Math.max(my, a * hh * 0.24 / view.k))); };
  function paint() {
    raf = 0; if (!cv.isConnected) return off(); hold(); const { k } = view, X = (x) => (x - view.x) * k + w / 2, Y = (y) => (y - view.y) * k + hh / 2 + 18, seen = (x, y, m) => x > -m && y > -m && x < w + m && y < hh + m;
    q.setTransform(dpr, 0, 0, dpr, 0, 0); q.fillStyle = '#f6e6cc'; q.fillRect(0, 0, w, hh);
    const pa = paper(); if (pa.naturalWidth) { const pt = q.createPattern(pa, 'repeat'), s = 0.6; pt.setTransform(new DOMMatrix([s, 0, 0, s, (X(0) * 0.999) % (256 * s), Y(0) % (256 * s)])); q.fillStyle = pt; q.fillRect(0, 0, w, hh); }
    q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high'; q.drawImage(wash(), X(-GRID / 2), Y(-GRID / 2), NX * GRID * k, NY * GRID * k);
    // Rivières : le trait net par-dessus le lavis
    q.lineJoin = q.lineCap = 'round'; if (k > min * 1.5) for (const [col, more] of [['#588c98', 1.6], ['#8bc3cd', 0]]) { q.strokeStyle = col; for (const f of flows()) { q.beginPath(); f.forEach((p, i) => (i ? q.lineTo(X(p.x), Y(p.y)) : q.moveTo(X(p.x), Y(p.y)))); q.lineWidth = f[0].w * 2.1 * k + more; q.stroke(); } }
    // Chemins : un trait d'encre, puis la terre crème
    q.lineJoin = q.lineCap = 'round'; const r = ways(), trace = (l) => { q.beginPath(); for (const t of l) t.pts.forEach((p, i) => (i ? q.lineTo(X(p.x), Y(p.y)) : q.moveTo(X(p.x), Y(p.y)))); q.stroke(); };
    for (const main of [false, true]) { if (!main && k < min * 1.5) continue; const l = r.on.filter((t) => !!t.main === main), b = Math.max(main ? 3.4 : 1.4, (main ? 190 : 115) * k); q.strokeStyle = '#8f6b45'; q.lineWidth = b + (main ? 1.8 : 1.3); trace(l); q.strokeStyle = '#f8e7bf'; q.lineWidth = b; trace(l); }
    q.setLineDash([2, 8]); q.strokeStyle = '#b4622d'; q.lineWidth = 2.6; trace(r.next); q.setLineDash([]);
    // Ponts : deux traits en travers
    q.strokeStyle = INK; q.lineWidth = 1.6; for (const b of World.map().bridges) { const a = b.pts[0], c = b.pts.at(-1), x = X((a.x + c.x) / 2), y = Y((a.y + c.y) / 2); if (!seen(x, y, 30) || !World.isOpen(World.zoneAt(a.x, a.y)) || k < min * 1.6) continue; const g = Math.atan2(c.y - a.y, c.x - a.x), L = Math.max(7, Math.hypot(c.x - a.x, c.y - a.y) * k * 0.5), e = Math.max(3.4, 110 * k); q.save(); q.translate(x, y); q.rotate(g); q.fillStyle = '#c79a62'; q.fillRect(-L, -e, L * 2, e * 2); q.strokeRect(-L, -e, L * 2, e * 2); q.beginPath(); for (let i = -L + 4; i < L; i += 5) { q.moveTo(i, -e); q.lineTo(i, e); } q.lineWidth = 0.9; q.stroke(); q.restore(); q.lineWidth = 1.6; }
    // Forêts
    const px = clamp(11 + (k / min - 1) * 3.6, 11, 34), want = px * 0.95 / k, cell = [220, 320, 460, 640, 860, 1150].reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a)); for (const t of woods(cell)) { const x = X(t.x), y = Y(t.y); if (!seen(x, y, 30)) continue; const s = px * t.s * (t.k === 5 ? 0.8 : 1); q.drawImage(stamp(t.k), x - s / 2, y - s * 0.86, s, s); }
    // Brume des zones fermées
    const cl = clouds(); if (cl.naturalWidth) for (const p of mist()) { const s = p.s * k, x = X(p.x), y = Y(p.y); if (!seen(x, y, s)) continue; q.globalAlpha = p.thin ? 0.42 : 0.86; q.save(); q.translate(x, y); if (p.flip) q.scale(-1, 1); q.drawImage(cl, -s / 2, -s * 0.22, s, s * 0.44); q.restore(); } q.globalAlpha = 1;
    rose(X(W.WIDTH * 0.5), Y(W.HEIGHT) + Math.max(74, (hh - Y(W.HEIGHT)) * 0.45), 46);
    root.classList.toggle('loin', k < min * 1.9); els.forEach((e, i) => { const m = marks[i], x = X(m.x), y = Y(m.y); e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; e.style.visibility = seen(x, y, 90) ? '' : 'hidden'; });
  }
  /** Rose des vents, sous la carte. */
  function rose(x, y, R) { if (y > hh + R * 2 || y < -R) return; q.save(); q.translate(x, y); q.strokeStyle = '#a9713fcc'; q.lineWidth = 1.2; for (const r of [R * 0.62, R * 0.7]) { q.beginPath(); q.arc(0, 0, r, 0, TAU); q.stroke(); } for (let i = 0; i < 8; i++) { const L = i % 2 ? R * 0.55 : R; q.save(); q.rotate(i * TAU / 8); for (const e of [1, -1]) { q.beginPath(); q.moveTo(0, -L); q.lineTo(e * L * 0.17, -L * 0.2); q.lineTo(0, 0); q.closePath(); q.fillStyle = e > 0 ? '#24427c' : '#e6c48a'; q.fill(); q.stroke(); } q.restore(); } q.restore(); }
  const draw = () => { raf ||= requestAnimationFrame(paint); };
  /** Change d'échelle autour d'un point de l'écran. */
  const zoom = (k, x = w / 2, y = hh / 2) => { const k0 = view.k; view.k = clamp(k, min, NEAR); const d = 1 / k0 - 1 / view.k; view.x += (x - w / 2) * d; view.y += (y - hh / 2 - 18) * d; };
  const glide = (to, ms = 380) => { cancelAnimationFrame(fly); const a = { ...view }, t0 = performance.now(), run = (t) => { if (!cv.isConnected) return; const u = clamp((t - t0) / ms), e = 1 - (1 - u) ** 3; view.k = a.k * (to.k / a.k) ** e; view.x = a.x + (to.x - a.x) * e; view.y = a.y + (to.y - a.y) * e; draw(); if (u < 1) fly = requestAnimationFrame(run); }; fly = requestAnimationFrame(run); };
  // Doigts : un pour glisser (avec de l'élan), deux pour pincer
  const on = new Map(); let last = null, moved = 0, v = { x: 0, y: 0 }, tap = 0;
  const mid = () => { const [a, b] = [...on.values()]; return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) } : { ...a, d: 0 }; };
  const down = (e) => { if (e.target.closest('.loupe, header button, .world-p button')) return; const r = root.getBoundingClientRect(); on.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top }); cancelAnimationFrame(fly); last = { ...mid(), t: performance.now() }; if (on.size === 1) { moved = 0; v = { x: 0, y: 0 }; } };
  const move = (e) => { if (!on.has(e.pointerId)) return; const r = root.getBoundingClientRect(); on.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top }); const m = mid(), dx = m.x - last.x, dy = m.y - last.y, t = performance.now(), dt = Math.max(8, t - last.t); moved += Math.hypot(dx, dy) + Math.abs(m.d - last.d); if (moved > 7 && !root.hasPointerCapture?.(e.pointerId)) try { root.setPointerCapture(e.pointerId); } catch { /* le doigt vient de se lever */ } if (m.d && last.d) zoom(view.k * m.d / last.d, m.x, m.y); view.x -= dx / view.k; view.y -= dy / view.k; v = { x: v.x * 0.6 + dx / dt * 0.4, y: v.y * 0.6 + dy / dt * 0.4 }; last = { ...m, t }; draw(); };
  const up = (e) => { if (!on.delete(e.pointerId)) return; if (on.size) { last = { ...mid(), t: performance.now() }; return; } const now = performance.now(), p = last; if (moved < 7) { if (now - tap < 320 && !e.target.closest('button')) { const k = clamp(view.k * 2, min, NEAR), d = 1 / view.k - 1 / k; glide({ k, x: view.x + (p.x - w / 2) * d, y: view.y + (p.y - hh / 2 - 18) * d }); } tap = now; } else if (now - p.t < 60 && Math.hypot(v.x, v.y) > 0.15) glide({ k: view.k, x: view.x - v.x * 190 / view.k, y: view.y - v.y * 190 / view.k }, 520); };
  const wheel = (e) => { e.preventDefault(); const r = root.getBoundingClientRect(); zoom(view.k * Math.exp(-e.deltaY * 0.0016), e.clientX - r.left, e.clientY - r.top); draw(); };
  const click = (e) => { if (moved >= 7 && e.detail) { e.stopPropagation(); e.preventDefault(); return; } const z = e.target.closest('[data-z]'), s = e.target.closest('[data-vers]'); if (z) { const n = Number(z.dataset.z); glide(n ? { ...view, k: clamp(view.k * (n > 0 ? 1.9 : 1 / 1.9), min, NEAR) } : { x: at.x, y: at.y, k: Math.max(view.k, min * 3) }); } else if (s) { const m = marks[Number(s.closest('.mq').dataset.m)]; glide({ x: m.x, y: m.y, k: Math.max(view.k, min * 2.4) }); } };
  const again2 = () => { size(); draw(); };
  root.addEventListener('pointerdown', down); root.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) root.addEventListener(n, up); root.addEventListener('wheel', wheel, { passive: false }); root.addEventListener('click', click, true); addEventListener('resize', again2);
  const off = () => { removeEventListener('resize', again2); cancelAnimationFrame(raf); cancelAnimationFrame(fly); if (live?.root === root) live = null; }; live = { root, draw, off };
  size(); if (!view || !again) view = { x: at.x, y: at.y, k: min * 3 }; paint();
  // On arrive de haut, puis on descend vers le héros
  if (!again && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const to = { ...view }; view = { x: W.WIDTH / 2, y: W.HEIGHT / 2, k: min }; paint(); setTimeout(() => cv.isConnected && !on.size && glide(to, 900), 260); }
}
