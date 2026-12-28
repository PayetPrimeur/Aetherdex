// Règles du monde : contrées, brume, chemin, collisions, ressources. Sans affichage.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import { seeded, randInt } from '../core/rng.js';
import * as W from '../data/world-config.js';
import { EXTRAS } from '../data/zones-config.js';
import { idleRates } from '../core/formulas.js';
import { TYPE_KEYS } from '../data/types.js';
import { byId } from '../data/catalog-provider.js';
import { eventMult } from '../data/events-config.js';
import { grant, track } from './progression.js';

const CAMP_TOP = W.HEIGHT - W.CAMP_H;
export const zoneTop = (i) => CAMP_TOP - (i + 1) * W.ZONE_H;
/** Zone d'une ordonnée : -1 = campement. */
export const zoneAt = (y) => (y >= CAMP_TOP ? -1 : Math.min(W.ZONES.length - 1, Math.floor((CAMP_TOP - y) / W.ZONE_H)));
/** Une zone s'ouvre quand son palier est atteint et, si la précédente a une lanterne, quand elle est rallumée. */
export const isOpen = (i) => i < 0 || (S.campaign.best >= W.ZONES[i].from && (i === 0 || !EXTRAS[W.ZONES[i - 1].id]?.lamp || S.zones.lit.includes(W.ZONES[i - 1].id)) && isOpen(i - 1));
export const openCount = () => W.ZONES.filter((_, i) => isOpen(i)).length;
/** Limite nord accessible : au-delà, la brume. */
export const fogY = () => zoneTop(openCount() - 1);

/** Le sentier serpente du campement vers le nord. */
export function pathX(y) {
  const k = Math.min(1, Math.max(0, (CAMP_TOP + 160 - y) / 500));
  return W.WIDTH / 2 + k * (Math.sin(y / 390) * 270 + Math.sin(y / 163) * 55);
}

/** Position du groupe ennemi d'un palier : chaque victoire le fait reculer vers le nord. */
export function stagePos(stage) {
  const i = W.ZONES.findLastIndex((z) => stage >= z.from), z = W.ZONES[i], next = W.ZONES[i + 1];
  const n = next ? next.from - z.from : 25, k = next ? stage - z.from : (stage - z.from) % n;
  const y = zoneTop(i) + W.ZONE_H * (1 - (k + 0.6) / (n + 0.4));
  return { x: pathX(y), y };
}

/** Monument repère de chaque zone : { zone, name, x, y, r }. */
export const landmarks = W.ZONES.map((z, zone) => { const y = zoneTop(zone) + W.ZONE_H * z.landmark.f + 40; return { zone, id: z.id, name: z.landmark.name, x: Math.round(Math.min(W.WIDTH - 190, Math.max(190, pathX(y) + z.landmark.side * 430))), y: Math.round(y), r: 74 }; });

/* ---------- Décor et ressources, toujours identiques (graine fixe) ---------- */
function build() {
  const rng = seeded(2027), props = [], nodes = [];
  const clear = (x, y, r) => landmarks.every((l) => Math.hypot(l.x - x, (l.y - 40 - y) * 1.2) > 120 + r) && props.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 > (r + W.PROP_R[p.kind]) ** 2) && nodes.every((n) => (n.x - x) ** 2 + (n.y - y) ** 2 > 90 ** 2);
  W.ZONES.forEach((z, i) => {
    const top = zoneTop(i);
    for (const [kind, n] of Object.entries(W.NODES_PER_ZONE)) for (let k = 0; k < n; k++) {
      for (let t = 0; t < 60; t++) {
        const y = top + 60 + rng() * (W.ZONE_H - 120), side = rng() < 0.5 ? -1 : 1;
        const x = pathX(y) + side * (kind === 'coffre' ? 260 + rng() * 260 : 70 + rng() * 380);
        if (x < 90 || x > W.WIDTH - 90 || !clear(x, y, 60)) continue;
        nodes.push({ id: `${z.id}-${kind}-${k}`, kind, zone: i, x: Math.round(x), y: Math.round(y) });
        break;
      }
    }
    const bag = Object.entries(z.props).flatMap(([k, n]) => Array(n).fill(k));
    for (let k = 0; k < 130; k++) {
      const y = top + rng() * W.ZONE_H, x = 30 + rng() * (W.WIDTH - 60), kind = bag[Math.floor(rng() * bag.length)];
      if (Math.abs(x - pathX(y)) > 95 && clear(x, y, 46)) props.push({ kind, x: Math.round(x), y: Math.round(y), s: 0.8 + rng() * 0.5, v: Math.floor(rng() * 3) });
    }
  });
  // Lisière d'arbres autour du campement, ouverte sur le sentier.
  for (let k = 0; k < 90; k++) {
    const x = 30 + rng() * (W.WIDTH - 60), y = CAMP_TOP + rng() * W.CAMP_H, d = Math.hypot((x - W.CAMP.x) / 1.05, y - W.CAMP.y);
    if (d > 410 && Math.abs(x - pathX(y)) > 100 && clear(x, y, 40)) props.push({ kind: rng() < 0.75 ? 'sapin' : 'buisson', x: Math.round(x), y: Math.round(y), s: 0.9 + rng() * 0.5, v: Math.floor(rng() * 3) });
  }
  // Un lieu de zone chasse les ressources posées dessus : elles se décalent sur le côté, sans changer d'identifiant.
  W.ZONES.forEach((z, i) => {
    const e = EXTRAS[z.id]; if (!e) return;
    for (const o of [...e.detours, e.expedition]) {
      const y = zoneTop(i) + W.ZONE_H * o.f, x = Math.min(W.WIDTH - 110, Math.max(110, pathX(y) + o.side * (o === e.expedition ? 300 : 320)));
      for (const n of nodes) if (Math.hypot(n.x - x, n.y - y) < 125) { n.x = Math.round(x + (x > W.WIDTH / 2 ? -150 : 150)); n.y = Math.round(n.y + 40); }
    }
  });
  return { props, nodes };
}
let made = null;
export const map = () => (made ||= build());

/** Retire les décors posés sur des lieux d'exploration. Appelé une seule fois, par explore.js. */
export function carve(points) {
  const m = map();
  // Un décor haut se dresse vers le nord : on dégage aussi plus au sud.
  m.props = m.props.filter((p) => !points.some((q) => Math.abs(q.x - p.x) < q.r + W.PROP_R[p.kind] + 12 && p.y - q.y < q.r + (W.PROP_R[p.kind] ? (q.r > 60 ? 95 : 30) : 8) && q.y - p.y < q.r + W.PROP_R[p.kind]));
  m.solids = null;
}

/* ---------- Déplacement ---------- */
const solids = () => (map().solids ||= [...map().props.filter((p) => W.PROP_R[p.kind]).map((p) => ({ x: p.x, y: p.y, r: W.PROP_R[p.kind] * p.s })), ...W.PLACES.filter((p) => p.r), ...landmarks]);
/** Obstacles qui bougent : statues à pousser, piliers des épreuves. Remplis par l'écran d'exploration. */
export const moving = [];
/** Déplace un point en glissant contre les obstacles. Renvoie la distance réellement parcourue. */
export function move(p, dx, dy) {
  const ox = p.x, oy = p.y;
  let x = p.x + dx, y = p.y + dy;
  for (const o of moving.length ? [...solids(), ...moving] : solids()) {
    const ex = x - o.x, ey = (y - o.y) * 1.35, need = o.r + 13, d = Math.hypot(ex, ey);
    if (d >= need) continue;
    if (d < 0.01) { x += need; continue; }
    x = o.x + ex / d * need; y = o.y + ey / d * need / 1.35;
  }
  p.x = Math.min(W.WIDTH - 40, Math.max(40, x));
  p.y = Math.min(W.HEIGHT - 60, Math.max(fogY() + 46, y));
  return Math.hypot(p.x - ox, p.y - oy);
}
export function home() { S.world.x = W.SPAWN.x; S.world.y = W.SPAWN.y; changed(); }
/** Position de départ valide, même après une mise à jour de la carte. */
export function place() { if (!S.world.x || S.world.y < fogY() + 40) home(); move(S.world, 0, 0); }

/* ---------- Ramassage ---------- */
export function readyIn(node, now = Date.now()) {
  const at = S.world.nodes[node.id];
  if (!at) return 0;
  const every = W.NODES[node.kind].every;
  return every === Infinity ? Infinity : Math.max(0, at + every * 3600e3 - now);
}
export const isReady = (node, now) => isOpen(node.zone) && readyIn(node, now) <= 0;
export function pickNode(node, now = Date.now()) {
  if (!isReady(node, now)) return null;
  S.world.nodes[node.id] = now;
  const best = Math.max(1, S.campaign.best - 1), z = node.zone + 1, r = {};
  if (node.kind === 'or') r.gold = Math.round(idleRates(best).gold * 0.07 * (1 + S.upgrades.gold * 0.05) * eventMult('gold'));
  if (node.kind === 'poudre') r.dust = 3 + z * 2;
  if (node.kind === 'eclat') r.frags = 1 + z;
  if (node.kind === 'coffre') r.cles = 1;
  if (node.kind === 'fleur') {
    const types = S.team.flatMap((id) => byId(id)?.types || []), list = types.length ? types : TYPE_KEYS;
    r.essence = { [list[randInt(0, list.length - 1)]]: Math.round((1 + z) * eventMult('essence')) };
  }
  grant(r);
  track('pick');
  changed('world');
  if (node.kind === 'coffre') emit('key');
  return r;
}
