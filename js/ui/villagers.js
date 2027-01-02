// La vie de la ville : des habitants sans dialogue qui vont d'un lieu à l'autre par les rues, s'arrêtent, bavardent, travaillent.
import * as W from '../data/world-config.js';
import { inCity } from '../data/city.js';
import * as World from '../systems/world.js';

const at = (dx, dy) => ({ x: W.CAMP.x + dx, y: W.CAMP.y + dy }), rnd = (a, b) => a + Math.random() * (b - a);
/** Allures : mêmes réglages que js/ui3d/people.js (LOOKS). */
const L = (corps, taille, carrure, coiffe, barbe, cheveux, peau, habit, tenue, cape = 1) => ({ corps, taille, carrure, coiffe, barbe, cheveux, peau, yeux: (cheveux + peau) % 6, habit, tenue, cape });
const FOLKS = [
  // Au travail : ils gardent leur poste
  { look: L(0, 2, 3, 4, 1, 1, 4, 2, 5), post: [-1440, 250, 2.9], idle: 'TreeChopping_Loop' }, { look: L(1, 1, 3, 2, 0, 7, 1, 2, 6), post: [-225, 975, 0.7], idle: 'Idle_Talking_Loop' }, { look: L(0, 0, 3, 0, 1, 3, 2, 2, 2), post: [300, 985, -0.7], idle: 'Idle_Talking_Loop' },
  { look: L(0, 1, 2, 4, 1, 2, 3, 2, 5), post: [-1560, 250, 0.4], idle: 'TreeChopping_Loop' }, { look: L(1, 0, 1, 1, 0, 4, 0, 2, 7), post: [1215, 235, 0.9], idle: 'Idle_Talking_Loop' }, { look: L(0, 2, 1, 2, 0, 1, 2, 2, 1), post: [1270, 270, -2.2], idle: 'Idle_Talking_Loop' },
  // En promenade
  { look: L(1, 2, 1, 1, 0, 0, 5, 2, 7) }, { look: L(0, 3, 0, 0, 0, 5, 0, 2, 4) }, { look: L(1, 1, 0, 2, 0, 3, 3, 2, 0) }, { look: L(0, 2, 2, 3, 0, 0, 6, 2, 1) }, { look: L(0, 1, 1, 4, 1, 6, 1, 2, 3, 0) }, { look: L(1, 2, 2, 2, 0, 2, 4, 2, 6) }, { look: L(0, 0, 1, 1, 0, 7, 1, 2, 4) }, { look: L(1, 1, 1, 0, 0, 5, 2, 2, 5) }, { look: L(0, 3, 2, 2, 1, 0, 3, 2, 7) }, { look: L(1, 0, 0, 4, 0, 1, 5, 2, 2) }, { look: L(0, 2, 0, 1, 0, 4, 0, 2, 0) },
];
let list = null;
/** Les rues et les deux places qu'elles relient : on flâne de place en place. */
const LINKS = { cercle: ['place', 'sanctuaire'], arche: ['place', 'ruines'], tente: ['place', 'guilde'], forge: ['place', 'forge'], sud: ['place', 'marche'], quaiouest: ['forge', 'marche'], quaiest: ['guilde', 'marche'], ronde: ['sanctuaire', 'forge'] };
const road = (k) => World.map().trails.find((t) => t.spur === k).pts;
/** Nouvelle promenade depuis la place où l'on est. */
function plan(v) { const all = Object.entries(LINKS).filter(([k, l]) => l.includes(v.at) && k !== v.by), [k, l] = all[Math.floor(Math.random() * all.length)] || Object.entries(LINKS).find(([, q]) => q.includes(v.at)), back = l[1] === v.at, side = rnd(-46, 46), pts = road(k), way = back ? [...pts].reverse() : pts; v.way = way.slice(5, -Math.round(rnd(4, 7))).filter((_, i) => i % 2 === 0).map((p, i) => ({ x: p.x + side + Math.sin(i * 0.8 + side) * 10, y: p.y + side * 0.6 })); v.at = l[back ? 0 : 1]; v.by = k; }
function wake() { const all = Object.entries(LINKS); list = FOLKS.map((f, i) => { const v = { ...f, id: 'gens' + i, pace: 0, wait: rnd(0, 5), speed: rnd(68, 96) }; if (f.post) { const p = at(f.post[0], f.post[1]); v.x = p.x; v.y = p.y; v.face = f.post[2]; } else { const [k, l] = all[i % all.length], pts = road(k), p = pts[Math.floor(pts.length * rnd(0.35, 0.7))]; v.x = p.x; v.y = p.y; v.face = rnd(0, 6); v.at = l[1]; v.by = k; v.way = pts.slice(Math.floor(pts.length * 0.72), -5).map((q) => ({ ...q })); } return v; }); }
/** Avance les habitants et renvoie ceux qui sont assez proches pour être vus. busy : personne ne bouge pendant un dialogue. */
export function tick(dt, p, max = 8) {
  if (!inCity(p.x, p.y, 1.3)) return [];
  if (!list) wake();
  const close = list.map((v) => [Math.hypot(v.x - p.x, v.y - p.y), v]).filter(([d]) => d < 1100).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
  for (const v of close) {
    if (v.post) continue;
    const near = Math.hypot(p.x - v.x, p.y - v.y) < 62; v.pace = 0;
    if (near) { v.face = Math.atan2(p.x - v.x, p.y - v.y); continue; }                                      // on se salue du regard
    if (v.wait > 0) { v.wait -= dt; const mate = list.find((o) => o !== v && !o.post && o.wait > 0 && Math.hypot(o.x - v.x, o.y - v.y) < 90); if (mate) v.face = Math.atan2(mate.x - v.x, mate.y - v.y); continue; }
    if (!v.way?.length) { plan(v); if (!v.way.length) { v.wait = 2; continue; } }
    const q = v.way[0], dx = q.x - v.x, dy = q.y - v.y, d = Math.hypot(dx, dy); if (d < 14) { v.way.shift(); if (!v.way.length) v.wait = rnd(4, 13); continue; }
    const o = { x: v.x, y: v.y }, k = v.speed * dt; World.move(o, dx / d * k, dy / d * k); const go = Math.hypot(o.x - v.x, o.y - v.y); if (go < k * 0.25 && (v.stuck = (v.stuck || 0) + dt) > 0.7) { v.way.shift(); v.stuck = 0; } else if (go >= k * 0.25) v.stuck = 0;
    v.x = o.x; v.y = o.y; v.face = Math.atan2(dx, dy); v.pace = v.speed / W.SPEED;
  }
  return close.slice(0, max);
}
