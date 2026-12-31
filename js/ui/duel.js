// Le combat à l'image : il se joue dans le monde, avec la même caméra. Gestes, élans, projectiles, explosions, ultimes.
// Les règles sont dans systems/battle.js ; ici on ne fait que montrer. world-view.js dessine le décor et appelle ces fonctions.
import { S } from '../core/state.js';
import { TEMPO, fmt } from '../core/formulas.js';
import { TYPES } from '../data/types.js';
import { STATUS, roleOf } from '../data/skills.js';
import { SHELL } from '../data/zones-config.js';
import { sfx } from '../core/audio.js';
import { haptic } from '../platform/platform.js';
import * as World from '../systems/world.js';
import * as C from './camera.js';
import * as Art from './world-art.js';
import { MOVES, fighter } from './folk.js';

const { cam } = C;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let A = null;                                            // combat affiché : { x, y, units, live, … }
let g = null, dpr = 1, solid3d = false;

/* ---------- Lieu du combat ---------- */
const HALL = { forge: ['mark-cendres', '255,120,40'], runes: ['mark-cairns', '90,150,255'], eveil: ['mark-souches', '120,255,170'], tour: ['mark-seuil', '150,220,255'], raid: ['gardien', '255,70,90'], vague: ['mark-seuil', '150,120,255'], prologue: ['gardien', '104,112,235'] };
function where(key, floor, type) {
  if (key === 'campaign') return World.stagePos(floor);
  if (key === 'detour') return World.slot(`det-${type}`);
  if (key === 'gardien') return World.slot('gardien');
  if (key === 'exped') return World.slot('exp-lisiere');
  const p = World.slot(HALL[key]?.[0] || 'gardien'); return { x: p.x, y: p.y + (key === 'raid' || key === 'prologue' ? 60 : 330) };
}
/** Place assez dégagée pour deux équipes : on cherche autour du lieu prévu, loin de l'eau et des fourrés. */
const arenas = new Map();
function arena(p) {
  const id = `${p.x},${p.y},${cam.w > cam.h}`; if (arenas.has(id)) return arenas.get(id); const pts = []; for (let a = -1; a <= 1; a++) for (let b = -2; b <= 2; b++) pts.push([a * 125, b * 120]);
  let best = p, top = -1e9; for (let r = 0; r <= 560; r += 70) for (let k = 0; k < (r ? 14 : 1); k++) { const x = p.x + Math.cos(k / 14 * 6.283) * r, y = p.y + Math.sin(k / 14 * 6.283) * r; let low = 60, sum = 0; for (const [dx, dy] of pts) { const o = Math.min(World.openness(x + dx, y + dy), 40), w = World.water(x + dx, y + dy); const q = Math.min(o, w > -45 ? -320 : 60); low = Math.min(low, q); sum += Math.max(-120, q); } const v = low * 0.6 + sum / pts.length - r * 0.07; if (v > top) { top = v; best = { x, y }; } }
  arenas.set(id, best); return best;
}
/** Place à l'écran d'un emplacement, même vide. */
export const slotOn = (side, slot, h = 0) => { const p = A && spot({ side, slot }); return p && C.project(p.x, p.y, h); };
/** Diagonale sur un téléphone debout, presque à l'horizontale sur un écran large. */
function spot(u) {
  const wide = cam.w > cam.h, ax = wide ? 0.97 : 0.26, ay = wide ? -0.2 : -0.92, px = wide ? 0.3 : 0.95, py = wide ? 0.82 : 0.3, s = u.side ? 1 : -1;
  const front = u.slot < 2, along = (front ? (wide ? 88 : 78) : (wide ? 190 : 170)) * s, across = front ? [-50, 50][u.slot] : [-96, 0, 96][u.slot - 2];
  return { x: A.x + ax * along + px * across, y: A.y + ay * along + py * across };
}
/** list : unités { uid, side, slot, sp, boss, shiny }. live : le vrai combat (sinon, la préparation). */
export function stage(key, floor, type, list, live = false) {
  const p = arena(where(key, floor, type)), same = A && A.key === key && A.floor === floor && A.type === type;
  const old = same ? A.units : new Map();
  A = { key, floor, type, x: p.x, y: p.y, live, units: new Map(), tint: HALL[key]?.[1] || null, clock: same ? A.clock : 0, fx: [], bits: [], decals: [], text: [], shake: 0, stop: 0, slow: 0, dim: 0, zoom: same ? A.zoom : 0.9, fx0: null, won: null, look: null };
  for (const u of list) {
    const h = spot(u), was = old.get(u.uid);
    A.units.set(u.uid, { u, el: u.sp.types[0], color: TYPES[u.sp.types[0]].color, home: h, x: h.x, y: h.y, phase: (u.slot * 1.7 + u.side) % 6.28, dir: u.side ? -1 : 1, size: u.boss ? 200 : 112, m: null, kb: 0, kx: 0, ky: 0, flash: 0, dead: 0, joy: 0, in: was && (live || was.u.sp === u.sp) ? was.in : 0, hpShown: 1, gone: false, px: was?.px, py: was?.py });
  }
}
export const active = () => !!A;
export const leave = () => { A = null; C.lean(1); };
const at = (uid) => A?.units.get(uid);
/** Vrai tant qu'on place l'équipe : la caméra remonte le terrain au-dessus des portraits. */
let placing = false; export const setPlacing = (on) => { placing = on; };
/** Tutoriel : fait entrer ou sortir un combattant du terrain. */
export const reslot = (uid, slot) => { const n = at(uid); if (n) { n.u.slot = slot; n.home = spot(n.u); } };
export const show = (uid, on) => { const n = at(uid); if (n) { n.gone = !on; n.in = 0; } };
export const screenOf = (uid, h = 0) => { const n = at(uid); return n && C.project(n.home.x, n.home.y, h); };
/** Place occupée à l'écran par un combattant : pieds en (x, y). */
export const boxOf = (uid) => { const n = at(uid), p = n && !n.gone && C.project(n.home.x, n.home.y); return p && { x: p.x, y: p.y, w: n.size * 0.6 * p.s, h: n.size * 0.94 * p.s }; };
/** Vitesse du moteur : figé à l'impact, ralenti sur les grands moments. */
export const pace = () => (!A ? 1 : A.stop > 0 ? 0.02 : A.slow > 0 ? 0.35 : 1);
const speed = () => S.settings.speed;

/* ---------- Particules et effets, en coordonnées du monde : x, y au sol, h la hauteur ---------- */
const glows = {};
function glow(color) {
  if (!glows[color]) { const c = glows[color] = document.createElement('canvas'); c.width = c.height = 64; const t = c.getContext('2d'), r = t.createRadialGradient(32, 32, 0, 32, 32, 32); const v = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)).join(); r.addColorStop(0, color === '#ffffff' ? '#ffffffcc' : `rgba(${v},.85)`); r.addColorStop(0.3, `rgba(${v},.45)`); r.addColorStop(0.65, `rgba(${v},.12)`); r.addColorStop(1, `rgba(${v},0)`); t.fillStyle = r; t.fillRect(0, 0, 64, 64); }
  return glows[color];
}
function light(x, y, h, r, color, a = 1) { const p = C.project(x, y, h); if (!p || a <= 0) return; if (solid3d) { a *= 0.75; r *= 0.8; } const s = r * p.s; g.globalAlpha = Math.min(1, a); g.drawImage(glow(color), p.x - s, p.y - s, s * 2, s * 2); }
const bit = (o) => { if (!solid3d && A.bits.length < 420) A.bits.push({ vx: 0, vy: 0, vh: 0, grav: 0, r: 7, d: 0.5, t: 0, drag: 0, ...o }); };
const fx = (d, draw, o = {}) => { A.fx.push({ t: -(o.wait || 0), d, draw, ...o }); };
const rnd = (a, b) => a + Math.random() * (b - a);
const ease = { out: (k) => 1 - (1 - k) ** 3, in: (k) => k * k * k, back: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2, io: (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2) };
const shake = (n) => { if (S.settings.shake && !calm.matches) A.shake = Math.max(A.shake, n); };
const stop = (s) => { A.stop = Math.max(A.stop, s / Math.max(1, speed() * 0.8)); };

/** Cercle au sol qui s'élargit. */
function ring(x, y, r, color, d = 0.4, w = 9) {
  if (solid3d) return;
  fx(d, (k) => { const p = C.project(x, y); if (!p) return; g.globalAlpha = 1 - k; g.strokeStyle = color; g.lineWidth = w * p.s * (1 - k) + 0.5; g.beginPath(); g.ellipse(p.x, p.y, r * ease.out(k) * p.s, r * ease.out(k) * p.s * 0.62, 0, 0, 7); g.stroke(); });
}
/** Croissant d'arme : l'œil suit la lame. */
function slash(x, y, h, size, color, angle, d = 0.2, wait = 0) {
  if (solid3d) return;
  fx(d, (k) => {
    const p = C.project(x, y, h); if (!p) return; const s = size * p.s, a = -2 + ease.out(k) * 3.4;
    g.save(); g.translate(p.x, p.y); g.rotate(angle); g.scale(1, 0.66); 
    for (const [w, c, al] of [[1, color, 0.85], [0.42, '#fff', 0.6]]) { g.globalAlpha = al * (1 - k ** 2); g.fillStyle = c; g.beginPath(); g.arc(0, 0, s, a - 1.7 * (1 - k * 0.5), a); g.arc(s * 0.16 * w, s * 0.1 * w, s * (1 - 0.34 * w), a, a - 1.7 * (1 - k * 0.5), true); g.fill(); }
    g.restore();
  }, { wait });
}
function dust(x, y, n = 6, power = 1) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28); bit({ x, y, h: 5, vx: Math.cos(a) * 60 * power, vy: Math.sin(a) * 38 * power, vh: rnd(15, 60) * power, r: rnd(9, 20), color: '#b7ad92', d: rnd(0.3, 0.6), soft: true, drag: 3 }); } }
/** L'éclat d'un coup, propre à chaque élément. */
function impact(n, x, y, h, power) {
  if (solid3d) return;                                                // en 3D, tout est peint par ui3d/spells.js
  const crowd = n.m?.kind === 'ult' ? 0.55 : 1;                      // un ultime touche souvent toute la ligne : chaque éclat reste lisible
  const c = n.color, el = n.el;
  fx(0.14, (k) => light(x, y, h, (38 + 24 * power) * (1 + k), '#ffffff', (1 - k) * crowd));
  fx(0.3, (k) => light(x, y, h, (74 + 56 * power) * (0.7 + k * 0.6), c, (1 - k) * 0.7 * crowd));
  ring(x, y, 62 + 60 * power, c, 0.34, 7 + 5 * power);
  const many = Math.round((7 + 9 * power) * crowd);
  for (let i = 0; i < many; i++) {
    const a = rnd(0, 6.28), v = rnd(70, 230) * (0.7 + power * 0.5);
    const base = { x, y, h: h + rnd(-10, 14), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, color: c, d: rnd(0.28, 0.62) };
    if (el === 'feu') bit({ ...base, vh: rnd(60, 210), grav: -40, r: rnd(9, 22), color: i % 3 ? '#ff7a2c' : '#ffd35a', drag: 3 });
    else if (el === 'eau') bit({ ...base, vh: rnd(110, 280), grav: 620, r: rnd(5, 11), color: i % 3 ? '#4aa8ff' : '#d8f3ff' });
    else if (el === 'terre') bit({ ...base, vh: rnd(120, 300), grav: 760, r: rnd(5, 12), color: i % 2 ? '#a87443' : '#d9a765', shard: true, spin: rnd(-9, 9) });
    else if (el === 'air') bit({ ...base, vh: rnd(10, 90), r: rnd(6, 13), color: i % 2 ? '#a9ffe9' : '#ffffff', drag: 1.4, swirl: rnd(3, 6) });
    else if (el === 'ombre') bit({ ...base, vh: rnd(20, 110), r: rnd(12, 26), color: i % 3 ? '#5b36a8' : '#d39bff', dark: i % 3 === 0, drag: 3 });
    else bit({ ...base, vh: rnd(40, 170), r: rnd(6, 14), color: i % 2 ? '#fff3b0' : '#ffd257', star: true, drag: 2 });
  }
}
/** Projectile : il part de la main et arrive pile au moment du coup. */
function shot(n, to, d, kind) {
  if (solid3d) { spell({ kind: 'tir', el: n.el, x: to.x, y: to.y, h: to.size * 0.42, d, from: { x: n.x, y: n.y, h: n.size * 0.5 } }); return; }
  const a = { x: n.x + n.dir * 30, y: n.y - 4, h: n.size * 0.45 }, b = { x: to.x, y: to.y, h: to.size * 0.42 }, c = n.color; let last = 0;
  fx(d, (k) => {
    const e = kind === 'fleche' ? k : ease.in(k) * 0.5 + k * 0.5, arc = kind === 'fleche' ? 16 : 46, x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e, h = a.h + (b.h - a.h) * e + Math.sin(e * 3.14) * arc;
    if (kind === 'fleche') {
      const p = C.project(x, y, h), q = C.project(x - (b.x - a.x) * 0.16, y - (b.y - a.y) * 0.16, h - 2); if (!p || !q) return;
      g.globalAlpha = 1; for (const [w, col] of [[9, c], [3.4, '#fff']]) { g.strokeStyle = col; g.lineWidth = w * p.s; g.lineCap = 'round'; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(p.x, p.y); g.stroke(); }
      light(x, y, h, 26, c, 0.9);
    } else { light(x, y, h, 58, c, 0.9); light(x, y, h, 24, '#ffffff', 1); }
    if (k - last > 0.07) { last = k; bit({ x, y, h, r: kind === 'fleche' ? 8 : 15, color: c, d: 0.3, vh: rnd(-10, 20) }); }
  });
}

/* ---------- Ultimes : un spectacle par élément. hit : secondes avant l'impact ---------- */
const spike = (x, y, h, w, color, dark) => { const p = C.project(x, y); if (!p) return; const s = p.s; g.globalAlpha = 1; g.fillStyle = dark; g.beginPath(); g.moveTo(p.x - w * s, p.y + 6 * s); g.lineTo(p.x + w * 0.2 * s, p.y - h * s); g.lineTo(p.x + w * s, p.y + 6 * s); g.fill(); g.fillStyle = color; g.beginPath(); g.moveTo(p.x - w * s, p.y + 6 * s); g.lineTo(p.x + w * 0.2 * s, p.y - h * s); g.lineTo(p.x - w * 0.05 * s, p.y + 8 * s); g.fill(); };
const ULT = {
  feu(list, hit) { for (const t of list) for (let i = 0; i < 3; i++) { const ox = rnd(-34, 34) * i, oy = rnd(-20, 20) * i; fx(hit * 0.62, (k) => { const h = 560 * (1 - k) + 30, x = t.x + ox + 190 * (1 - k); light(x, t.y + oy, h, 88, '#ff6a24', 0.8); light(x, t.y + oy, h, 36, '#fff0b5', 1); if (Math.random() < 0.8) bit({ x, y: t.y + oy, h, r: 26, color: '#ff8a3c', d: 0.42 }); }, { wait: hit * 0.38 + i * 0.07, end: () => { ring(t.x + ox, t.y + oy, 165, '#ff8a3c', 0.5, 16); for (let j = 0; j < 12; j++) bit({ x: t.x + ox, y: t.y + oy, h: 10, vx: rnd(-170, 170), vy: rnd(-110, 110), vh: rnd(120, 330), grav: 260, r: rnd(12, 28), color: j % 3 ? '#ff6a24' : '#ffd35a', d: rnd(0.4, 0.9), drag: 1.5 }); A.decals.push({ x: t.x + ox, y: t.y + oy, r: 64, color: '#1a0d0a', hot: '#ff7a2c', t: 0, d: 3 }); shake(9); } }); } },
  eau(list, hit) { for (const t of list) fx(0.75, (k) => { const up = Math.sin(Math.min(1, k * 1.25) * 3.14); for (let i = 0; i < 6; i++) light(t.x + Math.sin(i * 2 + k * 14) * 16, t.y, i * 44 * up, 58 - i * 4, i % 2 ? '#4aa8ff' : '#bfe9ff', 0.5 * up); if (Math.random() < 0.9) bit({ x: t.x + rnd(-24, 24), y: t.y, h: 170 * up, vx: rnd(-90, 90), vy: rnd(-50, 50), vh: rnd(40, 170), grav: 620, r: rnd(6, 13), color: '#8fd2ff', d: 0.7 }); }, { wait: hit * 0.8 }); const c = mid(list); fx(hit + 0.35, (k) => { const p = C.project(c.x, c.y); if (!p) return; g.globalAlpha = 0.4 * Math.sin(k * 3.14); g.fillStyle = '#3f9be8'; g.beginPath(); g.ellipse(p.x, p.y, 260 * p.s * ease.out(k), 165 * p.s * ease.out(k), 0, 0, 7); g.fill(); }); },
  terre(list, hit) { for (const t of list) { const s = Array.from({ length: 6 }, (_, i) => [Math.cos(i * 1.05) * 42, Math.sin(i * 1.05) * 26, rnd(90, 165), rnd(13, 21)]); fx(0.95, (k) => { const up = k < 0.2 ? ease.back(k / 0.2) : k > 0.72 ? 1 - (k - 0.72) / 0.28 : 1; for (const [ox, oy, h, w] of [...s].sort((a, b) => a[1] - b[1])) spike(t.x + ox, t.y + oy, h * up, w, '#d9a765', '#6b4527'); }, { wait: hit * 0.9, solid: true, start: () => { dust(t.x, t.y, 12, 2); shake(10); } }); A.decals.push({ x: t.x, y: t.y, r: 74, color: '#1c130c', t: -hit, d: 3, crack: true }); } },
  air(list, hit) { const c = mid(list); fx(hit + 0.5, (k) => { const a = Math.min(1, k * 4) * Math.min(1, (1 - k) * 4); for (let i = 0; i < 9; i++) { const p = C.project(c.x + Math.sin(k * 9 + i) * 20, c.y, i * 34); if (!p) continue; g.globalAlpha = a * 0.75; g.strokeStyle = i % 2 ? '#a9ffe9' : '#ffffff'; g.lineWidth = 6 * p.s; g.beginPath(); g.ellipse(p.x, p.y, (46 + i * 17) * p.s, (18 + i * 6) * p.s, 0, k * 34 + i, k * 34 + i + 4.4); g.stroke(); } if (Math.random() < 0.8) bit({ x: c.x + rnd(-120, 120), y: c.y + rnd(-70, 70), h: rnd(0, 60), vh: rnd(90, 260), r: 9, color: '#c9fff2', d: 0.5, swirl: 9 }); }, { wait: hit * 0.12 }); for (const t of list) for (let i = 0; i < 3; i++) slash(t.x, t.y, 50, 120, '#7fe6d0', rnd(0, 6.28), 0.24, hit * 0.86 + i * 0.07); },
  ombre(list, hit) { const c = mid(list), wide = list.length > 2 ? 210 : 120; fx(hit + 0.45, (k) => { const p = C.project(c.x, c.y), r = (k < 0.6 ? ease.out(k / 0.6) : 1 - ease.in((k - 0.6) / 0.4)) * wide; if (!p) return; g.globalCompositeOperation = 'source-over'; for (const [m, col, al] of [[1, '#2a1258', 0.75], [0.72, '#0a0418', 0.95]]) { g.globalAlpha = al; g.fillStyle = col; g.beginPath(); g.ellipse(p.x, p.y, r * m * p.s, r * m * p.s * 0.62, 0, 0, 7); g.fill(); } g.globalCompositeOperation = 'lighter'; g.strokeStyle = '#b98aff'; g.lineWidth = 5 * p.s; for (let i = 0; i < 4; i++) { g.globalAlpha = 0.8; g.beginPath(); g.ellipse(p.x, p.y, r * (0.35 + i * 0.2) * p.s, r * (0.35 + i * 0.2) * p.s * 0.62, 0, k * 12 + i * 1.6, k * 12 + i * 1.6 + 2); g.stroke(); } const a = rnd(0, 6.28); bit({ x: c.x + Math.cos(a) * 230, y: c.y + Math.sin(a) * 150, h: 10, vx: -Math.cos(a) * 420, vy: -Math.sin(a) * 280, r: 13, color: '#8d5bff', d: 0.45 }); }); for (const t of list) for (let i = 0; i < 3; i++) slash(t.x + (i - 1) * 24, t.y, 52, 105, '#a86bff', -0.7, 0.26, hit * 0.92 + i * 0.04); },
  lumiere(list, hit) { for (const t of list) { fx(hit + 0.42, (k) => { const m = k * (hit + 0.42) / hit, w = m < 1 ? 7 + 11 * m : 38 * (1 - ease.out((m - 1) / 0.56)), p = C.project(t.x, t.y); if (!p) return; const s = p.s; for (const [n, col, al] of [[1.9, '#ffd257', 0.35], [1, '#fff3b0', 0.75], [0.4, '#ffffff', 1]]) { g.globalAlpha = al * Math.min(1, k * 5); g.fillStyle = col; g.fillRect(p.x - w * n * s, -20, w * n * 2 * s, p.y + 20); } light(t.x, t.y, 6, w * 3.4, '#ffd257', 0.9); }); } },
};
const mid = (l) => ({ x: l.reduce((n, t) => n + t.x, 0) / l.length, y: l.reduce((n, t) => n + t.y, 0) / l.length });

/* ---------- Événements du moteur ---------- */
const STYLE = { portecime: 'choc', ossuaire: 'choc', ferrelune: 'lame', rougeserment: 'lame', tissebraise: 'sort', scribevoile: 'sort', passebrume: 'ombre', corvarcher: 'tir', chanteracine: 'sort', lanternier: 'sort' };
const MELEE = new Set(['choc', 'lame', 'ombre']);
export function on(e) {
  const n = at(e.u); if (!n || !A.live) return;
  const foes = [...A.units.values()].filter((k) => k.u.side !== n.u.side && !k.dead), mates = [...A.units.values()].filter((k) => k.u.side === n.u.side && !k.dead), aim = at(e.aim) || at(e.to) || foes[0];
  if (e.t === 'act') {
    const style = STYLE[n.u.sp.cls] || 'choc', hit = TEMPO[e.kind], role = roleOf(n.u.sp);
    n.m = { kind: e.kind, style: e.kind === 'ult' ? 'ult' : style, t: 0, hit, rec: TEMPO.recover, to: aim, role }; if (aim && aim.u.side !== n.u.side) n.foe = aim;
    if (e.kind === 'ult') {
      A.look = { n, t: hit * 0.5 }; sfx.charge(); haptic('medium');
      if (solid3d) spell({ kind: 'charge', el: n.el, x: n.x, y: n.y }); else fx(hit, (k) => { light(n.x, n.y, 60, 150 * (0.6 + k * 0.6), n.color, 0.55 + k * 0.3); for (let i = 0; i < 2; i++) { const a = rnd(0, 6.28); bit({ x: n.x + Math.cos(a) * 90, y: n.y + Math.sin(a) * 56, h: rnd(0, 20), vx: -Math.cos(a) * 130, vy: -Math.sin(a) * 80, vh: rnd(90, 230), r: rnd(7, 14), color: n.color, d: 0.5 }); } });
      ring(n.x, n.y, 150, n.color, 0.5, 14);
      const list = role === 'soutien' ? mates : role === 'lame' ? [aim].filter(Boolean) : role === 'gardien' && foes.some((k) => k.u.slot < 2) ? foes.filter((k) => k.u.slot < 2) : foes;
      if (role === 'soutien' && solid3d) for (const t of list) spell({ kind: 'soin', el: 'soin', x: t.x, y: t.y, wait: hit * 0.75 }); else if (role === 'soutien') for (const t of list) fx(0.8, (k) => { for (let i = 0; i < 5; i++) light(t.x, t.y, i * 40, 52 * Math.sin(k * 3.14), i % 2 ? '#9dffb0' : n.color, 0.7); if (Math.random() < 0.7) bit({ x: t.x + rnd(-34, 34), y: t.y + rnd(-16, 16), h: 0, vh: rnd(110, 230), r: 9, color: '#b9ffc4', d: 0.7, star: true }); }, { wait: hit * 0.75 });
      else if (list.length) { for (const t of list) spell({ kind: 'ultime', el: n.el, x: t.x, y: t.y, h: 40, power: 1.2, wait: hit, big: t.u.boss ? 1.5 : list.length > 3 ? 0.9 : 1.15 }); if (!solid3d) ULT[n.el](list, hit); }
    } else if (style === 'sort' || style === 'tir') {
      if (role === 'soutien' && e.kind === 'active') { const weak = [...mates].sort((a, b) => a.u.hp / a.u.max - b.u.hp / b.u.max)[0]; if (solid3d) spell({ kind: 'soin', el: 'soin', x: weak.x, y: weak.y, wait: hit * 0.7 }); else fx(0.6, (k) => { for (let i = 0; i < 4; i++) light(weak.x, weak.y, i * 36, 44 * Math.sin(k * 3.14), '#9dffb0', 0.75); }, { wait: hit * 0.7 }); }
      else if (aim) { const lead = hit * (style === 'tir' ? 0.5 : 0.42); if (!solid3d) fx(lead, (k) => light(n.x + n.dir * 34, n.y, n.size * 0.5, 20 + 34 * k, n.color, k)); const go = () => shot(n, aim, hit - lead, style === 'tir' ? 'fleche' : 'boule'); fx(0.01, () => {}, { wait: lead, end: go }); }
    }
    if (role === 'gardien' && e.kind === 'active' && !solid3d) for (const t of mates) fx(0.7, (k) => { const p = C.project(t.x, t.y, t.size * 0.42); if (!p) return; const r = t.size * 0.5 * p.s * ease.back(Math.min(1, k * 4)); g.globalAlpha = (1 - k) * 0.16; g.fillStyle = '#5f9cff'; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill(); g.globalAlpha = (1 - k) * 0.45; g.strokeStyle = '#a9cfff'; g.lineWidth = 2.5; g.stroke(); }, { wait: hit * 0.8 });
    return;
  }
  if (e.t === 'hit') {
    const by = at(e.by), h = n.size * 0.42;
    if (e.dot || !by) { word(n, fmt(e.v), '#d9a0ff', 15); n.flash = Math.max(n.flash, 0.35); return; }
    const big = by.m?.kind === 'ult' || e.crit, dx = n.x - by.x, dy = n.y - by.y, d = Math.hypot(dx, dy) || 1, power = by.m?.kind === 'ult' ? 1.5 : e.crit ? 1.1 : by.m?.kind === 'active' ? 0.75 : 0.45;
    n.flash = 1; n.kb = n.u.boss ? 0.35 : 1; n.kx = dx / d * (6 + 16 * power); n.ky = dy / d * (6 + 16 * power);
    impact(by, n.x, n.y, h, power); if (by.m?.kind !== 'ult') spell({ kind: 'coup', el: by.el, x: n.x, y: n.y, h, power, melee: ['choc', 'lame', 'ombre'].includes(STYLE[by.u.sp.cls]), turn: rnd(-0.8, 0.8) + (by.u.side ? 2.6 : -0.4) });
    if (['choc', 'lame', 'ombre'].includes(STYLE[by.u.sp.cls])) slash(n.x, n.y, h, 62 + 30 * power, by.color, rnd(-0.9, 0.9) + (by.u.side ? 3.14 : 0), 0.2);
    word(n, fmt(e.v), e.crit ? '#ffd257' : e.aff > 1 ? '#ffb38f' : e.aff < 1 ? '#a9bcc0' : '#ffffff', e.crit ? 33 : big ? 27 : 21, e.crit);
    if (by.m?.kind === 'ult') stop(0.05); if (big) shake(by.m?.kind === 'ult' ? 5 : 2); sfx.blow(by.el, power);
  }
  if (e.t === 'heal') { if (e.v >= 1) word(n, `+${fmt(e.v)}`, '#8ff0a4', 19); for (let i = 0; i < 5; i++) bit({ x: n.x + rnd(-26, 26), y: n.y + rnd(-10, 10), h: rnd(0, 30), vh: rnd(50, 120), r: 8, color: '#8ff0a4', d: 0.6, star: true }); }
  if (e.t === 'shield') fx(0.4, (k) => light(n.x, n.y, n.size * 0.42, n.size * 0.8, '#a9d0ff', (1 - k) * 0.7));
  if (e.t === 'stun') word(n, 'Étourdi', '#ffe07a', 17);
  if (e.t === 'crack') { word(n, 'Fendue', '#cfe4ff', 17); shake(3); }
  if (e.t === 'break') { word(n, 'Brisée !', '#ffd257', 30, true); for (let i = 0; i < 26; i++) bit({ x: n.x, y: n.y, h: rnd(20, 140), vx: rnd(-260, 260), vy: rnd(-160, 160), vh: rnd(60, 300), grav: 700, r: rnd(8, 18), color: i % 2 ? '#cfe4ff' : '#8fb4e0', d: 0.9, shard: true, spin: rnd(-9, 9) }); stop(0.08); shake(8); sfx.boom(); haptic('heavy'); }
  if (e.t === 'dead') {
    n.dead = 0.001; n.m = null; const left = [...A.units.values()].some((k) => k.u.side === n.u.side && !k.dead);
    for (let i = 0; i < 16; i++) bit({ x: n.x + rnd(-22, 22), y: n.y, h: rnd(10, 90), vh: rnd(40, 170), vx: rnd(-30, 30), r: rnd(6, 15), color: i % 2 ? n.color : '#fff3d0', d: rnd(0.5, 1.1), star: true });
    sfx.boom(n.u.boss ? 1 : 0.5); shake(n.u.boss ? 9 : 2);
    if (!left) { A.slow = 1; A.look = { n, t: 1 }; }                    // le dernier à tomber : ralenti, la caméra s'approche
  }
}
export function finish(win) { if (A) { A.won = win; A.look = null; for (const n of A.units.values()) if (!n.dead && n.u.side === (win ? 0 : 1)) n.joy = 0.001; } }
function word(n, text, color, px, big = false) { if (!S.settings.floats || A.text.length > 40) return; A.text.push({ text, color, px, big, x: n.x + rnd(-20, 20), y: n.y, h: n.size * 0.86 + rnd(0, 18), t: 0, d: big ? 1 : 0.8, vx: rnd(-14, 14) }); }

/* ---------- Gestes ---------- */
/** Pose d'un personnage à cet instant : décalages, étirement, rotation, bras armé. */
/** En 3D, chacun court pour de vrai : les combattants au contact rejoignent leur cible et y restent, les autres tiennent leur place. Rien ne glisse, rien ne saute.
 *  Les règles ne connaissent que les places ; ceci n'est que de l'image. */
const RUN = 300;
function advance(dt) {
  const l = [...A.units.values()].filter((n) => !n.gone && !n.dead);
  for (const n of l) {
    n.px ??= n.home.x + (n.u.side ? 1 : -1) * 150; n.py ??= n.home.y + (n.u.side ? -1 : 1) * 190;
    let tx = n.home.x, ty = n.home.y; const style = STYLE[n.u.sp.cls] || 'choc';
    if (A.live && A.won == null && MELEE.has(style) && n.in >= 1) {
      if (!n.foe || n.foe.dead || n.foe.gone) n.foe = l.filter((k) => k.u.side !== n.u.side).sort((a, b) => Math.hypot((a.px ?? a.x) - n.px, (a.py ?? a.y) - n.py) - Math.hypot((b.px ?? b.x) - n.px, (b.py ?? b.y) - n.py))[0];
      const f = n.foe; if (f) { const fx = f.px ?? f.x, fy = f.py ?? f.y, gap = (f.size + n.size) * 0.36, a = Math.atan2(n.home.y - fy, n.home.x - fx) + (n.u.slot - 2) * 0.42; tx = fx + Math.cos(a) * gap; ty = fy + Math.sin(a) * gap; }
    }
    const ex = tx - n.px, ey = ty - n.py, d = Math.hypot(ex, ey), want = Math.min(RUN * (n.u.boss ? 0.6 : 1), Math.max(0, d - 3) * 6), still = n.m && d < 70 ? 0.25 : 1;
    const k = Math.min(1, dt * 9); n.vx = (n.vx || 0) + ((d > 1 ? ex / d * want * still : 0) - (n.vx || 0)) * k; n.vy = (n.vy || 0) + ((d > 1 ? ey / d * want * still : 0) - (n.vy || 0)) * k;
    n.px += n.vx * dt; n.py += n.vy * dt;
  }
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j], x = b.px - a.px, y = b.py - a.py, d = Math.hypot(x, y) || 1, r = (a.size + b.size) * (a.u.side === b.u.side ? 0.4 : 0.33); if (d < r) { const p = (r - d) / d * Math.min(1, dt * 7) * 0.5; a.px -= x * p; a.py -= y * p; b.px += x * p; b.py += y * p; } }
}
/** Pose en 3D : la place courante, un court élan au moment du coup, le recul quand on est touché. Les gestes viennent des animations. */
function stand3(n) {
  const o = { x: n.px ?? n.home.x, y: n.py ?? n.home.y, lift: 0, sx: 1, sy: 1, rot: 0, arm: 0, a: 1, dir: n.dir }, m = n.m;
  if (m?.to && !m.to.gone && m.to !== n && MELEE.has(m.style)) { const p = Math.min(1.6, m.t / m.hit), k = p < 1 ? ease.in(p) : Math.max(0, 1 - (p - 1) / 0.6), x = m.to.x - o.x, y = m.to.y - o.y, d = Math.hypot(x, y) || 1; o.x += x / d * 16 * k; o.y += y / d * 16 * k; }
  if (m?.kind === 'ult') { const p = m.t / m.hit, q = Math.max(0, (m.t - m.hit) / m.rec); o.lift = p < 1 ? 26 * ease.out(p) : 26 * Math.max(0, 1 - q * 2.4); }
  if (n.kb > 0) { const s = Math.sin(n.kb * 3.14); o.x += n.kx * s; o.y += n.ky * s; }
  if (n.dead) { const k = Math.min(1, n.dead / 0.7); o.x += n.kx * 1.6 * ease.out(k); o.y += n.ky * 1.6 * ease.out(k); o.a = 1 - ease.in(k); }
  return o;
}
function pose(n) {
  const c = A.clock, quiet = calm.matches, b = quiet ? 0 : Math.sin(c * 2.6 + n.phase), o = { x: n.home.x, y: n.home.y, lift: 0, sx: 1 - b * 0.012, sy: 1 + b * 0.022, rot: 0, arm: b * 0.07, a: 1, dir: n.dir };
  if (n.in < 1) { const k = ease.out(n.in), s = n.u.side ? 1 : -1; o.x += s * 230 * (1 - k); o.y -= s * 150 * (1 - k); o.lift = Math.abs(Math.sin(n.in * 13)) * 13 * (1 - k); o.rot = 0.14 * (1 - k); }
  const m = n.m;
  if (m && !quiet) {
    const p = Math.min(1, m.t / m.hit), q = Math.max(0, (m.t - m.hit) / m.rec), t = m.to && !m.to.gone ? m.to : null;
    const gap = t ? (t.size + n.size) * 0.27 : 60, tx = t ? t.home.x - n.home.x : 0, ty = t ? t.home.y - n.home.y : 0, d = Math.hypot(tx, ty) || 1, nx = tx / d, ny = ty / d, cx = tx - nx * gap, cy = ty - ny * gap + 3;
    if (m.style === 'choc' || m.style === 'lame') {
      if (p < 0.3) { const k = ease.out(p / 0.3); o.x -= nx * 16 * k; o.y -= ny * 16 * k; o.sx += 0.1 * k; o.sy -= 0.12 * k; o.arm = -1.1 * k; o.rot = -0.13 * k; }
      else if (p < 1) { const k = ease.in((p - 0.3) / 0.7); o.x += cx * k - nx * 16 * (1 - k); o.y += cy * k - ny * 16 * (1 - k); o.lift = Math.sin(k * 3.14) * (m.style === 'lame' ? 46 : 20); o.arm = k < 0.8 ? -1.5 : -1.5 + (k - 0.8) / 0.2 * 2.7; o.rot = 0.22 * k; o.sx -= 0.06; o.sy += 0.08; if (Math.random() < 0.5) n.ghost = true; }
      else if (q < 0.4) { o.x += cx; o.y += cy; o.arm = 1.2 - q; o.rot = 0.2 - q * 0.3; o.sx += 0.07 * (1 - q / 0.4); o.sy -= 0.07 * (1 - q / 0.4); }
      else { const k = ease.io(Math.min(1, (q - 0.4) / 0.6)); o.x += cx * (1 - k); o.y += cy * (1 - k); o.lift = Math.sin(k * 3.14) * 30; o.arm = 0.8 * (1 - k); o.rot = -0.1 * Math.sin(k * 3.14); }
    } else if (m.style === 'ombre') {
      // L'éclaireur se dissout, surgit derrière sa proie, frappe, puis disparaît.
      if (p < 0.35) { o.a = 1 - p / 0.35; o.sx = 1 + p; o.sy = 1 - p; }
      else if (q < 0.55) { const k = Math.min(1, (p - 0.35) / 0.25); o.x += tx + nx * gap * 0.9; o.y += ty + ny * gap * 0.9; o.dir = -n.dir; o.a = k; o.lift = 40 * (1 - p); o.arm = p < 0.85 ? -1.6 : 1.3; o.rot = p < 0.85 ? -0.25 : 0.25; if (q > 0.35) o.a = 1 - (q - 0.35) / 0.2; }
      else { const k = Math.min(1, (q - 0.55) / 0.3); o.a = k; o.sy = 1 + 0.2 * (1 - k); }
    } else if (m.style === 'tir') { const pull = Math.min(1, p / 0.5); if (p < 0.5) { o.rot = -0.12 * pull; o.arm = -0.18 * pull; o.sx += 0.04 * pull; } else { const k = Math.min(1, (p - 0.5) / 0.15), r = 1 - Math.min(1, m.t / (m.hit + m.rec)); o.rot = -0.12 + 0.2 * k * r; o.x -= nx * 12 * r; o.y -= ny * 12 * r; o.arm = 0.12 * r; } }
    else if (m.style === 'sort') { const k = p < 0.42 ? ease.out(p / 0.42) : Math.max(0, 1 - q); o.lift = 13 * k; o.arm = p < 0.42 ? -1.7 * k : -1.7 + Math.min(1, (p - 0.42) / 0.2) * 2.3 * (1 - q); o.rot = p < 0.42 ? -0.1 * k : 0.1 * (1 - q); o.sy += 0.05 * k; }
    else if (m.style === 'ult') { const k = p < 0.7 ? ease.out(p / 0.7) : 1; o.lift = p < 1 ? 58 * k : 58 * Math.max(0, 1 - q * 2.4); o.arm = p < 0.82 ? -2.3 * k : p < 1 ? -2.3 + (p - 0.82) / 0.18 * 3.7 : 1.4 * (1 - q); o.rot = p < 0.82 ? -0.12 * k : 0.2 * (1 - q); o.sx += 0.13 * k * (1 - q); o.sy += 0.13 * k * (1 - q); if (q > 0 && q < 0.15) { o.sy -= 0.16; o.sx += 0.1; } }
  }
  if (n.kb > 0) { const k = n.kb; o.x += n.kx * Math.sin(k * 3.14); o.y += n.ky * Math.sin(k * 3.14); o.rot -= 0.22 * k * (n.u.boss ? 0.4 : 1); o.sx *= 1 + 0.13 * k; o.sy *= 1 - 0.13 * k; }
  if (n.dead) { const k = Math.min(1, n.dead / 0.7); o.x += n.kx * 2.4 * ease.out(k); o.y += n.ky * 2.4 * ease.out(k); o.lift = Math.sin(Math.min(1, k * 1.4) * 3.14) * 34; o.rot = -1.5 * ease.out(k); o.a = 1 - ease.in(k); }
  if (n.joy && !solid3d) { const k = (n.joy * 1.9 + n.phase * 0.2) % 1; o.lift = Math.max(0, Math.sin(k * 3.14 * 1.3)) * 34; o.arm = -1.9 + Math.sin(n.joy * 9) * 0.3; o.sy += k > 0.8 ? -0.07 : 0.03; }
  return o;
}
function paint(n) {
  const o = n.o; if (!o || n.gone || o.a <= 0.01) return;
  Art.drawActor(g, Art.actor(n.u.sp, n.u.shiny), o.x, o.y, n.size, { ...o, flash: n.flash });
}

/* ---------- À chaque image ---------- */
export function update(real) {
  if (!A) return;
  A.stop = Math.max(0, A.stop - real); A.slow = Math.max(0, A.slow - real * 0.9);
  const dt = real * (A.live && A.won == null ? speed() * pace() : 1), wide = cam.w > cam.h;
  A.clock += dt; const ulti = [...A.units.values()].some((n) => n.m?.kind === 'ult');   // un ultime suspend les autres gestes, comme dans le moteur
  if (solid3d) advance(dt);
  for (const n of A.units.values()) {
    if (n.in < 1) { const was = n.in; n.in = Math.min(1, n.in + real * 1.7); if (was < 0.9 && Math.random() < 0.5) dust(n.x, n.y, 1); }
    if (n.m && (!ulti || n.m.kind === 'ult') && (n.m.t += dt) > n.m.hit + n.m.rec) n.m = null;
    n.flash = Math.max(0, n.flash - real * 6); n.kb = Math.max(0, n.kb - dt * 5);
    if (n.dead) { n.dead += dt; if (n.dead > 0.75) n.gone = true; }
    if (n.joy) n.joy += dt;
    n.o = solid3d ? stand3(n) : pose(n); n.x = n.o.x; n.y = n.o.y;
    if (n.ghost) { n.ghost = false; const o = { ...n.o }; fx(0.16, (k) => { g.globalAlpha = 1; const p = C.project(o.x, o.y); if (p) light(o.x, o.y, n.size * 0.42, n.size * 0.5, n.color, (1 - k) * 0.4); }); }
    if (A.live) n.hpShown += ((n.u.hp / n.u.max) - n.hpShown) * Math.min(1, real * 5);
  }
  for (const f of A.fx) { const was = f.t; f.t += dt; if (was <= 0 && f.t > 0) f.start?.(); }
  const over = A.fx.filter((f) => f.t >= f.d); A.fx = A.fx.filter((f) => f.t < f.d); for (const f of over) f.end?.();
  for (const b of A.bits) { b.t += dt; b.vh -= b.grav * dt; if (b.drag) { const k = Math.exp(-b.drag * dt); b.vx *= k; b.vy *= k; b.vh *= k; } if (b.swirl) { const c = Math.cos(b.swirl * dt), s = Math.sin(b.swirl * dt), vx = b.vx; b.vx = vx * c - b.vy * s; b.vy = vx * s + b.vy * c; } b.x += b.vx * dt; b.y += b.vy * dt; b.h += b.vh * dt; if (b.h < 0) { b.h = 0; b.vh *= -0.35; b.vx *= 0.6; b.vy *= 0.6; } }
  A.bits = A.bits.filter((b) => b.t < b.d);
  for (const t of A.text) { t.t += real; t.h += (t.t < 0.12 ? 190 : 38) * real; t.x += t.vx * real; } A.text = A.text.filter((t) => t.t < t.d);
  for (const d of A.decals) d.t += dt; A.decals = A.decals.filter((d) => d.t < d.d);
  // Caméra : plan large sur les deux équipes, et gros plan sur celui qui déchaîne son ultime
  if (A.look && (A.look.t -= dt) <= 0) A.look = null;
  A.dim += ((ulti ? 1 : 0) - A.dim) * Math.min(1, real * 9);
  const L = !calm.matches && A.look?.n, foot = A.live && !placing ? 0 : (document.querySelector('.prep-foot')?.offsetHeight || 230), fit = wide ? Math.min(cam.w / 900, (cam.h - foot * 0.6) / 620) : Math.min(cam.w / 590, (cam.h - (foot ? foot + 90 : 110)) / (foot ? 620 : 760)), want = (fit / cam.base) * (L ? 1.22 : A.won ? 1.45 : 1), k = Math.min(1, real * (L ? 4.5 : 3.2)), aim = L ? { x: L.x * 0.5 + A.x * 0.5, y: L.y * 0.5 + A.y * 0.5 - 20 } : A.won ? party() : { x: A.x, y: A.y + (wide ? 8 : -14) + (foot ? (foot - (wide ? 90 : 40)) / 2 / (cam.zoom * 0.78) : 0) };
  A.zoom += (want - A.zoom) * k; C.lean(A.zoom);
  const jump = Math.hypot(aim.x - cam.x, aim.y - cam.y) > 1500, z = jump ? 1 : k; cam.x += (aim.x - cam.x) * z; cam.y += (aim.y - cam.y) * z;
  A.shake *= Math.exp(-real * 9);
}
/** Milieu de l'équipe gagnante : la caméra vient danser avec elle. */
const party = () => { const l = [...A.units.values()].filter((n) => n.joy); return l.length ? { x: l.reduce((s, n) => s + n.x, 0) / l.length, y: l.reduce((s, n) => s + n.y, 0) / l.length - 30 } : { x: A.x, y: A.y }; };
/** Décalage de l'écran pendant une secousse, en pixels. */
export const quake = () => (A && A.shake > 0.3 ? [rnd(-1, 1) * A.shake, rnd(-1, 1) * A.shake] : [0, 0]);
/** Terrain dégagé pour le combat. */
export const inArena = (x, y) => { const wide = cam.w > cam.h; return Math.abs(x - A.x) < (wide ? 460 : 320) && y > A.y - (wide ? 250 : 340) && y < A.y + 470; };
export const center = () => A;
/** Sorts à montrer en volume, vidés à chaque image par world-view.js. */
const spells = []; export const takeSpells = () => spells.splice(0); const spell = (o) => { if (spells.length < 24) spells.push(o); };
export const elements = () => [...new Set([...A.units.values()].map((n) => n.el))];
/** Danse de victoire : tous se balancent ensemble, et chacun fait un tour sur lui-même à son moment. */
const dance = (n) => { const k = (n.joy * 0.34 + 1 - n.u.slot * 0.13) % 1, q = k < 0.24 ? k / 0.24 : 0; return Math.sin(n.joy * 2.7) * 0.42 + q * q * (3 - 2 * q) * 6.2832; };
/** Les combattants pour le décor 3D : place, regard, geste en cours. */
export function cast() {
  const v = speed() * 1, mid = (side) => { const l = [...A.units.values()].filter((n) => n.u.side === side && !n.gone); return l.length ? { x: l.reduce((a, n) => a + n.x, 0) / l.length, y: l.reduce((a, n) => a + n.y, 0) / l.length } : A; }, c = [mid(0), mid(1)];
  return [...A.units.values()].filter((n) => !n.gone && n.o).map((n) => {
    const f = fighter(n.u), to = n.m?.to && !n.m.to.gone && n.m.to !== n ? n.m.to : n.foe && !n.foe.gone ? n.foe : c[1 - n.u.side], o = n.o, moves = MOVES[n.u.sp.cls] || MOVES.rougeserment, back = o.dir !== n.dir ? Math.PI : 0;
    let shot = null; if (n.dead) shot = { id: 'mort' + n.u.uid, clip: 'Death01', last: 0.7 / v, stay: true }; else if (n.m) shot = { id: n.m, clip: moves[{ basic: 0, active: 1, ult: 2 }[n.m.kind] ?? 0], last: (n.m.hit + n.m.rec * 0.8) / v }; else if (n.kb > 0.75) shot = { id: `coup${n.hits = n.kb > (n.kb0 || 0) ? (n.hits || 0) + 1 : n.hits || 0}`, clip: 'Hit_Chest', last: 0.42 / v }; else if (n.joy) shot = { id: 'joie', clip: 'Dance_Loop', loop: true };
    n.kb0 = n.kb; const go = Math.hypot(n.vx || 0, n.vy || 0) / 330, run = go > 0.12 ? Math.min(1, go) : 0, away = run > 0.3 && !n.m;
    return { id: 'duel' + n.u.uid, key: `${n.u.sp.id}${!!n.u.boss}`, look: f.look, arme: f.arme, idle: 'Sword_Idle', x: o.x + (n.joy ? Math.sin(n.joy * 2.7) * 9 : 0), y: o.y, h: o.lift, joy: !!n.joy, face: n.joy ? dance(n) : (away ? Math.atan2(n.vx, n.vy) : Math.atan2(to.x - o.x, to.y - o.y)) + back, pace: run, tall: n.u.boss ? 1.65 : 1, shot, hide: o.a < 0.3 && !n.dead };
  });
}
/** En 3D, les corps ne sont plus dessinés ici : seuls restent les effets, les jauges et les nombres. */
export const solid = (on) => { solid3d = on; };
export function layers(ctx, ratio) {
  g = ctx; dpr = ratio;
  return {
    items: [...A.units.values()].filter((n) => !n.gone && n.o).map((n) => [n.o.y, () => paint(n), n.o.x]),
    lights: [[A.x, A.y, 700, 1, 20], ...[...A.units.values()].filter((n) => n.m?.kind === 'ult').map((n) => [n.x, n.y, 300, 1, 60])],
    ground() { for (const d of A.decals) { if (d.t < 0) continue; const p = C.project(d.x, d.y); if (!p) continue; const a = Math.min(1, (d.d - d.t) * 1.4); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = a * 0.6; g.fillStyle = d.color; g.beginPath(); g.ellipse(p.x, p.y, d.r * p.s, d.r * 0.62 * p.s, 0, 0, 7); g.fill(); if (d.hot && d.t < 1.4) { g.globalAlpha = (1.4 - d.t) * 0.6; g.strokeStyle = d.hot; g.lineWidth = 4 * p.s; g.stroke(); } if (d.crack) { g.globalAlpha = a * 0.8; g.strokeStyle = '#0c0806'; g.lineWidth = 3 * p.s; for (let i = 0; i < 7; i++) { const b = i * 0.9; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + Math.cos(b) * d.r * 0.7 * p.s, p.y + Math.sin(b) * d.r * 0.42 * p.s); g.lineTo(p.x + Math.cos(b + 0.25) * d.r * 1.5 * p.s, p.y + Math.sin(b + 0.25) * d.r * 0.9 * p.s); g.stroke(); } } g.globalAlpha = 1; } },
  };
}
/** Après la nuit : lueurs, explosions, jauges et nombres. */
export function over() {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (A.tint && !solid3d) { g.globalCompositeOperation = 'soft-light'; g.fillStyle = `rgba(${A.tint},.32)`; g.fillRect(0, 0, cam.w, cam.h); g.globalCompositeOperation = 'source-over'; }
  const solid = A.fx.filter((f) => f.solid && f.t > 0);
  if (A.dim > 0.02) {
    const star = [...A.units.values()].find((n) => n.m?.kind === 'ult'), q = solid3d && star && C.project(star.x, star.y, 60); if (q) { const R = Math.max(cam.w, cam.h) * 0.75, gr = g.createRadialGradient(q.x, q.y, 60, q.x, q.y, R); gr.addColorStop(0, 'rgba(6,5,18,0)'); gr.addColorStop(0.5, `rgba(6,5,18,${(A.dim * 0.5).toFixed(3)})`); gr.addColorStop(1, `rgba(6,5,18,${(A.dim * 0.82).toFixed(3)})`); g.fillStyle = gr; } else g.fillStyle = `rgba(6,5,18,${(A.dim * (solid3d ? 0.3 : 0.66)).toFixed(3)})`; g.fillRect(0, 0, cam.w, cam.h);
    if (!solid3d) for (const n of [...A.units.values()].filter((k) => !k.gone && k.o).sort((a, b) => a.o.y - b.o.y)) { const p = C.project(n.o.x, n.o.y); if (p) { C.stand(g, dpr, n.o.x, n.o.y, p); paint(n); } }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  for (const f of solid) f.draw(f.t / f.d);
  for (const b of A.bits) if (b.shard || b.soft || b.dark) { const p = C.project(b.x, b.y, b.h); if (!p) continue; const k = 1 - b.t / b.d, r = b.r * p.s; g.globalAlpha = b.soft ? k * 0.35 : b.dark ? k * 0.6 : Math.min(1, k * 2); g.fillStyle = b.dark ? '#120724' : b.color; g.save(); g.translate(p.x, p.y); if (b.shard) { g.rotate((b.spin || 0) * b.t); g.beginPath(); g.moveTo(-r, r * 0.6); g.lineTo(0, -r); g.lineTo(r, r * 0.4); g.fill(); } else { g.beginPath(); g.arc(0, 0, r * (1.4 - k * 0.6), 0, 7); g.fill(); } g.restore(); }
  g.globalCompositeOperation = 'lighter';
  for (const f of A.fx) if (!f.solid && f.t > 0) f.draw(f.t / f.d);
  for (const b of A.bits) if (!b.shard && !b.soft && !b.dark) { const k = 1 - b.t / b.d; light(b.x, b.y, b.h, b.r * (0.6 + k) * 1.6, b.color, Math.min(1, k * 1.6)); if (b.star) light(b.x, b.y, b.h, b.r * 0.6, '#ffffff', k); }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  if (A.live && A.won == null) for (const n of A.units.values()) if (!n.dead && !n.gone && !placing) gauge(n);
  g.textAlign = 'center'; g.lineJoin = 'round';
  for (const t of A.text) { const p = C.project(t.x, t.y, t.h); if (!p) continue; const k = t.t / t.d, z = t.t < 0.1 ? 0.5 + t.t * 9 : t.t < 0.2 ? 1.4 - (t.t - 0.1) * 4 : 1, px = Math.round(t.px * z * Math.max(0.74, Math.min(1.2, cam.zoom))); g.globalAlpha = Math.min(1, (1 - k) * 3); g.font = `${/^[+\d]/.test(t.text) ? `400 ${px}px 'Crimson Text', serif` : `700 ${px}px 'Crimson Text', serif`}`; g.lineWidth = t.big ? 7 : 4.5; g.strokeStyle = t.big ? '#5a1f08' : '#0b0f1d'; g.strokeText(t.text, p.x, p.y); g.fillStyle = t.color; g.fillText(t.text, p.x, p.y); }
  g.globalAlpha = 1;
}
function gauge(n) {
  const u = n.u, p = C.project(n.o.x, n.o.y, n.size * 0.93 + n.o.lift * 0.4); if (!p || n.o.a < 0.5) return;
  const w = (u.boss ? 118 : 60) * Math.max(0.62, p.s), h = u.boss ? 7 : 4.5, x = p.x - w / 2, y = p.y - 8, r = u.hp / u.max;
  g.fillStyle = '#070a16d0'; g.beginPath(); g.roundRect(x - 2, y - 2, w + 4, h + 4 + (u.side ? 0 : 5), 4); g.fill();
  g.fillStyle = '#fff'; g.fillRect(x, y, w * Math.max(r, n.hpShown), h); g.fillStyle = u.side ? '#ff6f5a' : r < 0.3 ? '#ffb347' : '#7fe08f'; g.fillRect(x, y, w * r, h);
  if (u.shield > 0) { g.fillStyle = '#d5e6ffcc'; g.fillRect(x, y, w * Math.min(1, u.shield / u.max), h * 0.45); }
  if (!u.side) { g.fillStyle = u.energy >= 100 ? '#fff0b0' : '#ffc94d'; g.fillRect(x, y + h + 2, w * u.energy / 100, 3); }
  u.st.slice(0, 6).forEach((s, i) => { g.fillStyle = STATUS[s.k].icon; g.strokeStyle = '#070a16'; g.lineWidth = 2; g.beginPath(); g.arc(x + 4 + i * 9, y - 7, 3.4, 0, 7); g.stroke(); g.fill(); });
  if (u.shell) for (let i = 0; i < SHELL.hits; i++) { g.fillStyle = i < u.shell.left ? '#cfe4ff' : '#3a4560'; g.save(); g.translate(p.x + (i - (SHELL.hits - 1) / 2) * 15, y + h + 13); g.rotate(0.785); g.fillRect(-4.5, -4.5, 9, 9); g.restore(); }
  if (A.focus === u.uid) { const b = Math.sin(A.clock * 6) * 4; g.fillStyle = '#ffd257'; g.beginPath(); g.moveTo(p.x, y - 16 + b); g.lineTo(p.x - 10, y - 32 + b); g.lineTo(p.x + 10, y - 32 + b); g.fill(); }
}
/** Ennemi touché du doigt. */
export function pickFoe(px, py) { let best = null; for (const n of A?.units.values() || []) { if (!n.u.side || n.dead) continue; const p = C.project(n.x, n.y); if (p && Math.abs(px - p.x) < n.size * 0.42 * p.s + 10 && py < p.y + 16 && py > p.y - n.size * p.s && (!best || p.s > best.s)) best = { uid: n.u.uid, s: p.s }; } return best?.uid || null; }
export const setFocus = (uid) => { if (A) A.focus = uid; };
