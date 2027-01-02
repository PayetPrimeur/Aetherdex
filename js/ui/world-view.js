// Le monde à l'écran : caméra, commandes tactiles et clavier, brume, lumière, interactions. Seul le héros s'y promène : l'équipe reste dans ses menus et ses combats.
import { S, markDirty } from '../core/state.js';
import { on } from '../core/events.js';
import { fault, faults } from '../core/loop.js';
import { sfx } from '../core/audio.js';
import { fmt } from '../core/formulas.js';
import { TYPES } from '../data/types.js';
import * as W from '../data/world-config.js';
import * as City from '../data/city.js';
import * as World from '../systems/world.js';
import * as Story from '../systems/story.js';
import { NPCS } from '../data/story-config.js';
import * as K from '../systems/combat.js';
import { teamStats } from '../systems/progression.js';
import { alerts as hamletNews } from './hameau-view.js';
import { readyCount, readyToday } from '../systems/quests.js';
import { chest } from '../systems/idle.js';
import { haptic } from '../platform/platform.js';
import * as Art from './world-art.js';
import * as Daily from '../systems/daily.js';
import { ACCESS, isAvailable, newOnes } from '../data/access-config.js';
import { menuArt, menuColor } from './menu-art.js';
import * as C from './camera.js';
import * as Land from './horizon.js';
import * as Duel from './duel.js';
import { skyAt } from './sky.js';
import * as Alive from './alive.js';
import * as Villagers from './villagers.js';
import { GLOW } from './flora.js';
import { $, action, fullHeight, icon, more, resLabel, openDialog, closeDialogs, esc } from './dom.js';
import { prepare } from './battle-view.js';
import { artUrl, backdrop, drawing } from './stage-art.js';
import * as Zones from '../systems/zones.js';
import * as Exp from '../systems/expedition.js';
import { EXTRAS } from '../data/zones-config.js';
import { openExpedition } from './expedition-view.js';
import { tale, talk, look, speech } from './talk-view.js';
import * as Atlas from './atlas.js';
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
let round = 0, listAt = -1, listed = [];
/** Ce qui est à portée sur la carte. Calculé une fois par image, même demandé plusieurs fois. */
function things() { if (listAt !== round) { listAt = round; listed = gather(); } return listed; }
function gather() {
  const s = S.campaign.best, list = W.PLACES.map((p) => ({ ...p, ...(isAvailable(p.view, s) ? {} : { quiet: true, shut: `Palier ${ACCESS[p.view]}` }), sx: p.x + (p.spot?.[0] || 0), sy: p.y + (p.spot?.[1] || 0), verb: p.name, tag: p.name, reach: W.REACH + p.r * 0.4, run: () => { if (isAvailable(p.view, S.campaign.best)) action.run('go', { to: p.view }); } }));
  const at = World.stagePos(s), enc = K.encounter('campaign', s);
  if (World.isOpen(World.zoneAt(at.x, at.y))) list.push({
    id: 'foe', x: at.x, y: at.y, reach: 125, foe: enc, name: enc.title || (enc.boss) ? enc.title || `Gardien du palier ${s}` : `Palier ${s}`,
    tag: enc.title || (enc.boss ? 'Gardien' : `Palier ${s}`), hot: true, verb: S.team.some(Boolean) ? 'Combattre' : 'Équipe vide', sub: `${fmt(teamStats().power)} contre ${fmt(enc.power)}`,
    run: () => { if (!prepare()) { toast('Va d\'abord au sanctuaire : Invoquer.'); } },
  });
  const q = Story.current(), st = Story.stateOf(q);
  for (const [id, c] of Object.entries(NPCS)) if (World.isOpen(c.zone)) list.push({ id: 'pnj-' + id, npc: id, tag: c.name, ...Story.npcPos(id), reach: 84, name: c.name, sub: c.job, verb: `Parler à ${c.name}`, sign: q?.npc === id && st !== 'cours' ? st : null, run: () => talk(id) });
  for (const k of Story.spots(q)) list.push({ ...k, spot: true, reach: 74, name: 'Quelque chose ici', verb: q.verb || 'Regarder', run: () => look(k.i) });
  for (const k of Story.tales()) if (Math.hypot(k.x - S.world.x, k.y - S.world.y) < 300) list.push({ ...k, spot: true, reach: 74, name: 'Quelque chose ici', verb: 'Regarder', run: () => tale(k.tale.who) });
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
  for (const n of World.map().nodes) if (Math.abs(n.x - S.world.x) < 900 && Math.abs(n.y - S.world.y) < 900 && World.isReady(n)) list.push({ id: 'node-' + n.id, x: n.x, y: n.y, reach: W.PICK, name: '', verb: W.NODES[n.kind].verb, run: () => stoop(n, () => { const r = World.pickNode(n); if (r) reward(n, r); }) });
  list.push(...Explore.things());
  return list;
}

action('lampLight', ({ z }) => { if (Zones.light(z)) { closeDialogs(); sfx.reveal(3); haptic('heavy'); } });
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
  const tap = !stick.on; stick = null;
  if (!tap || e.type === 'pointercancel') return;
  // Toucher un lieu ou un personnage : on y marche, puis on interagit. Le plus proche de la caméra l'emporte.
  const hit = things().map((t) => [t, C.project(t.x, t.y)]).filter(([t, q]) => q && Math.abs(q.x - e.clientX) < Math.max(26, 66 * q.s) && e.clientY < q.y + 34 * q.s && e.clientY > q.y - Math.max(40, (t.view ? 170 : t.foe ? 150 : 105) * q.s)).sort((a, b) => b[1].s - a[1].s)[0]?.[0];
  if (!hit) {
    const q = Alive.pick(e.clientX, e.clientY, (k) => Art.prop(k.kind, k.v));
    if (q) { const near = Math.hypot(q.x - S.world.x, q.y - S.world.y) < 330; if (near && Alive.isWonder(q)) return Alive.wonder(q, banner); if (near) { Alive.shake(q); if (W.PROP_R[q.kind]) return; } }
  }
  const { x, y } = C.ground(e.clientX, e.clientY);
  if (hit && hit.id === near?.id) return hit.run();
  // À portée elle aussi : on la choisit, un second appui agit
  if (hit && Math.hypot((hit.sx ?? hit.x) - S.world.x, (hit.sy ?? hit.y) - S.world.y) < hit.reach) { picked = hit.id; goal = goalAct = null; return; }
  goal = hit ? { x: hit.x, y: hit.y + 30 } : { x, y }; goalAct = hit?.id || null; stuck = 0;
}
const KEY = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };   // positions physiques : ZQSD sur clavier français

/* ---------- Mise à jour ---------- */
function update(dt) {
  const p = S.world; if (me.bow > 0) me.bow -= dt;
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
    const want = W.SPEED * Explore.rush() * dt, got = World.move(p, dx * want, dy * want);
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
  Alive.tick(dt, p, me.moving, banner);
  Explore.tick(p, dt, { x: dx, y: dy });
  const prev = near?.id;
  near = choose(p);
  if (near?.id !== prev || near?.verb !== shownVerb) prompt();
  if (near && goalAct === near.id) { goal = goalAct = null; near.run(); }
  const z = World.zoneAt(p.x, p.y);
  if (z !== lastZone) { lastZone = z; pips(); banner(z < 0 ? City.CITY.name : W.ZONES[z].name); }
}
/** Le héros se tourne, se penche et prend : un geste, jamais un simple passage. */
export function stoop(at, take) { if (me.bow > 0) return; me.face = Math.atan2(at.x - S.world.x, at.y - S.world.y); me.bow = 0.5; goal = goalAct = null; setTimeout(take, calm.matches ? 0 : 190); }
function reward(n, r) {
  if (n.kind === 'coffre') openLid(n.x, n.y);
  sfx.ok(); haptic();
  const [[k, v]] = Object.entries(r), txt = k === 'essence' ? Object.entries(v).map(([t, x]) => `+${x} essence ${TYPES[t].label}`)[0] : `+${fmt(v)} ${resLabel(k, v)}`;
  bits.push({ text: txt, x: n.x, y: n.y, h: 50, t: 1.4 });
  for (let i = 0; i < 9; i++) bits.push({ x: n.x, y: n.y, h: 16, vx: (Math.random() - 0.5) * 150, vh: 40 + Math.random() * 110, t: 0.6 });
}

/* ---------- Affichage tête haute ---------- */
/** Petits dessins à l'encre, d'une seule couleur, posés dans le nuage (décision de Romain : réalistes, petits, unicolores, jamais de pastille). */
const DO = {
  talk: `<path d="M13.5 33.1L13.6 31L14.6 28.1L15.9 25.2L17.2 22.3L18.7 19.6L20.4 17L21 19.6L22.1 14.5L24 12.1L26 9.9L28.1 7.8L30.4 6.2L30.6 9.6L32.7 5L35 4.1L37.4 3.7L39.7 3.6L42 4L43 3L42 4L42.6 6.6L42.8 8.9L42.5 11L41.9 12.8L29.7 18.8L40.7 14.5L39 16L36.9 17.5L34.5 19L30.3 17.3L32 20.5L29.5 22.2L26.8 23.9L30.2 16.6L24.2 25.7L21.4 27.6L18.7 29.7L16 31.9Z" stroke-width=".6"/><path d="M14.5 31.3L14.6 28.5M17.3 27L17.2 23M20.4 22.9L20.4 17.8M23.8 19L24 13.1M27.6 15.2L28.1 8.9M31.6 11.6L32.5 5.9M35.9 8.2L37.1 4.3M14.5 31.3L18.1 29.9M17.3 27L23.2 25.9M20.4 22.9L28.2 22.3M23.8 19L33 19M27.6 15.2L37.4 15.9M31.6 11.6L40.4 12.7M35.9 8.2L41.8 8.8" stroke="#fbfbff" fill="none" stroke-width=".7"/><path d="M12.2 35.4 L16.3 28.6 L21 22.2 L26.5 16.3 L32.6 10.8 L38.6 6.3" stroke="#fbfbff" fill="none" stroke-width="1.3"/><path d="M8.6 43.5 L10.4 39.1 L12.2 35.4 L14.3 31.7" fill="none" stroke-width="2.4"/><path d="M6.500 46.500 9 42l1.500 1Z"/>`,
  fight: `<g transform="translate(24 0) scale(1 1) translate(-24 0)"><path d="M43.500 3.500 41 11 17.800 34.200l-3-3L38 8Z" stroke-width=".5"/><path d="M39.500 8.500 18 30" stroke="#fbfbff" fill="none" stroke-width="1"/><path d="M9.500 27.500c1.500-.8 2.700-.3 3.400.6l7.800 7.800c1 .8 1.400 2 .6 3.400-1.200-.3-1.900-.9-2.600-1.700L11.200 30.200c-.9-.7-1.500-1.500-1.700-2.700Z" stroke-width=".4"/><path d="m13 33.500 2.500 2.500-6.300 6.300-2.500-2.500Z" stroke-width=".4"/><path d="m11.800 35 2.200 2.200M10 36.800l2.200 2.200M8.300 38.500l2.200 2.200" stroke="#fbfbff" fill="none" stroke-width=".8"/><circle cx="6.700" cy="42.300" r="2.500" stroke="none"/></g><path d="M20.500 24 24 20.500 27.500 24 24 27.500Z" fill="#fbfbff" stroke="none" opacity=".0"/><g transform="translate(24 0) scale(-1 1) translate(-24 0)"><path d="M43.500 3.500 41 11 17.800 34.200l-3-3L38 8Z" stroke-width=".5"/><path d="M39.500 8.500 18 30" stroke="#fbfbff" fill="none" stroke-width="1"/><path d="M9.500 27.500c1.500-.8 2.700-.3 3.400.6l7.800 7.800c1 .8 1.400 2 .6 3.400-1.200-.3-1.900-.9-2.600-1.700L11.200 30.200c-.9-.7-1.500-1.500-1.700-2.700Z" stroke-width=".4"/><path d="m13 33.500 2.500 2.500-6.300 6.300-2.500-2.500Z" stroke-width=".4"/><path d="m11.800 35 2.200 2.200M10 36.800l2.200 2.200M8.300 38.500l2.200 2.200" stroke="#fbfbff" fill="none" stroke-width=".8"/><circle cx="6.700" cy="42.300" r="2.500" stroke="none"/></g>`,
  door: `<path fill-rule="evenodd" d="M7 44V21C7 10.500 14 4 24 4s17 6.500 17 17v23h-7V22c0-6.500-4-11-10-11s-10 4.500-10 11v22Z" stroke-width=".5"/><path d="M24 3.500V11M16.500 5.500l2.800 6.800M31.500 5.500l-2.800 6.800M10.500 11l5 4.800M37.500 11l-5 4.800M7 19.500h7M34 19.500h7M6.500 27.500H14M34 27.500h7.500M6.500 35.500H14M34 35.500h7.500" stroke="#fbfbff" fill="none" stroke-width="1"/><path d="M16.500 44V22c0-5 3-8.500 7.500-8.500V44Z" stroke-width=".4"/><path d="M19 17.500V44M21.600 14.500V44" stroke="#fbfbff" fill="none" stroke-width=".7"/><circle cx="22.700" cy="30" r=".9" fill="#fbfbff" stroke="none"/><path d="M4 45.500h40" fill="none" stroke-width="1.800"/>`,
  eye: `<path fill-rule="evenodd" d="M18.500 4a14.500 14.500 0 1 0 0 29 14.500 14.500 0 0 0 0-29Zm0 3.400a11.100 11.100 0 1 1 0 22.200 11.100 11.100 0 0 1 0-22.200Z" stroke-width=".3"/><path d="M11 18c.4-4 2.800-6.800 6.500-7.500M12.500 21.500c.3.900.7 1.600 1.200 2.200" fill="none" stroke-width="1.300"/><path d="m28 30.500 2.500-2.500 3 3-2.500 2.500Z" stroke-width=".4"/><path d="m31.500 34.500 3-3 9.300 9.500c1.500 2.200-.8 4.600-3 3Z" stroke-width=".5"/><path d="m34.500 34.500 6.500 6.500" stroke="#fbfbff" fill="none" stroke-width=".9"/>`,
  hand: `<path d="M16.500 45c-.3-4-2.200-6.500-4.700-9.500-2.300-2.800-4.600-6-6.600-8.300-1.700-2.100.7-4.300 3-3.100 2 1 3.700 2.800 5.600 4.300L12 12.500c-.4-2.900 3.200-3.500 3.900-.7L18.700 23l-.3-15.200c0-3 4-3.100 4.300-.1l1.200 15 2.600-13.500c.6-2.800 4.300-2.200 4 .7L29 24.200l4.300-9.300c1.200-2.400 4.300-1.200 3.500 1.400-1.600 5.300-2.800 9.500-3.300 14.200-.4 5.500-2.300 8.500-2.300 14.500Z" stroke-width=".5"/><path d="M13.800 28.400c1.800 1.600 3 3.300 3.500 5.600M19 26c3-1.300 6.500-1.200 9.500.2M18.500 31.500c3.500-2.700 7.500-3 11.500-1.700M13 17.500l2.200-.5M18.500 14h3.800M25.600 16l3.600.7M31.800 20l3 1.200" stroke="#fbfbff" fill="none" stroke-width=".9"/>`,
};
/** La bulle reste collée à ce qu'elle désigne : à droite s'il y a la place, sinon à gauche. */
function placeBubble() {
  const el = $('#prompt'); if (!near || el.hidden) return;
  if (near.pin) { const q = C.project(near.pin.x, near.pin.y, 0); if (!q) return; const w = el.offsetWidth, h = el.offsetHeight; el.classList.remove('left'); el.style.transform = `translate(${Math.max(6, Math.min(VW - w - 6, q.x - w / 2)).toFixed(1)}px, ${Math.max(70, Math.min(VH - h - 120, q.y)).toFixed(1)}px)`; return; }
  const o = C.project(near.sx ?? near.x, near.sy ?? near.y, near.view || near.gate ? 74 : near.foe ? 80 : near.npc ? 72 : 46); if (!o) return;
  const w = el.offsetWidth, h = el.offsetHeight, gap = (near.view || near.gate ? 52 : near.foe ? 58 : 34) * o.s, left = o.x + gap + w > VW - 8 && o.x - gap - w > 4, x = Math.max(6, Math.min(VW - w - 6, left ? o.x - gap - w : o.x + gap)), y = Math.max(70, Math.min(VH - h - 120, o.y - h * 0.62));
  el.classList.toggle('left', left); el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
}
/** Une seule cible à la fois : celle qu'on a touchée, sinon l'objectif suivi, sinon la plus proche. Elle ne change pas pour quelques pas d'écart. */
let picked = null;
function choose(p) {
  const l = things().map((t) => [t, Math.hypot((t.sx ?? t.x) - p.x, (t.sy ?? t.y) - p.y)]).filter(([t, d]) => d < t.reach).sort((a, b) => a[1] - b[1]); if (!l.length) { picked = null; return null; }
  const mine = l.find(([t]) => t.id === picked); if (mine) return mine[0]; picked = null;
  if (l.length > 1) { const o = huntGoal() || Story.objective(), goalOne = l.find(([t]) => Math.hypot(t.x - o.x, t.y - o.y) < 40), was = l.find(([t]) => t.id === near?.id); if (goalOne) return goalOne[0]; if (was && was[1] < l[0][1] + 16) return was[0]; }
  return l[0][0];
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
  el.className = near.quiet ? 'still' : ''; el.innerHTML = `${near.quiet ? '' : `<svg viewBox="0 0 48 48" fill="currentColor" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${DO[icon]}</svg>`}<span>${name ? `<small>${esc(name)}</small>` : ''}${near.quiet ? '' : `<b>${esc(near.id === 'lanterne' ? 'Ouvrir' : near.view ? 'Entrer' : near.verb)}</b>`}${near.shut ? `<b>${esc(near.name)}</b><small>${near.shut}</small>` : ''}${near.sub && !near.npc ? `<small>${esc(near.sub)}</small>` : ''}</span>`;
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
  const f = Explore.target(S.world) || huntGoal() || Story.objective(), dx = f.x - S.world.x, dy = f.y - S.world.y, el = $('#compass');
  el.querySelector('i').style.transform = `rotate(${(Math.atan2(dy, dx) - cam.yaw) * 57.3 + 90}deg)`;
  const t = f.text; if (el.querySelector('span').textContent !== t) el.querySelector('span').textContent = t;
}


/* ---------- Accès rapide : visible seulement hors du campement ---------- */
/** Le livre ouvert, en bas (image de Romain, découpée par tools/interface.py). [écran, action, nom, objet, sa place sur l'image : gauche, haut, largeur, hauteur, milieu du nom] */
const DOCK = [['collection', 'go', 'Équipe', 'equipe', 0, 25, 245, 225, 140], ['donjons', 'go', 'Combats', 'epee', 235, 45, 180, 200, 327], ['', '', '', 'lanterne', 415, -5, 115, 285, 472], ['spheres', 'go', 'Invoquer', 'sphere', 530, 80, 182, 165, 627], ['hameau', 'go', 'Menu', 'carnet', 722, 55, 219, 200, 815]];
/** Les feuilles volantes : elles n'arrivent que s'il y a quelque chose à prendre. */
const TODAY = [['jour', 'dayQuests', 'Quêtes du jour', 'grande'], ['connexion', 'login', 'Cadeau du jour', 'petite']];
let shown = 0;
function openBook() {
  const best = shown = S.campaign.best;
  $('#dock').innerHTML = `<img class="book" src="${artUrl('ui/hud-livre')}" alt="">${DOCK.map(([v, act, label, art, x, y, l, h, mid]) => !v ? `<span class="thing deco" aria-hidden="true" style="--x:${x};--y:${y};--l:${l};--h:${h}"><img src="${artUrl(`ui/hud-${art}`)}" alt=""><i class="flamme"></i></span>` : `<button class="thing" data-act="${act}" data-to="${v}" aria-label="${label}" style="--x:${x};--y:${y};--l:${l};--h:${h}"><img src="${artUrl(`ui/hud-${art}`)}" alt="">${label ? `<b style="--m:${mid - x}">${label}</b>` : ''}<span class="pip" hidden></span></button>`).join('')}`;
  $('#today').innerHTML = TODAY.filter(([v]) => isAvailable(v, best)).map(([v, act, label, art]) => `<button class="leaf ${art}" data-act="${act}" data-to="${v}" aria-label="${label}" hidden><img src="${artUrl(`ui/hud-${art}`)}" alt=""></button>`).join('');
  pips();
}
/** Une activité s'ouvre : elle arrive en grand, une par une, puis rejoint sa place. */
const NAMES = { arene: 'Récompenses', connexion: 'Cadeau du jour', equipement: 'Forge', donjons: 'Donjons', boutique: 'Boutique', jour: 'Quêtes du jour', vague: 'Déferlante', evenement: 'Événements' };
on('battleClosed', () => {
  const l = newOnes(shown, S.campaign.best); if (shown === S.campaign.best) return; openBook();
  const next = () => { if (blocked()) return void setTimeout(next, 700); const k = l.shift(); if (!k) return; const n = document.createElement('button'); n.className = 'arrival'; n.style.setProperty('--c', menuColor(k)); n.innerHTML = `<span class="rays"></span><span class="obj">${menuArt(k)}</span><small>${NAMES[k]}</small>`; document.body.append(n); sfx.reveal(2); const born = performance.now(); n.onclick = () => { if (performance.now() - born < 500) return; n.classList.add('off'); setTimeout(() => { n.remove(); next(); }, 320); }; };
  setTimeout(next, 500);
});
/** Mini-carte : le monde autour du héros, sous la même brume que la grande. La toucher ouvre la carte. */
const mini = { map: null, veil: null, at: 0, fog: -1 };
function miniMap(now) {
  const c = $('#mini canvas'), R = 128; if (now - mini.at < 160 || !c.offsetParent) return; mini.at = now;
  if (!mini.map) { mini.map = new Image(); mini.map.src = artUrl('lieux/carte') || ''; }
  if (mini.fog !== World.openCount()) { mini.fog = World.openCount(); mini.veil = veilOf(); }
  if (c.width !== R * 2) c.width = c.height = R * 2;
  const q = c.getContext('2d'), wide = 2700, p = S.world, X = (o) => R + (o.x - p.x) / wide * R * 2, Y = (o) => R + (o.y - p.y) / wide * R * 2;
  q.setTransform(1, 0, 0, 1, 0, 0); q.fillStyle = '#c9cbee'; q.fillRect(0, 0, R * 2, R * 2);
  for (const m of [mini.map, mini.veil]) if (m && (m.getContext || (m.complete && m.naturalWidth))) q.drawImage(m, X({ x: 0 }), Y({ y: 0 }), W.WIDTH / wide * R * 2, W.HEIGHT / wide * R * 2);
  const dot = (o, color, r, edge = 0) => { let x = X(o) - R, y = Y(o) - R; const d = Math.hypot(x, y), far = R - 20; if (d > far) { if (!edge) return; x *= far / d; y *= far / d; } q.beginPath(); q.arc(R + x, R + y, r, 0, 7); q.fillStyle = color; q.fill(); q.lineWidth = 4; q.strokeStyle = '#fff'; q.stroke(); };
  /** L'objectif : le losange orange de l'image, ramené au bord s'il est loin. */
  const star = (o) => { let x = X(o) - R, y = Y(o) - R; const d = Math.hypot(x, y), far = R - 30; if (d > far) { x *= far / d; y *= far / d; } q.save(); q.translate(R + x, R + y); q.rotate(Math.PI / 4); q.shadowColor = '#ff8a2a'; q.shadowBlur = 14; q.fillStyle = '#e8701c'; q.fillRect(-13, -13, 26, 26); q.shadowBlur = 0; q.lineWidth = 3; q.strokeStyle = '#ffd38a'; q.strokeRect(-9, -9, 18, 18); q.fillStyle = '#fff6da'; q.fillRect(-4, -4, 8, 8); q.restore(); };
  for (const t of things()) if (World.seen(Math.floor(t.x / W.WIDTH * World.FOG_N), Math.floor(t.y / W.HEIGHT * World.FOG_N))) { if (t.foe) dot(t, '#e8566f', 8); else if (t.view) dot(t, '#7a6bea', 7); else if (t.npc) dot(t, '#4bb58a', 7); }
  star(Explore.target(p) || huntGoal() || Story.objective());
  q.translate(R, R); q.rotate(Math.atan2(Math.sin(me.face ?? 0), -Math.cos(me.face ?? 0))); q.beginPath(); q.moveTo(0, -20); q.lineTo(14, 15); q.lineTo(0, 7); q.lineTo(-14, 15); q.closePath(); q.fillStyle = '#fff3d6'; q.fill(); q.lineWidth = 4; q.lineJoin = 'round'; q.strokeStyle = '#6b4a2c'; q.stroke();
}
/** Pastille sur les quêtes prêtes. */
function pips() {
  const day = readyToday(), all = readyCount(), news = hamletNews(), best = S.campaign.best, set = (q, on) => { const n = $(q); if (n) n.hidden = !on; };
  // Une alerte par rubrique : ce que les feuilles volantes montrent déjà n'est pas répété
  set('#compass .pip', all > (isAvailable('jour', best) ? day : 0)); set('#mini .pip', Explore.mapPip()); set('#dock [data-to="hameau"] .pip', news.boutique || (news.recompenses && !Daily.login().ready));
  set('#today [data-to="jour"]', day); set('#today [data-to="connexion"]', Daily.login().ready);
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
const FACE = { cercle: 0.22, arche: 0, tableau: -0.3 };
/** Un lieu de la ville, et ce qui y bouge : ailes du moulin, eau de la fontaine. */
const putPlace = (t) => { if (t.model) three.place(t.model[0], t.x, t.y, t.model[1], FACE[t.id] || 0); };
const living = (inside) => { for (const [k, x, y, a, s, h] of City.LIVING) if (inside(City.CENTER.x + x, City.CENTER.y + y, 320)) three.place(k, City.CENTER.x + x, City.CENTER.y + y, s, a, h); };
/** La lumière du moment. En combat, la nuit reste claire : on doit tout lire. */
function light(least = 0) { const h = skyAt(Date.now() / 1000, Story.beaten(1)); if (h.jour < least) h.jour = least; sky = sky ? { jour: sky.jour + Math.max(-0.02, Math.min(0.05, h.jour - sky.jour)), soir: sky.soir + Math.max(-0.02, Math.min(0.02, h.soir - sky.soir)) } : h; three.hour(sky.jour, sky.soir); }
let sky = null;
/** Coffres que l'on vient d'ouvrir : le couvercle se lève, la lumière sort, puis il disparaît. */
const lids = [];
export const openLid = (x, y, k = 1.05) => lids.push({ x, y, k, t: 0 });
function draw3d(dt) {
  /** Même appel que le dessin 2D, mais l'objet est posé dans le décor 3D (visible à l'image suivante). */
  const solid = (art, x, y, k = 1) => { if (!three.place(art.key, x, y, k)) baked(art, x, y, k); };
  const p = S.world, items = [], floors = [], overs = [], lights = [], tags = [], folk = [];
  const inside = (x, y, m = 130) => { const q = C.project(x, y); return !!q && q.v < C.FAR && Math.abs(q.x - VW / 2) < VW / 2 + m * q.s && q.y > -40 && q.y < VH + 260 * q.s; };
  // Le héros : son regard suit ses pas
  const mx = was ? p.x - was.x : 0, my = was ? p.y - was.y : 0, go = Math.hypot(mx, my), jump = Alive.air(); if (go > 0.4) me.face = Math.atan2(mx, my); was = { x: p.x, y: p.y };
  const sp = speech(); if (sp && sp.who) me.face = Math.atan2(sp.x - p.x, sp.y - p.y);
  folk.push({ id: 'heros', key: 'heros', look: HERO, x: p.x, y: p.y, h: World.lift(p.x, p.y) + jump.h, face: me.face ?? 0, bow: me.bow > 0.14, stride: jump.stride, sy: jump.sy, pace: me.moving ? Math.min(1, go / Math.max(0.001, dt) / W.SPEED) : 0 });
  World.propsIn(cam.x - 900, cam.y - C.FAR, cam.x + 900, cam.y + 700, (q) => { if (STILL.has(q.kind) && inside(q.x, q.y, 300)) three.place('p' + q.kind, q.x, q.y, q.s, (q.x % 7) * 0.12 - 0.4); });
  for (const n of World.map().nodes) if (inside(n.x, n.y) && World.isReady(n)) three.place('n' + n.kind, n.x, n.y, 1.05, n.kind === 'coffre' ? 0.15 : n.x % 6);
  for (const l of lids) { l.t += dt; three.place(['tresor1', 'tresor2', 'tresor3', 'tresor'][Math.min(3, Math.floor(l.t * 11))], l.x, l.y, l.k * (l.t > 1.5 ? Math.max(0.01, 1 - (l.t - 1.5) * 4) : 1), 0.15); } while (lids[0]?.t > 1.75) lids.shift();
  for (const l of World.landmarks) if (World.isOpen(l.zone) && inside(l.gx, l.gy, 700)) three.place('m' + l.id, l.gx, l.gy);
  Alive.scene(g, items, floors, three); Explore.draw({ g, items, floors, overs, lights, inside, clock, calm: calm.matches, baked: solid, place: three.place, ruban: three.ruban, mark });
  living(inside); for (const t of W.PLACES) if (inside(t.x, t.y, 480)) putPlace(t);
  for (const v of Villagers.tick(dt, p, three.health().level > 1 ? 5 : 8)) if (inside(v.x, v.y, 60)) folk.push({ id: v.id, key: v.id, look: v.look, idle: v.idle, x: v.x, y: v.y, face: v.face, pace: v.pace });
  const full = chest().full, quests = readyCount(), pin = (x, y, h, c) => overs.push(() => { const o = C.project(x, y, h); if (o) mark(o.x, o.y, c); });
  for (const t of things()) {
    if (!inside(t.x, t.y, 200)) continue;
    const far = Math.hypot(t.x - p.x, t.y - p.y), reach = t.view || t.gate ? 300 : t.npc ? 210 : 300; t.show = Math.min(1, (reach - far) / 70); if (t.tag && t.show > 0 && t.id !== nearId() && !document.body.classList.contains('open-menu')) tags.push(t);
    const near = far < 260 ? Math.atan2(p.x - t.x, p.y - t.y) : 0.3;
    if (t.view) { if ((t.id === 'lanterne' && full) || (t.id === 'tableau' && quests)) pin(t.sx, t.sy, t.id === 'lanterne' ? 112 : 126); }
    else if (t.gate) { three.place('barche', t.x, t.y, 0.8); if (t.verb === 'Reprendre') pin(t.x, t.y, 122); }
    else if (t.lamp) { three.place('blanterne', t.x, t.y, 0.7); if (t.ready) pin(t.x, t.y, 168); }
    else if (t.npc) { folk.push({ id: t.id, key: t.id, look: FOLK[t.npc], idle: 'Idle_Talking_Loop', x: t.x, y: t.y, face: near }); if (t.sign && !sp) pin(t.x, t.y, 118, t.sign === 'rendre' ? '#9ff0b4' : '#ffd257'); }
    else if (t.spot) { floors.push([() => { g.globalAlpha = 0.5 + Math.sin(clock * 3 + t.x) * 0.25; g.strokeStyle = '#ffe7ac'; g.lineWidth = 3; g.beginPath(); g.arc(t.x, t.y, 25, 0, 7); g.stroke(); g.globalAlpha = 1; }, t.x, t.y]); pin(t.x, t.y, 30, '#ffe7ac'); }
    else if (t.foe) { const us = t.foe.units, lead = us.find((u) => u.boss) || us[0]; [lead, ...us.filter((u) => u !== lead).slice(0, 2)].forEach((u, i) => { const look = foeLook(u.sp, !!u.boss); folk.push({ id: t.id + i, key: `${u.sp.id}${!!u.boss}`, look, x: t.x + [0, -66, 66][i], y: t.y - (i ? 26 : 0), face: near, tall: u.boss ? 1.55 : 1 }); }); if (far < 420) pin(t.x, t.y, lead.boss ? 190 : 124, '#ff9a85'); }
  }
  three.mist(fogs); light(); three.render(dt, cam, folk);
  Land.use(g, dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, VW, VH);
  if (goal) floors.push([() => { g.globalAlpha = 0.7; g.strokeStyle = '#ffe7ac'; g.lineWidth = 3; g.beginPath(); g.arc(goal.x, goal.y, 17 + Math.sin(clock * 7) * 3, 0, 7); g.stroke(); g.globalAlpha = 1; }, goal.x, goal.y]);
  for (const [fn, x, y] of floors) { const q = C.project(x, y); if (q) { C.lay(g, dpr, x, y, q); fn(); } }
  const row = items.map(([y, fn, x]) => ({ q: C.project(x, y), x, y, fn })).filter((o) => o.q && o.q.v < C.FAR);
  row.sort((a, b) => b.q.v - a.q.v);
  for (const o of row) { C.stand(g, dpr, o.x, o.y, o.q); o.fn(); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0); for (const fn of overs) fn(); Alive.over(g);
  { const o = Explore.carried(); if (o) three.place(o.key, p.x, p.y, o.s, 0, 122); }
  hud(p, tags);
}

/** Combat dans le décor 3D : mêmes lieux, mêmes arbres, les corps en volume, les effets par-dessus. */
let warmed = null;
function duel3d(dt) {
  const A = Duel.center(), inside = (x, y, m = 200) => { const q = C.project(x, y); return !!q && q.v < C.FAR && Math.abs(q.x - VW / 2) < VW / 2 + m * q.s && q.y > -80 && q.y < VH + 260 * q.s; };
  for (const l of World.landmarks) if (inside(l.gx, l.gy, 700) && !Duel.inArena(l.gx, l.gy)) three.place('m' + l.id, l.gx, l.gy);
  living(inside); for (const t of W.PLACES) if (inside(t.x, t.y, 480)) putPlace(t);
  World.propsIn(cam.x - 900, cam.y - C.FAR, cam.x + 900, cam.y + 700, (q) => { if (STILL.has(q.kind) && inside(q.x, q.y, 300) && !Duel.inArena(q.x, q.y)) three.place('p' + q.kind, q.x, q.y, q.s, 0); });
  Duel.solid(true); three.flies([]); if (A !== warmed) { warmed = A; three.warm(); } for (const s of Duel.takeSpells()) three.spell(s); three.mist(W.ZONES.map(() => 0)); light(1); three.render(dt, cam, Duel.cast(), { x: A.x, y: A.y, open: 0.34 });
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
  if (!duel) Explore.draw({ g, items, floors, overs, lights, inside, clock, calm: calm.matches, baked, mark });
  for (const l of World.landmarks) if ((duel ? !Duel.inArena(l.x, l.y) : World.isOpen(l.zone)) && inside(l.gx, l.gy, 400)) { items.push([l.gy - 8, () => baked(Art.markArt(l.id), l.gx, l.gy, 3), l.gx, 'haut']); lights.push([l.x, l.y, 300, 0.95, 110]); }
  const full = chest().full, quests = readyCount();
  for (const t of duel ? [] : things()) {
    if (!inside(t.x, t.y, 200)) continue;
    const face = (C.local(t.x, t.y)[0] > 0 ? -1 : 1);
    // Un nom n'apparaît qu'en approchant, en fondu.
    const far = Math.hypot(t.x - p.x, t.y - p.y), reach = t.view || t.gate ? 300 : t.npc ? 210 : 300; t.show = Math.min(1, (reach - far) / 70); if (t.tag && t.show > 0) tags.push(t);
    if (t.view) {
      items.push([t.y, () => { baked(Art.placeArt(t.id), t.x, t.y, 0.8); if ((t.id === 'lanterne' && full) || (t.id === 'tableau' && quests)) mark(t.x, t.y - (t.id === 'lanterne' ? 210 : 96)); }, t.x, 'haut']);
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
  const jump = Alive.air(), hero = () => { sprite(Art.actor(Art.heroLook(S.hero.cls)), p.x, p.y - World.lift(p.x, p.y), 96, me.dir, hop(me.step, me.moving) + jump.h, me.moving ? me.step : null, jump);  };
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
  for (const b of bits) {
    const o = C.project(b.x, b.y, b.h); if (!o) continue;
    g.globalAlpha = Math.min(1, b.t * 2);
    if (b.text) { g.font = "400 16px 'Crimson Text', serif"; g.lineWidth = 4; g.strokeStyle = '#0d1a20'; g.strokeText(b.text, o.x, o.y); g.fillStyle = '#ffe7ac'; g.fillText(b.text, o.x, o.y); } else { g.fillStyle = '#ffe09a'; g.beginPath(); g.arc(o.x, o.y, 3, 0, 7); g.fill(); }
  }
  g.globalAlpha = 1;
  // Joystick : un simple rond, sous le doigt pendant le déplacement
  if (stick?.on && !blocked()) { const jx = stick.x, jy = stick.y; g.globalAlpha = 0.3; g.fillStyle = '#f3e7c6'; g.beginPath(); g.arc(jx, jy, 52, 0, 7); g.fill(); g.globalAlpha = 0.85; g.beginPath(); g.arc(jx + (stick.dx || 0) * 52, jy + (stick.dy || 0) * 52, 23, 0, 7); g.fill(); g.globalAlpha = 1; }
}
/** Hauteur de l'étiquette au-dessus du sol, selon ce qu'elle nomme. */
const TOP = { lanterne: 82, cercle: 92, tente: 150, forge: 142, arche: 150, tableau: 118 };
function label(t) {
  const h = t.view ? TOP[t.id] : t.gate ? 142 : t.lamp ? 172 : t.npc ? 118 : (t.foe?.units.some((u) => u.boss) ? 205 : 128), o = C.project(t.sx ?? t.x, t.sy ?? t.y, h); if (!o) return;
  const big = t.view || t.gate, px = big ? 16 : 13.5; g.font = `400 ${px}px 'Crimson Text', serif`;
  const w = g.measureText(t.tag).width;
  if (big && o.x > -70 && o.x < VW + 70) o.x = Math.min(VW - w / 2 - 12, Math.max(w / 2 + 12, o.x));   // un lieu à moitié visible garde son nom entier
  // Écrit sur la scène, comme le nom du héros : ni plaque ni cadre
  g.lineJoin = 'round'; g.lineWidth = 3.6; g.strokeStyle = '#141534a0'; g.strokeText(t.tag, o.x, o.y + px * 0.35); g.lineWidth = 1.6; g.strokeStyle = '#141534'; g.strokeText(t.tag, o.x, o.y + px * 0.35);
  g.fillStyle = t.hot ? '#ffc2b4' : '#fff1cd'; g.fillText(t.tag, o.x, o.y + px * 0.35);
}
function mark(x, y, color = '#ffd257') { const b = y + Math.sin(clock * 3) * 4, k = 1 + Math.sin(clock * 5) * 0.08, l = g.createRadialGradient(x, b, 1, x, b, 26); l.addColorStop(0, '#fff6d0d0'); l.addColorStop(0.35, '#ffdf8a66'); l.addColorStop(1, '#ffdf8a00'); g.fillStyle = l; g.fillRect(x - 26, b - 26, 52, 52); g.fillStyle = color; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = (i % 2 ? 3.6 : i % 4 ? 9 : 14) * k; g.lineTo(x + Math.sin(a) * r, b - Math.cos(a) * r); } g.closePath(); g.fill(); g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(x, b, 2.6, 0, 7); g.fill(); }

let closeUp = 1, hidden = 0;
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
  clock += dt; round++;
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
  // Un écran couvre le monde : inutile de le redessiner dessous
  if (document.body.classList.contains('panel') || $('#dialog').open) { if (++hidden > 3) return; } else hidden = 0;
  if (three) draw3d(dt); else draw(); compass(); miniMap(performance.now()); placeBubble(); speechAt(); if (ms < 200) ease(ms);
}
function size(keep) {
  VW = innerWidth; VH = fullHeight(); if (keep !== true) dpr = Math.min(2, devicePixelRatio || 1); C.lens(VW, VH);
  three?.size(VW, VH);
  cv.width = VW * dpr; cv.height = VH * dpr; dark.width = Math.ceil(VW / 4); dark.height = Math.ceil(VH / 4);
}

/* ---------- Carte : chaque zone se dévoile d'un bloc, en s'ouvrant ---------- */
/** Nuages posés sur les zones fermées, chacune d'un seul tenant (demande de Romain). Refait seulement quand une zone s'ouvre. */
let veiled = null, veiledAt = -1;
function veilOf() {
  if (veiledAt === World.openCount()) return veiled; veiledAt = World.openCount();
  const n = 64, k = 9, c = veiled = document.createElement('canvas'), t = c.getContext('2d'), m = document.createElement('canvas'), q = m.getContext('2d'), shut = (i, j) => !World.isOpen(World.zoneAt((i + 0.5) / n * W.WIDTH, (j + 0.5) / n * W.HEIGHT)), grid = Array.from({ length: n * n }, (_, i) => shut(i % n, Math.floor(i / n))); c.width = c.height = n * k; m.width = m.height = n; q.fillStyle = '#d5d6f2';
  grid.forEach((s, i) => { if (s) q.fillRect(i % n, Math.floor(i / n), 1, 1); });
  t.imageSmoothingQuality = 'high'; t.drawImage(m, 0, 0, c.width, c.height);
  // Relief des nuages : des boules claires et ombrées, toujours les mêmes
  for (let u = 0; u < n * n * 1.3; u++) { const a = Math.sin(u * 12.9898) * 43758.5453, b = Math.sin(u * 78.233) * 12543.123, x = (a - Math.floor(a)) * n, y = (b - Math.floor(b)) * n, i = Math.floor(x), j = Math.floor(y); if (!grid[j * n + i]) continue; const r = k * (0.8 + (u % 7) * 0.2), g2 = t.createRadialGradient(x * k - r * 0.25, y * k - r * 0.4, 0, x * k, y * k, r); g2.addColorStop(0, 'rgba(255,255,255,.75)'); g2.addColorStop(0.6, 'rgba(236,236,255,.35)'); g2.addColorStop(1, 'rgba(150,152,205,0)'); t.fillStyle = g2; t.fillRect(x * k - r, y * k - r, r * 2, r * 2); }
  return c;
}
const PIN = { f: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4l11 11M20 4 9 15M6 13l5 5M18 13l-5 5M7 17l-3 3M17 17l3 3"/></svg>', x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round"><path d="M12 3 21 12 12 21 3 12Z"/><path d="M12 8.500 15.500 12 12 15.500 8.500 12Z" fill="currentColor"/></svg>', c: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round"><path d="M4 11V8a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v3ZM4 11h16v8H4ZM12 10v4"/></svg>', g: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V11a7 7 0 0 1 14 0v10M3 21h18M12 12v5M9.500 14.500 12 12l2.500 2.500"/></svg>' };
/** La carte (js/ui/atlas.js) : le lavis et l'encre là-bas, ici ce qu'on y pose. Les zones encore fermées gardent leur nom, et le palier qui les ouvre. */
let mapAgain = false;
function mapHtml() {
  World.discover(); const f = World.stagePos(S.campaign.best), next = World.openCount(), here = City.inCity(S.world.x, S.world.y) ? { x: City.CITY.x, y: City.CITY.y + 1450 } : { x: S.world.x, y: S.world.y }, pin = (o, k, t) => ({ x: o.x, y: o.y, far: k !== 'f', html: `<span class="pinm ${k}" role="img" aria-label="${t}">${PIN[k]}</span>` });
  const marks = [
    ...Explore.mapDots().map((s) => pin(s, s.chest ? 'c' : 'x', s.chest ? 'Coffre' : 'Énigme')),
    { x: City.CITY.x, y: City.CITY.y, html: `<button class="repere hameau" data-act="travel" data-id="ville" aria-label="Aller à ${City.CITY.name}"><img src="${artUrl('lieux/repere-hameau')}" alt=""><b>${City.CITY.name}</b></button>` },
    ...W.ZONES.map((z, i) => ({ x: z.at[0], y: z.at[1] - 240, html: World.isOpen(i) ? `<button class="lieu-n${Math.hypot(f.x - z.at[0], f.y - z.at[1]) < 2400 ? ' haut' : ''}" data-act="zoneInfo" data-i="${i}">${esc(z.name)}<small>${Explore.zoneLine(i)}</small></button>` : `<button class="lieu-n shut ${i === next ? 'next' : ''}" data-vers="1">${esc(z.name)}<small>${i === next ? (S.campaign.best >= z.from ? 'À suivre' : `À suivre : palier ${z.from}`) : `Palier ${z.from}`}</small></button>` })),
    ...World.landmarks.filter((l) => World.found(l.id) && World.isOpen(l.zone)).map((l) => ({ x: l.x, y: l.y, html: `<button class="repere" data-act="travel" data-id="${l.id}" aria-label="Voyager vers ${esc(l.name)}"><img src="${artUrl(`lieux/repere-${l.id}`)}" alt=""><b>${esc(l.name)}</b></button>` })),
    ...(World.isOpen(World.zoneAt(f.x, f.y)) ? [pin(f, 'f', 'Combat')] : []),
    { ...here, me: true, html: `<span class="moi" role="img" aria-label="Toi"><img src="${artUrl('ui/hud-portrait') || ''}" alt=""></span>` },
  ], again = mapAgain; mapAgain = true;
  setTimeout(() => Atlas.mount($('.scene.carte'), marks, again), 0);
  return Atlas.page(marks, Explore.worldLine());
}

export function init() {
  cv = $('#world'); g = cv.getContext('2d'); dark = document.createElement('canvas'); dg = dark.getContext('2d');
  World.place(); size(); wake3d(); openBook();    // un lieu choisi, ou un toucher à côté : le menu se referme
 
  setInterval(() => { if (document.hidden) return; pips(); }, 2000);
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
action('map', () => { mapAgain = false; openDialog(mapHtml, backdrop('foret')); });
/** Du coffre au combat : la boussole montre le palier à gagner ; s'il est à deux pas, la préparation s'ouvre. */
let hunt = false;
on('battleClosed', () => { hunt = false; });
const huntGoal = () => { const at = World.stagePos(S.campaign.best); return hunt && World.isOpen(World.zoneAt(at.x, at.y)) ? { ...at, text: `Palier ${S.campaign.best}` } : null; };
action('hunt', () => { hunt = true; action.run('leavePanel'); const g = huntGoal(); if (g && Math.hypot(g.x - S.world.x, g.y - S.world.y) < 200) prepare(); });
action('travel', ({ id }) => { if (World.travel(id)) { goal = goalAct = null; picked = null; closeDialogs(); action.run('leavePanel'); sfx.skill(); } });
