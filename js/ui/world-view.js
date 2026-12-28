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
import * as C from './camera.js';
import * as Land from './horizon.js';
import { $, action, icon, resName, more, openDialog, closeDialog, esc } from './dom.js';
import { prepare } from './battle-view.js';
import * as Zones from '../systems/zones.js';
import * as Exp from '../systems/expedition.js';
import { EXTRAS, DETOURS } from '../data/zones-config.js';
import { openExpedition } from './expedition-view.js';
import { talk, look } from './talk-view.js';
import * as Explore from './explore-view.js';
import { toast } from './toasts.js';

let cv, g, dark, dg, VW = 0, VH = 0, dpr = 1;
const { cam } = C;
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
  // Toucher un lieu ou un personnage : on y marche, puis on interagit. Le plus proche de la caméra l'emporte.
  const hit = things().map((t) => [t, C.project(t.x, t.y)]).filter(([t, q]) => q && Math.abs(q.x - e.clientX) < Math.max(26, 66 * q.s) && e.clientY < q.y + 34 * q.s && e.clientY > q.y - Math.max(40, (t.view ? 170 : t.foe ? 150 : 105) * q.s)).sort((a, b) => b[1].s - a[1].s)[0]?.[0];
  const { x, y } = C.ground(e.clientX, e.clientY);
  if (hit && hit.id === near?.id) return hit.run();
  goal = hit ? { x: hit.x, y: hit.y + 30 } : { x, y }; goalAct = hit?.id || null; stuck = 0;
}
const KEY = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };   // positions physiques : ZQSD sur clavier français

/* ---------- Mise à jour ---------- */
function update(dt) {
  const p = S.world;
  let dx = 0, dy = 0;
  if (stick?.on) [dx, dy] = C.heading(stick.dx, stick.dy);
  else if (keys.size) {
    dx = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); dy = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0);
    const d = Math.hypot(dx, dy) || 1; [dx, dy] = C.heading(dx / d, dy / d); goal = goalAct = null;
  } else if (goal) {
    const ex = goal.x - p.x, ey = goal.y - p.y, d = Math.hypot(ex, ey);
    if (d < 8) goal = null; else { dx = ex / d; dy = ey / d; }
  }
  me.moving = Math.hypot(dx, dy) > 0.08;
  if (me.moving) {
    const want = W.SPEED * dt, got = World.move(p, dx * want, dy * want);
    const side = dx * cam.cos + dy * cam.sin;               // gauche ou droite à l'écran
    if (Math.abs(side) > 0.15) me.dir = side > 0 ? 1 : -1;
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
  bits.push({ text: txt, x: n.x, y: n.y, h: 50, t: 1.4 });
  for (let i = 0; i < 9; i++) bits.push({ x: n.x, y: n.y, h: 16, vx: (Math.random() - 0.5) * 150, vh: 40 + Math.random() * 110, t: 0.6 });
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
  el.querySelector('i').style.transform = `rotate(${(Math.atan2(dy, dx) - cam.yaw) * 57.3 + 90}deg)`;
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
    const s = 0.5 + (i * 37 % 100) / 100, x = ((i * 173 + clock * vx * s - (cam.x + cam.yaw * 900) * 0.35) % (VW + 60) + VW + 60) % (VW + 60) - 30, y = ((i * 311 + clock * vy * s - cam.y * 0.12) % (VH + 60) + VH + 60) % (VH + 60) - 30, w = Math.sin(clock * 1.6 + i) * 9;
    g.globalAlpha = (k === 'pluie' ? 0.28 : 0.35 + 0.35 * Math.sin(clock * 2 + i * 1.7)) * s;
    if (g.globalAlpha <= 0.02) continue;
    g.beginPath();
    if (k === 'pluie') { g.moveTo(x, y); g.lineTo(x - 2, y + 15 * s); g.stroke(); } else if (k === 'feuilles') { g.ellipse(x + w * 2, y, 6 * s, 2.6 * s, clock + i, 0, 7); g.fill(); } else { g.arc(x + w, y, (k === 'neige' ? 2.6 : 1.9) * s, 0, 7); g.fill(); }
  }
  g.globalAlpha = 1;
}

/** Forêt au-delà des bords : purement décorative, pour que le monde ne s'arrête jamais net. */
const EDGE = 128;
function border(items) {
  for (let r = Math.floor((cam.y - C.FAR) / EDGE); r <= Math.floor((cam.y + 420) / EDGE); r++) for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
    const h = Math.imul(r * 73856093 ^ (k * 2 + (s > 0 ? 1 : 0)) * 83492791, 1274126177) >>> 0, x = (s < 0 ? -20 : W.WIDTH + 20) + s * (k * 118 + h % 90), y = r * EDGE + (h >> 8) % EDGE;
    if (y > fogNow) items.push([y, () => baked(Art.prop(h % 7 ? 'sapin' : 'arbre', h % 3), x, y, 1.05 + (h >> 4) % 50 / 100), x, 'decor']);
  }
}
function draw() {
  const p = S.world, items = [], floors = [], overs = [], lights = [];
  Land.use(g, dpr); Land.sky(clock); Land.land(); Land.paths(sides());
  if (cam.y > W.HEIGHT - W.CAMP_H - 900) Land.disc(W.CAMP.x, W.CAMP.y + 45, 350, '#5b6a55', 0.5);
  /** À l'écran, avec une marge en unités du monde. */
  const inside = (x, y, m = 130) => { const q = C.project(x, y); return !!q && q.v < C.FAR && Math.abs(q.x - VW / 2) < VW / 2 + m * q.s && q.y > -40 && q.y < VH + 260 * q.s; };

  // Tout ce qui a une hauteur est trié du fond vers l'avant
  for (const q of World.map().props) if (q.y > fogNow && inside(q.x, q.y) && !hides(q)) items.push([q.y, () => baked(Art.prop(q.kind, q.v), q.x, q.y, q.s), q.x, 'decor']);
  border(items);
  for (const n of World.map().nodes) if (inside(n.x, n.y) && World.isReady(n)) { items.push([n.y, () => baked(Art.nodeArt(n.kind), n.x, n.y - (calm.matches ? 0 : Math.abs(Math.sin(clock * 2 + n.x)) * 3), 1.1), n.x]); lights.push([n.x, n.y, 62, 0.75, 16]); }
  Explore.draw({ g, items, floors, overs, lights, inside, clock, calm: calm.matches, baked, mark, project: C.project });
  for (const l of World.landmarks) if (l.y > fogNow - 30 && inside(l.x, l.y, 200)) { items.push([l.y - 8, () => baked(Art.markArt(l.id), l.x, l.y, 1.25), l.x, 'haut']); lights.push([l.x, l.y, 300, 0.95, 110]); }
  const full = chest().full, quests = readyCount();
  for (const t of things()) {
    if (!inside(t.x, t.y, 200)) continue;
    const face = (C.local(t.x, t.y)[0] > 0 ? -1 : 1);
    if (t.view) {
      items.push([t.y, () => { baked(Art.placeArt(t.id), t.x, t.y, 1.12); if ((t.id === 'lanterne' && full) || (t.id === 'tableau' && quests)) mark(t.x, t.y - (t.id === 'lanterne' ? 290 : 134)); }, t.x, 'haut']);
      if (t.id === 'lanterne') lights.push([t.x + 44, t.y, 430 + Math.min(200, S.campaign.best * 3) + Math.sin(clock * 3) * 7, 1, 150]); else lights.push([t.x, t.y, 130, 0.7, 40]);
    } else if (t.gate) {
      items.push([t.y, () => { baked(Art.placeArt('arche'), t.x, t.y, 0.95); if (t.verb === 'Reprendre') mark(t.x, t.y - 156); }, t.x, 'haut']); lights.push([t.x, t.y, 150, 0.75, 40]);
    } else if (t.lamp) {
      items.push([t.y, () => { baked(Art.placeArt('lanterne'), t.x, t.y, 0.66); if (t.ready) mark(t.x, t.y - 180); if (!t.lit) { g.globalAlpha = 0.55; g.fillStyle = '#10161c'; g.fillRect(t.x + 18, t.y - 126, 22, 34); g.globalAlpha = 1; } }, t.x]);
      lights.push(t.lit ? [t.x + 29, t.y, 360, 1, 100] : [t.x, t.y, 80, 0.5, 40]);
    } else if (t.npc) {
      items.push([t.y, () => { sprite(Art.actor(Art.npcLook(t.npc)), t.x, t.y, 90, face, calm.matches ? 0 : Math.abs(Math.sin(clock * 1.5 + t.x)) * 2); if (t.sign) mark(t.x, t.y - 98, t.sign === 'rendre' ? '#9ff0b4' : '#ffd257'); }, t.x]);
      lights.push([t.x, t.y, 125, 0.8, 34]);
    } else if (t.spot) {
      items.push([t.y, () => { const k = 0.5 + Math.sin(clock * 3 + t.x) * 0.25; g.globalAlpha = k; g.strokeStyle = '#ffe7ac'; g.lineWidth = 3; g.beginPath(); g.ellipse(t.x, t.y, 25, 14, 0, 0, 7); g.stroke(); g.globalAlpha = 1; mark(t.x, t.y - 26, '#ffe7ac'); }, t.x]);
      lights.push([t.x, t.y, 105, 0.85, 10]);
    } else if (t.mon) items.push([t.y, () => sprite(Art.actor(t.mon.sp, t.mon.shiny), t.x, t.y, 82, t.x < W.CAMP.x ? 1 : -1, calm.matches ? 0 : Math.abs(Math.sin(clock * 1.7 + t.x)) * 2), t.x]);
    else if (t.foe) {
      const us = t.foe.units, lead = us.find((u) => u.boss) || us[0], rest = us.filter((u) => u !== lead).slice(0, 2);
      rest.forEach((u, i) => { const x = t.x + (i ? 62 : -62), y = t.y - 22; items.push([y, () => sprite(Art.actor(u.sp), x, y, 82, 1, Math.abs(Math.sin(clock * 2 + i * 2)) * 3), x]); });
      items.push([t.y, () => { sprite(Art.actor(lead.sp), t.x, t.y, lead.boss ? 176 : 96, 1, Math.abs(Math.sin(clock * 2 + 1)) * 3); mark(t.x, t.y - (lead.boss ? 180 : 102), '#ff9a85'); }, t.x]);
      lights.push([t.x, t.y, 170, 0.8, 40]);
    }
  }
  // Les compagnons marchent en éventail : ils ne cachent jamais le héros.
  teamStats().members.slice(0, 3).forEach((m, i) => { const t = trail[5 + i * 3], o = [-54, 54, -104][i]; if (!t) return; const x = t.x + o * cam.cos, y = t.y + o * cam.sin; items.push([y - 0.5, () => sprite(Art.actor(m.sp, m.shiny), x, y, 82, t.d, hop(me.step + i * 0.4, me.moving)), x]); });
  items.push([p.y, () => { sprite(Art.actor(Art.heroLook(S.hero.cls)), p.x, p.y, 96, me.dir, hop(me.step, me.moving)); if (Explore.carried()) baked(Art.siteArt('i_' + Explore.carried()), p.x, p.y - 86); }, p.x]);
  lights.push([p.x, p.y, 220, 0.95, 30]);

  // À plat sur le sol
  if (goal) floors.push([() => { g.globalAlpha = 0.7; g.strokeStyle = '#ffe7ac'; g.lineWidth = 3; g.beginPath(); g.arc(goal.x, goal.y, 17 + Math.sin(clock * 7) * 3, 0, 7); g.stroke(); g.globalAlpha = 1; }, goal.x, goal.y]);
  for (const [fn, x, y] of floors) { const q = C.project(x, y); if (q) { C.lay(g, dpr, x, y, q); fn(); } }
  Land.haze();
  // Debout, du plus loin au plus proche, avec un voile de brume tous les quelques pas
  const mine = C.depth(p.x, p.y), nx = W.ZONES[World.openCount()], quiet = !$('#banner').classList.contains('show');
  const line = (y, fn, x, kind) => { const q = C.project(x, y); return q && q.v < C.FAR && Math.abs(q.x - VW / 2) < VW / 2 + 260 * q.s ? { v: q.v, q, y, x, fn, kind } : null; };
  const row = items.map(([y, fn, x, kind]) => line(y, fn, x, kind)).filter(Boolean);
  for (const [v, a] of [[1500, 0.5], [1050, 0.34], [680, 0.2]]) row.push({ v, veil: a });
  const fv = C.depth(World.pathX(fogNow), fogNow);
  if (fv < C.FAR && fv > -500) row.push({ v: fv, fog: true });
  row.sort((a, b) => b.v - a.v);
  for (const o of row) {
    if (o.veil) { Land.veil(o.v, o.veil); continue; }
    if (o.fog) { Land.wall(fogNow, clock, nx && quiet ? [nx.name, S.campaign.best >= nx.from || EXTRAS[W.ZONES[World.openCount() - 1].id]?.lamp ? 'Rallume la lanterne' : `Palier ${nx.from}`] : null); continue; }
    C.stand(g, dpr, o.x, o.y, o.q);
    if (o.kind) {
      // Un arbre ou un bâtiment entre la caméra et le héros devient transparent ; au loin, il se fond dans la brume.
      const near = o.v < mine - 14 && o.v > mine - 330 && Math.abs(o.q.x - VW / 2) < (o.kind === 'haut' ? 165 : 105) * o.q.s, a = near ? 0.26 : o.kind === 'haut' ? 1 : Math.min(1, (C.FAR - o.v) / 500) * Math.min(1, (o.q.s / cam.zoom < 1.9 ? 1 : 2.9 - o.q.s / cam.zoom));
      if (a <= 0.03) continue;
      g.globalAlpha = a; o.fn(); g.globalAlpha = 1;
    } else o.fn();
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const fn of overs) fn();

  // Nuit percée par les lumières (calculée au quart de la taille) ; le ciel garde sa propre lueur
  const q = 0.25;
  dg.setTransform(1, 0, 0, 1, 0, 0); dg.globalCompositeOperation = 'source-over'; dg.clearRect(0, 0, dark.width, dark.height); dg.fillStyle = `rgba(${nightOf()})`; dg.fillRect(0, 0, dark.width, dark.height);
  dg.globalCompositeOperation = 'destination-out';
  if (cam.horizon > -60) { const e = (cam.horizon + VH * 0.16) * q, sk = dg.createLinearGradient(0, 0, 0, e); sk.addColorStop(0, 'rgba(0,0,0,.92)'); sk.addColorStop(0.6, 'rgba(0,0,0,.8)'); sk.addColorStop(1, 'rgba(0,0,0,0)'); dg.fillStyle = sk; dg.fillRect(0, 0, dark.width, e); }
  for (const [x, y, r, a, h = 0] of lights) {
    const o = C.project(x, y, h); if (!o) continue;
    const sr = r * o.s * q, sx = o.x * q, sy = o.y * q, gr = dg.createRadialGradient(sx, sy, 0, sx, sy, sr);
    gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.5, `rgba(0,0,0,${a * 0.6})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); dg.fillStyle = gr; dg.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
  }
  g.drawImage(dark, 0, 0, VW, VH);
  // Halo chaud de la Lanterne
  const L = C.project(W.CAMP.x + 44, W.CAMP.y, 190);
  if (L && L.v < 1500) { const r = 240 * L.s, gr = g.createRadialGradient(L.x, L.y, 0, L.x, L.y, r); gr.addColorStop(0, 'rgba(255,214,130,.42)'); gr.addColorStop(1, 'rgba(255,190,90,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(L.x - r, L.y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; }
  air();
  // Butin ramassé, par-dessus la nuit
  g.textAlign = 'center';
  const at = S.hero.name && C.project(p.x, p.y);
  if (at) { const y = at.y + 21; g.font = "600 13.5px 'Plus Jakarta Sans', sans-serif"; g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = '#0d1a20'; g.strokeText(S.hero.name, at.x, y); g.fillStyle = '#f3efe0'; g.fillText(S.hero.name, at.x, y); }
  for (const b of bits) {
    const o = C.project(b.x, b.y, b.h); if (!o) continue;
    g.globalAlpha = Math.min(1, b.t * 2);
    if (b.text) { g.font = "400 18px 'Share Tech Mono', monospace"; g.lineWidth = 4; g.strokeStyle = '#0d1a20'; g.strokeText(b.text, o.x, o.y); g.fillStyle = '#ffe7ac'; g.fillText(b.text, o.x, o.y); } else { g.fillStyle = '#ffe09a'; g.beginPath(); g.arc(o.x, o.y, 3, 0, 7); g.fill(); }
  }
  g.globalAlpha = 1;
  // Joystick : un simple rond, au repos en bas à gauche, sous le doigt pendant le déplacement
  const jx = stick?.on ? stick.x : REST(), jy = stick?.on ? stick.y : VH - 128;
  if (!blocked()) { g.globalAlpha = stick?.on ? 0.3 : 0.16; g.fillStyle = '#f3e7c6'; g.beginPath(); g.arc(jx, jy, 52, 0, 7); g.fill(); g.globalAlpha = stick?.on ? 0.85 : 0.4; g.beginPath(); g.arc(jx + (stick?.dx || 0) * 52, jy + (stick?.dy || 0) * 52, 23, 0, 7); g.fill(); g.globalAlpha = 1; }
}
function mark(x, y, color = '#ffd257') { const b = Math.sin(clock * 4) * 4; g.fillStyle = color; g.strokeStyle = '#1a1420'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y + b + 14); g.lineTo(x - 9, y + b); g.lineTo(x, y + b - 9); g.lineTo(x + 9, y + b); g.closePath(); g.stroke(); g.fill(); }

let prev = 0, slow = 0;
/** Téléphone qui peine : on baisse la finesse de l'image par paliers, jamais la fluidité. */
function ease(ms) {
  slow = slow * 0.97 + (ms > 27 ? 1 : 0) * 0.03;
  if (slow > 0.75 && dpr > 1) { dpr = Math.max(1, dpr - 0.35); slow = 0; size(true); }
}
export function frame(now) {
  const ms = now - prev, dt = Math.min(0.05, ms / 1000); prev = now;
  if (!cv || document.querySelector('#battle[open]')) return;
  clock += dt;
  if (!blocked()) update(dt); else { stick = null; me.moving = false; }
  bits = bits.filter((b) => (b.t -= dt) > 0);
  for (const b of bits) { b.h += (b.vh ?? 26) * dt; if (b.vx) { b.x += b.vx * dt; b.vh -= 260 * dt; } }
  const f = World.fogY(); fogNow = fogNow == null || calm.matches ? f : fogNow + (f - fogNow) * Math.min(1, dt * 0.9);
  // La caméra suit le héros et regarde le long du sentier : le monde tourne doucement avec le chemin.
  const k = Math.min(1, dt * 6), far = Math.hypot(S.world.x - cam.x, S.world.y - cam.y) > 1200;
  cam.x += (S.world.x - cam.x) * (far ? 1 : k); cam.y += (S.world.y - cam.y) * (far ? 1 : k);
  const ahead = World.pathX(cam.y - 520) - World.pathX(cam.y + 120), want = calm.matches || S.world.y > W.HEIGHT - W.CAMP_H + 120 ? 0 : Math.max(-0.42, Math.min(0.42, Math.atan2(ahead, 640) * 0.8 - (S.world.x - World.pathX(S.world.y)) / 2600));
  C.turn(far ? want : cam.yaw + (want - cam.yaw) * Math.min(1, dt * 1.1));
  draw(); compass(); if (ms < 200) ease(ms);
}
function size(keep) {
  VW = innerWidth; VH = innerHeight; if (keep !== true) dpr = Math.min(2, devicePixelRatio || 1); C.lens(VW, VH);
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
  addEventListener('resize', () => size());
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
