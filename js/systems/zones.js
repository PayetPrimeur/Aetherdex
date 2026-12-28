// Contenu des zones : détours, pièces et lanterne. Sans affichage.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import * as W from '../data/world-config.js';
import { DETOURS, EXTRAS, PIECES } from '../data/zones-config.js';
import * as World from './world.js';

const index = (zone) => W.ZONES.findIndex((z) => z.id === zone);
/** Point à l'écart du sentier. */
export function sidePos(zone, { f, side }, far = 320) {
  const y = World.zoneTop(index(zone)) + W.ZONE_H * f, x = World.pathX(y) + side * far;
  return { x: Math.min(W.WIDTH - 110, Math.max(110, x)), y };
}
export const detour = (id) => DETOURS.find((d) => d.id === id);
export const isDone = (id) => S.zones.cleared.includes(id);
export const detourPos = (d) => sidePos(d.zone, d);
export const expedPos = (zone) => sidePos(zone, EXTRAS[zone].expedition, 300);
export const lampPos = (zone) => { const y = World.zoneTop(index(zone)) + 190; return { x: World.pathX(y) + 125, y }; };
/** Détours et expéditions des zones ouvertes. */
export const openDetours = () => DETOURS.filter((d) => !isDone(d.id) && World.isOpen(index(d.zone)));
export const openExtras = () => Object.keys(EXTRAS).filter((z) => World.isOpen(index(z)));

export function hasPiece(zone, piece) {
  const e = EXTRAS[zone], d = e.detours.find((x) => x.piece === piece);
  if (e.expedition.piece === piece) return (S.exped.best[zone] || 0) > 0;
  if (d) return isDone(d.id);
  return S.campaign.best >= W.ZONES[index(zone) + 1].from;       // tenue par le mini-boss
}
export const pieces = (zone) => EXTRAS[zone].lamp.map((k) => ({ k, ...PIECES[k], got: hasPiece(zone, k) }));
export const isLit = (zone) => S.zones.lit.includes(zone);
export function light(zone) {
  if (isLit(zone) || pieces(zone).some((p) => !p.got)) return false;
  S.zones.lit.push(zone);
  changed('zone', 'stage'); emit('key');
  return true;
}
/** Prochaine chose à faire pour rallumer la lanterne : {x, y, text}. */
export function lampGoal(zone) {
  const list = pieces(zone), miss = list.filter((p) => !p.got), e = EXTRAS[zone];
  if (!miss.length) return { ...lampPos(zone), text: 'Rallume la lanterne' };
  const at = miss.map((p) => (e.expedition.piece === p.k ? expedPos(zone) : e.detours.some((d) => d.piece === p.k) ? detourPos(e.detours.find((d) => d.piece === p.k)) : World.stagePos(S.campaign.best)));
  const near = at.reduce((a, b) => (Math.hypot(b.x - S.world.x, b.y - S.world.y) < Math.hypot(a.x - S.world.x, a.y - S.world.y) ? b : a));
  return { ...near, text: `Pièces de la lanterne, ${list.length - miss.length} sur ${list.length}` };
}
