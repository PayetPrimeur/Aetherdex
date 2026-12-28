// Le monde à l'écran : caméra, commandes tactiles et clavier, brume, lumière, interactions.
import { S, markDirty } from '../core/state.js';
import { on } from '../core/events.js';
import { sfx } from '../core/audio.js';
import { fmt } from '../core/formulas.js';
import { TYPES } from '../data/types.js';
import * as W from '../data/world-config.js';
import * as World from '../systems/world.js';
import * as Story from '../systems/story.js';
import { NPCS, QUESTS } from '../data/story-config.js';
import * as K from '../systems/combat.js';
import { teamStats } from '../systems/progression.js';
import { readyCount } from '../systems/quests.js';
import { chest } from '../systems/idle.js';
import { haptic } from '../platform/platform.js';
import * as Art from './world-art.js';
import { $, action, icon, resName, more, openDialog, closeDialog, esc } from './dom.js';
import { prepare } from './battle-view.js';
import * as Zones from '../systems/zones.js';
import * as Exp from '../systems/expedition.js';
import { EXTRAS, DETOURS } from '../data/zones-config.js';
import { openExpedition } from './expedition-view.js';
import { talk, look } from './talk-view.js';
import * as Explore from './explore-view.js';
import { toast } from './toasts.js';

let cv, g, dark, dg, VW = 0, VH = 0, zoom = 1, dpr = 1;
const cam = { x: 0, y: 0 };
const me = { dir: 1, step: 0, moving: false };
let trail = [], goal = null, goalAct = null, stick = null, stuck = 0, near = null, clock = 0;
let bits = [], lastZone = null, fogNow = null, saveT = 0;
const keys = new Set();
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const blocked = () => document.body.classList.contains('panel') || !!document.querySelector('dialog[open]');

/* ---------- Ce avec quoi on peut interagir ---------- */
function things() {
  const list = W.PLACES.map((p) => ({ ...p, reach: W.REACH + p.r * 0.4, run: () => { location.hash = p.view; } }));
  const s = S.campaign.best, at = World.stagePos(s), enc = K.encounter('campaign', s);
  if (World.isOpen(World.zoneAt(at.y))) list.push({
    id: 'foe', x: at.x, y: at.y, reach: 125, foe: enc, name: enc.title || (enc.boss) ? enc.title || `Gardien du palier ${s}` : `Palier ${s}`,
    verb: S.team.some(Boolean) ? 'Combattre' : 'Équipe vide', sub: `${fmt(teamStats().power)} contre ${fmt(enc.power)}`,
    run: () => { if (!prepare()) { toast('Va d\'abord au Cercle d\'appel pour former une équipe.'); } },
  });
  const q = Story.current(), st = Story.stateOf(q);
  for (const [id, c] of Object.entries(NPCS)) if (World.isOpen(c.zone)) list.push({ id: 'pnj-' + id, npc: id, ...Story.npcPos(id), reach: 84, name: c.name, sub: c.job, verb: 'Parler', sign: q?.npc === id && st !== 'cours' ? st : null, run: () => talk(id) });
  for (const k of Story.spots(q)) list.push({ ...k, spot: true, reach: 74, name: 'Quelque chose ici', verb: 'Regarder', run: () => look(k.i) });
  const gd = Story.guardian();
  if (gd) { const e = K.encounter('gardien', gd.chapter.id); list.push({ id: 'gardien', x: gd.x, y: gd.y, reach: 150, foe: e, name: gd.chapter.boss, verb: 'Affronter', sub: `${fmt(teamStats().power)} contre ${fmt(e.power)}`, run: () => { if (!prepare('gardien', gd.chapter.id)) toast(K.blocker('gardien', gd.chapter.id) || 'Un combat est déjà en cours.'); } }); }
  // Détours, expéditions et lanternes de zone
  for (const d of Zones.openDetours()) {
    const o = Zones.detourPos(d), e = K.encounter('detour', 0, d.id);
    if (d.hidden && Math.hypot(o.x - S.world.x, o.y - S.world.y) > 290) continue;
    list.push({ id: 'det-' + d.id, x: o.x, y: o.y, reach: 125, foe: e, name: d.name, verb: 'Combattre', sub: `${fmt(teamStats().power)} contre ${fmt(e.power)}`, run: () => { if (!prepare('detour', 0, d.id)) toast('Il te faut une équipe.'); } });
  }
  for (const z of Zones.openExtras()) {
    const c = EXTRAS[z].expedition, mine = Exp.run()?.zone === z, lit = Zones.isLit(z), n = Zones.pieces(z).filter((k) => k.got).length;
    list.push({ id: 'exp-' + z, gate: true, ...Zones.expedPos(z), reach: 115, name: c.name, sub: mine ? `Étape ${Exp.run().step + 1} en cours` : Exp.best(z) ? `Profondeur ${Exp.best(z)} atteinte` : 'Expédition', verb: mine ? 'Reprendre' : 'Entrer', run: () => openExpedition(z) });
    list.push({ id: 'lamp-' + z, lamp: true, lit, ready: !lit && n === 3, ...Zones.lampPos(z), reach: 105, name: 'Lanterne de zone', sub: lit ? 'Elle tient la brume à distance' : `${n} pièces sur 3`, verb: !lit && n === 3 ? 'Rallumer' : 'Regarder', run: () => lamp(z) });
  }
  list.push(...Explore.things());
  // Les compagnons qui ne suivent pas le Veilleur se reposent au campement.
  teamStats().members.slice(3).forEach((m, i) => list.push({ id: 'm' + m.id, x: W.CAMP.x + [-105, -40, 78][i], y: W.CAMP.y + [98, 142, 104][i], reach: 62, mon: m, name: m.sp.name, verb: 'Parler', run: () => action.run('mon', { id: m.id }) }));
  return list;
}

function lamp(z) {
  if (Zones.light(z)) { sfx.reveal(3); haptic('heavy'); return; }
  openDialog(() => `<h1>Lanterne de zone</h1>${Zones.isLit(z) ? '<p>Elle éclaire de nouveau.</p>' : `<ul class="pieces">${Zones.pieces(z).map((k) => `<li class="${k.got ? 'got' : ''}"><b>${k.name[0].toUpperCase() + k.name.slice(1)}</b><small>${k.got ? 'Trouvé' : `À chercher ${k.from}`}</small></li>`).join('')}</ul>`}<button class="btn main full" data-act="close">Continuer</button>`);
}

/* ---------- Commandes ---------- */
const toWorld = (px, py) => [(px - VW / 2) / zoom + cam.x, (py - VH / 2) / zoom + cam.y];
function down(e) {
  if (blocked() || stick) return;
  cv.setPointerCapture?.(e.pointerId);
  stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, on: false };
}
function drag(e) {
  if (!stick || e.pointerId !== stick.id) return;
  const dx = e.clientX - stick.x, dy = e.clientY - stick.y, d = Math.hypot(dx, dy);
  if (!stick.on && d < 12) return;
  stick.on = true; goal = goalAct = null;
  const k = Math.min(1, d / 52);
  stick.dx = dx / (d || 1) * k; stick.dy = dy / (d || 1) * k;
}
function up(e) {
  if (!stick || e.pointerId !== stick.id) return;
  const tap = !stick.on && !(Math.hypot(e.clientX - REST(), e.clientY - (VH - 128)) < 60); stick = null;   // toucher le rond ne fait pas marcher
  if (!tap || e.type === 'pointercancel') return;
  const [x, y] = toWorld(e.clientX, e.clientY);
  // Toucher un lieu ou un personnage : on y marche, puis on interagit.
  const hit = things().filter((t) => Math.abs(t.x - x) < 70 && y < t.y + 34 && y > t.y - (t.view ? 150 : 95)).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  if (hit && hit.id === near?.id) return hit.run();
  goal = hit ? { x: hit.x, y: hit.y + 30 } : { x, y }; goalAct = hit?.id || null; stuck = 0;
}
const KEY = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };   // positions physiques : ZQSD sur clavier français

/* ---------- Mise à jour ---------- */
function update(dt) {
  const p = S.world;
  let dx = 0, dy = 0;
  if (stick?.on) { dx = stick.dx; dy = stick.dy; }
  else if (keys.size) {
    dx = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); dy = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0);
    const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d; goal = goalAct = null;
  } else if (goal) {
    const ex = goal.x - p.x, ey = goal.y - p.y, d = Math.hypot(ex, ey);
    if (d < 8) goal = null; else { dx = ex / d; dy = ey / d; }
  }
  me.moving = Math.hypot(dx, dy) > 0.08;
  if (me.moving) {
    const want = W.SPEED * dt, got = World.move(p, dx * want, dy * want);
    if (Math.abs(dx) > 0.15) me.dir = dx > 0 ? 1 : -1;
    me.step += got / 26;
    if (got > want * 0.2) { if (!trail.length || Math.hypot(trail[0].x - p.x, trail[0].y - p.y) > 7) { trail.unshift({ x: p.x, y: p.y, d: me.dir }); trail.length = Math.min(trail.length, 40); } stuck = 0; }
    else if (goal && (stuck += dt) > 0.5) goal = null;
    if ((saveT += dt) > 2) { saveT = 0; markDirty(); }
  }
  for (const n of World.map().nodes) {
    if (Math.abs(n.y - p.y) > W.PICK || Math.hypot(n.x - p.x, n.y - p.y) > W.PICK || !World.isReady(n)) continue;
    const r = World.pickNode(n);
    if (r) reward(n, r);
  }
  Explore.tick(p, dt, { x: dx, y: dy });
  const prev = near?.id;
  near = things().map((t) => [t, Math.hypot(t.x - p.x, t.y - p.y)]).filter(([t, d]) => d < t.reach).sort((a, b) => a[1] - b[1])[0]?.[0] || null;
  if (near?.id !== prev || near?.verb !== shownVerb) prompt();
  if (near && goalAct === near.id) { goal = goalAct = null; near.run(); }
  const z = World.zoneAt(p.y);
  if (z !== lastZone) { lastZone = z; $('#quick-nav').hidden = z < 0; pips(); banner(z < 0 ? 'Le Campement' : W.ZONES[z].name); }
}
function reward(n, r) {
  sfx.ok(); haptic();
  const [[k, v]] = Object.entries(r), txt = k === 'essence' ? Object.entries(v).map(([t, x]) => `+${x} essence ${TYPES[t].label}`)[0] : `+${fmt(v)} ${resName[k]}`;
  bits.push({ text: txt, x: n.x, y: n.y - 50, t: 1.4 });
  for (let i = 0; i < 9; i++) bits.push({ x: n.x, y: n.y - 16, vx: (Math.random() - 0.5) * 150, vy: -40 - Math.random() * 110, t: 0.6 });
}

/* ---------- Affichage tête haute ---------- */
let shownVerb = null;
function prompt() {
  shownVerb = near?.verb;
  const el = $('#prompt');
  el.hidden = !near;
  if (near) el.innerHTML = `<span><b>${esc(near.name)}</b>${near.sub ? `<small>${esc(near.sub)}</small>` : ''}</span>${near.quiet ? '' : `<button class="btn main" data-act="interact">${esc(near.verb)}</button>`}`;
}
let bannerT = 0;
export function banner(text, sub = '') {
  const el = $('#banner');
  el.innerHTML = `<b>${esc(text)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}`;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(bannerT); bannerT = setTimeout(() => el.classList.remove('show'), 3400);
}
function compass() {
  const f = Explore.target(S.world) || Story.objective(), dx = f.x - S.world.x, dy = f.y - S.world.y, el = $('#compass');
  el.querySelector('i').style.transform = `rotate(${Math.atan2(dy, dx) * 57.3 + 90}deg)`;
  const t = f.text; if (el.querySelector('span').textContent !== t) el.querySelector('span').textContent = t;
}

const REST = () => 82;

/* ---------- Accès rapide : visible seulement hors du campement ---------- */
const HOME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11 12 4l9 7M6 9v11h12V9"/></svg>';
const LANTERN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6a3 3 0 0 1 6 0M7 6h10l-1 3H8ZM8 9h8v9H8ZM7 21h10M12 12v3"/></svg>';
function quickNav() {
  $('#quick-nav').innerHTML = `<button class="round home" data-act="goHome" aria-label="Rentrer au campement">${HOME}</button>`
    + W.PLACES.map((p) => `<button class="round" data-act="go" data-to="${p.view}" aria-label="${esc(p.name)}">${p.id === 'lanterne' ? LANTERN : icon[p.view]}<span class="pip" hidden></span></button>`).join('');
}
/** Pastille sur la Lanterne (coffre plein) et sur les quêtes prêtes. */
function pips() {
  for (const [view, on] of [['arene', chest().full], ['quetes', readyCount() > 0]]) $(`#quick-nav [data-to="${view}"] .pip`).hidden = !on;
}

/* ---------- Rendu ---------- */
const hop = (step, moving) => (moving ? Math.abs(Math.sin(step * 3.14)) * 7 : 0);
function sprite(a, x, y, size, dir = 1, lift = 0) {
  g.globalAlpha = 0.3; g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, y, size * 0.3, size * 0.09, 0, 0, 7); g.fill(); g.globalAlpha = 1;
  if (!a.img) return;
  g.save(); g.translate(x, y - lift); g.scale(dir, 1); g.drawImage(a.img, -size / 2, -size * 0.92, size, size); g.restore();
}
function baked(a, x, y, s = 1) { g.drawImage(a.img, x - a.w * s / 2, y - (a.h - 8) * s, a.w * s, a.h * s); }

/** Un décor posé sur un personnage ou un lieu de quête n'est pas dessiné. */
let spotsKept = null;
const kept = () => (spotsKept ||= [...Object.keys(NPCS).map(Story.npcPos), ...QUESTS.filter((q) => q.kind === 'find').flatMap(Story.spotsOf), ...DETOURS.map(Zones.detourPos), ...Object.keys(EXTRAS).flatMap((z) => [Zones.expedPos(z), Zones.lampPos(z)]), ...Explore.reserved()]);
let trails = null;
const sides = () => (trails ||= [...DETOURS.filter((d) => !d.hidden).map(Zones.detourPos), ...Object.keys(EXTRAS).map(Zones.expedPos)]);
const hides = (q) => kept().some((k) => Math.abs(k.x - q.x) < 62 && k.y - q.y < 26 && q.y - k.y < 95);

/** Teinte de la nuit : celle de la zone, fondue d'une zone à l'autre. */
let night = null;
function nightOf() {
  const want = World.zoneAt(cam.y) < 0 ? [10, 16, 34, 0.55] : W.ZONES[World.zoneAt(cam.y)].night;
  // Même décor, donc même teinte de ciel partout : seule la nuit s'épaissit vers le world boss.
  night = night ? night.map((v, i) => v + (want[i] - v) * 0.03) : [...want];
  return `${night[0] | 0},${night[1] | 0},${night[2] | 0},${night[3].toFixed(3)}`;
}
/** Ce qui flotte dans l'air de la zone. Calculé depuis l'horloge : rien à stocker. */
const AIR = { aube: ['#ffc4d6', 26, 12, -9], lucioles: ['#e6ffb0', 16, 6, -5], feuilles: ['#ffb45c', 20, -26, 34], pluie: ['#bfe9ff', 60, -60, 620], poussiere: ['#e6dcff', 22, 24, -4], braises: ['#ff9a4c', 34, 14, -62], neige: ['#ffffff', 54, -22, 62] };
function air() {
  const z = World.zoneAt(S.world.y), k = z < 0 ? 'lucioles' : W.ZONES[z].air, [color, n, vx, vy] = AIR[k];
  if (calm.matches) return;
  g.fillStyle = g.strokeStyle = color; g.lineWidth = 1.4;
  for (let i = 0; i < n; i++) {
    const s = 0.5 + (i * 37 % 100) / 100, x = ((i * 173 + clock * vx * s - cam.x * zoom * 0.35) % (VW + 60) + VW + 60) % (VW + 60) - 30, y = ((i * 311 + clock * vy * s - cam.y * zoom * 0.35) % (VH + 60) + VH + 60) % (VH + 60) - 30, w = Math.sin(clock * 1.6 + i) * 9;
    g.globalAlpha = (k === 'pluie' ? 0.28 : 0.35 + 0.35 * Math.sin(clock * 2 + i * 1.7)) * s;
    if (g.globalAlpha <= 0.02) continue;
    g.beginPath();
    if (k === 'pluie') { g.moveTo(x, y); g.lineTo(x - 2, y + 15 * s); g.stroke(); } else if (k === 'feuilles') { g.ellipse(x + w * 2, y, 6 * s, 2.6 * s, clock + i, 0, 7); g.fill(); } else { g.arc(x + w, y, (k === 'neige' ? 2.6 : 1.9) * s, 0, 7); g.fill(); }
  }
  g.globalAlpha = 1;
}

function draw() {
  const p = S.world, top = cam.y - VH / 2 / zoom, bot = cam.y + VH / 2 / zoom, left = cam.x - VW / 2 / zoom, right = cam.x + VW / 2 / zoom;
  g.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * (VW / 2 - cam.x * zoom), dpr * (VH / 2 - cam.y * zoom));
  // Sol : une teinte par contrée, fondue avec la suivante
  for (let i = World.zoneAt(bot); i <= World.zoneAt(top); i++) {
    const y1 = i < 0 ? W.HEIGHT - W.CAMP_H : World.zoneTop(i), h = i < 0 ? W.CAMP_H : W.ZONE_H, col = i < 0 ? '#2d3f3a' : W.ZONES[i].ground, up = W.ZONES[i + 1]?.ground || col;
    const gr = g.createLinearGradient(0, y1, 0, y1 + h); gr.addColorStop(0, up); gr.addColorStop(0.18, col); gr.addColorStop(1, col);
    g.fillStyle = gr; g.fillRect(left, y1 - 1, right - left, h + 2);
    const im = Art.ground(i < 0 ? 'campement' : W.ZONES[i].biome);
    if (im) { const s = 512; g.save(); g.beginPath(); g.rect(left, y1 - 1, right - left, h + 2); g.clip(); for (let ty = Math.floor(Math.max(top, y1) / s) * s; ty < Math.min(bot, y1 + h); ty += s) for (let tx = Math.floor(left / s) * s; tx < right; tx += s) g.drawImage(im, tx, ty, s + 1, s + 1); g.restore(); }
  }
  // Touffes et taches, calculées depuis la position : le sol paraît vivant sans rien stocker
  for (let gy = Math.floor(top / 74); gy <= bot / 74; gy++) for (let gx = Math.floor(left / 92); gx <= right / 92; gx++) {
    const h = Math.imul(gx * 73856093 ^ gy * 19349663, 1274126177) >>> 0, x = gx * 92 + h % 80, y = gy * 74 + (h >> 8) % 66;
    g.globalAlpha = 0.09; g.fillStyle = h & 1 ? '#fff' : '#000'; g.beginPath(); g.ellipse(x, y, 22 + h % 30, 7 + h % 9, 0, 0, 7); g.fill();
    if (h % 3 === 0) { g.globalAlpha = 0.35; g.strokeStyle = '#8fae93'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y - 9); g.moveTo(x + 3, y); g.lineTo(x + 4, y - 12); g.moveTo(x + 6, y); g.lineTo(x + 11, y - 8); g.stroke(); }
  }
  g.globalAlpha = 1;
  // Sentier
  g.lineCap = g.lineJoin = 'round';
  for (const [w, a] of [[92, 0.35], [66, 0.75]]) {
    g.globalAlpha = a; g.lineWidth = w; g.strokeStyle = W.ZONES[Math.max(0, World.zoneAt(cam.y))].path; g.beginPath();
    for (let y = Math.min(W.CAMP.y + 60, bot + 60), first = true; y > top - 60; y -= 26) { g[first ? 'moveTo' : 'lineTo'](World.pathX(y), y); first = false; }
    g.stroke();
  }
  // Petits chemins vers les lieux à l'écart (pas vers ceux qui sont cachés)
  g.globalAlpha = 0.4; g.lineWidth = 26;
  for (const o of sides()) if (o.y > top - 60 && o.y < bot + 60 && World.isOpen(World.zoneAt(o.y))) { g.beginPath(); g.moveTo(World.pathX(o.y + 70), o.y + 70); g.quadraticCurveTo((o.x + World.pathX(o.y)) / 2, o.y + 60, o.x, o.y + 6); g.stroke(); }
  if (bot > W.HEIGHT - W.CAMP_H) { g.globalAlpha = 0.6; g.fillStyle = '#4a5a4c'; g.beginPath(); g.ellipse(W.CAMP.x, W.CAMP.y + 45, 330, 220, 0, 0, 7); g.fill(); }
  g.globalAlpha = 1;

  // Tout ce qui a une hauteur est trié du fond vers l'avant
  const items = [], lights = [], inside = (x, y, m = 130) => x > left - m && x < right + m && y > top - 20 && y < bot + 220;
  for (const q of World.map().props) if (inside(q.x, q.y) && !hides(q)) items.push([q.y, () => baked(Art.prop(q.kind, q.v), q.x, q.y, q.s)]);
  for (const n of World.map().nodes) if (inside(n.x, n.y) && World.isReady(n)) { items.push([n.y, () => baked(Art.nodeArt(n.kind), n.x, n.y - (calm.matches ? 0 : Math.abs(Math.sin(clock * 2 + n.x)) * 3), 1.1)]); lights.push([n.x, n.y - 16, 62, 0.75]); }
  Explore.draw({ g, items, lights, inside, clock, calm: calm.matches, baked, mark });
  for (const l of World.landmarks) if (inside(l.x, l.y, 200) && l.y > top - 60) { items.push([l.y - 8, () => baked(Art.markArt(l.id), l.x, l.y)]); lights.push([l.x, l.y - 90, 270, 0.95]); }
  const full = chest().full, quests = readyCount();
  for (const t of things()) {
    if (!inside(t.x, t.y, 200)) continue;
    if (t.view) {
      items.push([t.y, () => { baked(Art.placeArt(t.id), t.x, t.y); if ((t.id === 'lanterne' && full) || (t.id === 'tableau' && quests)) mark(t.x, t.y - (t.id === 'lanterne' ? 262 : 118)); }]);
      if (t.id === 'lanterne') lights.push([t.x + 44, t.y - 150, 430 + Math.min(200, S.campaign.best * 3) + Math.sin(clock * 3) * 7, 1]); else lights.push([t.x, t.y - 40, 130, 0.7]);
    } else if (t.gate) {
      items.push([t.y, () => { baked(Art.placeArt('arche'), t.x, t.y, 0.85); if (t.verb === 'Reprendre') mark(t.x, t.y - 140); }]); lights.push([t.x, t.y - 40, 150, 0.75]);
    } else if (t.lamp) {
      items.push([t.y, () => { baked(Art.placeArt('lanterne'), t.x, t.y, 0.66); if (t.ready) mark(t.x, t.y - 180); if (!t.lit) { g.globalAlpha = 0.55; g.fillStyle = '#10161c'; g.fillRect(t.x + 18, t.y - 126, 22, 34); g.globalAlpha = 1; } }]);
      lights.push(t.lit ? [t.x + 29, t.y - 100, 360, 1] : [t.x, t.y - 40, 80, 0.5]);
    } else if (t.npc) {
      items.push([t.y, () => { sprite(Art.actor(Art.npcLook(t.npc)), t.x, t.y, 90, t.x > S.world.x ? -1 : 1, calm.matches ? 0 : Math.abs(Math.sin(clock * 1.5 + t.x)) * 2); if (t.sign) mark(t.x, t.y - 98, t.sign === 'rendre' ? '#9ff0b4' : '#ffd257'); }]);
      lights.push([t.x, t.y - 34, 125, 0.8]);
    } else if (t.spot) {
      items.push([t.y, () => { const k = 0.5 + Math.sin(clock * 3 + t.x) * 0.25; g.globalAlpha = k; g.strokeStyle = '#ffe7ac'; g.lineWidth = 3; g.beginPath(); g.ellipse(t.x, t.y, 25, 10, 0, 0, 7); g.stroke(); g.globalAlpha = 1; mark(t.x, t.y - 26, '#ffe7ac'); }]);
      lights.push([t.x, t.y - 10, 105, 0.85]);
    } else if (t.mon) items.push([t.y, () => sprite(Art.actor(t.mon.sp, t.mon.shiny), t.x, t.y, 78, t.x < W.CAMP.x ? 1 : -1, calm.matches ? 0 : Math.abs(Math.sin(clock * 1.7 + t.x)) * 2)]);
    else if (t.foe) {
      const us = t.foe.units, lead = us.find((u) => u.boss) || us[0], rest = us.filter((u) => u !== lead).slice(0, 2);
      rest.forEach((u, i) => { const x = t.x + (i ? 58 : -58), y = t.y - 16; items.push([y, () => sprite(Art.actor(u.sp), x, y, 72, i ? 1 : 1, Math.abs(Math.sin(clock * 2 + i * 2)) * 3)]); });
      items.push([t.y, () => { sprite(Art.actor(lead.sp), t.x, t.y, lead.boss ? 150 : 94, 1, Math.abs(Math.sin(clock * 2 + 1)) * 3); mark(t.x, t.y - (lead.boss ? 154 : 100), '#ff9a85'); }]);
      lights.push([t.x, t.y - 30, 150, 0.8]);
    }
  }
  teamStats().members.slice(0, 3).forEach((m, i) => { const at = trail[(i + 1) * 7]; if (at) items.push([at.y - 0.5, () => sprite(Art.actor(m.sp, m.shiny), at.x, at.y, 66, at.d, hop(me.step + i * 0.4, me.moving))]); });
  items.push([p.y, () => sprite(Art.actor(Art.heroLook(S.hero.cls)), p.x, p.y, 92, -me.dir * -1, hop(me.step, me.moving))]);
  if (Explore.carried()) items.push([p.y + 1, () => baked(Art.siteArt('i_' + Explore.carried()), p.x, p.y - 82)]);
  lights.push([p.x, p.y - 30, 210, 0.95]);
  items.sort((a, b) => a[0] - b[0]);
  for (const [, fn] of items) fn();
  if (goal) { g.globalAlpha = 0.6; g.strokeStyle = '#f3e7c6'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(goal.x, goal.y, 15 + Math.sin(clock * 7) * 2, 6, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }

  // Nuit percée par les lumières (calculée au quart de la taille)
  const q = 0.25;
  dg.setTransform(1, 0, 0, 1, 0, 0); dg.globalCompositeOperation = 'source-over'; dg.clearRect(0, 0, dark.width, dark.height); dg.fillStyle = `rgba(${nightOf()})`; dg.fillRect(0, 0, dark.width, dark.height);
  dg.globalCompositeOperation = 'destination-out';
  for (const [x, y, r, a] of lights) {
    const sx = ((x - cam.x) * zoom + VW / 2) * q, sy = ((y - cam.y) * zoom + VH / 2) * q, sr = r * zoom * q, gr = dg.createRadialGradient(sx, sy, 0, sx, sy, sr);
    gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.5, `rgba(0,0,0,${a * 0.6})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); dg.fillStyle = gr; dg.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.drawImage(dark, 0, 0, VW, VH);
  // Halo chaud de la Lanterne
  const lx = (W.CAMP.x + 44 - cam.x) * zoom + VW / 2, ly = (W.CAMP.y - 170 - cam.y) * zoom + VH / 2;
  if (ly > -300 && ly < VH + 300) { const gr = g.createRadialGradient(lx, ly, 0, lx, ly, 230 * zoom); gr.addColorStop(0, 'rgba(255,214,130,.42)'); gr.addColorStop(1, 'rgba(255,190,90,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(0, 0, VW, VH); g.globalCompositeOperation = 'source-over'; }

  // Brume : elle glisse vers sa nouvelle limite quand une contrée s'ouvre
  const fy = (fogNow - cam.y) * zoom + VH / 2;
  if (fy > -120) {
    const gr = g.createLinearGradient(0, fy - 40, 0, fy + 120); gr.addColorStop(0, 'rgba(168,184,198,1)'); gr.addColorStop(0.45, 'rgba(150,168,184,.72)'); gr.addColorStop(1, 'rgba(150,168,184,0)');
    g.fillStyle = '#a8b8c6'; g.fillRect(0, 0, VW, Math.max(0, fy - 39)); g.fillStyle = gr; g.fillRect(0, fy - 40, VW, 160);
    for (let i = 0; i < 9; i++) { const x = ((i * 137 + clock * (7 + i % 3 * 4)) % (VW + 260)) - 130; g.globalAlpha = 0.4; g.fillStyle = i % 2 ? '#bccad6' : '#98aabb'; g.beginPath(); g.ellipse(x, fy + 14 + Math.sin(clock * 0.6 + i) * 12, 120, 36, 0, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    const nx = W.ZONES[World.openCount()];
    if (nx && fy > 90 && !$('#banner').classList.contains('show')) { g.textAlign = 'center'; g.fillStyle = '#1a2a33'; g.font = "600 24px 'Chakra Petch', sans-serif"; g.fillText(nx.name, VW / 2, fy - 72); g.font = "600 14px 'Plus Jakarta Sans', sans-serif"; g.fillText(S.campaign.best >= nx.from || EXTRAS[W.ZONES[World.openCount() - 1].id]?.lamp ? 'Rallume la lanterne pour chasser la brume' : `La brume reculera au palier ${nx.from}`, VW / 2, fy - 48); }
  }
  air();
  // Butin ramassé, par-dessus la nuit
  g.textAlign = 'center';
  if (S.hero.name) { const x = (S.world.x - cam.x) * zoom + VW / 2, y = (S.world.y - cam.y) * zoom + VH / 2 + 20; g.font = "600 13.5px 'Plus Jakarta Sans', sans-serif"; g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = '#0d1a20'; g.strokeText(S.hero.name, x, y); g.fillStyle = '#f3efe0'; g.fillText(S.hero.name, x, y); }
  for (const b of bits) {
    const x = (b.x - cam.x) * zoom + VW / 2, y = (b.y - cam.y) * zoom + VH / 2; g.globalAlpha = Math.min(1, b.t * 2);
    if (b.text) { g.font = "400 18px 'Share Tech Mono', monospace"; g.lineWidth = 4; g.strokeStyle = '#0d1a20'; g.strokeText(b.text, x, y); g.fillStyle = '#ffe7ac'; g.fillText(b.text, x, y); } else { g.fillStyle = '#ffe09a'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  }
  g.globalAlpha = 1;
  // Joystick : un simple rond, au repos en bas à gauche, sous le doigt pendant le déplacement
  const jx = stick?.on ? stick.x : REST(), jy = stick?.on ? stick.y : VH - 128;
  if (!blocked()) { g.globalAlpha = stick?.on ? 0.3 : 0.16; g.fillStyle = '#f3e7c6'; g.beginPath(); g.arc(jx, jy, 52, 0, 7); g.fill(); g.globalAlpha = stick?.on ? 0.85 : 0.4; g.beginPath(); g.arc(jx + (stick?.dx || 0) * 52, jy + (stick?.dy || 0) * 52, 23, 0, 7); g.fill(); g.globalAlpha = 1; }
}
function mark(x, y, color = '#ffd257') { const b = Math.sin(clock * 4) * 4; g.fillStyle = color; g.strokeStyle = '#1a1420'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y + b + 14); g.lineTo(x - 9, y + b); g.lineTo(x, y + b - 9); g.lineTo(x + 9, y + b); g.closePath(); g.stroke(); g.fill(); }

let prev = 0;
export function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
  if (!cv || document.querySelector('#battle[open]')) return;
  clock += dt;
  if (!blocked()) update(dt); else { stick = null; me.moving = false; }
  bits = bits.filter((b) => (b.t -= dt) > 0);
  for (const b of bits) { b.y += (b.vy ?? -26) * dt; if (b.vx) { b.x += b.vx * dt; b.vy += 260 * dt; } }
  const f = World.fogY(); fogNow = fogNow == null || calm.matches ? f : fogNow + (f - fogNow) * Math.min(1, dt * 0.9);
  const hw = VW / 2 / zoom, tx = hw * 2 > W.WIDTH ? W.WIDTH / 2 : Math.min(W.WIDTH - hw, Math.max(hw, S.world.x)), ty = Math.min(W.HEIGHT - VH / 2 / zoom, S.world.y - 40), k = Math.min(1, dt * 7);
  if (Math.abs(ty - cam.y) > 1500) { cam.x = tx; cam.y = ty; } else { cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; }
  draw(); compass();
}
function size() {
  VW = innerWidth; VH = innerHeight; dpr = Math.min(2, devicePixelRatio || 1); zoom = Math.min(1.5, Math.max(0.82, Math.min(VW, VH) / 470));
  cv.width = VW * dpr; cv.height = VH * dpr; dark.width = Math.ceil(VW / 4); dark.height = Math.ceil(VH / 4);
}

/* ---------- Carte ---------- */
function mapHtml() {
  const y = (v) => (v / W.HEIGHT * 100).toFixed(2), f = World.stagePos(S.campaign.best), dot = (o, c) => `<i class="${c}" style="left:${(o.x / W.WIDTH * 100).toFixed(1)}%;top:${y(o.y)}%"></i>`;
  const zones = W.ZONES.map((z, i) => { const open = World.isOpen(i), n = World.map().nodes.filter((k) => k.zone === i && World.isReady(k)).length; return `<button class="mz ${open ? '' : 'off'}" data-act="zoneInfo" data-i="${i}" ${open ? '' : 'disabled'} style="top:${y(World.zoneTop(i))}%;height:${y(W.ZONE_H)}%;--g:${z.ground}"><b>${z.name}</b><small>${open ? Explore.zoneLine(i) : 'Sous la brume'}</small></button>`; }).join('');
  return `<h1>Carte</h1>${Explore.worldLine()}<div class="wmap">${zones}<div class="mz" style="top:${y(W.HEIGHT - W.CAMP_H)}%;height:${y(W.CAMP_H)}%;--g:#2d3f3a"><b>Le Campement</b></div>${dot(W.CAMP, 'l')}${Explore.mapDots().map((s) => dot(s, s.chest ? 'x c' : 'x')).join('')}${dot(f, 'f')}${dot(S.world, 'me')}</div><button class="btn main full" data-act="goHome">Rentrer au campement</button>${more('map', `<p><span class="key me"></span> toi, <span class="key f"></span> prochain combat, <span class="key l"></span> la Lanterne, <span class="key x"></span> lieu à résoudre, <span class="key x c"></span> coffre à ouvrir</p>`, 'Légende')}`;
}

export function init() {
  cv = $('#world'); g = cv.getContext('2d'); dark = document.createElement('canvas'); dg = dark.getContext('2d');
  World.place(); size(); quickNav();
  setInterval(() => { if (document.hidden) return; if (lastZone >= 0) pips(); $('#map-btn').classList.toggle('ready', Explore.mapPip()); }, 2000);
  cam.x = S.world.x; cam.y = S.world.y;
  trail = Array.from({ length: 24 }, (_, i) => ({ x: S.world.x, y: S.world.y + i * 6, d: 1 }));
  addEventListener('resize', size);
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', drag);
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, up);
  addEventListener('keydown', (e) => {
    if (blocked() || e.target.matches?.('input,textarea,select')) return;
    if (KEY[e.code]) { keys.add(KEY[e.code]); e.preventDefault(); }
    if ((e.code === 'KeyE' || e.key === 'Enter') && near && e.target === document.body) near.run();
  });
  addEventListener('keyup', (e) => keys.delete(KEY[e.code]));
  addEventListener('blur', () => keys.clear());
  on('story', () => prompt());
  let zones = World.openCount();
  on('stage team mons zone exped', () => {
    prompt();
    const n = World.openCount();
    if (n > zones) { const z = W.ZONES[n - 1]; setTimeout(() => banner(z.name, 'La brume recule'), 700); }
    zones = n;
  });
}
action('interact', () => near?.run());
action('map', () => openDialog(mapHtml));
action('goHome', () => { World.home(); trail = []; goal = goalAct = null; closeDialog(); sfx.skill(); });
