// La vie du hameau : des habitants sans dialogue qui vont d'un lieu à l'autre par les sentiers, s'arrêtent, bavardent, travaillent.
import * as W from '../data/world-config.js';
import * as World from '../systems/world.js';

const at = (dx, dy) => ({ x: W.CAMP.x + dx, y: W.CAMP.y + dy }), rnd = (a, b) => a + Math.random() * (b - a);
/** Allures : mêmes réglages que js/ui3d/people.js (LOOKS). */
const L = (corps, taille, carrure, coiffe, barbe, cheveux, peau, habit, tenue, cape = 1) => ({ corps, taille, carrure, coiffe, barbe, cheveux, peau, yeux: (cheveux + peau) % 6, habit, tenue, cape });
const FOLKS = [
  // Au travail : ils gardent leur poste
  { look: L(0, 2, 3, 4, 1, 1, 4, 2, 5), post: [-522, 262, -2.6], idle: 'TreeChopping_Loop' }, { look: L(1, 1, 3, 2, 0, 7, 1, 2, 6), post: [-228, 118, 0.5], idle: 'Idle_Talking_Loop' }, { look: L(0, 0, 3, 0, 1, 3, 2, 2, 2), post: [-690, 175, 1.6], idle: 'TreeChopping_Loop' },
  // En promenade
  { look: L(1, 2, 1, 1, 0, 0, 5, 2, 7) }, { look: L(0, 3, 0, 0, 0, 5, 0, 2, 4) }, { look: L(1, 1, 0, 2, 0, 3, 3, 2, 0) }, { look: L(0, 2, 2, 3, 0, 0, 6, 2, 1) }, { look: L(0, 1, 1, 4, 1, 6, 1, 2, 3, 0) },
];
let list = null;
const spurs = () => World.map().trails.filter((t) => t.spur);
/** Nouvelle promenade : retour à la place par son sentier, puis un autre sentier. */
function plan(v) { const all = spurs(), next = all.filter((t) => t.spur !== v.at), t = next[Math.floor(Math.random() * next.length)], back = v.at ? [...all.find((k) => k.spur === v.at).pts].reverse() : [], side = rnd(-26, 26), stop = Math.floor(t.pts.length * rnd(0.55, 0.92)); v.way = [...back.slice(Math.floor(back.length * (1 - (v.cut || 1)))), ...t.pts.slice(3, stop)].filter((_, i) => i % 2 === 0).map((p, i) => ({ x: p.x + side + Math.sin(i * 0.8 + side) * 10, y: p.y + side * 0.6 })); v.at = t.spur; v.cut = stop / t.pts.length; }
function wake() { const all = spurs(); list = FOLKS.map((f, i) => { const v = { ...f, id: 'gens' + i, pace: 0, wait: rnd(0, 5), speed: rnd(68, 96) }; if (f.post) { const p = at(f.post[0], f.post[1]); v.x = p.x; v.y = p.y; v.face = f.post[2]; } else { const t = all[i % all.length], k = Math.floor(t.pts.length * 0.6), p = t.pts[k]; v.x = p.x; v.y = p.y; v.face = rnd(0, 6); v.at = t.spur; v.cut = 0.6; } return v; }); }
/** Avance les habitants et renvoie ceux qui sont assez proches pour être vus. busy : personne ne bouge pendant un dialogue. */
export function tick(dt, p, max = 8) {
  if (Math.hypot(p.x - W.CAMP.x, p.y - W.CAMP.y) > 1900) return [];
  if (!list) wake();
  for (const v of list.slice(0, max)) {
    if (v.post) continue;
    const near = Math.hypot(p.x - v.x, p.y - v.y) < 62; v.pace = 0;
    if (near) { v.face = Math.atan2(p.x - v.x, p.y - v.y); continue; }                                      // on se salue du regard
    if (v.wait > 0) { v.wait -= dt; const mate = list.find((o) => o !== v && !o.post && o.wait > 0 && Math.hypot(o.x - v.x, o.y - v.y) < 90); if (mate) v.face = Math.atan2(mate.x - v.x, mate.y - v.y); continue; }
    if (!v.way?.length) { plan(v); if (!v.way.length) { v.wait = 2; continue; } }
    const q = v.way[0], dx = q.x - v.x, dy = q.y - v.y, d = Math.hypot(dx, dy); if (d < 14) { v.way.shift(); if (!v.way.length) v.wait = rnd(4, 13); continue; }
    const o = { x: v.x, y: v.y }, k = v.speed * dt; World.move(o, dx / d * k, dy / d * k); const go = Math.hypot(o.x - v.x, o.y - v.y); if (go < k * 0.25 && (v.stuck = (v.stuck || 0) + dt) > 0.7) { v.way.shift(); v.stuck = 0; } else if (go >= k * 0.25) v.stuck = 0;
    v.x = o.x; v.y = o.y; v.face = Math.atan2(dx, dy); v.pace = v.speed / W.SPEED;
  }
  return list.slice(0, max);
}
