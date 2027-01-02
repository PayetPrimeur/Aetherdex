// Règles de l'histoire : quête en cours, avancement, lieux à trouver, boussole, gardien. Sans affichage.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import * as W from '../data/world-config.js';
import { CHAPTERS, NPCS, QUESTS } from '../data/story-config.js';
import { MEMORIES, TALES, TALE_REWARD } from '../data/tales-config.js';
import { SITES } from '../data/explore-config.js';
import { all } from '../data/characters.js';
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
  return c.zone < 0 ? { x: W.CAMP.x + c.dx * 1.4, y: W.CAMP.y + c.dy * 1.2 } : World.slot(`npc-${id}`);
}
/** Lieux de recherche de la quête en cours, encore à trouver. */
export function spots(q = current()) {
  if (q?.kind !== 'find' || stateOf(q) !== 'cours') return [];
  return spotsOf(q).filter((s) => !S.story.found.includes(s.i));
}
/** Un point libre au bord d'une clairière qui existe déjà. n : pour en poser plusieurs autour du même lieu. */
const nooks = new Map();
export function beside(key, n = 0) {
  const id = `${key}/${n}`; if (nooks.has(id)) return nooks.get(id);
  const s = World.slot(key), zone = World.zoneAt(s.x, s.y);
  for (const d of [s.r * 0.72, s.r * 0.95, s.r * 0.55, s.r * 1.1, 40]) for (let k = 0; k < 12; k++) {
    const a = 0.9 + n * 2.09 + k * 0.52, x = Math.round(s.x + Math.cos(a) * d), y = Math.round(s.y + Math.sin(a) * d);
    if (World.zoneAt(x, y) === zone && World.dry(x, y)) { nooks.set(id, { x, y }); return { x, y }; }
  }
  return { x: s.x, y: s.y };
}
export const spotsOf = (q) => q.spots.map((text, i) => ({ i, id: `lieu${i}`, text, ...(q.at ? beside(q.at[i], i) : World.slot(`find-${q.id}-${i}`)) }));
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
  const { x, y } = World.slot('gardien');   // au bout du dernier sentier
  return { chapter: c, x, y, ready: S.story.on === QUESTS.find((q) => q.kind === 'boss' && q.goal === c.id).id };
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
  if (q.kind === 'mons') { const c = W.PLACES.find((k) => k.id === 'cercle'); return { x: c.x + c.spot[0], y: c.y + c.spot[1], text: `Appelle des compagnons, ${count}` }; }
  if (q.kind === 'find') return { ...near(spots(q)), text: `${q.title}, ${count}` };
  if (q.kind === 'pick') { const left = World.map().nodes.filter((k) => k.zone === zoneOf(q) && !S.world.nodes[k.id]); return { ...near(left), text: `${q.title}, ${count}` }; }
  if (q.kind === 'exped') { const z = W.ZONES[zoneOf(q)].id; return { ...Zones.expedPos(z), text: EXTRAS[z].expedition.name }; }
  if (q.kind === 'lamp') return Zones.lampGoal(W.ZONES[zoneOf(q)].id);
  if (q.kind === 'boss') { const g = guardian(); return g ? { x: g.x, y: g.y, text: g.chapter.boss } : camp; }
  return camp;
}

/* ---------- Les histoires des personnages ---------- */
const placeName = (key) => World.landmarks.find((l) => `mark-${l.id}` === key)?.name || SITES.find((x) => x.id === key)?.name;
const step = (t) => S.story.tales[t.who] || 0;
/** Personnage de la collection, par sa clé, ou null. */
export const owned = (key) => { const c = all().find((k) => k.key === key); return c && S.mons[c.id] ? c : null; };
/** Trouvailles qui attendent sur la carte. Elles ne se voient que de près. */
export const tales = () => TALES.filter((t) => step(t) < t.steps.length && S.story.done.includes(t.after) && World.isOpen(t.zone)).map((t) => ({ tale: t, id: `conte-${t.who}`, ...beside(t.at[step(t)], 4) }));
/** Lit une trouvaille. La première dit où aller ensuite, la dernière ouvre le souvenir. Renvoie { title, lines, end }. */
export function read(who) {
  const t = tales().find((k) => k.tale.who === who)?.tale;
  if (!t) return null;
  const i = step(t), end = i + 1 >= t.steps.length, lines = [...t.steps[i]];
  S.story.tales[who] = i + 1;
  if (!end) lines.push(`Des traces repartent d'ici. Elles vont vers ${lower(placeName(t.at[i + 1]))}.`);
  else { const c = owned(who); if (c) lines.push(...t.own.map((l) => [c.name, l])); grant(TALE_REWARD); track('story'); }
  changed('story'); emit('key');
  return { title: t.title, lines, end };
}
const lower = (s) => s.replace(/^(L[ae]s?|L')(?=[ '’A-ZÀ-Ý])/, (m) => m.toLowerCase());
/** Souvenir d'un personnage : { open, text } ou { open: false, zone } tant qu'il reste à découvrir. null s'il n'en a pas. */
export function memoryOf(key) {
  if (!Object.hasOwn(MEMORIES, key)) return null;
  const q = QUESTS.find((k) => k.memory === key), t = TALES.find((k) => k.who === key), open = q ? S.story.done.includes(q.id) : step(t) >= t.steps.length;
  return open ? { open, text: MEMORIES[key] } : { open, zone: W.ZONES[q ? zoneOf(q) : t.zone].name };
}
/** Ce que dit un habitant quand il n'a rien à demander : avant, une fois ses quêtes finies, puis quand le matin est revenu. */
export const idleOf = (id) => NPCS[id].idle[beaten(1) && S.story.done.includes('mangeur') ? 2 : QUESTS.filter((q) => q.npc === id).every((q) => S.story.done.includes(q.id)) ? 1 : 0];
