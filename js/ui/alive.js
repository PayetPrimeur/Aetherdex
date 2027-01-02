// Le monde réagit : les plantes s'écartent et bruissent au passage, on secoue ce qu'on touche, papillons, oiseaux et poissons vivent leur vie.
import { sfx } from '../core/audio.js';
import { haptic } from '../platform/platform.js';
import * as W from '../data/world-config.js';
import * as World from '../systems/world.js';
import { depthOf, deckAt } from '../systems/terrain.js';
import * as C from './camera.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** Ce qui tombe ou s'envole quand on secoue : couleurs, et façon de bouger. */
const SHED = {
  chene: ['#62a873', '#a8dc93'], bouleau: ['#b4d873', '#ecce62'], cerisier: ['#efc6cd', '#fff3f2'], saule: ['#97b85f', '#ccdc93'], arbrelune: ['#a5d2ff', '#ffffff'], erable: ['#d9a94f', '#c9b955'], tordu: ['#ffe7a6', '#83b45c'], geant: ['#a8dc93', '#ffe7a6'], sapin: ['#2b5342', '#5b8a56'], hetre: ['#80a850', '#c4d884'], pommier: ['#6f9f51', '#efc6cd'], peuplier: ['#86aa4a', '#cbd97e'], pin: ['#5b8a56', '#a06c4a'], bruyere: ['#b07ac0'], spores: ['#e2c6a4'], arbre: ['#8b8794', '#6a5578'],
  hortensia: ['#d3bdff', '#ffb9dc'], rosier: ['#ff6a86', '#ffc2cb'], baies: ['#8fb655', '#ff5a52'], buisson: ['#a3cf6b', '#5a9450'], fougere: ['#7fc98a'], herbe: ['#9ad184'], fleurs: ['#ffa9cd', '#ffe07a'], lys: ['#ff9fc6', '#ffffff'], tournelune: ['#ffe07a', '#cfe0ff'], roseau: ['#d9cfa8'],
};
const GLEAM = { clochette: '#e5ecff', champigeant: '#d9fbff', champignon: '#ffe9c9', cristal: '#c9f4ff' };
const NAMES = { barque: 'La Barque des vergers', geantdort: 'Le Géant qui rêve', source: 'La Source claire', horloge: 'L\'Horloge sans heure', escalier: 'L\'Escalier de nulle part', aurore: 'Les Éclats d\'aurore' };
const WORDS = { barque: 'Six places. Elle n\'a jamais servi.', geantdort: 'Il sourit. Il doit rêver d\'avant.', source: 'Ondeline y a bu. L\'eau s\'en souvient.', horloge: 'Elle s\'est arrêtée la dernière nuit.', escalier: 'Il mène quelque part. Pas encore.', aurore: 'Des morceaux du dernier matin.' };
const TREES = new Set(['chene', 'bouleau', 'cerisier', 'saule', 'arbrelune', 'erable', 'tordu', 'geant', 'sapin', 'arbre', 'hetre', 'pommier', 'peuplier', 'pin']);
const shaken = new Map(), met = new Set();               // plante → { t, p }
let bits = [], birds = [], flies = [], fish = [], ripples = [], clock = 0, wait = 3, hush = 0;
const hero = { x: 0, y: 0 };
const rnd = (a, b) => a + Math.random() * (b - a);

/** Secoue une plante. power : 0,4 au passage, 1 au toucher. */
export function shake(q, power = 1) {
  const was = shaken.get(q); if (was && was.t < (power < 1 ? 0.7 : 0.25)) return;
  shaken.set(q, { t: 0, p: power });
  const tall = TREES.has(q.kind), colors = SHED[q.kind], glow = GLEAM[q.kind], top = tall ? 130 * q.s : 26, wide = tall ? 62 * q.s : 20, n = calm.matches ? 0 : Math.round((tall ? 16 : 5) * power);
  for (let i = 0; i < n && bits.length < 160; i++) {
    if (glow) bits.push({ x: q.x + rnd(-24, 24), y: q.y + 2, h: rnd(10, tall ? 90 : 50), vx: rnd(-16, 16), vh: rnd(16, 60), c: glow, r: rnd(1.6, 3.4), d: rnd(0.8, 1.8), t: 0, glow: true });
    else if (colors) bits.push({ x: q.x + rnd(-wide, wide), y: q.y + rnd(2, 12), h: top + rnd(-30, 50) * (tall ? 1 : 0.4), vx: rnd(-22, 22), vh: tall ? rnd(-30, 6) : rnd(20, 70), c: colors[i % colors.length], r: rnd(2.4, 4.4), d: rnd(1, 2.4), t: 0, sway: rnd(0, 6) });
  }
  if (glow) sfx.chime(Math.round(q.x / 40) % 6, power); else sfx.rustle(tall ? 1 : 0.5 * power);
  if (tall && power === 1 && !calm.matches) for (let i = 0; i < 3; i++) if (Math.random() < 0.55) birds.push({ x: q.x, y: q.y, h: top + 20, vx: rnd(60, 130) * (Math.random() < 0.5 ? -1 : 1), vy: rnd(-60, 10), vh: rnd(70, 120), t: 0, c: ['#f2ecff', '#8fd0ff', '#ffd98a'][i] });
}
/** Inclinaison et écrasement d'une plante à cet instant : { lean, sq }. */
export function sway(q) {
  let lean = 0, sq = 0;
  const s = shaken.get(q);
  if (s) { const w = s.p * Math.exp(-3.2 * s.t); if (GLEAM[q.kind] && q.kind !== 'clochette') sq = w * Math.sin(s.t * 17) * 0.2; else lean = w * Math.sin(s.t * 15) * (TREES.has(q.kind) ? 0.06 : 0.3); }
  if (!W.PROP_R[q.kind]) { const dx = q.x - hero.x, dy = (q.y - hero.y) * 1.5, d = Math.hypot(dx, dy); if (d < 52) lean -= (dx < 0 ? -1 : 1) * (1 - d / 52) * 0.5; }
  return { lean, sq };
}
/** Clarté en plus d'une plante lumineuse qu'on vient de toucher. */
export const pulse = (q) => { const s = shaken.get(q); return s ? s.p * Math.exp(-1.6 * s.t) : 0; };

/** Plante ou merveille touchée du doigt, la plus proche de la caméra. */
export function pick(px, py, art) {
  let best = null;
  World.propsIn(hero.x - 900, hero.y - 900, hero.x + 900, hero.y + 600, (q) => {
    if (!(q.kind in SHED) && !(q.kind in GLEAM) && !NAMES[q.kind]) return;
    const p = C.project(q.x, q.y); if (!p) return; const a = art(q), w = a.w * q.s * p.s * 0.36, h = a.h * q.s * p.s * 0.92;
    if (Math.abs(px - p.x) < Math.max(18, w) && py < p.y + 8 && py > p.y - h && (!best || p.y > best.y)) best = { q, y: p.y };
  });
  return best?.q || null;
}
/** Une merveille s'éveille : lumière, notes, et son nom la première fois. */
export function wonder(q, banner) {
  shake(q, 1); sfx.reveal(3); haptic();
  if (!calm.matches) for (let i = 0; i < 46; i++) { const a = rnd(0, 6.28); bits.push({ x: q.x + Math.cos(a) * rnd(20, 110), y: q.y + Math.sin(a) * 30, h: rnd(0, 90), vx: Math.cos(a) * 14, vh: rnd(30, 110), c: ['#ffe7a6', '#cfe9ff', '#ffc9e4'][i % 3], r: rnd(1.8, 4.2), d: rnd(1.2, 3), t: 0, glow: true }); }
  if (!met.has(q.kind)) { met.add(q.kind); banner(NAMES[q.kind], WORDS[q.kind]); }
}
export const isWonder = (q) => !!NAMES[q.kind];

export function tick(dt, p, moving, banner) {
  clock += dt; hero.x = p.x; hero.y = p.y; hush -= dt;
  for (const [q, s] of shaken) if ((s.t += dt) > 2.4) shaken.delete(q);
  for (const b of World.map().bridges) { if (b.stones) for (const q of b.stones) if (q.dip) q.dip = Math.max(0, q.dip - dt * 2.6); if (b.kind === 'cordes' && Math.abs(b.pts[0].x - p.x) < 600 && Math.abs(b.pts[0].y - p.y) < 600) { const on = moving && deckAt(p.x, p.y)?.b === b; b.sway = Math.max(0, Math.min(1, (b.sway || 0) + (on ? dt * 3 : -dt))); b.wave = Math.sin(clock * 10) * 4.5 * b.sway; } }
  if (moving) World.propsIn(p.x - 40, p.y - 30, p.x + 40, p.y + 30, (q) => { if (!W.PROP_R[q.kind] && (SHED[q.kind] || GLEAM[q.kind]) && Math.hypot(q.x - p.x, (q.y - p.y) * 1.5) < 30) shake(q, 0.4); });
  World.propsIn(p.x - 260, p.y - 260, p.x + 260, p.y + 260, (q) => { if (NAMES[q.kind] && !met.has(q.kind)) wonder(q, banner); });
  for (const b of bits) { b.t += dt; b.x += (b.vx + (b.sway ? Math.sin(b.t * 4 + b.sway) * 26 : 0)) * dt; b.h += b.vh * dt; if (b.g) b.vh -= b.g * dt; if (b.sway && b.h > 0) b.vh += (-46 - b.vh) * dt * 1.6; if (b.h < 0) { b.h = 0; b.vh = 0; b.vx = 0; b.sway = 0; } }
  bits = bits.filter((b) => b.t < b.d);
  for (const b of birds) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.h += b.vh * dt; } birds = birds.filter((b) => b.t < 3.4);
  if (calm.matches) return;
  // Papillons : quelques-uns autour du héros, ils s'écartent quand il approche
  while (flies.length < 7) { const a = rnd(0, 6.28), d = rnd(240, 620); flies.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, h: rnd(24, 60), a: rnd(0, 6.28), s: rnd(0, 9), c: ['#ffd98a', '#a5d2ff', '#ffb7d0', '#d3bdff'][flies.length % 4] }); }
  for (const f of flies) { const dx = f.x - p.x, dy = f.y - p.y, d = Math.hypot(dx, dy) || 1; f.a += Math.sin(clock * 1.7 + f.s) * dt * 3; const v = d < 90 ? 130 : 34; f.x += (d < 90 ? dx / d : Math.cos(f.a)) * v * dt; f.y += (d < 90 ? dy / d : Math.sin(f.a)) * v * dt; f.h = 36 + Math.sin(clock * 2.3 + f.s) * 16; }
  flies = flies.filter((f) => Math.hypot(f.x - p.x, f.y - p.y) < 900);
  // Un poisson saute de temps en temps ; des ronds se forment sur l'eau
  if ((wait -= dt) < 0) { wait = rnd(1.6, 4.5); for (let k = 0; k < 14; k++) { const x = p.x + rnd(-420, 420), y = p.y + rnd(-520, 260); if (World.water(x, y) > 26) { fish.push({ x, y, t: 0, v: rnd(-50, 50) }); ripples.push({ x, y, t: 0 }); if (hush < 0 && Math.hypot(x - p.x, y - p.y) < 380) { sfx.plop(); hush = 6; } break; } } }
  for (const f of fish) { f.t += dt; if (f.t > 0.8 && !f.end) { f.end = true; ripples.push({ x: f.x + f.v * 0.8, y: f.y, t: 0 }); } } fish = fish.filter((f) => f.t < 0.8);
  for (const r of ripples) r.t += dt; ripples = ripples.filter((r) => r.t < 1.6);
}
/* ---------- Le gué : on pose le pied sur la première pierre, et on saute jusqu'à l'autre rive ---------- */
let leap = null;
export const leaping = () => !!leap;
/** Le héros en pleine foulée : hauteur, appui (il fléchit puis repousse) et avancée de la foulée (1 = un pas, un pied après l'autre). */
export const air = () => { if (!leap) return { h: 0, arm: 0, sy: 1 }; const f = leap.wait > 0, k = f ? 1 - leap.wait / leap.land : leap.t, s = Math.sin(k * Math.PI); return f ? { h: 0, arm: 0, sy: 1 - 0.085 * s, stride: leap.i + 0.72 + 0.56 * k } : { h: 4 * k * (1 - k) * leap.top, arm: -0.6 * s, sy: 1 + 0.03 * s, stride: leap.i + 0.28 + 0.44 * k }; };
/** Commence la traversée si le héros marche vers les pierres. */
export function tryLeap(p, dx, dy) {
  if (leap || depthOf(p.x, p.y) < -44) return false;
  const on = deckAt(p.x, p.y, 14); if (on?.b.kind !== 'gue') return false;
  const l = World.stones(on.b), back = on.k > 0.5, list = back ? [...l].reverse() : l, goal = on.b.banks[back ? 0 : 1], from = on.b.banks[back ? 1 : 0];
  if ((goal.x - from.x) * dx + (goal.y - from.y) * dy <= 0) return false;
  const path = [{ x: p.x, y: p.y }, ...list, goal]; if (Math.hypot(path[1].x - p.x, path[1].y - p.y) < 26) path.splice(1, 1); leap = { path, i: 0, t: 0, wait: 0, land: 0.1 }; aim(); return true;
}
/** Chaque bond dure et monte selon la distance : on garde son élan d'une pierre à l'autre. */
function aim() { const a = leap.path[leap.i], b = leap.path[leap.i + 1], d = Math.hypot(b.x - a.x, b.y - a.y); leap.time = Math.min(0.46, Math.max(0.25, d / 190)); leap.top = Math.min(30, 9 + d * 0.2); }
/** Avance d'un pas de temps. Renvoie le sens du saut à l'écran. */
export function leapOn(p, dt) {
  if (leap.wait > 0) { leap.wait -= dt; if (leap.wait > 0) return 0; const over = -leap.wait; leap.wait = 0; leap.i++; leap.t = 0; if (leap.i >= leap.path.length - 1) { leap = null; World.move(p, 0, 0); return 0; } aim(); dt = over; }
  const a = leap.path[leap.i], b = leap.path[leap.i + 1]; leap.t = Math.min(1, leap.t + dt / leap.time); p.x = a.x + (b.x - a.x) * leap.t; p.y = a.y + (b.y - a.y) * leap.t;
  if (leap.t >= 1) {
    const last = leap.i === leap.path.length - 2; leap.wait = leap.land = last ? 0.05 : 0.11; sfx.hop(leap.i); haptic();
    if (!last) { b.dip = 1; ripples.push({ x: b.x, y: b.y + 6, t: 0.2 }); if (!calm.matches) for (let k = 0; k < 5; k++) bits.push({ x: b.x + rnd(-14, 14), y: b.y + 6, h: 4, vx: rnd(-60, 60), vh: rnd(50, 100), g: 420, c: '#d6fbff', r: rnd(1, 2), d: 0.5, t: 0 }); }
  }
  return b.x - a.x;
}
/** Ajoute la petite faune à la scène : au sol, debout, et par-dessus la nuit. */
export function scene(g, items, floors, solid = null) {
  if (solid) { solid.flies(flies.map((f) => ({ x: f.x, y: f.y, h: f.h + 34, c: f.c, s: f.s, t: clock, a: Math.sin(clock * 0.6 + f.s) * 2 }))); for (const b of birds) solid.place('oiseau', b.x, b.y, 1.1, Math.atan2(b.vx, b.vy || 1), b.h); for (const f of fish) { const k = f.t / 0.8; solid.place('poisson', f.x + f.v * f.t, f.y, 1.2, Math.sign(f.v || 1) * 1.57, Math.sin(k * 3.14) * 46); } }
  for (const r of ripples) floors.push([() => { const k = r.t / 1.6; g.globalAlpha = (1 - k) ** 2 * 0.45; g.strokeStyle = '#e6fbff'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(r.x, r.y, 12 + k * 30, 9 + k * 22, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }, r.x, r.y]);
  if (!solid) for (const f of fish) items.push([f.y, () => { const k = f.t / 0.8, x = f.x + f.v * f.t, y = f.y - Math.sin(k * 3.14) * 46, a = (k - 0.5) * 2.4 * Math.sign(f.v || 1); g.save(); g.translate(x, y); g.scale(Math.sign(f.v) || 1, 1); g.rotate(Math.abs(a) * Math.sign(k - 0.5)); g.fillStyle = '#bfe9ff'; g.beginPath(); g.ellipse(0, 0, 12, 5, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-10, 0); g.lineTo(-19, -6); g.lineTo(-19, 6); g.fill(); g.restore(); }, f.x]);
  if (!solid) for (const f of flies) items.push([f.y, () => { const k = Math.abs(Math.sin(clock * 11 + f.s)), y = f.y - f.h; g.fillStyle = f.c; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(f.x + s * 4.2 * k, y - 2, 4.6 * k + 0.6, 5.4, s * 0.5, 0, 7); g.fill(); g.beginPath(); g.ellipse(f.x + s * 3 * k, y + 4, 3 * k + 0.4, 3.4, 0, 0, 7); g.fill(); } g.fillStyle = '#2a2233'; g.fillRect(f.x - 0.9, y - 5, 1.8, 11); }, f.x]);
  if (!solid) for (const b of birds) items.push([b.y, () => { const y = b.y - b.h, k = Math.sin(b.t * 17) * 8, d = Math.sign(b.vx); g.fillStyle = b.c; g.beginPath(); g.ellipse(b.x, y, 8, 4.4, 0, 0, 7); g.fill(); g.beginPath(); g.arc(b.x + d * 7, y - 3, 3.4, 0, 7); g.fill(); g.beginPath(); g.moveTo(b.x - 4, y); g.lineTo(b.x - d * 5, y - 5 - k); g.lineTo(b.x + 5, y - 1); g.fill(); g.beginPath(); g.moveTo(b.x - d * 7, y); g.lineTo(b.x - d * 15, y - 2); g.lineTo(b.x - d * 7, y + 3); g.fill(); }, b.x]);
}
export function over(g) {
  for (const b of bits) { const p = C.project(b.x, b.y, b.h); if (!p) continue; const k = 1 - b.t / b.d, r = b.r * p.s * 1.15; g.globalAlpha = Math.min(1, k * 2) * (b.glow ? 0.95 : 0.85); g.fillStyle = b.c; g.beginPath(); if (b.glow) g.arc(p.x, p.y, r, 0, 7); else g.ellipse(p.x, p.y, r * 1.2, r * 0.6, b.t * 3 + (b.sway || 0), 0, 7); g.fill(); if (b.glow) { g.globalAlpha *= 0.25; g.beginPath(); g.arc(p.x, p.y, r * 2.8, 0, 7); g.fill(); } }
  g.globalAlpha = 1;
}
