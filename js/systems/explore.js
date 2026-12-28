// Exploration : où se cachent les choses, règles des puzzles, coffres et complétion. Sans affichage.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import { pick, seeded } from '../core/rng.js';
import * as W from '../data/world-config.js';
import * as X from '../data/explore-config.js';
import { DETOURS, EXTRAS } from '../data/zones-config.js';
import { NPCS, QUESTS } from '../data/story-config.js';
import { STATS, armorRarity } from '../data/gear-config.js';
import * as World from './world.js';
import * as Zones from './zones.js';
import { npcPos, spotsOf } from './story.js';
import { winGold } from '../core/formulas.js';
import { grant, track } from './progression.js';
import { createGear } from './gear.js';
import { createRune } from './runes.js';

const { SEEN, OPENABLE, DONE, READ } = X;

/* ---------- Emplacements, toujours les mêmes ---------- */
let made = null;
function build() {
  const rng = seeded(4409), nodes = World.map().nodes;
  // Tout ce qui occupe déjà la carte, avec la distance à garder.
  const busy = [...Object.keys(NPCS).filter((k) => NPCS[k].zone >= 0).map(npcPos), ...QUESTS.filter((q) => q.kind === 'find').flatMap(spotsOf), ...DETOURS.map(Zones.detourPos), ...Object.keys(EXTRAS).flatMap((z) => [Zones.expedPos(z), Zones.lampPos(z)])].map((p) => ({ x: p.x, y: p.y, r: 100 }));
  const free = (x, y, r) => busy.every((b) => Math.hypot(b.x - x, b.y - y) > b.r + r);
  /** Point libre d'une zone : à l'écart du sentier et des lieux déjà placés. Plus on cherche, moins on est exigeant. */
  const spot = (zone, r, off, y0 = 90) => {
    const top = World.zoneTop(zone);
    for (let t = 0; t < 900; t++) {
      const ease = 1 - t / 1400, y = top + y0 + rng() * (W.ZONE_H - y0 - 90), x = 100 + rng() * (W.WIDTH - 200);
      if (Math.abs(x - World.pathX(y)) < off * ease || x < 60 + r || x > W.WIDTH - 60 - r || !free(x, y, r * ease)) continue;
      return { x: Math.round(x), y: Math.round(y) };
    }
    throw new Error(`aucune place en zone ${zone}`);
  };
  const sites = {}, glows = [], carve = [];
  for (const s of X.SITES) {
    const big = s.kind === 'echo' ? 150 : s.kind === 'course' ? 120 : 75, at = spot(s.zone, big, big + 75, big + 60), o = { ...s, ...at };
    busy.push({ ...at, r: big }); carve.push({ ...at, r: 75 });
    if (s.kind === 'echo') o.stones = [[-1, -0.55], [1, -0.55], [-1, 0.65], [1, 0.65]].map(([a, b]) => ({ x: at.x + a * 98, y: at.y + b * 98 }));
    if (s.kind === 'course') {
      const { n } = X.LEVEL.course(s.zone), top = World.zoneTop(s.zone); let p = at, a = rng() * 6.28; o.fires = [];
      for (let i = 0; i < n; i++) {
        // Chaque feu est à portée du précédent, sans quitter la zone.
        for (let t = 0; t < 40; t++) { const b = a + (rng() - 0.5) * (1.6 + t * 0.15), d = 150 + rng() * 70, q = { x: Math.round(p.x + Math.cos(b) * d), y: Math.round(p.y + Math.sin(b) * d * 0.8) }; if (q.x > 90 && q.x < W.WIDTH - 90 && q.y > top + 70 && q.y < top + W.ZONE_H - 60 && o.fires.every((f) => Math.hypot(f.x - q.x, f.y - q.y) > 110)) { o.fires.push(q); p = q; a = b; break; } }
      }
      let len = 0, from = at; for (const f of o.fires) { len += Math.hypot(f.x - from.x, f.y - from.y); from = f; }
      o.time = Math.round(len / W.SPEED * X.LEVEL.course(s.zone).slack + 2);
    }
    for (const q of [...(o.stones || []), ...(o.fires || [])]) carve.push({ ...q, r: 48 });
    sites[s.id] = o;
  }
  // Le trésor d'un billet est enterré ailleurs dans la même zone, à des distances rondes : l'indication est toujours exacte.
  for (const s of Object.values(sites)) if (s.kind === 'tresor') {
    const top = World.zoneTop(s.zone);
    for (let t = 0; t < 2000 && !s.dig; t++) { const dx = (rng() < 0.5 ? -1 : 1) * (10 + Math.floor(rng() * 30)), dy = (rng() < 0.5 ? -1 : 1) * (8 + Math.floor(rng() * 26)), x = s.x + dx * 10, y = s.y + dy * 10; if (x > 100 && x < W.WIDTH - 100 && y > top + 80 && y < top + W.ZONE_H - 70 && (t > 1500 || free(x, y, 20))) s.dig = { x, y, dx, dy }; }
    busy.push({ ...s.dig, r: 60 }); carve.push({ ...s.dig, r: 60 });
  }
  W.ZONES.forEach((z, zone) => { for (let i = 0; i < X.GLOWS; i++) { const p = spot(zone, 30, 130); glows.push({ id: `${z.id}-l${i}`, zone, ...p }); busy.push({ ...p, r: 70 }); carve.push({ ...p, r: 30 }); } });
  // Une ressource posée sur un lieu se décale, sans changer d'identifiant.
  for (const n of nodes) for (const s of Object.values(sites)) if (Math.hypot(n.x - s.x, n.y - s.y) < 70) n.y += n.y > s.y ? 75 : -75;
  World.carve(carve);
  return { sites, glows };
}
const all = () => (made ||= build());
export const sites = () => Object.values(all().sites);
export const site = (id) => (Object.hasOwn(all().sites, id) ? made.sites[id] : undefined);
export const glows = () => all().glows;
export const state = (id) => S.world.sites[id];
export const isDone = (id) => state(id) === DONE;
/** Lieux des zones ouvertes, pas encore terminés. */
export const open = () => sites().filter((s) => World.isOpen(s.zone) && !isDone(s.id));
export function see(id) { if (!(id in S.world.sites)) { S.world.sites[id] = SEEN; changed('world'); } }
/** Où se trouve le coffre d'un lieu : enterré pour un billet, sur place sinon. */
export const chestPos = (s) => (s.kind === 'tresor' ? s.dig : { x: s.x, y: s.y + (s.kind === 'echo' ? 0 : 52) });

/* ---------- Règles des puzzles ---------- */
const rngOf = (s, salt = 0) => seeded([...s.id].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 17) + salt);
/** Suite des pierres d'écho, sans répétition immédiate. */
export function echoOf(s) { const rng = rngOf(s), out = []; while (out.length < X.LEVEL.echo(s.zone)) { const k = Math.floor(rng() * 4); if (k !== out.at(-1)) out.push(k); } return out; }

/** Dalles : un tableau de booléens. Il est mélangé par de vrais coups, donc toujours soluble. */
export function press(board, size, i) {
  const next = [...board], x = i % size, y = Math.floor(i / size);
  for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (x + a >= 0 && x + a < size && y + b >= 0 && y + b < size) next[(y + b) * size + x + a] = !next[(y + b) * size + x + a];
  return next;
}
export function dallesOf(s, salt = 0) {
  const { size, mix } = X.LEVEL.dalles(s.zone), rng = rngOf(s, salt), cells = Array.from({ length: size * size }, (_, i) => i);
  let board = Array(size * size).fill(true);
  for (let k = 0; k < mix; k++) board = press(board, size, cells.splice(Math.floor(rng() * cells.length), 1)[0]);
  return board.every(Boolean) ? dallesOf(s, salt + 1) : { size, board };
}

// Racines : chaque case est un masque de quatre sorties (1 nord, 2 est, 4 sud, 8 ouest).
const DIR = [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]], BACK = { 1: 4, 2: 8, 4: 1, 8: 2 };
export const turn = (m) => ((m << 1) | (m >> 3)) & 15;
export function canalOf(s, salt = 0) {
  const n = X.LEVEL.canal(s.zone), rng = rngOf(s, salt), at = (x, y) => y * n + x, goal = at(n - 1, n - 1);
  // Un chemin au hasard de la source (en haut à gauche) au coffre (en bas à droite) garantit une solution.
  const seen = new Set([0]), path = [0];
  while (path.at(-1) !== goal) {
    const c = path.at(-1), x = c % n, y = Math.floor(c / n), next = DIR.map(([, a, b]) => [x + a, y + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n && !seen.has(at(a, b)));
    if (!next.length) { path.pop(); continue; }
    const [a, b] = pick(next, rng); seen.add(at(a, b)); path.push(at(a, b));
  }
  const cells = Array(n * n).fill(0);
  path.forEach((c, i) => { for (const o of [path[i - 1], path[i + 1]]) if (o != null) for (const [bit, a, b] of DIR) if (o === c + a + b * n) cells[c] |= bit; });
  for (let i = 0; i < cells.length; i++) if (!cells[i]) cells[i] = pick([5, 3, 3, 7], rng);
  const mixed = cells.map((m) => { for (let k = Math.floor(rng() * 4); k > 0; k--) m = turn(m); return m; });
  return lit(mixed, n).has(goal) ? canalOf(s, salt + 1) : { n, cells: mixed, answer: cells };
}
/** Cases atteintes par la lumière depuis la source. */
export function lit(cells, n) {
  const on = new Set([0]), todo = [0];
  while (todo.length) {
    const c = todo.pop(), x = c % n, y = Math.floor(c / n);
    for (const [bit, a, b] of DIR) { const o = (y + b) * n + x + a; if (cells[c] & bit && x + a >= 0 && x + a < n && y + b >= 0 && y + b < n && !on.has(o) && cells[o] & BACK[bit]) { on.add(o); todo.push(o); } }
  }
  return on;
}

const plain = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’]/g, '\'').replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(c'est |je suis |tu es )/, '').replace(/^(l'|le |la |les |un |une |des |mon |ton |son |du )/, '').trim();
export const answer = (s, text) => X.riddleOf(s).answers.some((a) => [a, `${a}s`].includes(plain(text)));

const steps = (n, a, b) => `${Math.abs(n)} pas vers ${n < 0 ? a : b}`;
/** Texte du billet : toujours exact, puisqu'il est écrit depuis la vraie position. Un pas = dix unités de carte. */
export function note(s) {
  const { dx, dy } = s.dig;
  return `Pars d'ici. ${steps(dy, 'le nord', 'le sud')}, puis ${steps(dx, 'l\'ouest', 'l\'est')}. La terre est encore meuble : on ne la voit que de tout près.`;
}
export function readNote(id) { if (site(id)?.kind !== 'tresor' || (state(id) || 0) !== SEEN) return false; S.world.sites[id] = READ; changed('world'); emit('key'); return true; }

/* ---------- Réussite, coffres et lucioles ---------- */
/** Le puzzle est résolu : son coffre apparaît sur la carte. */
export function solve(id) {
  const s = site(id);
  if (!s || !World.isOpen(s.zone) || [OPENABLE, DONE].includes(state(id)) || (s.kind === 'tresor' && state(id) !== READ)) return false;
  S.world.sites[id] = OPENABLE;
  track('puzzle'); changed('world'); emit('key');
  return true;
}
/** Ouvre le coffre d'un lieu résolu. Renvoie le butin, ou null. */
export function openChest(id) {
  const s = site(id);
  if (!s || state(id) !== OPENABLE) return null;
  const z = s.zone, loot = { gold: Math.round(winGold(Math.max(1, S.campaign.best - 1)) * 2), crystals: 20, cles: 1, eclats: 20 + z * 15, essence: {}, poincons: {}, runes: [], gear: [] };
  if (s.kind === 'course' || s.kind === 'tresor') loot.armes = 1;
  for (let i = 0; i < 2; i++) { const k = pick(Object.keys(STATS)); loot.poincons[k] = (loot.poincons[k] || 0) + 1; }
  const { runes, gear, ...plainLoot } = loot; grant(plainLoot);
  if (['canal', 'enigme'].includes(s.kind)) { const r = createRune({ rarity: { rare: 60, epique: 30 + z * 4, legendaire: 6 + z * 2 } }); if (r) runes.push(r); }
  for (let i = 0; i < (s.kind === 'dalles' || s.kind === 'echo' ? 2 : 1); i++) { const it = createGear({ rarity: armorRarity(2 + z * 1.4) }); if (it) gear.push(it); }
  S.world.sites[id] = DONE;
  track('explore'); changed('world'); emit('key');
  return loot;
}
export const glowFree = (g) => World.isOpen(g.zone) && !S.world.glows.includes(g.id);
export function takeGlow(g) {
  if (!glowFree(g)) return null;
  S.world.glows.push(g.id);
  const r = { crystals: 5 };
  grant(r); track('glow'); changed('world');
  return { reward: r, n: glows().filter((x) => x.zone === g.zone && S.world.glows.includes(x.id)).length };
}

/* ---------- Complétion ---------- */
/** Détail d'une zone : { rows: [{label, n, of}], n, of, ratio }. */
export function progress(zone) {
  const z = W.ZONES[zone].id, chests = World.map().nodes.filter((n) => n.zone === zone && n.kind === 'coffre'), extra = EXTRAS[z];
  const rows = [
    { label: 'Puzzles et énigmes', n: sites().filter((s) => s.zone === zone && isDone(s.id)).length, of: X.KIND_KEYS.length },
    { label: 'Lucioles perdues', n: glows().filter((g) => g.zone === zone && S.world.glows.includes(g.id)).length, of: X.GLOWS },
    { label: 'Coffres cachés', n: chests.filter((n) => S.world.nodes[n.id]).length, of: chests.length },
  ];
  if (extra) rows.push({ label: 'Détours', n: extra.detours.filter((d) => Zones.isDone(d.id)).length, of: extra.detours.length }, { label: 'Expédition', n: S.exped.best[z] ? 1 : 0, of: 1 }, { label: 'Lanterne', n: Zones.isLit(z) ? 1 : 0, of: 1 });
  const n = rows.reduce((a, r) => a + r.n, 0), of = rows.reduce((a, r) => a + r.of, 0);
  return { rows, n, of, ratio: n / of };
}
export const claimed = (zone) => S.world.prizes[W.ZONES[zone].id] || 0;
/** Palier suivant d'une zone : { i, at, reward, ready }, ou null si tout est pris. */
export function nextPrize(zone) { const i = claimed(zone), p = X.PRIZES[i]; return p ? { i, ...p, ready: progress(zone).ratio >= p.at } : null; }
export function claimPrize(zone) {
  const p = nextPrize(zone);
  if (!p?.ready) return null;
  S.world.prizes[W.ZONES[zone].id] = p.i + 1;
  grant(p.reward); changed('world'); emit('key');
  return p.reward;
}
export const total = () => { const l = W.ZONES.map((_, i) => progress(i)); return l.reduce((a, p) => a + p.n, 0) / l.reduce((a, p) => a + p.of, 0); };
export const worldPrizeReady = () => !S.world.prizes.monde && total() >= 1;
export function claimWorld() { if (!worldPrizeReady()) return null; S.world.prizes.monde = 1; grant(X.WORLD_PRIZE); changed('world'); emit('key'); return X.WORLD_PRIZE; }
export const prizesReady = () => W.ZONES.filter((_, i) => World.isOpen(i) && nextPrize(i)?.ready).length + (worldPrizeReady() ? 1 : 0);
