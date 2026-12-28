// Règles de l'histoire : quête en cours, avancement, lieux à trouver, boussole, gardien. Sans affichage.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import * as W from '../data/world-config.js';
import { CHAPTERS, NPCS, QUESTS } from '../data/story-config.js';
import { grant, track } from './progression.js';
import * as World from './world.js';
import * as Zones from './zones.js';
import { EXTRAS } from '../data/zones-config.js';

export const current = () => QUESTS.find((q) => !S.story.done.includes(q.id)) || null;
const zoneOf = (q) => NPCS[q.npc].zone;
export const beaten = (chapter) => S.story.bosses.includes(chapter);

export function progress(q) {
  const n = q.kind === 'mons' ? Object.keys(S.mons).length
    : q.kind === 'stage' ? S.campaign.best
      : q.kind === 'pick' ? World.map().nodes.filter((k) => k.zone === zoneOf(q) && S.world.nodes[k.id]).length   // tout ramassage passé compte : on n'attend jamais la repousse
        : q.kind === 'find' ? S.story.found.length
          : q.kind === 'exped' ? S.exped.best[W.ZONES[zoneOf(q)].id] || 0
            : q.kind === 'lamp' ? (Zones.isLit(W.ZONES[zoneOf(q)].id) ? q.goal : Zones.pieces(W.ZONES[zoneOf(q)].id).filter((k) => k.got).length)
              : +beaten(q.goal);
  return { n: Math.min(n, q.goal), goal: q.goal };
}
/** offre : à accepter. cours : à faire. rendre : revenir voir le personnage. */
export function stateOf(q = current()) {
  if (!q) return null;
  if (S.story.on !== q.id) return 'offre';
  const p = progress(q);
  return p.n >= p.goal ? 'rendre' : 'cours';
}
export function accept() {
  const q = current();
  if (stateOf(q) !== 'offre' || !World.isOpen(zoneOf(q))) return false;
  S.story.on = q.id; S.story.found = [];
  changed('story'); emit('key');
  return true;
}
/** Rend la quête en cours. Renvoie la quête terminée, ou null. */
export function finish() {
  const q = current();
  if (stateOf(q) !== 'rendre') return null;
  S.story.done.push(q.id); S.story.on = null; S.story.found = [];
  grant(q.reward); track('story');
  changed('story'); emit('key');
  return q;
}

/* ---------- Lieux ---------- */
/** Position d'un personnage : au bord du sentier, à l'entrée de sa contrée. */
export function npcPos(id) {
  const c = NPCS[id];
  if (c.zone < 0) return { x: W.CAMP.x + c.dx, y: W.CAMP.y + c.dy };
  const y = World.zoneTop(c.zone) + W.ZONE_H - c.dy;
  return { x: World.pathX(y) + c.dx, y };
}
/** Lieux de recherche de la quête en cours, encore à trouver. */
export function spots(q = current()) {
  if (q?.kind !== 'find' || stateOf(q) !== 'cours') return [];
  return spotsOf(q).filter((s) => !S.story.found.includes(s.i));
}
export const spotsOf = (q) => q.spots.map((text, i) => {
  const y = World.zoneTop(zoneOf(q)) + W.ZONE_H * (0.7 - i * 0.24);
  return { i, id: `lieu${i}`, text, x: World.pathX(y) + (i % 2 ? -1 : 1) * 185, y };
});
export function find(i) {
  const s = spots().find((k) => k.i === i);
  if (!s) return null;
  S.story.found.push(i);
  changed('story');
  return s;
}
/** Le gardien du chapitre, s'il attend sur la carte. */
export function guardian() {
  const c = CHAPTERS.find((k) => !beaten(k.id));
  if (!c || S.campaign.best < c.from) return null;
  const y = World.zoneTop(W.ZONES.length - 1) + 270;   // devant la brume, bien visible
  return { chapter: c, x: World.pathX(y), y, ready: S.story.on === QUESTS.find((q) => q.kind === 'boss' && q.goal === c.id).id };
}

/** Ce que la boussole indique : l'étape suivante de l'histoire, puis la campagne. */
export function objective() {
  const q = current(), st = stateOf(q);
  const dark = Object.keys(EXTRAS).find((z) => !Zones.isLit(z)), next = W.ZONES.findLastIndex((z) => S.campaign.best >= z.from);
  const camp = dark && !World.isOpen(next) ? Zones.lampGoal(dark) : { ...World.stagePos(S.campaign.best), text: `Palier ${S.campaign.best}` };
  if (!q || (st === 'offre' && !World.isOpen(zoneOf(q)))) return camp;
  if (st !== 'cours') return { ...npcPos(q.npc), text: st === 'rendre' ? `Reviens voir ${NPCS[q.npc].name}` : `Parle à ${NPCS[q.npc].name}` };
  const p = progress(q), count = `${p.n} sur ${p.goal}`;
  const near = (list) => list.reduce((a, b) => (Math.hypot(b.x - S.world.x, b.y - S.world.y) < Math.hypot(a.x - S.world.x, a.y - S.world.y) ? b : a));
  if (q.kind === 'mons') { const c = W.PLACES.find((k) => k.id === 'cercle'); return { x: c.x, y: c.y, text: `Appelle des compagnons, ${count}` }; }
  if (q.kind === 'find') return { ...near(spots(q)), text: `${q.title}, ${count}` };
  if (q.kind === 'pick') { const left = World.map().nodes.filter((k) => k.zone === zoneOf(q) && !S.world.nodes[k.id]); return { ...near(left), text: `${q.title}, ${count}` }; }
  if (q.kind === 'exped') { const z = W.ZONES[zoneOf(q)].id; return { ...Zones.expedPos(z), text: EXTRAS[z].expedition.name }; }
  if (q.kind === 'lamp') return Zones.lampGoal(W.ZONES[zoneOf(q)].id);
  if (q.kind === 'boss') { const g = guardian(); return g ? { x: g.x, y: g.y, text: g.chapter.boss } : camp; }
  return camp;
}
