// Le monde à l'écran : caméra, commandes tactiles et clavier, brume, lumière, interactions. Seul le héros s'y promène : l'équipe reste dans ses menus et ses combats.
import { S, markDirty } from '../core/state.js';
import { on } from '../core/events.js';
import { fault, faults } from '../core/loop.js';
import { sfx } from '../core/audio.js';
import { fmt } from '../core/formulas.js';
import { TYPES } from '../data/types.js';
import * as W from '../data/world-config.js';
import * as World from '../systems/world.js';
import * as Story from '../systems/story.js';
import { NPCS } from '../data/story-config.js';
import * as K from '../systems/combat.js';
import { teamStats } from '../systems/progression.js';
import { readyCount } from '../systems/quests.js';
import { chest } from '../systems/idle.js';
import { haptic } from '../platform/platform.js';
import * as Art from './world-art.js';
import * as C from './camera.js';
import * as Land from './horizon.js';
import * as Duel from './duel.js';
import * as Alive from './alive.js';
import * as Villagers from './villagers.js';
import { GLOW } from './flora.js';
import { $, action, fullHeight, icon, more, resName, openDialog, closeDialog, esc } from './dom.js';
import { prepare } from './battle-view.js';
import { artUrl, backdrop, drawing } from './stage-art.js';
import * as Zones from '../systems/zones.js';
import * as Exp from '../systems/expedition.js';
import { EXTRAS } from '../data/zones-config.js';
import { openExpedition } from './expedition-view.js';
import { talk, look, speech } from './talk-view.js';
import * as Explore from './explore-view.js';
import { toast } from './toasts.js';
import { FOLK, HERO, foeLook } from './folk.js';

let cv, g, dark, dg, VW = 0, VH = 0, dpr = 1;
const { cam } = C;
const me = { dir: 1, step: 0, moving: false };
let goal = null, goalAct = null, stick = null, stuck = 0, near = null, clock = 0;
let walking = false, steps = [], bits = [], lastZone = null, saveT = 0;
const fogs = W.ZONES.map(() => null);                    // épaisseur de la brume sur chaque zone, qui se dissipe à l'ouverture
const keys = new Set();
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const blocked = () => document.body.classList.contains('panel') || !!document.querySelector('dialog[open]') || !!speech();

/* ---------- Ce avec quoi on peut interagir ---------- */
function things() {
  const list = W.PLACES.map((p) => ({ ...p, sx: p.x + (p.spot?.[0] || 0), sy: p.y + (p.spot?.[1] || 0), verb: p.name, tag: p.name, reach: W.REACH + p.r * 0.4, run: () => { location.hash = p.view; } }));
  const s = S.campaign.best, at = World.stagePos(s), enc = K.encounter('campaign', s);
  if (World.isOpen(World.zoneAt(at.x, at.y))) list.push({
    id: 'foe', x: at.x, y: at.y, reach: 125, foe: enc, name: enc.title || (enc.boss) ? enc.title || `Gardien du palier ${s}` : `Palier ${s}`,
    tag: enc.title || (enc.boss ? 'Gardien' : `Palier ${s}`), hot: true, verb: S.team.some(Boolean) ? 'Combattre' : 'Équipe vide', sub: `${fmt(teamStats().power)} contre ${fmt(enc.power)}`,
    run: () => { if (!prepare()) { toast('Va d\'abord au Cercle d\'appel pour former une équipe.'); } },
  });
  const q = Story.current(), st = Story.stateOf(q);
  for (const [id, c] of Object.entries(NPCS)) if (World.isOpen(c.zone)) list.push({ id: 'pnj-' + id, npc: id, tag: c.name, ...Story.npcPos(id), reach: 84, name: c.name, sub: c.job, verb: 'Parler', sign: q?.npc === id && st !== 'cours' ? st : null, run: () => talk(id) });
  for (const k of Story.spots(q)) list.push({ ...k, spot: true, reach: 74, name: 'Quelque chose ici', verb: 'Regarder', run: () => look(k.i) });
  const gd = Story.guardian();
  if (gd) { const e = K.encounter('gardien', gd.chapter.id); list.push({ id: 'gardien', tag: gd.chapter.boss, hot: true, x: gd.x, y: gd.y, reach: 150, foe: e, name: gd.chapter.boss, verb: 'Affronter', sub: `${fmt(teamStats().power)} contre ${fmt(e.power)}`, run: () => { if (!prepare('gardien', gd.chapter.id)) toast(K.blocker('gardien', gd.chapter.id) || 'Un combat est déjà en cours.'); } }); }
  // Détours, expéditions et lanternes de zone
  for (const d of Zones.openDetours()) {
    const o = Zones.detourPos(d), e = K.encounter('detour', 0, d.id);
    if (d.hidden && Math.hypot(o.x - S.world.x, o.y - S.world.y) > 290) continue;
    list.push({ id: 'det-' + d.id, tag: d.name, hot: true, x: o.x, y: o.y, reach: 125, foe: e, name: d.name, verb: 'Combattre', sub: `${fmt(teamStats().power)} contre ${fmt(e.power)}`, run: () => { if (!prepare('detour', 0, d.id)) toast('Il te faut une équipe.'); } });
  }
  for (const z of Zones.openExtras()) {
    const c = EXTRAS[z].expedition, mine = Exp.run()?.zone === z, lit = Zones.isLit(z), n = Zones.pieces(z).filter((k) => k.got).length;
    list.push({ id: 'exp-' + z, gate: true, tag: 'Expédition', ...Zones.expedPos(z), reach: 115, name: c.name, sub: mine ? `Étape ${Exp.run().step + 1} en cours` : Exp.best(z) ? `Profondeur ${Exp.best(z)} atteinte` : 'Expédition', verb: mine ? 'Reprendre' : 'Entrer', run: () => openExpedition(z) });
    list.push({ id: 'lamp-' + z, lamp: true, tag: 'Lanterne', lit, ready: !lit && n === 3, ...Zones.lampPos(z), reach: 105, name: 'Lanterne de zone', sub: lit ? 'Elle tient la brume à distance' : `${n} pièces sur 3`, verb: !lit && n === 3 ? 'Rallumer' : 'Regarder', run: () => lamp(z) });
  }
  list.push(...Explore.things());
  return list;
}

action('lampLight', ({ z }) => { if (Zones.light(z)) { closeDialog(); sfx.reveal(3); haptic('heavy'); } });
function lamp(z) {
  const lit = Zones.isLit(z), list = Zones.pieces(z), ready = !lit && list.every((k) => k.got);
  openDialog(() => `<div class="scene lampe ${lit ? 'lit' : ''}"><div class="plate"><h1>${lit ? 'Lanterne allumée' : 'Lanterne éteinte'}</h1></div><span class="flame"></span>
    <div class="sockets">${lit ? '' : list.map((k) => `<div class="socket ${k.got ? 'got' : ''}" role="img" aria-label="${k.name} : ${k.got ? 'trouvé' : 'à chercher, ' + k.from}"><i>${drawing(k.k)}</i><small>${k.got ? '✓' : k.from}</small></div>`).join('')}</div>
    ${ready ? `<button class="btn main big" data-act="lampLight" data-z="${z}">Rallumer</button>` : ''}</div>`, backdrop('lanterne'));
}

/* ---------- Commandes ---------- */
function down(e) {
  if (speech()) return action.run('talkNext', {});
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
  if (!hit) {
    const q = Alive.pick(e.clientX, e.clientY, (k) => Art.prop(k.kind, k.v));
    if (q) { const near = Math.hypot(q.x - S.world.x, q.y - S.world.y) < 330; if (near && Alive.isWonder(q)) return Alive.wonder(q, banner); if (near) { Alive.shake(q); if (W.PROP_R[q.kind]) return; } }
  }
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
  if (Alive.leaping() || (Math.hypot(dx, dy) > 0.08 && Alive.tryLeap(p, dx, dy))) {
    const side = Alive.leapOn(p, dt); if (Math.abs(side) > 2) me.dir = side > 0 ? 1 : -1;
    if (!Alive.leaping()) { World.discover(); markDirty(); } Alive.tick(dt, p, false, banner); if (near) { near = null; prompt(); } me.moving = false; return;
  }
  me.moving = Math.hypot(dx, dy) > 0.08; if (me.moving !== walking) document.body.classList.toggle('walking', walking = me.moving);
  if (me.moving) {
    const want = W.SPEED * dt, got = World.move(p, dx * want, dy * want);
    const side = dx * cam.cos + dy * cam.sin;               // gauche ou droite à l'écran
    if (Math.abs(side) > 0.15) me.dir = side > 0 ? 1 : -1;
    const was = me.step; me.step += got / 26;
    if (Math.floor(me.step) > Math.floor(was) && World.water(p.x, p.y) > -20) sfx.wood();
    else if (Math.floor(me.step) > Math.floor(was) && !calm.matches) steps.push({ x: p.x + Math.random() * 14 - 7, y: p.y + 2, t: 0.5 });
    if (got > want * 0.2) stuck = 0;
    else if (goal && (stuck += dt) > 0.5) goal = null;
    if ((saveT += dt) > 2) { saveT = 0; markDirty(); }
    World.discover();
  }
  for (const l of World.landmarks) if (!World.found(l.id) && Math.hypot(l.x - p.x, l.y - p.y) < 210 && World.meet(l)) { banner(l.name, 'Point de voyage'); sfx.reveal(2); haptic(); }
  for (const n of World.map().nodes) {
    if (Math.abs(n.y - p.y) > W.PICK || Math.hypot(n.x - p.x, n.y - p.y) > W.PICK || !World.isReady(n)) continue;
    const r = World.pickNode(n);
    if (r) reward(n, r);
  }
  Alive.tick(dt, p, me.moving, banner);
  Explore.tick(p, dt, { x: dx, y: dy });
  const prev = near?.id;
  near = things().map((t) => [t, Math.hypot((t.sx ?? t.x) - p.x, (t.sy ?? t.y) - p.y)]).filter(([t, d]) => d < t.reach).sort((a, b) => a[1] - b[1])[0]?.[0] || null;
  if (near?.id !== prev || near?.verb !== shownVerb) prompt();
  if (near && goalAct === near.id) { goal = goalAct = null; near.run(); }
  const z = World.zoneAt(p.x, p.y);
  if (z !== lastZone) { lastZone = z; pips(); banner(z < 0 ? 'Le Campement' : W.ZONES[z].name); }
}
function reward(n, r) {
  sfx.ok(); haptic();
  const [[k, v]] = Object.entries(r), txt = k === 'essence' ? Object.entries(v).map(([t, x]) => `+${x} essence ${TYPES[t].label}`)[0] : `+${fmt(v)} ${resName[k]}`;
  bits.push({ text: txt, x: n.x, y: n.y, h: 50, t: 1.4 });
  for (let i = 0; i < 9; i++) bits.push({ x: n.x, y: n.y, h: 16, vx: (Math.random() - 0.5) * 150, vh: 40 + Math.random() * 110, t: 0.6 });
}

/* ---------- Affichage tête haute ---------- */
/** Petits objets peints, posés dans le nuage : ni pastille ni pictogramme (décision de Romain). Trait fin et coloré, lumière en haut à gauche. */
const paint = (id, a, b, c = b) => `<linearGradient id="${id}" x1=".2" y1="0" x2=".7" y2="1"><stop stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
const DO = {
  // Une plume qui parle
  talk: `<defs>${paint('dt1', '#cfd6ff', '#8a92e6', '#5e5bbd')}${paint('dt2', '#ffe9b0', '#e2a94f')}</defs><path d="M42 5C27 4 14 14 12 31c9 2 17-1 21-6-2 .3-4 .2-5-.2 5-1 9-4 11-8-2 .5-4 .4-5 0 4-3 7-7 8-11.800Z" fill="url(#dt1)" stroke="#4b4899" stroke-width="1.300"/><path d="M36 11C26 15 17 23 11 36" fill="none" stroke="#eef0ff" stroke-width="1.500"/><path d="M12.500 32 7 43l3.500-1.500L15 33Z" fill="url(#dt2)" stroke="#8a5a22" stroke-width="1"/><path d="M15 43c5-2.500 8 1.500 13-.5s7 .5 11-1.500" fill="none" stroke="#6a66bf" stroke-width="1.800"/>`,
  // Deux lames croisées
  fight: `<defs>${paint('df1', '#ffffff', '#bcc8e6', '#8391bd')}${paint('df2', '#ffe6a3', '#d99a3a', '#a5661f')}</defs>${[1, -1].map((m) => `<g transform="translate(24 0) scale(${m} 1) translate(-24 0)"><path d="M41 4c-1 5-3 8-6 11L17 33l-3-3L32 11c3-3 5-5.500 9-7Z" fill="url(#df1)" stroke="#5a6596" stroke-width="1.200"/><path d="M38 7 16 31" stroke="#fff" stroke-width="1" fill="none"/><path d="M10 27c4 1 8 5 10 10l-3 1c-2-4-5-6.500-8-8Z" fill="url(#df2)" stroke="#87521c" stroke-width="1"/><path d="m12.500 33 3 3-6 7c-2 1-5-1.500-4-4Z" fill="#8a4a5c" stroke="#5c2c40" stroke-width="1"/></g>`).join('')}`,
  // Un passage éclairé
  door: `<defs>${paint('dd1', '#d9dcf2', '#9aa0c9', '#6d719f')}<radialGradient id="dd2" cy=".75"><stop stop-color="#fffbe0"/><stop offset=".55" stop-color="#ffd479"/><stop offset="1" stop-color="#e08f4a"/></radialGradient></defs><path d="M7 43V22C7 11 14 4 24 4s17 7 17 18v21h-8V23c0-6-3.500-10-9-10s-9 4-9 10v20Z" fill="url(#dd1)" stroke="#565a8c" stroke-width="1.200"/><path d="M15 43V23c0-6 3.500-10 9-10s9 4 9 10v20Z" fill="url(#dd2)"/><path d="M21.500 4.300 23 13M10 13l7 4M38 13l-7 4M7 27h8M33 27h8" stroke="#5f648f" stroke-width="1" fill="none"/><path d="M7 40c3-4 5-1 7-4M41 38c-3-2-4 0-6-3" stroke="#5f9a78" stroke-width="2.600" fill="none"/>`,
  // Une loupe de laiton
  eye: `<defs>${paint('de1', '#ffe6a3', '#d99a3a', '#a5661f')}<radialGradient id="de2" cx=".35" cy=".3"><stop stop-color="#fff"/><stop offset=".6" stop-color="#bfe6f5"/><stop offset="1" stop-color="#7fb2dc"/></radialGradient></defs><path d="m29 28 13 12c1.500 3-1.500 5.500-4 4L26 31Z" fill="#8a4a5c" stroke="#5c2c40" stroke-width="1"/><circle cx="19" cy="19" r="14.500" fill="url(#de1)" stroke="#87521c" stroke-width="1.200"/><circle cx="19" cy="19" r="10.800" fill="url(#de2)" stroke="#87521c" stroke-width=".8"/><path d="M12 18c.5-4 3-6 6-6.500" stroke="#fff" stroke-width="2.200" fill="none"/>`,
  // Un gant de voyageur
  hand: `<defs>${paint('dh1', '#e6b98a', '#b97a4d', '#8a5236')}${paint('dh2', '#8a92e6', '#5e5bbd')}</defs><path d="M15 33C11 28 7 25 6 21c1-3 4-2.500 6-.5l3 3L13.500 9c.3-3 4-3 4.700 0l1.600 9 .4-12c.4-3 4.400-3 4.800 0l.8 12 2.200-10c.8-2.800 4.300-2.300 4.300.6L31 20l3.500-6.500c1.500-2.300 4.500-.8 3.800 1.800C36.500 22 36 28 32 34Z" fill="url(#dh1)" stroke="#6b3b26" stroke-width="1.200"/><path d="M13.500 32c6 3 13 3.500 19.500 1.500l1 8c-7 2.500-14.500 2-21-.5Z" fill="url(#dh2)" stroke="#4b4899" stroke-width="1.200"/><path d="M14 36c6 2.300 13 2.700 19.500 1" stroke="#ffe0a0" stroke-width="1.400" fill="none"/>`,
};
/** La bulle reste collée à ce qu'elle désigne : à droite s'il y a la place, sinon à gauche. */
function placeBubble() {
  const el = $('#prompt'); if (!near || el.hidden) return;
  const o = C.project(near.sx ?? near.x, near.sy ?? near.y, near.view || near.gate ? 74 : near.foe ? 80 : near.npc ? 72 : 46); if (!o) return;
  const w = el.offsetWidth, h = el.offsetHeight, gap = (near.view || near.gate ? 52 : near.foe ? 58 : 34) * o.s, left = o.x + gap + w > VW - 8 && o.x - gap - w > 4, x = Math.max(6, Math.min(VW - w - 6, left ? o.x - gap - w : o.x + gap)), y = Math.max(70, Math.min(VH - h - 20, o.y - h * 0.62));
  el.classList.toggle('left', left); el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
}
/** Ce qui est à portée de main, pour le guide. */
export const nearId = () => near?.id || null;
let shownVerb = null;
function prompt() {
  shownVerb = near?.verb;
  const el = $('#prompt');
  el.hidden = !near;
  if (!near) return;
  const icon = near.npc ? 'talk' : near.foe ? 'fight' : near.view || near.gate ? 'door' : near.spot ? 'eye' : 'hand', name = near.tag ? '' : near.name;
  el.className = near.quiet ? 'still' : ''; el.innerHTML = `${near.quiet ? '' : `<svg viewBox="0 0 48 48" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${DO[icon]}</svg>`}<span>${name ? `<small>${esc(name)}</small>` : ''}${near.quiet ? '' : `<b>${esc(near.id === 'lanterne' ? 'Ouvrir' : near.view ? 'Entrer' : near.verb)}</b>`}${near.sub && !near.npc ? `<small>${esc(near.sub)}</small>` : ''}</span>`;
  placeBubble();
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
/** Toutes les activités du hameau, plus la forge des runes : on y accède d'où qu'on soit, sans bouger. */
function quickNav() {
  const seen = new Set(), l = [...W.PLACES.map((p) => [p.view, p.name])].filter(([v]) => !seen.has(v) && seen.add(v));
  $('#quick-nav').innerHTML = l.map(([v, name]) => `<button class="named" data-act="go" data-to="${v}" data-view="${v}"><span class="round">${icon[v] || HOME}</span><small>${esc(name)}</small><span class="pip" hidden></span></button>`).join('');
}
/** Pastille sur les quêtes prêtes. */
function pips() {
  $('#quick-nav [data-to="quetes"] .pip').hidden = $('#fold .pip').hidden = !readyCount();
}

/* ---------- Rendu ---------- */
const hop = (step, moving) => (moving ? Math.abs(Math.sin(step * 3.14)) * 7 : 0);
/** Personnage du monde : il respire, et balance le bras en marchant. */
function sprite(a, x, y, size, dir = 1, lift = 0, walk = null, jump = null) {
  const b = calm.matches ? 0 : Math.sin(clock * 2.4 + x * 0.7), s = walk == null || calm.matches ? 0 : Math.sin(walk * 3.14);
  Art.drawActor(g, a, x, y, size, { dir, lift, sx: 1 - b * 0.012, sy: (1 + b * 0.02 - Math.abs(s) * 0.03) * (jump?.sy ?? 1), rot: s * 0.05 + (s ? 0.04 : 0), arm: jump?.arm || (s ? s * 0.32 : b * 0.05) });
}
/** Feuillages et herbes penchent avec le vent, pied fixe. */
const SWAY = { chene: 0.016, bouleau: 0.024, sapin: 0.014, arbre: 0.018, buisson: 0.03, fougere: 0.05, herbe: 0.09, fleurs: 0.07, cerisier: 0.018, saule: 0.034, arbrelune: 0.018, erable: 0.018, tordu: 0.01, geant: 0.005, hetre: 0.014, pommier: 0.016, peuplier: 0.022, pin: 0.012, bruyere: 0.05, hortensia: 0.028, rosier: 0.03, baies: 0.03, clochette: 0.06, lys: 0.06, tournelune: 0.05, spores: 0.02, roseau: 0.08, champigeant: 0.004, champignon: 0.004 };
function windy(q) {
  const k = calm.matches ? 0 : SWAY[q.kind], a = Art.prop(q.kind, q.v);
  if (!k) return baked(a, q.x, q.y, q.s);
  const { lean: push, sq } = Alive.sway(q), lean = push + (Math.sin(clock * 1.3 + q.x * 0.006 + q.y * 0.004) + 0.45 * Math.sin(clock * 3.1 + q.x * 0.05)) * k;
  g.save(); g.transform(1, 0, -lean, 1, lean * q.y, 0); if (sq) { g.translate(q.x, q.y); g.scale(1 + sq, 1 - sq); g.translate(-q.x, -q.y); } baked(a, q.x, q.y, q.s); g.restore();
}
function baked(a, x, y, s = 1) { g.drawImage(a.img, x - a.w * s / 2, y - (a.h - 8) * s, a.w * s, a.h * s); }

let lampC = null;
/** Halo qui perce la nuit, dessiné une fois. */
function lamplight() { if (lampC) return lampC; lampC = document.createElement('canvas'); lampC.width = lampC.height = 128; const t = lampC.getContext('2d'), gr = t.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, '#000'); gr.addColorStop(0.5, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); t.fillStyle = gr; t.fillRect(0, 0, 128, 128); return lampC; }
/** Rais de lumière entre les arbres : ils glissent doucement quand on avance. */
function rays() {
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) { const span = VW + 420, x = (((i * 0.29 * span - cam.x * 0.5) % span) + span) % span - 260, w = 60 + (i * 53) % 70, a = 0.055 + 0.035 * Math.sin(clock * 0.5 + i * 2), gr = g.createLinearGradient(0, 0, 0, VH * 0.85); gr.addColorStop(0, `rgba(255,236,190,${a.toFixed(3)})`); gr.addColorStop(1, 'rgba(255,236,190,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(x + 210, 0); g.lineTo(x + 210 + w, 0); g.lineTo(x + w * 1.5, VH * 0.85); g.lineTo(x, VH * 0.85); g.fill(); }
  g.globalCompositeOperation = 'source-over';
}
/** Teinte de la nuit : celle de la zone, fondue d'une zone à l'autre. */
let night = null;
function nightOf() {
  const want = lastZone < 0 ? [14, 22, 52, 0.3] : W.ZONES[lastZone]?.night || [14, 22, 52, 0.3];
  // Même décor, donc même teinte de ciel partout : seule la nuit s'épaissit vers le world boss.
  night = night ? night.map((v, i) => v + (want[i] - v) * 0.03) : [...want];
  return `${night[0] | 0},${night[1] | 0},${night[2] | 0},${night[3].toFixed(3)}`;
}
/** Ce qui flotte dans l'air de la zone. Calculé depuis l'horloge : rien à stocker. */
const AIR = { petales: ['#ffc9dc', 24, 26, 30], lueurs: ['#b9e4ff', 26, 8, -13], aube: ['#ffc4d6', 26, 12, -9], lucioles: ['#e6ffb0', 16, 6, -5], feuilles: ['#ffb45c', 20, -26, 34], pluie: ['#bfe9ff', 60, -60, 620], poussiere: ['#e6dcff', 22, 24, -4], braises: ['#ff9a4c', 34, 14, -62], neige: ['#ffffff', 54, -22, 62] };
function air() {
  const z = lastZone, k = z == null || z < 0 ? 'lucioles' : W.GROVES[World.groveAt(cam.x, cam.y)].air, [color, n, vx, vy] = AIR[k];
  if (calm.matches) return;
  g.fillStyle = g.strokeStyle = color; g.lineWidth = 1.4;
  for (let i = 0; i < n; i++) {
    const s = 0.5 + (i * 37 % 100) / 100, x = ((i * 173 + clock * vx * s - (cam.x + cam.yaw * 900) * 0.35) % (VW + 60) + VW + 60) % (VW + 60) - 30, y = ((i * 311 + clock * vy * s - cam.y * 0.12) % (VH + 60) + VH + 60) % (VH + 60) - 30, w = Math.sin(clock * 1.6 + i) * 9;
    g.globalAlpha = (k === 'pluie' ? 0.28 : 0.35 + 0.35 * Math.sin(clock * 2 + i * 1.7)) * s;
    if (g.globalAlpha <= 0.02) continue;
    g.beginPath();
    if (k === 'pluie') { g.moveTo(x, y); g.lineTo(x - 2, y + 15 * s); g.stroke(); } else if (k === 'feuilles' || k === 'petales') { g.ellipse(x + w * 2, y, 6 * s, 2.6 * s, clock + i, 0, 7); g.fill(); } else { g.arc(x + w, y, (k === 'neige' ? 2.6 : 1.9) * s, 0, 7); g.fill(); }
  }
  g.globalAlpha = 1;
}

/* ---------- Rendu 3D : le décor et les gens. L'interface reste dessinée ici, par-dessus ---------- */
let three = null, was = null;
/** Se charge pendant l'écran titre. En cas d'échec, l'ancien rendu 2D continue. */
const waking = Promise.withResolvers ? Promise.withResolvers() : (() => { let r; const promise = new Promise((k) => { r = k; }); return { promise, resolve: r }; })();
export const ready = () => waking.promise;
export const health = () => three?.health();
/** Prévient une fois si le navigateur dessine sans la carte graphique : c'est la cause des jeux saccadés sur un bon ordinateur. */
export function checkGpu() { const h = three?.health(); if (!h?.software || document.querySelector('dialog[open]')) { if (h?.software) setTimeout(checkGpu, 8000); return; } openDialog(() => `<h1>Carte graphique éteinte</h1><p>Ton navigateur calcule l'image sans elle : le jeu sera lent et flou.</p><p><b>Chrome et Edge.</b> Réglages, Système, active « Accélération graphique », puis relance le navigateur.</p><p><b>Firefox.</b> Paramètres, Général, Performances, active l'accélération matérielle.</p><button class="btn main full" data-act="close">Compris</button>`); }
/** Un canevas dont le contexte est perdu ou raté ne resservira pas : on en pose un neuf. */
function freshCanvas() { const a = $('#world3d'), b = a.cloneNode(false); a.replaceWith(b); return b; }
async function wake3d(tries = 2) {
  try { await (await import('../ui3d/load.js')).load(); const m = await import('../ui3d/world3d.js'), c = $('#world3d'); m.start(c); m.size(VW, VH); three = m; waking.resolve(true);
    // iOS reprend parfois la carte graphique quand l'app passe en arrière-plan : une page neuve repart de la sauvegarde
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fault('carte graphique reprise par le téléphone', '3D'); if (!sessionStorage.getItem('aetherdex-3d')) { sessionStorage.setItem('aetherdex-3d', '1'); location.reload(); } });
  } catch (e) { fault(e, '3D'); if (tries && !three) { freshCanvas(); await new Promise((r) => setTimeout(r, 900)); return wake3d(tries - 1); } waking.resolve(false); $('#world3d').hidden = true;
    setTimeout(() => openDialog(() => `<h1>Le monde 3D n'a pas démarré</h1><p>Ferme les autres onglets, puis recharge.</p><button class="btn main full" data-act="reload">Recharger</button>${more('faute', `<p>${esc(faults.join(' | '))}</p>`, 'Détails')}`), 1500); }
}
action('reload', () => location.reload());
const STILL = new Set(['barque', 'geantdort', 'source', 'horloge', 'escalier', 'aurore', 'voute']);
/** Chaque lieu se tourne un peu vers le centre du camp. */
const FACE = { cercle: 0.5, tente: -0.45, forge: 0.35, arche: 0.55, tableau: -0.4 };
function draw3d(dt) {
  /** Même appel que le dessin 2D, mais l'objet est posé dans le décor 3D (visible à l'image suivante). */
  const solid = (art, x, y, k = 1) => { if (!three.place(art.key, x, y, k)) baked(art, x, y, k); };
  const p = S.world, items = [], floors = [], overs = [], lights = [], tags = [], folk = [];
  const inside = (x, y, m = 130) => { const q = C.project(x, y); return !!q && q.v < C.FAR && Math.abs(q.x - VW / 2) < VW / 2 + m * q.s && q.y > -40 && q.y < VH + 260 * q.s; };
  // Le héros : son regard suit ses pas
  const mx = was ? p.x - was.x : 0, my = was ? p.y - was.y : 0, go = Math.hypot(mx, my), jump = Alive.air(); if (go > 0.4) me.face = Math.atan2(mx, my); was = { x: p.x, y: p.y };
  const sp = speech(); if (sp && sp.who) me.face = Math.atan2(sp.x - p.x, sp.y - p.y);
  folk.push({ id: 'heros', key: 'heros', look: HERO, x: p.x, y: p.y, h: World.lift(p.x, p.y) + jump.h, face: me.face ?? 0, pace: me.moving ? Math.min(1, go / Math.max(0.001, dt) / W.SPEED) : 0 });
  World.propsIn(cam.x - 900, cam.y - C.FAR, cam.x + 900, cam.y + 700, (q) => { if (STILL.has(q.kind) && inside(q.x, q.y, 300)) three.place('p' + q.kind, q.x, q.y, q.s, (q.x % 7) * 0.12 - 0.4); });
  for (const n of World.map().nodes) if (inside(n.x, n.y) && World.isReady(n)) three.place('n' + n.kind, n.x, n.y, 1.05, n.kind === 'coffre' ? 0.15 : n.x % 6);
  for (const l of World.landmarks) if (World.isOpen(l.zone) && inside(l.x, l.y, 200)) three.place('m' + l.id, l.x, l.y, 1.05);
  Alive.scene(g, items, floors, three); Explore.draw({ g, items, floors, overs, lights, inside, clock, calm: calm.matches, baked: solid, place: three.place, mark, project: C.project });
  for (const [k, x, y, a, s] of W.HAMLET) if (inside(W.CAMP.x + x, W.CAMP.y + y, 260)) three.place(k, W.CAMP.x + x, W.CAMP.y + y, s, a);
  for (const v of Villagers.tick(dt, p, three.health().level > 1 ? 4 : 6)) if (inside(v.x, v.y, 60)) folk.push({ id: v.id, key: v.id, look: v.look, idle: v.idle, x: v.x, y: v.y, face: v.face, pace: v.pace });
  const full = chest().full, quests = readyCount(), pin = (x, y, h, c) => overs.push(() => { const o = C.project(x, y, h); if (o) mark(o.x, o.y, c); });
  for (const t of things()) {
    if (!inside(t.x, t.y, 200)) continue;
    const far = Math.hypot(t.x - p.x, t.y - p.y), reach = t.view || t.gate ? 300 : t.npc ? 210 : 300; t.show = Math.min(1, (reach - far) / 70); if (t.tag && t.show > 0 && t.id !== nearId()) tags.push(t);
    const near = far < 260 ? Math.atan2(p.x - t.x, p.y - t.y) : 0.3;
    if (t.view) { three.place('b' + t.id, t.x, t.y, 1, FACE[t.id] || 0); if ((t.id === 'lanterne' && full) || (t.id === 'tableau' && quests)) pin(t.sx, t.sy, t.id === 'lanterne' ? 112 : 126); }
    else if (t.gate) { three.place('barche', t.x, t.y, 0.8); if (t.verb === 'Reprendre') pin(t.x, t.y, 122); }
    else if (t.lamp) { three.place('blanterne', t.x, t.y, 0.7); if (t.ready) pin(t.x, t.y, 168); }
    else if (t.npc) { folk.push({ id: t.id, key: t.id, look: FOLK[t.npc], idle: 'Idle_Talking_Loop', x: t.x, y: t.y, face: near }); if (t.sign && !sp) pin(t.x, t.y, 118, t.sign === 'rendre' ? '#9ff0b4' : '#ffd257'); }
    else if (t.spot) { floors.push([() => { g.globalAlpha = 0.5 + Math.sin(clock * 3 + t.x) * 0.25; g.strokeStyle = '#ffe7ac'; g.lineWidth = 3; g.beginPath(); g.arc(t.x, t.y, 25, 0, 7); g.stroke(); g.globalAlpha = 1; }, t.x, t.y]); pin(t.x, t.y, 30, '#ffe7ac'); }
    else if (t.foe) { const us = t.foe.units, lead = us.find((u) => u.boss) || us[0]; [lead, ...us.filter((u) => u !== lead).slice(0, 2)].forEach((u, i) => { const look = foeLook(u.sp, !!u.boss); folk.push({ id: t.id + i, key: `${u.sp.id}${!!u.boss}`, look, x: t.x + [0, -66, 66][i], y: t.y - (i ? 26 : 0), face: near, tall: u.boss ? 1.55 : 1 }); }); if (far < 420) pin(t.x, t.y, lead.boss ? 190 : 124, '#ff9a85'); }
  }
  three.render(dt, cam, folk);
  Land.use(g, dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, VW, VH);
  if (goal) floors.push([() => { g.globalAlpha = 0.7; g.strokeStyle = '#ffe7ac'; g.lineWidth = 3; g.beginPath(); g.arc(goal.x, goal.y, 17 + Math.sin(clock * 7) * 3, 0, 7); g.stroke(); g.globalAlpha = 1; }, goal.x, goal.y]);
  for (const [fn, x, y] of floors) { const q = C.project(x, y); if (q) { C.lay(g, dpr, x, y, q); fn(); } }
  const row = items.map(([y, fn, x]) => ({ q: C.project(x, y), x, y, fn })).filter((o) => o.q && o.q.v < C.FAR), wide = VW / cam.zoom * 1.05 + 160, B = 170;
  // La brume recouvre les zones fermées
  for (let j = Math.floor((cam.y - C.FAR) / B); j <= (cam.y + 800) / B; j++) for (let i = Math.floor((cam.x - wide) / B); i <= (cam.x + wide) / B; i++) { const x = (i + (j & 1) / 2) * B, y = j * B, z = World.zoneAt(x, y), a = x < -100 || y < -100 || x > W.WIDTH + 100 || y > W.HEIGHT + 100 ? 1 : z < 0 ? 0 : fogs[z]; if (a < 0.02) continue; const q = C.project(x, y); if (q && Math.abs(q.x - VW / 2) < VW / 2 + 260 * q.s) row.push({ q, puff: a, i: i * 7 + j * 13 }); }
  row.sort((a, b) => b.q.v - a.q.v);
  for (const o of row) { if (o.puff) { g.setTransform(dpr, 0, 0, dpr, 0, 0); Land.puff(o.q, o.i, clock, Math.min(0.96, o.puff)); } else { C.stand(g, dpr, o.x, o.y, o.q); o.fn(); } }
  g.setTransform(dpr, 0, 0, dpr, 0, 0); for (const fn of overs) fn(); Alive.over(g);
  if (Explore.carried()) { const q = C.project(p.x, p.y); if (q) { C.stand(g, dpr, p.x, p.y, q); three.place('xi_' + Explore.carried(), p.x, p.y, 0.8, 0, 108); } }
  hud(p, tags);
}

/** Combat dans le décor 3D : mêmes lieux, mêmes arbres, les corps en volume, les effets par-dessus. */
let warmed = null;
function duel3d(dt) {
  const A = Duel.center(), inside = (x, y, m = 200) => { const q = C.project(x, y); return !!q && q.v < C.FAR && Math.abs(q.x - VW / 2) < VW / 2 + m * q.s && q.y > -80 && q.y < VH + 260 * q.s; };
  for (const l of World.landmarks) if (inside(l.x, l.y, 300) && !Duel.inArena(l.x, l.y)) three.place('m' + l.id, l.x, l.y, 1.05);
  for (const t of W.PLACES) if (inside(t.x, t.y, 300)) three.place('b' + t.id, t.x, t.y, 1, FACE[t.id] || 0); for (const [k, x, y, a, s] of W.HAMLET) if (inside(W.CAMP.x + x, W.CAMP.y + y, 260)) three.place(k, W.CAMP.x + x, W.CAMP.y + y, s, a);
  World.propsIn(cam.x - 900, cam.y - C.FAR, cam.x + 900, cam.y + 700, (q) => { if (STILL.has(q.kind) && inside(q.x, q.y, 300) && !Duel.inArena(q.x, q.y)) three.place('p' + q.kind, q.x, q.y, q.s, 0); });
  Duel.solid(true); three.flies([]); if (A !== warmed) { warmed = A; three.warm(); } for (const s of Duel.takeSpells()) three.spell(s); three.render(dt, cam, Duel.cast(), { x: A.x, y: A.y, open: 0.34 });
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, VW, VH); const L = Duel.layers(g, dpr); L.ground(); g.setTransform(dpr, 0, 0, dpr, 0, 0); air(); Duel.over();
}
const FLAT = new Set(['mare', 'morsure', 'nenuphars']);              // couchés sur le sol : dessinés avant tout le reste
/** Le sol prend la couleur du bosquet qu'il porte. */
function tints() {
  const B = 300; for (let j = Math.floor((cam.y - 1300) / B); j <= (cam.y + 700) / B; j++) for (let i = Math.floor((cam.x - 900) / B); i <= (cam.x + 900) / B; i++) { const x = (i + (j & 1) / 2) * B, y = j * B; if (World.zoneAt(x, y) >= 0) Land.patch(x, y, 310, W.GROVES[World.groveAt(x, y)].tint, 0.34); }
}
function draw() {
  const duel = Duel.active(), p = duel ? Duel.center() : S.world, items = [], floors = [], overs = [], lights = [], flats = [], tags = [];
  Land.use(g, dpr); Land.land(); tints(); Land.rivers(clock); Land.paths();
  Land.disc(W.CAMP.x, W.CAMP.y + 20, W.CAMP.r * 0.8, '#5b6a55', 0.35);
  if (duel) { Land.disc(p.x, p.y, 400, '#c4cba0', 0.07); Land.disc(p.x, p.y, 290, '#d2d3a6', 0.09); }
  /** À l'écran, avec une marge en unités du monde. */
  const inside = (x, y, m = 130) => { const q = C.project(x, y); return !!q && q.v < C.FAR && Math.abs(q.x - VW / 2) < VW / 2 + m * q.s && q.y > -40 && q.y < VH + 260 * q.s; };

  // Tout ce qui a une hauteur est trié du fond vers l'avant
  const wide = VW / cam.zoom * 1.05 + 160;
  World.propsIn(cam.x - wide, cam.y - C.FAR, cam.x + wide, cam.y + 900, (q) => {
    if (!inside(q.x, q.y) || (duel ? Duel.inArena(q.x, q.y) : !World.isOpen(World.zoneAt(q.x, q.y)))) return;
    if (FLAT.has(q.kind)) { flats.push(q); return; }
    items.push([q.y, () => windy(q), q.x, 'decor', q]);
    const gl = GLOW[q.kind]; if (gl && lights.length < 46) lights.push([q.x, q.y, gl[0] * q.s * (1 + 0.6 * Alive.pulse(q)), 0.62 + 0.3 * Alive.pulse(q), gl[1] * q.s]);
  });
  if (!duel) { Alive.scene(g, items, floors); }
  Land.bridges(items, lights);
  if (!duel) for (const n of World.map().nodes) if (inside(n.x, n.y) && World.isReady(n)) { items.push([n.y, () => baked(Art.nodeArt(n.kind), n.x, n.y - (calm.matches ? 0 : Math.abs(Math.sin(clock * 2 + n.x)) * 3), 1.1), n.x]); lights.push([n.x, n.y, 62, 0.75, 16]); }
  if (!duel) Explore.draw({ g, items, floors, overs, lights, inside, clock, calm: calm.matches, baked, mark, project: C.project });
  for (const l of World.landmarks) if ((duel ? !Duel.inArena(l.x, l.y) : World.isOpen(l.zone)) && inside(l.x, l.y, 200)) { items.push([l.y - 8, () => baked(Art.markArt(l.id), l.x, l.y, 1.05), l.x, 'haut']); lights.push([l.x, l.y, 300, 0.95, 110]); }
  const full = chest().full, quests = readyCount();
  for (const t of duel ? [] : things()) {
    if (!inside(t.x, t.y, 200)) continue;
    const face = (C.local(t.x, t.y)[0] > 0 ? -1 : 1);
    // Un nom n'apparaît qu'en approchant, en fondu.
    const far = Math.hypot(t.x - p.x, t.y - p.y), reach = t.view || t.gate ? 300 : t.npc ? 210 : 300; t.show = Math.min(1, (reach - far) / 70); if (t.tag && t.show > 0) tags.push(t);
    if (t.view) {
      items.push([t.y, () => { baked(Art.placeArt(t.id), t.x, t.y, W.HOUSE); if ((t.id === 'lanterne' && full) || (t.id === 'tableau' && quests)) mark(t.x, t.y - (t.id === 'lanterne' ? 210 : 96)); }, t.x, 'haut']);
      if (t.id === 'lanterne') lights.push([t.x + 36, t.y, 560 + Math.sin(clock * 3) * 7, 1, 120]); else lights.push([t.x, t.y, 130, 0.7, 40]);
    } else if (t.gate) {
      items.push([t.y, () => { baked(Art.placeArt('arche'), t.x, t.y, 0.72); if (t.verb === 'Reprendre') mark(t.x, t.y - 122); }, t.x, 'haut']); lights.push([t.x, t.y, 150, 0.75, 40]);
    } else if (t.lamp) {
      items.push([t.y, () => { baked(Art.placeArt('lanterne'), t.x, t.y, 0.6); if (t.ready) mark(t.x, t.y - 168); if (!t.lit) { g.globalAlpha = 0.55; g.fillStyle = '#10161c'; g.fillRect(t.x + 16, t.y - 115, 21, 31); g.globalAlpha = 1; } }, t.x]);
      lights.push(t.lit ? [t.x + 29, t.y, 360, 1, 100] : [t.x, t.y, 80, 0.5, 40]);
    } else if (t.npc) {
      items.push([t.y, () => { sprite(Art.actor(Art.npcLook(t.npc)), t.x, t.y, 90, face, calm.matches ? 0 : Math.abs(Math.sin(clock * 1.5 + t.x)) * 2); if (t.sign && !speech()) mark(t.x, t.y - 98, t.sign === 'rendre' ? '#9ff0b4' : '#ffd257'); }, t.x]);
      lights.push([t.x, t.y, 125, 0.8, 34]);
    } else if (t.spot) {
      items.push([t.y, () => { const k = 0.5 + Math.sin(clock * 3 + t.x) * 0.25; g.globalAlpha = k; g.strokeStyle = '#ffe7ac'; g.lineWidth = 3; g.beginPath(); g.ellipse(t.x, t.y, 25, 14, 0, 0, 7); g.stroke(); g.globalAlpha = 1; mark(t.x, t.y - 26, '#ffe7ac'); }, t.x]);
      lights.push([t.x, t.y, 105, 0.85, 10]);
    } else if (t.foe) {
      const us = t.foe.units, lead = us.find((u) => u.boss) || us[0], rest = us.filter((u) => u !== lead).slice(0, 2);
      rest.forEach((u, i) => { const x = t.x + (i ? 62 : -62), y = t.y - 22; items.push([y, () => sprite(Art.actor(u.sp), x, y, 82, 1, Math.abs(Math.sin(clock * 2 + i * 2)) * 3), x]); });
      items.push([t.y, () => { sprite(Art.actor(lead.sp), t.x, t.y, lead.boss ? 176 : 96, 1, Math.abs(Math.sin(clock * 2 + 1)) * 3); if (Math.hypot(t.x - p.x, t.y - p.y) < 420) mark(t.x, t.y - (lead.boss ? 180 : 102), '#ff9a85'); }, t.x]);
      lights.push([t.x, t.y, 170, 0.8, 40]);
    }
  }
  const jump = Alive.air(), hero = () => { sprite(Art.actor(Art.heroLook(S.hero.cls)), p.x, p.y - World.lift(p.x, p.y), 96, me.dir, hop(me.step, me.moving) + jump.h, me.moving ? me.step : null, jump); if (Explore.carried()) baked(Art.siteArt('i_' + Explore.carried()), p.x, p.y - 86); };
  let scene = null;
  if (duel) { scene = Duel.layers(g, dpr); items.push(...scene.items); lights.push(...scene.lights); } else {
    items.push([p.y, hero, p.x]); lights.push([p.x, p.y, 420, 1, 20]);
    for (const d of steps) floors.push([() => { g.globalAlpha = d.t * 0.5; g.fillStyle = '#c9bd9a'; g.beginPath(); g.arc(d.x, d.y, 15 - d.t * 13, 0, 7); g.fill(); g.globalAlpha = 1; }, d.x, d.y]);
  }

  // À plat sur le sol
  if (goal && !duel) floors.push([() => { g.globalAlpha = 0.7; g.strokeStyle = '#ffe7ac'; g.lineWidth = 3; g.beginPath(); g.arc(goal.x, goal.y, 17 + Math.sin(clock * 7) * 3, 0, 7); g.stroke(); g.globalAlpha = 1; }, goal.x, goal.y]);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const q of flats) { const o = C.project(q.x, q.y); if (o) { C.stand(g, dpr, q.x, q.y, o); baked(Art.prop(q.kind, q.v), q.x, q.y + (q.kind === 'mare' ? 85 : 20) * q.s, q.s); } }
  for (const [fn, x, y] of floors) { const q = C.project(x, y); if (q) { C.lay(g, dpr, x, y, q); fn(); } }
  scene?.ground();
  // Debout, du plus loin au plus proche, avec un voile de brume tous les quelques pas
  const mine = C.depth(p.x, p.y); me.sx = C.project(p.x, p.y)?.x ?? VW / 2;
  const line = (y, fn, x, kind) => { const q = C.project(x, y); return q && q.v < C.FAR && Math.abs(q.x - VW / 2) < VW / 2 + 260 * q.s ? { v: q.v, q, y, x, fn, kind } : null; };
  const row = items.map(([y, fn, x, kind, prop]) => { const o = line(y, fn, x, kind); if (o && prop) o.prop = prop; return o; }).filter(Boolean);
  for (const [v, a] of [[1250, 0.55], [900, 0.4], [600, 0.26]]) row.push({ v, veil: a });
  // La brume recouvre les zones fermées, bouffée par bouffée
  const B = 170;
  for (let j = Math.floor((cam.y - C.FAR) / B); j <= (cam.y + 800) / B; j++) for (let i = Math.floor((cam.x - wide) / B); i <= (cam.x + wide) / B; i++) {
    const x = (i + (j & 1) / 2) * B, y = j * B, z = World.zoneAt(x, y), a = duel ? 0 : x < -100 || y < -100 || x > W.WIDTH + 100 || y > W.HEIGHT + 100 ? 1 : z < 0 ? 0 : fogs[z];
    if (a < 0.02) continue;
    const q = C.project(x, y); if (q && Math.abs(q.x - VW / 2) < VW / 2 + 260 * q.s) row.push({ v: q.v, puff: a, q, i: i * 7 + j * 13 });
  }
  row.sort((a, b) => b.v - a.v);
  let veiled = false;
  for (const o of row) {
    if (o.veil) { Land.veil(o.v, o.veil); continue; }
    if (o.puff) { g.setTransform(dpr, 0, 0, dpr, 0, 0); Land.puff(o.q, o.i, clock, Math.min(0.96, o.puff)); continue; }
    C.stand(g, dpr, o.x, o.y, o.q);
    if (o.kind) {
      // Un arbre ou un bâtiment entre la caméra et le héros devient transparent .
      const im = o.prop && Art.prop(o.prop.kind, o.prop.v), w = im ? im.w * o.prop.s / 2 : 130, h = im ? im.h * o.prop.s : 210;
      const near = !duel && h > 90 && o.v < mine - 10 && o.v > mine - h * 1.25 && Math.abs(o.q.x - me.sx) < (w + 16) * o.q.s, a = near ? 0.2 : !duel && o.kind === 'decor' && h > 90 && Explore.covers(o.x, o.y, w, h) ? 0.16 : 1;
      if (near) veiled = true;
      // En portrait, ce qui passe au premier plan s'efface : la vue reste dégagée.
      const front = VH > VW && o.kind === 'decor' && h > 90 ? Math.max(0.14, Math.min(1, 1 - (mine - o.v - 90) / 230)) : 1;
      g.globalAlpha = Math.min(a, front); o.fn(); g.globalAlpha = 1;
    } else o.fn();
  }
  // Derrière un feuillage, le héros reste net : on le redessine par-dessus.
  if (veiled) { const q = C.project(p.x, p.y); if (q) { C.stand(g, dpr, p.x, p.y, q); hero(); } }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const fn of overs) fn();

  // Nuit percée par les lumières (calculée au quart de la taille)
  const q = 0.25;
  dg.setTransform(1, 0, 0, 1, 0, 0); dg.globalCompositeOperation = 'source-over'; dg.clearRect(0, 0, dark.width, dark.height); dg.fillStyle = `rgba(${nightOf()})`; dg.fillRect(0, 0, dark.width, dark.height);
  dg.globalCompositeOperation = 'destination-out';
  for (const [x, y, r, a, h = 0] of lights) {
    const o = C.project(x, y, h); if (!o) continue;
    const sr = r * o.s * q; dg.globalAlpha = Math.min(1, a); dg.drawImage(lamplight(), o.x * q - sr, o.y * q - sr, sr * 2, sr * 2);
  }
  dg.globalAlpha = 1; g.drawImage(dark, 0, 0, VW, VH); rays();
  // Halo chaud de la Lanterne
  const L = C.project(W.CAMP.x + 36, W.CAMP.y, 135);
  if (L && L.v < 1500) { const r = 240 * L.s, gr = g.createRadialGradient(L.x, L.y, 0, L.x, L.y, r); gr.addColorStop(0, 'rgba(255,214,130,.42)'); gr.addColorStop(1, 'rgba(255,190,90,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(L.x - r, L.y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; }
  air(); if (!duel) Alive.over(g);
  if (duel) return Duel.over();
  hud(p, tags);
}
/** Noms des lieux, butin et rond de déplacement. */
function hud(p, tags) {
  // Le nom de chaque lieu, au-dessus de lui, lisible de jour comme de nuit
  g.textAlign = 'center';
  if (!speech()) for (const t of tags) { g.globalAlpha = t.show; label(t); } g.globalAlpha = 1;
  // Butin ramassé
  const at = S.hero.name && C.project(p.x, p.y);
  if (at) { const y = at.y + 21; g.font = "600 13.5px Forum, serif"; g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = '#0d1a20'; g.strokeText(S.hero.name, at.x, y); g.fillStyle = '#f3efe0'; g.fillText(S.hero.name, at.x, y); }
  for (const b of bits) {
    const o = C.project(b.x, b.y, b.h); if (!o) continue;
    g.globalAlpha = Math.min(1, b.t * 2);
    if (b.text) { g.font = "800 20px Forum, serif"; g.lineWidth = 4; g.strokeStyle = '#0d1a20'; g.strokeText(b.text, o.x, o.y); g.fillStyle = '#ffe7ac'; g.fillText(b.text, o.x, o.y); } else { g.fillStyle = '#ffe09a'; g.beginPath(); g.arc(o.x, o.y, 3, 0, 7); g.fill(); }
  }
  g.globalAlpha = 1;
  // Joystick : un simple rond, au repos en bas à gauche, sous le doigt pendant le déplacement
  const jx = stick?.on ? stick.x : REST(), jy = stick?.on ? stick.y : VH - 128;
  if (!blocked()) { g.globalAlpha = stick?.on ? 0.3 : 0.16; g.fillStyle = '#f3e7c6'; g.beginPath(); g.arc(jx, jy, 52, 0, 7); g.fill(); g.globalAlpha = stick?.on ? 0.85 : 0.4; g.beginPath(); g.arc(jx + (stick?.dx || 0) * 52, jy + (stick?.dy || 0) * 52, 23, 0, 7); g.fill(); g.globalAlpha = 1; }
}
/** Hauteur de l'étiquette au-dessus du sol, selon ce qu'elle nomme. */
const TOP = { lanterne: 82, cercle: 92, tente: 150, forge: 142, arche: 150, tableau: 118 };
function label(t) {
  const h = t.view ? TOP[t.id] : t.gate ? 142 : t.lamp ? 172 : t.npc ? 118 : (t.foe?.units.some((u) => u.boss) ? 205 : 128), o = C.project(t.sx ?? t.x, t.sy ?? t.y, h); if (!o) return;
  const big = t.view || t.gate, px = big ? 15.5 : 13.5; g.font = `700 ${px}px Forum, serif`;
  const w = g.measureText(t.tag).width + (big ? 22 : 16), k = big ? 13 : 10.5;
  if (big && o.x > -70 && o.x < VW + 70) o.x = Math.min(VW - w / 2 - 12, Math.max(w / 2 + 12, o.x));   // un lieu à moitié visible garde son nom entier
  // Verre de nuit, filet d'or, pointes taillées
  const l = o.x - w / 2, r = l + w, top = o.y - k, low = o.y + k; g.fillStyle = t.hot ? '#5a1c30d9' : '#0e1430cc'; g.strokeStyle = t.hot ? '#ff9d8a' : '#e8c987'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(l, top); g.lineTo(r, top); g.lineTo(r + 8, o.y); g.lineTo(r, low); g.lineTo(l, low); g.lineTo(l - 8, o.y); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = t.hot ? '#ffd9cf' : '#fff0c8'; g.fillText(t.tag, o.x, o.y + px * 0.35);
}
function mark(x, y, color = '#ffd257') { const b = Math.sin(clock * 4) * 4; g.fillStyle = color; g.strokeStyle = '#1a1420'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y + b + 14); g.lineTo(x - 9, y + b); g.lineTo(x, y + b - 9); g.lineTo(x + 9, y + b); g.closePath(); g.stroke(); g.fill(); }

let closeUp = 1;
/** Bulle de parole au-dessus de celui qui parle. */
function speechAt() {
  const sp = speech(), el = $('#speech'); if (!sp) return;
  const o = C.project(sp.x, sp.y, sp.who ? 106 : 100); if (!o) return;
  const w = el.offsetWidth, h = el.offsetHeight, x = Math.max(10, Math.min(VW - w - 10, o.x - w * 0.5)), y = Math.max(14, o.y - h - 16);
  el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; el.style.setProperty('--tail', `${Math.max(26, Math.min(w - 26, o.x - x)).toFixed(0)}px`);
}
let prev = 0, slow = 0;
/** Téléphone qui peine : on baisse la finesse de l'image par paliers, jamais la fluidité. */
function ease(ms) {
  slow = slow * 0.97 + (ms > 27 ? 1 : 0) * 0.03;
  if (slow > 0.75 && dpr > 1) { dpr = Math.max(1, dpr - 0.35); slow = 0; size(true); }
}
export function frame(now) {
  const ms = now - prev, dt = Math.min(0.08, ms / 1000); prev = now;
  if (!cv) return;
  clock += dt;
  if (Duel.active()) {
    stick = null; me.moving = false; keys.clear(); Duel.update(dt);
    const [qx, qy] = Duel.quake(), cy = cam.cy; cam.x += qx / cam.zoom; cam.cy += qy; if (three) duel3d(dt); else draw(); cam.x -= qx / cam.zoom; cam.cy = cy;
    if (ms < 200) ease(ms); return;
  }
  if (!blocked()) update(dt); else { stick = null; me.moving = false; }
  steps = steps.filter((d) => (d.t -= dt) > 0);
  bits = bits.filter((b) => (b.t -= dt) > 0);
  for (const b of bits) { b.h += (b.vh ?? 26) * dt; if (b.vx) { b.x += b.vx * dt; b.vh -= 260 * dt; } }
  W.ZONES.forEach((_, i) => { const want = World.isOpen(i) ? 0 : 1; fogs[i] = fogs[i] == null || calm.matches ? want : fogs[i] + Math.max(-dt * 0.45, Math.min(dt, want - fogs[i])); });
  // La caméra suit le héros et devance un peu ses pas.
  // Pendant une conversation, elle se glisse entre les deux et s'approche.
  const sp = speech(), k = Math.min(1, dt * 5), tx = sp ? (S.world.x + sp.x) / 2 : S.world.x, ty = sp ? (S.world.y + sp.y) / 2 - 24 : S.world.y, far = Math.hypot(tx - cam.x, ty - cam.y) > 1200;
  closeUp += ((sp ? 1.5 : 1) - closeUp) * k; C.lean(closeUp);
  if (sp && Math.abs(sp.x - S.world.x) > 6) me.dir = sp.x > S.world.x ? 1 : -1;
  cam.x += (tx - cam.x) * (far ? 1 : k); cam.y += (ty - cam.y) * (far ? 1 : k);
  if (three) draw3d(dt); else draw(); compass(); placeBubble(); speechAt(); if (ms < 200) ease(ms);
}
function size(keep) {
  VW = innerWidth; VH = fullHeight(); if (keep !== true) dpr = Math.min(2, devicePixelRatio || 1); C.lens(VW, VH);
  three?.size(VW, VH);
  cv.width = VW * dpr; cv.height = VH * dpr; dark.width = Math.ceil(VW / 4); dark.height = Math.ceil(VH / 4);
}

/* ---------- Carte : elle se dessine au fur et à mesure de la marche ---------- */
/** Nuages posés sur ce qui n'a pas été vu : une petite image agrandie, donc des bords doux. */
function veilUrl() {
  const n = World.FOG_N, k = 10, c = document.createElement('canvas'), t = c.getContext('2d'), m = document.createElement('canvas'), q = m.getContext('2d'); c.width = c.height = n * k; m.width = m.height = n; q.fillStyle = '#d5d6f2';
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (!World.seen(i, j)) { q.globalAlpha = 0.97; q.fillRect(i, j, 1, 1); }
  t.imageSmoothingQuality = 'high'; t.drawImage(m, 0, 0, c.width, c.height);
  // Relief des nuages : des boules claires et ombrées, toujours les mêmes
  for (let k2 = 0; k2 < n * n * 1.6; k2++) { const a = Math.sin(k2 * 12.9898) * 43758.5453, b = Math.sin(k2 * 78.233) * 12543.123, x = (a - Math.floor(a)) * n, y = (b - Math.floor(b)) * n, i = Math.floor(x), j = Math.floor(y); let shut = true; for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) if (i + u >= 0 && j + v >= 0 && i + u < n && j + v < n && World.seen(i + u, j + v)) shut = false; if (!shut) continue; const r = k * (0.7 + (k2 % 7) * 0.16), g2 = t.createRadialGradient(x * k - r * 0.25, y * k - r * 0.4, 0, x * k, y * k, r); g2.addColorStop(0, 'rgba(255,255,255,.75)'); g2.addColorStop(0.6, 'rgba(236,236,255,.35)'); g2.addColorStop(1, 'rgba(150,152,205,0)'); t.fillStyle = g2; t.fillRect(x * k - r, y * k - r, r * 2, r * 2); }
  return c.toDataURL();
}
const PIN = { f: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4l11 11M20 4 9 15M6 13l5 5M18 13l-5 5M7 17l-3 3M17 17l3 3"/></svg>', x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round"><path d="M12 3 21 12 12 21 3 12Z"/><path d="M12 8.500 15.500 12 12 15.500 8.500 12Z" fill="currentColor"/></svg>', c: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round"><path d="M4 11V8a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v3ZM4 11h16v8H4ZM12 10v4"/></svg>', g: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V11a7 7 0 0 1 14 0v10M3 21h18M12 12v5M9.500 14.500 12 12l2.500 2.500"/></svg>' };
function mapHtml() {
  World.discover();
  const pos = (o) => `left:${(o.x / W.WIDTH * 100).toFixed(1)}%;top:${(o.y / W.HEIGHT * 100).toFixed(1)}%`, f = World.stagePos(S.campaign.best), pin = (o, k, t) => `<span class="pinm ${k}" role="img" aria-label="${t}" style="${pos(o)}">${PIN[k]}</span>`;
  const names = W.ZONES.map((z, i) => (World.isOpen(i) ? `<button class="mz" data-act="zoneInfo" data-i="${i}" style="${pos({ x: z.at[0], y: z.at[1] - 240 })}">${z.name}<small>${Explore.zoneLine(i)}</small></button>` : '')).join('');
  const gates = World.landmarks.filter((l) => World.found(l.id) && World.isOpen(l.zone)).map((l) => `<button class="pinm gate-m" data-act="travel" data-id="${l.id}" style="${pos(l)}" aria-label="Voyager vers ${esc(l.name)}">${PIN.g}</button>`).join('');
  // Au premier affichage, la vue se centre sur le héros
  setTimeout(() => { const p = $('.atlas .pan'), m = $('.atlas .wmap'); if (p && !p.dataset.set) { p.dataset.set = 1; p.scrollLeft = S.world.x / W.WIDTH * m.offsetWidth - p.clientWidth / 2; p.scrollTop = S.world.y / W.HEIGHT * m.offsetHeight - p.clientHeight / 2; } }, 0);
  return `<div class="scene atlas"><div class="pan"><div class="wmap"><img src="${artUrl('lieux/carte') || ''}" alt=""><img class="veil-m" src="${veilUrl()}" alt="">${Explore.mapDots().map((s) => pin(s, s.chest ? 'c' : 'x', s.chest ? 'Coffre' : 'Énigme')).join('')}${World.isOpen(World.zoneAt(f.x, f.y)) ? pin(f, 'f', 'Combat') : ''}${gates}${names}<i class="meh" style="${pos(S.world)}"></i></div></div><div class="plate"><h1>Carte</h1>${Explore.worldLine()}</div></div>`;
}

export function init() {
  cv = $('#world'); g = cv.getContext('2d'); dark = document.createElement('canvas'); dg = dark.getContext('2d');
  World.place(); size(); wake3d(); quickNav(); let was = ''; try { was = localStorage.getItem('aetherdex-menu'); } catch { /* navigation privée */ } fold(was === '1');
  setInterval(() => { if (document.hidden) return; pips(); $('#map-btn').classList.toggle('ready', Explore.mapPip()); }, 2000);
  cam.x = S.world.x; cam.y = S.world.y;
  World.discover();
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
/** Le menu de gauche se déroule ou se range ; le choix est retenu sur cet appareil. */
function fold(open) { document.body.classList.toggle('open-menu', open); $('#fold').setAttribute('aria-expanded', open); try { localStorage.setItem('aetherdex-menu', open ? '1' : ''); } catch { /* navigation privée */ } }
action('fold', () => fold(!document.body.classList.contains('open-menu')));
action('map', () => openDialog(mapHtml, backdrop('foret')));
action('travel', ({ id }) => { if (World.travel(id)) { goal = goalAct = null; closeDialog(); sfx.skill(); } });
