// Exploration à l'écran : lieux et lucioles sur la carte, six mécanismes à résoudre en marchant (règles dans systems/explore.js, modèles dans ui3d/enigmes.js), coffres, complétion.
import { S } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { pct } from '../core/formulas.js';
import * as W from '../data/world-config.js';
import * as X from '../data/explore-config.js';
import * as World from '../systems/world.js';
import * as E from '../systems/explore.js';
import { haptic } from '../platform/platform.js';
import * as Art from './world-art.js';
import { $, action, bar, esc, openDialog, rewardTxt } from './dom.js';
import { spoils } from './arena-view.js';
import { nearId, openLid, stoop } from './world-view.js';
import { artUrl, backdrop, drawing } from './stage-art.js';
import { toast } from './toasts.js';

let live = null;                                         // poursuite en cours : { kind: 'course', s, c }
let hold = null;                                         // poids porté : { s, i }
const play = new Map();                                  // état des puzzles proches, refait à l'identique quand on s'éloigne
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), ease = (t) => t * t * (3 - 2 * t);
const near = (s, m = 90) => dist(s, S.world) < X.KINDS[s.kind].room + m;
const over = (s) => [X.OPENABLE, X.DONE].includes(E.state(s.id));
/** Un mécanisme tel qu'on le trouve, ou réparé pour toujours s'il est déjà résolu. */
const MAKE = {
  echo: (s, ok) => { const st = E.anneauxOf(s); if (ok) st.at.fill(0); return { ...st, turn: [...st.at], lean: st.levers.map(() => 0) }; },
  course: () => ({}),
  dalles: (s, ok) => { const st = E.canauxOf(s); if (ok) for (const c of st.path) st.tiles[c].r = st.tiles[c].good; st.turn = st.tiles.map((t) => t.r); st.fill = ok ? 99 : 0; st.wet = []; return st; },
  miroirs: (s, ok) => { const st = E.miroirsOf(s); if (ok) for (const m of st.mirrors) m.d = m.good; st.turn = st.mirrors.map((m) => m.d); return st; },
  offrande: (s, ok) => { const st = E.balanceOf(s); st.order = []; if (ok) for (let k = 1; k < 2 ** st.items.length; k++) if (st.items.reduce((a, o, i) => a + (k >> i & 1 ? o.w : 0), 0) === st.goal) st.items.forEach((o, i) => { if (k >> i & 1) { o.on = true; st.order.push(i); } }); st.tilt = E.lean(st); st.swing = 0; return st; },
  statues: (s, ok) => { const st = E.ombresOf(s); return { ...st, k: ok ? st.rounds.length : 0, held: 0, glow: st.stones.map(() => 0) }; },
};
const board = (s) => { const id = s.id + (over(s) ? '+' : ''); if (!play.has(id)) play.set(id, MAKE[s.kind](s, over(s))); return play.get(id); };
const tileAt = (s, st, c) => E.cellPos(s, st.w, st.h, c % st.w, Math.floor(c / st.w)), mirAt = (s, c) => E.cellPos(s, E.MIRROR_GRID, E.MIRROR_GRID, c.x, c.y);

/** La bulle se pose au bord sud du mécanisme, pour ne rien cacher ; un anneau d'or montre la pièce visée. */
const pinOf = (s, st) => ({ x: s.x, y: s.y + { echo: 196, dalles: (st.h || 3) * 31 + 34, miroirs: 212, offrande: 196 }[s.kind] });

/* ---------- Ce qu'on peut toucher ---------- */
export function things() {
  const out = [];
  for (const g of E.glows()) if (Math.abs(g.x - S.world.x) < 900 && Math.abs(g.y - S.world.y) < 900 && E.glowFree(g)) out.push({ id: 'glow-' + g.id, x: g.x, y: g.y, reach: W.PICK, name: '', verb: 'Attraper', run: () => stoop(g, () => { const r = E.takeGlow(g); if (!r) return; sfx.ok(); haptic(); toast(`Luciole ${r.n}/${X.GLOWS}`, 'rare'); }) });
  for (const s of E.open()) {
    if (dist(s, S.world) > 900) continue;
    if (E.state(s.id) === X.OPENABLE) { const c = E.chestPos(s); out.push({ id: 'xc-' + s.id, x: c.x, y: c.y, reach: 84, chest: true, name: '', verb: 'Ouvrir le coffre', run: () => openChest(s) }); continue; }
    if (s.kind === 'course' && !live) out.push({ id: 'xs-' + s.id, x: s.x, y: s.y, reach: 76, name: s.name, verb: 'Réveiller', run: () => { E.see(s.id); live = { kind: 'course', s, c: E.chaseOf(s) }; sfx.skill(); haptic(); } });
    if (!near(s) || sealed?.s.id === s.id) continue; const st = board(s);
    if (s.kind === 'echo') st.levers.forEach((l, i) => { const p = E.leverPos(s, i, st.levers.length); out.push({ id: `xl-${s.id}-${i}`, ...p, reach: 54, name: '', pin: pinOf(s, st), verb: 'Tourner', run: () => { E.pull(st, i); l.forEach(([r, d]) => { (st.way ||= st.at.map(() => 0))[r] += d; }); st.lean[i] = 1; sfx.push(); haptic(); } }); });
    if (s.kind === 'dalles') st.tiles.forEach((t, c) => out.push({ id: `xw-${s.id}-${c}`, ...tileAt(s, st, c), reach: 38, name: '', pin: pinOf(s, st), verb: 'Tourner', run: () => { t.r = (t.r + 1) % 4; (st.way ||= st.tiles.map(() => 0))[c]++; sfx.push(); haptic(); } }));
    if (s.kind === 'miroirs') st.mirrors.forEach((m, i) => out.push({ id: `xm-${s.id}-${i}`, ...mirAt(s, m), reach: 58, name: '', pin: pinOf(s, st), verb: 'Tourner', run: () => { m.d = 1 - m.d; sfx.tone(i); haptic(); if (E.beams(st).done) seal(s, 0.9); } }));
    if (s.kind === 'offrande') {
      if (hold?.s.id === s.id) out.push({ id: 'xb-' + s.id, x: s.x, y: s.y + 20, reach: 92, name: '', pin: pinOf(s, st), verb: 'Poser', run: () => { const i = hold.i; hold = null; st.items[i].on = true; st.order.push(i); sfx.wood(); haptic(); } });
      else if (!hold) { if (st.order.length) out.push({ id: 'xb-' + s.id, x: s.x, y: s.y + 20, reach: 78, name: '', pin: pinOf(s, st), verb: 'Reprendre', run: () => { const i = st.order.pop(); st.items[i].on = false; hold = { s, i }; sfx.ok(); haptic(); } }); st.items.forEach((o, i) => { if (!o.on) out.push({ id: `xo-${s.id}-${i}`, x: o.x, y: o.y, reach: 48, name: '', pin: pinOf(s, st), verb: 'Porter', run: () => { hold = { s, i }; sfx.ok(); haptic(); } }); }); }
    }
  }
  return out;
}
/** Réussi : le mécanisme finit son geste, puis le coffre apparaît. */
let sealed = null;
function seal(s, t = 0.8) { if (!sealed) sealed = { s, t }; }
function finish(s) {
  sealed = null; if (!E.solve(s.id)) return;
  live = null; if (hold?.s.id === s.id) hold = null; play.delete(s.id); sfx.reveal(3); haptic('heavy');
  toast('Un coffre apparaît', 'legendaire');
}
function openChest(s) {
  const l = E.openChest(s.id);
  if (!l) return;
  sfx.reveal(3); haptic('medium');
  const p = E.progress(s.zone), n = Object.values(l.poincons).reduce((a, b) => a + b, 0);
  const at = E.chestPos(s); openLid(at.x, at.y, 1.15);
  setTimeout(() => spoils(s.name, { ...l, punches: n }, `<div class="done-z"><b>${esc(W.ZONES[s.zone].name)}</b><span class="num">${pct(p.ratio)}</span>${bar(p.ratio)}</div>`), 700);
}
/* ---------- À chaque image ---------- */
/** Ce qui arrête les pas dans un mécanisme. */
const SOLID = {
  echo: (s, st) => [{ x: s.x, y: s.y, r: 16 }, ...st.levers.map((_, i) => ({ ...E.leverPos(s, i, st.levers.length), r: 17 }))],
  course: (s) => [{ x: s.x, y: s.y, r: 34 }],
  dalles: (s, st) => { const a = tileAt(s, st, st.from), b = tileAt(s, st, st.to); return [{ x: a.x - 66, y: a.y, r: 32 }, { x: b.x + 72, y: b.y, r: 36 }]; },
  miroirs: (s, st) => [st.src, ...(st.prism ? [st.prism] : []), ...st.goals, ...st.mirrors].map((c) => ({ ...mirAt(s, c), r: 17 })),
  offrande: (s) => [{ x: s.x, y: s.y, r: 50 }],
  statues: (s, st) => st.stones.map((q) => ({ x: q.x, y: q.y, r: 21 })),
};
const around = (m) => E.sites().filter((s) => World.isOpen(s.zone) && near(s, m));
export function tick(p, dt) {
  World.moving.length = 0; awake = around(40).find((s) => !over(s)) || null;
  for (const s of E.open()) if (E.state(s.id) == null && dist(s, p) < 260) E.see(s.id);
  for (const id of play.keys()) { const s = E.site(id.replace('+', '')); if (!near(s, 700) && hold?.s.id !== s.id) play.delete(id); }
  for (const s of around(600)) { const st = board(s); if (near(s, 160)) World.moving.push(...SOLID[s.kind](s, st)); MOVE[s.kind]?.(s, st, p, dt, over(s)); }
  if (hold && dist(hold.s, p) > 420) hold = null;
  if (live) { const r = E.chase(live.c, p, dt); if (r === 'étoile') { sfx.tone(live.c.got % 4); haptic(); } else if (r === 'pris') finish(live.s); else if (r === 'perdu' || dist(live.s, p) > 2600) { live = null; sfx.no(); } }
  if (sealed && (sealed.t -= dt) <= 0) finish(sealed.s);
}
/** Courir après l'esprit donne des ailes. */
export const rush = () => 1 + (live?.c.rush || 0);
const MOVE = {
  echo: (s, st, p, dt, ok) => { st.lean = st.lean.map((v) => Math.max(0, v - dt * 2.2)); let still = true; if (st.way) st.way.forEach((w, i) => { if (!w) return; const go = Math.sign(w) * Math.min(Math.abs(w), dt * 2.6); st.turn[i] += go; st.way[i] = Math.abs(w - go) < 1e-4 ? 0 : w - go; if (st.way[i]) still = false; else st.turn[i] = st.at[i]; }); st.still = still; if (!ok && still && E.litRings(st) === st.at.length) { if (!sealed) sfx.tone(3); seal(s, 1); } },
  dalles: (s, st, p, dt, ok) => {
    if (st.way) st.way.forEach((w, c) => { if (!w) return; const go = Math.min(w, dt * 5); st.turn[c] += go; st.way[c] = w - go; if (st.way[c] < 1e-4) { st.way[c] = 0; st.turn[c] = st.tiles[c].r; } });
    const f = E.flow(st), moving = (c) => st.way?.[c] > 0, wet = []; for (const c of f.wet) { if (moving(c)) break; wet.push(c); } let same = 0; while (same < wet.length && wet[same] === st.wet[same]) same++;
    st.fill = Math.min(wet.length, Math.min(st.fill, same) + dt * (ok ? 99 : 4.5)); st.wet = wet; if (Math.floor(st.fill) > (st.heard || 0) && !ok) sfx.tone(Math.floor(st.fill) % 4); st.heard = Math.floor(st.fill); st.open = f.done && st.fill >= wet.length && wet.length === f.wet.length; if (st.open && !ok) seal(s, 1.3);
  },
  miroirs: (s, st, p, dt) => { st.turn = st.turn.map((v, i) => { const d = st.mirrors[i].d - v; return Math.abs(d) < 0.01 ? st.mirrors[i].d : v + d * Math.min(1, dt * 11); }); },
  offrande: (s, st, p, dt, ok) => { const want = E.lean(st); st.swing += ((want - st.tilt) * 26 - st.swing * 3.4) * Math.min(dt, 0.05); st.tilt += st.swing * Math.min(dt, 0.05); if (!ok && want === 0 && st.order.length && Math.abs(st.tilt) < 0.03 && Math.abs(st.swing) < 0.12) seal(s, 0.5); },
  statues: (s, st, p, dt, ok) => { if (ok || st.k >= st.rounds.length || !near(s, 60)) return; const g = E.gaps(st, st.k, p); st.glow = st.glow.map((v, i) => v + ((g[i] < E.CLOSE ? 1 : 0) - v) * Math.min(1, dt * 9)); if (g.every((d) => d < E.CLOSE)) { if ((st.held += dt) > 0.45) { st.held = 0; st.k++; st.glow.fill(0); sfx.tone(st.k); haptic('medium'); if (st.k >= st.rounds.length) seal(s, 0.7); } } else st.held = 0; },
};
/** Un arbre planté au sud d'un puzzle tout proche, et qui en masquerait le terrain. */
export const covers = (x, y, w, h) => { const s = awake; return !!s && Math.abs(x - s.x) < X.KINDS[s.kind].room * 0.8 + w * 0.5 && y > s.y && y - h * 1.2 < s.y + X.KINDS[s.kind].room * 0.7; };
let awake = null;
/** Près d'un cercle d'ombres encore fermé (le guide s'en sert). */
export const inShade = () => awake?.kind === 'statues' && E.state(awake.id) !== X.OPENABLE;
const size = (w) => 0.62 + Math.cbrt(w) * 0.27;
export const carried = () => (hold ? { key: `xpoids${hold.i % 6}`, s: size(board(hold.s).items[hold.i].w) * 0.8 } : null);

/* ---------- Dessin ---------- */
const Q = Math.PI / 2, SHOW = {
  echo: (s, st, { place, ruban }) => {
    const n = st.at.length, lit = st.still === false ? 0 : E.litRings(st); place('xparvis', s.x, s.y, 0.9); place('xcoeur', s.x, s.y); place('xrainC', s.x, s.y);
    for (let i = 0; i < n; i++) { const a = -st.turn[i] / E.NOTCH * Math.PI * 2; place(`xanneau${n}${i}`, s.x, s.y, 1, a); if (i < lit) place(`xrain${n}${i}`, s.x, s.y, 1, a); }
    place(lit === n ? 'xbutOn' : 'xbut', s.x, s.y + 152, 1, 0);
    st.levers.forEach((l, i) => { const q = E.leverPos(s, i, n), nx = Math.cos(q.a), ny = Math.sin(q.a); place('xlevier', q.x, q.y); const m = place('xmanche', q.x, q.y, 1, 0, 22); if (m) { const k = Math.sin(st.lean[i] * Math.PI) * 0.9; m.rotation.set(0.28 + k * 0.5, 0, -k); }
      for (const [r] of l) { const [a, b] = E.ringSpan(n, r), k = (a + b) / 2; ruban('filet', { x: q.x - nx * 14, y: q.y - ny * 14 }, { x: s.x + nx * k, y: s.y + ny * k }, 5.6, 4.5, '#3f5c8c', 0.9); place('xrepere', s.x + nx * k, s.y + ny * k, 1, 0, 5); } });
  },
  course: (s, st, { place, clock }, ok) => { place('xnid', s.x, s.y); const c = live?.s.id === s.id ? live.c : null; if (c) { place('xesprit', c.x, c.y, 1.15, 0, 46 + Math.sin(clock * 6) * 6); for (const e of c.stars) place('xetoile', e.x, e.y, Math.min(1, e.t * 5, (X.LEVEL.course(s.zone).life - e.t) * 2.5) * 1.35 + 0.01, 0, 30 + Math.sin(clock * 4 + e.x) * 4); } else place('xesprit', s.x, s.y, ok ? 1 : 0.72, 0, 34 + Math.sin(clock * 2) * 3); },
  dalles: (s, st, { place }) => {
    st.tiles.forEach((t, c) => { const q = tileAt(s, st, c), ry = -st.turn[c] * Q, up = st.way?.[c] > 0 ? Math.sin((st.way[c] % 1) * Math.PI) * 6 : 0; place('xcanal' + t.k, q.x, q.y, 1, ry, up); const w = st.wet.indexOf(c); if (w >= 0 && st.fill > w + 0.35) place('xeau' + t.k, q.x, q.y, 1, ry, up); });
    const a = tileAt(s, st, st.from), b = tileAt(s, st, st.to); place('xsource', a.x - 66, a.y); place(st.open ? 'xfleurO' : 'xfleur', b.x + 72, b.y, st.open ? 1.12 : 1);
  },
  miroirs: (s, st, { place, ruban, wake }) => {
    place('xparvis', s.x, s.y, 1); const b = E.beams(st), a = mirAt(s, st.src), H = 51; place('xphare', a.x, a.y);
    st.mirrors.forEach((m, i) => { const q = mirAt(s, m); place('xmiroir', q.x, q.y, 1, Math.PI / 4 - st.turn[i] * Q); }); if (st.prism) { const q = mirAt(s, st.prism); place('xprisme', q.x, q.y); }
    st.goals.forEach((g, i) => { const q = mirAt(s, g); place(b.lit.has(i) ? 'xcristalOn' : 'xcristal', q.x, q.y); });
    if (wake > 0.02) for (const r of b.rays) for (let i = 1; i < r.length; i++) ruban('rai', mirAt(s, { x: r[i - 1][0], y: r[i - 1][1] }), mirAt(s, { x: r[i][0], y: r[i][1] }), H, 15, '#ffd98a', wake);
  },
  offrande: (s, st, { place }) => {
    place('xparvis', s.x, s.y + 24, 0.86); place('xbalance', s.x, s.y); const a = st.tilt * 0.3, C = Math.cos(a), Z = Math.sin(a), f = place('xfleau', s.x, s.y + 2, 1, 0, 124); if (f) f.rotation.z = -a;
    for (const e of [-1, 1]) { const x = s.x + e * 76 * C + 5 * Z, lift = 124 - e * 76 * Z + 5; place('xplateau', x, s.y + 2, 1, 0, lift); if (e < 0) place('xscelle', x, s.y + 2, 0.72 + st.goal * 0.014, 0, lift - 62); else st.order.forEach((i, k) => { const n = st.order.length, t = k / n * Math.PI * 2 + 0.6, r = n > 1 ? 14 : 0; place(`xpoids${i % 6}`, x + Math.cos(t) * r, s.y + 2 + Math.sin(t) * r * 0.8, size(st.items[i].w) * (n > 2 ? 0.66 : 0.8), 0, lift - 62); }); }
    st.items.forEach((o, i) => { if (!o.on && !(hold?.s.id === s.id && hold.i === i)) place(`xpoids${i % 6}`, o.x, o.y, size(o.w)); });
  },
  statues: (s, st, { place, ruban, wake }, ok) => {
    place('xparvis', s.x, s.y, 1.04); const p = S.world, L = E.SHADE, k = Math.min(st.k, st.rounds.length - 1), inside = !ok && wake > 0.05 && near(s, 60);
    st.stones.forEach((q, i) => { place('xpierre', q.x, q.y); const m = st.rounds[k].marks[i], at = (a, d) => ({ x: q.x + Math.cos(a) * d, y: q.y + Math.sin(a) * d }), g = ok || st.k > k ? 1 : st.glow[i];
      ruban('trait', at(m, 22), at(m, L + 14), 3, 34, g > 0.5 ? '#ffe08a' : '#c98f3c', 0.55 + 0.45 * Math.max(g, wake)); if (g > 0.3) ruban('rai', at(m, 20), at(m, L + 14), 5, 44, '#ffc65a', g * 0.55);
      if (inside) { const d = Math.hypot(q.x - p.x, q.y - p.y); ruban('ombre', at(Math.atan2(q.y - p.y, q.x - p.x), 8), at(Math.atan2(q.y - p.y, q.x - p.x), L + 12), 4, 31, '#1c2140', 0.66 * wake * Math.min(1, 240 / (d + 60))); } });
    if (inside) place('xfoyer', p.x, p.y, 1, 0, 2.4); for (let i = 0; i < st.k; i++) place('xjalon', st.rounds[i].x, st.rounds[i].y);
  },
};
export function draw({ g, items, lights, inside, clock, calm, baked, mark, place = null, ruban = null }) {
  const wave = (k) => (calm ? 0 : Math.sin(clock * 2 + k));
  for (const q of E.glows()) if (inside(q.x, q.y) && E.glowFree(q)) {
    const x = q.x + wave(q.x) * 9, y = q.y - 26 + wave(q.y * 2) * 6;
    items.push([q.y, () => { g.globalAlpha = 0.35; g.fillStyle = '#d9ffb0'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = '#f7ffe2'; g.beginPath(); g.arc(x, y, 3.6, 0, 7); g.fill(); }, q.x]);
    lights.push([x, q.y, 48, 0.7, 26]);
  }
  for (const s of E.sites()) {
    if (!World.isOpen(s.zone) || !inside(s.x, s.y, 360)) continue; const ok = over(s), wake = ok ? 1 : ease(Math.max(0, Math.min(1, (X.KINDS[s.kind].room + 150 - dist(s, S.world)) / 110)));
    if (place) SHOW[s.kind](s, board(s), { place, ruban, clock: calm ? 0 : clock, wake }, ok); else items.push([s.y, () => mark(s.x, s.y - 60, '#9fe3e6'), s.x]);
    if (E.state(s.id) === X.OPENABLE) { const c = E.chestPos(s); items.push([c.y, () => { baked(Art.nodeArt('coffre'), c.x, c.y, 1.6); mark(c.x, c.y - 80); }, c.x]); } 
  }
  if (place) { const t = nearId(), m = t && /^x[lwmbo]-/.test(t) && things().find((o) => o.id === t); if (m) place('xviseur', m.x, m.y, t[1] === 'b' ? 2.1 : t[1] === 'w' ? 1.15 : 0.95, 0, 5); }
  // La poursuite se voit aussi loin du nid
  if (place && live && !inside(live.s.x, live.s.y, 360)) SHOW.course(live.s, {}, { place, clock }, false);
}
/** Pendant la poursuite, la boussole montre l'esprit. */
export function target() { return live ? { x: live.c.x, y: live.c.y, text: `${live.c.got}/${live.c.need}` } : null; }

/* ---------- Carte et complétion ---------- */
/** Points à montrer sur la carte : lieux déjà vus et pas encore terminés. */
export const mapDots = () => E.open().filter((s) => E.state(s.id) != null).map((s) => ({ ...s, chest: E.state(s.id) === X.OPENABLE }));
export const zoneLine = (i) => `${pct(Math.floor(E.progress(i).ratio * 100) / 100)}`;
export const mapPip = () => E.prizesReady() > 0;
/** Une zone : son monument, ce qu'il reste à y trouver, et trois coffres à ouvrir en chemin. */
function zoneSheet(i) {
  const z = W.ZONES[i], p = E.progress(i), next = E.nextPrize(i), got = E.claimed(i), seen = World.found(z.id);
  return `<div class="scene zone"><div class="plate"><h1>${esc(z.name)}</h1></div>
    <div class="monument ${seen ? '' : 'unknown'}"><img src="${artUrl(`rendus/m${z.id}`)}" alt="${seen ? esc(z.landmark.name) : 'Monument à découvrir'}"><b class="num">${pct(Math.floor(p.ratio * 100) / 100)}</b></div>
    <ul class="rings">${p.rows.map((r) => `<li style="--p:${(r.n / r.of * 100).toFixed(0)}%" aria-label="${r.label} : ${r.n} sur ${r.of}"><i><b class="num">${r.n}<small>/${r.of}</small></b></i><small>${r.label.split(' ')[0]}</small></li>`).join('')}</ul>
    <div class="prizes">${bar(p.ratio)}${X.PRIZES.map((k, n) => { const ready = next?.i === n && next.ready; return `<button class="${n < got ? 'got' : ready ? 'ready' : ''}" style="left:${k.at * 100}%" data-act="xPrize" data-i="${i}" ${ready ? '' : 'disabled'} aria-label="${pct(k.at)} : ${rewardTxt(k.reward)}">${drawing('coffre')}<small>${pct(k.at)}</small></button>`; }).join('')}</div>
    <div class="row"><button class="btn line grow" data-act="map">Carte</button>${seen ? `<button class="btn main grow" data-act="travel" data-id="${z.id}">Y aller</button>` : ''}</div></div>`;
}
export function worldLine() {
  const t = E.total();
  return `<div class="world-p"><span>Monde <b class="num">${pct(Math.floor(t * 100) / 100)}</b></span>${E.worldPrizeReady() ? '<button class="btn main" data-act="xWorld">Réclamer</button>' : ''}</div>`;
}
action('zoneInfo', ({ i }) => openDialog(() => zoneSheet(Number(i)), backdrop('foret')));
action('xPrize', ({ i }) => { const r = E.claimPrize(Number(i)); if (r) { sfx.reveal(3); toast(`+${rewardTxt(r)}`, 'legendaire'); openDialog(() => zoneSheet(Number(i)), backdrop('foret')); } });
action('xWorld', () => { const r = E.claimWorld(); if (r) { sfx.reveal(4); toast(`Monde complet : +${rewardTxt(r)}`, 'mythique'); action.run('map'); } });
