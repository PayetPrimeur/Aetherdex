// Exploration à l'écran : lieux et lucioles sur la carte, puzzles, coffres, carte et complétion.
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
import { openLid, stoop } from './world-view.js';
import { backdrop, drawing } from './stage-art.js';
import { toast } from './toasts.js';

const NOTES = ['#8fd8e8', '#ffd98a', '#c9a6ff', '#a6e8a0'];
let live = null;                                         // épreuve chronométrée ou écoutée : { kind, s, … }
let hold = null;                                         // objet porté : { s, i, item }
const play = new Map();                                  // état des puzzles proches, refait à l'identique quand on s'éloigne
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (s, m = 90) => dist(s, S.world) < X.KINDS[s.kind].room + m;
const board = (s) => { if (!play.has(s.id)) play.set(s.id, { dalles: () => ({ ...E.dallesOf(s), done: [], shake: 0 }), miroirs: () => E.miroirsOf(s), offrande: () => ({ items: E.offrandeOf(s) }), statues: () => ({ ...E.statuesOf(s), slide: null, lean: 0, back: [] }) }[s.kind]()); return play.get(s.id); };
const boxAt = (s, c) => E.cellPos(s, E.STATUE_GRID, E.STATUE_GRID, c.x, c.y), mirAt = (s, c) => E.cellPos(s, E.MIRROR_GRID, E.MIRROR_GRID, c.x, c.y);

/* ---------- Ce qu'on peut toucher ---------- */
export function things() {
  const out = [];
  for (const g of E.glows()) if (Math.abs(g.x - S.world.x) < 900 && Math.abs(g.y - S.world.y) < 900 && E.glowFree(g)) out.push({ id: 'glow-' + g.id, x: g.x, y: g.y, reach: W.PICK, name: '', verb: 'Attraper', run: () => stoop(g, () => { const r = E.takeGlow(g); if (!r) return; sfx.ok(); haptic(); toast(`Luciole ${r.n}/${X.GLOWS}`, 'rare'); }) });
  for (const s of E.open()) {
    if (dist(s, S.world) > 900) continue;
    if (E.state(s.id) === X.OPENABLE) { const c = E.chestPos(s); out.push({ id: 'xc-' + s.id, x: c.x, y: c.y, reach: 84, chest: true, name: 'Coffre', verb: 'Ouvrir le coffre', run: () => openChest(s) }); continue; }
    if (s.kind === 'echo' || s.kind === 'course') out.push({ id: 'xs-' + s.id, x: s.x, y: s.y, reach: 72, name: s.name, verb: live?.s.id === s.id && s.kind === 'echo' ? 'Réécouter' : X.KINDS[s.kind].verb, run: () => begin(s) });
    if (!near(s)) continue;
    if (s.kind === 'miroirs') board(s).statues.forEach((m, i) => { const p = mirAt(s, m); out.push({ id: `xm-${s.id}-${i}`, ...p, reach: 58, name: s.name, verb: 'Tourner', run: () => rotate(s, i) }); });
    if (s.kind === 'offrande') {
      if (hold?.s.id === s.id || !hold) out.push({ id: 'xa-' + s.id, x: s.x, y: s.y, reach: hold ? 82 : 66, name: `« ${X.riddleOf(s).text} »`, verb: hold ? 'Déposer' : 'Écouter', quiet: !hold, run: () => (hold ? offer(s) : sfx.tone(1)) });
      if (!hold) board(s).items.forEach((o, i) => out.push({ id: `xo-${s.id}-${i}`, x: o.x, y: o.y, reach: 50, name: ITEM_NAME[o.item], verb: 'Porter', run: () => { hold = { s, i, item: o.item }; sfx.ok(); haptic(); } }));
    }
    if (s.kind === 'statues' && board(s).back.length) out.push({ id: 'xr-' + s.id, x: s.x, y: s.y + 190, reach: 70, name: s.name, verb: 'Recommencer', run: () => { play.delete(s.id); sfx.skill(); } });
  }
  return out;
}
const ITEM_NAME = { souche: 'Une souche', feu: 'Une flamme', fleur: 'Une fleur', cairn: 'Un cairn', lanterne: 'Une lanterne', cle: 'Une clé' };

function begin(s) {
  E.see(s.id);
  if (s.kind === 'echo') live = { kind: 'echo', s, seq: E.echoOf(s), at: 0, t: -0.4, playing: true, on: null, glow: null };
  else { live = { kind: 'course', s, left: s.time, got: new Set() }; sfx.skill(); }
}
function finish(s) {
  if (!E.solve(s.id)) return;
  live = null; play.delete(s.id); sfx.reveal(3); haptic('heavy');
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
/* ---------- Miroirs, autel, statues ---------- */
function rotate(s, i) {
  const m = board(s); m.statues[i].d = (m.statues[i].d + 1) % 4; sfx.tone(m.statues[i].d); haptic();
  if (E.beam(m).hit) setTimeout(() => finish(s), 550);
}
function offer(s) {
  const ok = hold.item === X.riddleOf(s).item; hold = null;
  if (ok) finish(s); else { sfx.no(); haptic('heavy'); bump = { s, t: 0.5 }; }
}
let bump = null;
function push(s, p, dt, dir) {
  const st = board(s);
  if (st.slide) { st.slide.t += dt / 0.2; if (st.slide.t >= 1) { st.slide = null; if (E.solvedStatues(st)) finish(s); } return; }
  if (Math.hypot(dir.x, dir.y) < 0.3) { st.lean = 0; return; }
  const d = Math.abs(dir.x) > Math.abs(dir.y) ? (dir.x > 0 ? 0 : 2) : dir.y > 0 ? 1 : 3, [vx, vy] = E.DIRS[d];
  const i = st.boxes.findIndex((b) => { const q = boxAt(s, b), ex = q.x - p.x, ey = q.y - p.y, along = ex * vx + ey * vy, side = Math.abs(ex * vy) + Math.abs(ey * vx); return along > 8 && along < 50 && side < 24; });
  if (i < 0 || !E.canPush(st, i, d)) { st.lean = 0; return; }
  if ((st.lean += dt) < 0.12) return;
  const b = st.boxes[i]; st.lean = 0; st.back.push(1); st.slide = { i, x: b.x, y: b.y, t: 0 }; b.x += vx; b.y += vy; haptic(); sfx.push();
}
function walk(s, p, dt) {
  const st = board(s); st.shake = Math.max(0, st.shake - dt);
  const i = st.tiles.find((c) => { const q = E.cellPos(s, st.w, st.h, c % st.w, Math.floor(c / st.w)); return Math.abs(q.x - p.x) < 25 && Math.abs(q.y - p.y) < 25; });
  if (i == null || i === st.done.at(-1)) return;
  const ok = st.done.length ? !st.done.includes(i) && E.near(st.done.at(-1), st.w, st.h).includes(i) : i === st.start;
  if (ok) { st.done.push(i); sfx.tone(st.done.length % 4); haptic(); if (st.done.length === st.tiles.length) finish(s); }
  else if (st.done.length) { st.done = i === st.start ? [i] : []; st.shake = 0.35; sfx.no(); }
}

/* ---------- À chaque image ---------- */
export function tick(p, dt, dir) {
  World.moving.length = 0; awake = E.open().find((s) => near(s, 40)) || null;
  for (const s of E.open()) {
    if (E.state(s.id) == null && dist(s, p) < 260) E.see(s.id);
    if (E.state(s.id) === X.OPENABLE) continue;
    if (!near(s, 160)) { if (hold?.s.id !== s.id) play.delete(s.id); continue; }
    if (s.kind === 'dalles') walk(s, p, dt);
    if (s.kind === 'miroirs') for (const m of board(s).statues) World.moving.push({ ...mirAt(s, m), r: 13 });
    if (s.kind === 'statues') { push(s, p, dt, dir); if (!play.has(s.id)) continue; const st = board(s); for (const b of st.boxes) World.moving.push({ ...boxAt(s, b), r: 21 }); for (const k of st.rocks) World.moving.push({ ...boxAt(s, k), r: 21 }); }
  }
  if (hold && dist(hold.s, p) > 420) hold = null;
  if (bump && (bump.t -= dt) <= 0) bump = null;
  if (live?.kind === 'echo') echo(p, dt); else if (live?.kind === 'course') course(p, dt);
  hud();
}
function echo(p, dt) {
  const L = live;
  if (dist(L.s, p) > 330) { live = null; return; }
  if (L.glow && (L.glow.t -= dt) <= 0) L.glow = null;
  const under = () => L.s.stones.findIndex((q) => dist(q, p) < 34);
  if (L.playing) {
    L.t += dt;
    if (L.t >= 0.75 || (L.at === 0 && L.t >= 0 && !L.started)) {
      L.started = true; L.t = 0;
      if (L.at >= L.seq.length) { L.playing = false; L.at = 0; L.on = under(); return; }
      const k = L.seq[L.at++]; L.glow = { k, t: 0.5 }; sfx.tone(k);
    }
    return;
  }
  const k = under();
  if (k === L.on) return;
  L.on = k;
  if (k < 0) return;
  L.glow = { k, t: 0.5 }; sfx.tone(k); haptic();
  if (k !== L.seq[L.at]) { sfx.no(); Object.assign(L, { playing: true, at: 0, t: -1.1, started: false }); return; }
  if (++L.at === L.seq.length) finish(L.s);
}
function course(p, dt) {
  const L = live;
  L.left -= dt;
  L.s.fires.forEach((f, i) => { if (!L.got.has(i) && dist(f, p) < 46) { L.got.add(i); sfx.tone(i % 4); haptic(); } });
  if (L.got.size === L.s.fires.length) return finish(L.s);
  if (L.left <= 0) { live = null; sfx.no(); }
}
function hud() {
  const el = $('#hunt'), t = live?.kind === 'course' ? `${live.got.size}/${live.s.fires.length}   ${Math.ceil(live.left)} s` : live?.kind === 'echo' && !live.playing ? `${live.at}/${live.seq.length}` : '';
  if (el.hidden !== !t) el.hidden = !t;
  if (el.textContent !== t) el.textContent = t;
}
/** Un arbre planté au sud d'un puzzle tout proche, et qui en masquerait le terrain. */
export const covers = (x, y, w, h) => { const s = awake; return !!s && Math.abs(x - s.x) < X.KINDS[s.kind].room * 0.8 + w * 0.5 && y > s.y && y - h * 1.2 < s.y + X.KINDS[s.kind].room * 0.7; };
let awake = null;
export const carried = () => hold?.item || null;

/* ---------- Dessin ---------- */
const slab = (g, x, y, w, h, top, side) => { g.fillStyle = side; g.beginPath(); g.roundRect(x - w / 2, y - h / 2 + 5, w, h, 7); g.fill(); g.fillStyle = top; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 7); g.fill(); };
export function draw({ g, items, floors, overs, lights, inside, clock, calm, baked, mark, project, place = null }) {
  const wave = (k) => (calm ? 0 : Math.sin(clock * 2 + k));
  for (const q of E.glows()) if (inside(q.x, q.y) && E.glowFree(q)) {
    const x = q.x + wave(q.x) * 9, y = q.y - 26 + wave(q.y * 2) * 6;
    items.push([q.y, () => { g.globalAlpha = 0.35; g.fillStyle = '#d9ffb0'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = '#f7ffe2'; g.beginPath(); g.arc(x, y, 3.6, 0, 7); g.fill(); }, q.x]);
    lights.push([x, q.y, 48, 0.7, 26]);
  }
  for (const s of E.open()) {
    if (!inside(s.x, s.y, 330)) continue;
    // De loin, rien ne trahit un puzzle : de vieilles pierres dans la mousse. Ses repères ne s'éveillent qu'en approchant.
    const mine = live?.s.id === s.id, wake = Math.max(0, Math.min(1, (X.KINDS[s.kind].room + 150 - dist(s, S.world)) / 110));
    if (E.state(s.id) == null && wake === 0) { const b = (clock * 0.23 + s.x * 0.01) % 1; if (b < 0.07) items.push([s.y + 1, () => { g.globalAlpha = Math.sin(b / 0.07 * 3.14); g.fillStyle = '#fff6d6'; g.beginPath(); g.moveTo(s.x, s.y - 74); g.lineTo(s.x + 3, s.y - 63); g.lineTo(s.x + 14, s.y - 60); g.lineTo(s.x + 3, s.y - 57); g.lineTo(s.x, s.y - 46); g.lineTo(s.x - 3, s.y - 57); g.lineTo(s.x - 14, s.y - 60); g.lineTo(s.x - 3, s.y - 63); g.closePath(); g.fill(); g.globalAlpha = 1; }, s.x]); }
    if (E.state(s.id) === X.OPENABLE) { const c = E.chestPos(s); items.push([c.y, () => { baked(Art.nodeArt('coffre'), c.x, c.y, 1.6); mark(c.x, c.y - 80); }, c.x]); lights.push([c.x, c.y, 170, 1, 20]); continue; }
    if (s.kind === 'echo' || s.kind === 'course') { items.push([s.y, () => { baked(Art.siteArt(s.kind), s.x, s.y); if (!mine && wake > 0.6) mark(s.x, s.y - Art.siteArt(s.kind).h - 2, '#9fe3e6'); }, s.x]); }
    if (s.stones) s.stones.forEach((q, i) => {
      const on = mine && live.glow?.k === i;
      if (place) { place(`note${i}${on || (wake > 0.6 && mine) ? 'On' : ''}`, q.x, q.y, 1, i); if (on) lights.push([q.x, q.y, 130, 1]); return; }
      floors.push([() => { g.fillStyle = '#2c3c3a'; g.beginPath(); g.arc(q.x, q.y + 6, 34, 0, 7); g.fill(); g.fillStyle = '#4d5f5a'; g.beginPath(); g.arc(q.x, q.y, 33, 0, 7); g.fill(); g.fillStyle = '#54804f'; g.beginPath(); g.arc(q.x - 19, q.y + 14, 12, 0, 7); g.arc(q.x + 22, q.y - 12, 9, 0, 7); g.fill(); g.globalAlpha = on ? 1 : 0.06 + wake * (mine ? 0.5 : 0.24); g.fillStyle = NOTES[i]; g.beginPath(); g.arc(q.x, q.y - 1, 23, 0, 7); g.fill(); g.globalAlpha = 1; }, q.x, q.y]);
      if (on) lights.push([q.x, q.y, 130, 1]);
    });
    if (mine && s.fires) s.fires.forEach((f, i) => { if (live.got.has(i)) return; const y = f.y - 20 + wave(i) * 5; items.push([f.y, () => { g.globalAlpha = 0.4; g.fillStyle = '#7fe0ff'; g.beginPath(); g.arc(f.x, y, 17, 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = '#e8fbff'; g.beginPath(); g.arc(f.x, y, 7.5, 0, 7); g.fill(); }, f.x]); lights.push([f.x, f.y, 120, 1, 20]); });
    if (s.kind === 'dalles') {
      const st = board(s), jolt = st.shake && !calm ? Math.sin(clock * 60) * 3 : 0;
      for (const c of st.tiles) { const q = E.cellPos(s, st.w, st.h, c % st.w, Math.floor(c / st.w)), on = st.done.includes(c), last = st.done.at(-1) === c, first = !st.done.length && c === st.start;
        if (place) { place(st.shake ? 'dalleKo' : on ? 'dalleOn' : first && wake > 0 ? 'dalleBut' : 'dalle', q.x + jolt, q.y, 1.04, 0); continue; }
        floors.push([() => { const t = c * 7 % 5 - 2; slab(g, q.x + jolt + t, q.y - t, 53 - (c * 3 % 4), 51 - (c * 5 % 5), st.shake ? '#8a5252' : on ? '#cfe6f5' : ['#4c5c58', '#53635d', '#475751'][c % 3], on ? '#7fa3ba' : '#2c3a38'); if (!on) { g.fillStyle = '#54804f'; g.beginPath(); g.arc(q.x + (c * 13 % 40) - 20, q.y + (c * 29 % 38) - 19, 8 + c % 4, 0, 7); g.fill(); } if (first && wake > 0) { g.fillStyle = '#ffd98a'; g.beginPath(); g.arc(q.x, q.y, 9 + wave(0) * 2, 0, 7); g.fill(); } if (last) { g.strokeStyle = '#ffd98a'; g.lineWidth = 3; g.beginPath(); g.roundRect(q.x - 25, q.y - 24, 50, 48, 6); g.stroke(); } }, q.x, q.y]);
        if (on || (first && wake)) lights.push([q.x, q.y, 62, 0.9 * (on ? 1 : wake)]); }
    }
    if (s.kind === 'miroirs') {
      const st = board(s), b = E.beam(st), P = (c) => mirAt(s, { x: c[0], y: c[1] }), a = P([st.src.x, st.src.y]), z = P([st.goal.x, st.goal.y]);
      overs.push(() => { const at = b.cells.map((k) => { const q = P(k); return project(q.x, q.y, 34); }); if (at.some((o) => !o || o.v > 900) || wake < 0.05) return; const k = at[0].s; g.lineCap = g.lineJoin = 'round'; for (const [w, c, o] of [[15, '#ffe9a8', 0.28], [5, '#fff6d6', 0.95]]) { g.globalAlpha = o * wake; g.lineWidth = w * k; g.strokeStyle = c; g.beginPath(); at.forEach((o, i) => g[i ? 'lineTo' : 'moveTo'](o.x, o.y)); g.stroke(); } g.globalAlpha = 1; });
      items.push([a.y, () => baked(Art.siteArt('source'), a.x, a.y), a.x]); items.push([z.y, () => baked(Art.siteArt(b.hit ? 'cristalOn' : 'cristal'), z.x, z.y), z.x]);
      st.statues.forEach((m, i) => { const q = mirAt(s, m); items.push([q.y, () => { baked(Art.siteArt('veilleur'), q.x, q.y); const [vx, vy] = E.DIRS[m.d]; g.globalAlpha = 0.25 + wake * 0.75; g.fillStyle = b.lit.includes(i) && wake > 0.3 ? '#fff0b8' : '#8fa9ad'; g.beginPath(); g.moveTo(q.x + vx * 25, q.y - 34 + vy * 25); g.lineTo(q.x + vx * 11 - vy * 9, q.y - 34 + vy * 11 + vx * 9); g.lineTo(q.x + vx * 11 + vy * 9, q.y - 34 + vy * 11 - vx * 9); g.closePath(); g.fill(); g.globalAlpha = 1; }, q.x]); if (wake && b.lit.includes(i)) lights.push([q.x, q.y, 100, 0.8 * wake, 20]); });
      if (wake) lights.push([a.x, a.y, 130, wake, 30], [z.x, z.y, b.hit ? 180 : 90, 0.9 * wake, 30]);
    }
    if (s.kind === 'offrande') {
      const st = board(s), dx = bump?.s.id === s.id && !calm ? Math.sin(clock * 50) * 4 : 0;
      items.push([s.y, () => { baked(Art.siteArt('autel'), s.x + dx, s.y); if (wake > 0.6) mark(s.x, s.y - 74, '#9fe3e6'); }, s.x]);
      st.items.forEach((o, i) => { if (hold?.s.id === s.id && hold.i === i) return; items.push([o.y, () => baked(Art.siteArt('i_' + o.item), o.x, o.y), o.x]); });
    }
    if (s.kind === 'statues') {
      const st = board(s), n = E.STATUE_GRID;
      // Une dalle par case : chacune suit exactement la perspective.
      for (let cy = 0; cy < n; cy++) for (let cx = 0; cx < n; cx++) { const q = boxAt(s, { x: cx, y: cy }); if (place) { const go = st.goals.find((k) => k.x === cx && k.y === cy); place(go ? (st.boxes.some((b) => b.x === cx && b.y === cy) ? 'dalleOk' : 'dalleBut') : 'dalle', q.x, q.y, X.CELL / 50 * 0.98); continue; } floors.push([() => { const k = cx * 7 + cy * 11; g.fillStyle = ['#44554f', '#4a5b54', '#3f504b', '#48584f'][k % 4]; g.beginPath(); g.roundRect(q.x - X.CELL / 2 + 2, q.y - X.CELL / 2 + 2, X.CELL - 4 - k % 3, X.CELL - 4 - k % 4, 9); g.fill(); g.fillStyle = '#54804f'; g.globalAlpha = 0.8; g.beginPath(); g.arc(q.x + k % 40 - 20, q.y + k * 3 % 40 - 20, 5 + k % 8, 0, 7); g.fill(); g.globalAlpha = 1; }, q.x, q.y]); }
      for (const k of st.goals) { const q = boxAt(s, k), on = st.boxes.some((b) => b.x === k.x && b.y === k.y); if (place) continue; floors.push([() => { g.fillStyle = on ? '#a6e8a0' : '#dcb76c'; g.globalAlpha = on ? 0.9 : 0.16 + wake * (0.42 + wave(k.x) * 0.15); g.beginPath(); g.arc(q.x, q.y, 22, 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = '#3d4752'; g.beginPath(); g.arc(q.x, q.y, 14, 0, 7); g.fill(); }, q.x, q.y]); if (wake) lights.push([q.x, q.y, 75, 0.9 * wake]); }
      for (const k of st.rocks) { const q = boxAt(s, k); items.push([q.y, () => baked(Art.prop('rocher', 1), q.x, q.y + 14, 0.72), q.x]); }
      st.boxes.forEach((b, i) => { let q = boxAt(s, b); if (st.slide?.i === i) { const o = boxAt(s, st.slide), k = st.slide.t; q = { x: o.x + (q.x - o.x) * k, y: o.y + (q.y - o.y) * k }; } items.push([q.y + 6, () => baked(Art.siteArt('dormeur'), q.x, q.y + 20), q.x]); });
    }
  }
}
/** Pendant la course, la boussole montre le feu le plus proche. */
export function target(p) {
  if (live?.kind !== 'course') return null;
  const f = live.s.fires.filter((_, i) => !live.got.has(i)).sort((a, b) => dist(a, p) - dist(b, p))[0];
  return f && { ...f, text: `${live.got.size}/${live.s.fires.length}` };
}

/* ---------- Carte et complétion ---------- */
/** Points à montrer sur la carte : lieux déjà vus et pas encore terminés. */
export const mapDots = () => E.open().filter((s) => E.state(s.id) != null).map((s) => ({ ...s, chest: E.state(s.id) === X.OPENABLE }));
export const zoneLine = (i) => `${pct(Math.floor(E.progress(i).ratio * 100) / 100)}`;
export const mapPip = () => E.prizesReady() > 0;
/** Une zone : son monument, ce qu'il reste à y trouver, et trois coffres à ouvrir en chemin. */
function zoneSheet(i) {
  const z = W.ZONES[i], p = E.progress(i), next = E.nextPrize(i), got = E.claimed(i), mark = Art.markArt(z.id).img, seen = World.found(z.id);
  return `<div class="scene zone"><div class="plate"><h1>${esc(z.name)}</h1></div>
    <div class="monument ${seen ? '' : 'unknown'}"><img src="${mark.src || mark.toDataURL()}" alt="${seen ? esc(z.landmark.name) : 'Monument à découvrir'}"><b class="num">${pct(Math.floor(p.ratio * 100) / 100)}</b></div>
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
