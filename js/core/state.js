// État du joueur + sauvegarde localStorage + export/import JSON.
// `S` est la seule source de vérité. Les systèmes le modifient puis appellent changed().
import { emit } from './events.js';
import { OFFERS } from '../data/daily-config.js';
import { HEROES, START_CLASS, cleanName, unlocked } from '../data/hero-config.js';
import { DETOURS, EXTRAS, BLESSINGS, EXPED } from '../data/zones-config.js';
import { TIPS } from '../data/tutorial.js';
import { TALES } from '../data/tales-config.js';
import { MAP_VERSION, WIDTH, ZONES } from '../data/world-config.js';
import { GLOWS, PRIZES, SITES } from '../data/explore-config.js';
import { byId } from '../data/characters.js';
import { LEGACY, OLD_TYPE, heir, legacyRarity, oldStat } from '../data/legacy.js';
import { mirror } from '../platform/platform.js';
import { BANNERS } from '../data/banners.js';
import { RARITIES, STATS, NATURES, TYPE_KEYS } from '../data/types.js';
import { FX, FROM_SET, MAX_RUNE_LEVEL, RUNE_CAP, RUNE_SLOTS } from '../data/runes-config.js';
import { FORGE, GEAR, GEAR_CAP, SLOTS, STATS as GEAR_STATS } from '../data/gear-config.js';
import { MAX_RANK, fuseCost, levelCap, levelCost, emptyTeam, FRONT, TEAM_SIZE } from './formulas.js';

const KEY = 'aetherdex.save';
const BACKUP = 'aetherdex.save.bak';
const SEEN_N = (WIDTH / 340) ** 2;                         // une case de découverte tous les 340 pas
export const SAVE_VERSION = 6;

function fresh() {
  const now = Date.now();
  return {
    v: SAVE_VERSION, createdAt: now, savedAt: now, lastSeen: now,
    player: { lvl: 1, xp: 0 },
    hero: { name: '', cls: null, seen: [], xp: {}, tal: {} },   // cls null = l'arrivée n'a pas été jouée ; seen = classes annoncées ; xp et tal = par classe
    res: { gold: 0, exp: 120, crystals: 0, cles: 10, armes: 0, aube: 0, larmes: 0, dust: 60, frags: 10, eclats: 20, essence: {}, poincons: {} },
    mons: {},                       // { [numéro]: {...} } une fiche par personnage
    runes: {},                      // { [uid]: {...} } effets de combat
    gear: {},                       // { [uid]: {...} } objets, jets compris
    team: emptyTeam(),              // 0-1 devant, 2-4 derrière
    presets: [
      { name: 'Farm', team: null }, { name: 'Donjon', team: null }, { name: 'Boss', team: null },
    ],
    campaign: { best: 1 },             // prochain palier à battre
    idle: { at: now, day: '', quick: 0 },                  // coffre de veille
    upgrades: { train: 0, guard: 0, gold: 0, beacon: 0 },
    pity: { perso: 0, aube: 0, armes: 0 },                        // tirages depuis la dernière garantie, par bannière
    dungeons: { forge: 1, runes: 1, eveil: 1 },            // étage maximal débloqué
    tower: { floor: 1, best: 0, season: '' },
    raid: { best: 0, day: '', tries: 0 },
    login: { day: '', n: 0 },                              // connexion quotidienne : dernier cadeau pris, nombre de cadeaux
    shop: { day: '', n: {} },                              // boutique : achats du jour par offre
    vague: { n: 0 },                                       // Déferlante : combats gagnés
    tries: { day: '', forge: 0, runes: 0, eveil: 0, forgePlus: 0, runesPlus: 0, eveilPlus: 0 },   // essais utilisés et achetés aujourd'hui
    zones: { lit: [], cleared: [] },                       // lanternes rallumées, détours nettoyés
    exped: { best: {}, run: null },                        // profondeur atteinte par zone, expédition en cours
    world: { map: MAP_VERSION, x: 0, y: 0, nodes: {}, sites: {}, glows: [], prizes: {}, seen: '0'.repeat(SEEN_N), marks: [] },   // seen : cases de carte découvertes ; marks : monuments trouvés ; position, ressources prises {id: date}, lieux d'exploration {id: état}, lucioles, paliers de complétion réclamés
    story: { done: [], on: null, found: [], bosses: [], tales: {} },  // quêtes finies, quête acceptée, lieux trouvés, gardiens vaincus (n° de chapitre), histoires des personnages {clé: trouvailles faites}
    quests: { day: '', week: '', daily: {}, weekly: {}, dailyBonus: false },   // {id: {n, done}}
    ach: {},                                               // {id: nb de paliers réclamés}
    stats: {},                                             // compteurs à vie
    settings: { sound: true, shake: true, floats: true, haptics: true, autoUlt: true, speed: 1, skipGacha: false, buy: 1, tips: true },
    tips: [],                                              // conseils du tutoriel déjà montrés
  };
}

export let S = fresh();

let dirty = false;
let frozen = false;      // vrai pendant un import : empêche d'écraser la nouvelle sauvegarde
export const markDirty = () => { dirty = true; };

/** À appeler après toute modification : changed('res', 'mons'). */
export function changed(...topics) {
  dirty = true;
  for (const t of topics) emit(t);
}

/* ---------- Lecture sûre d'une sauvegarde (fichier importé, cloud ou ancienne version) ---------- */
const num = (v, def = 0, min = 0, max = Number.MAX_VALUE) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};
const int = (v, d, a, b) => Math.floor(num(v, d, a, b));
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const text = (v, d = '') => (typeof v === 'string' ? v.slice(0, 60) : d);
/** Recopie les nombres/booléens connus d'un gabarit. */
function like(template, src) {
  const out = {};
  for (const [k, d] of Object.entries(template)) {
    const v = obj(src)[k];
    out[k] = typeof d === 'number' ? num(v, d) : typeof d === 'boolean' ? (typeof v === 'boolean' ? v : d) : text(v, d);
  }
  return out;
}

export function hydrate(raw) {
  let r = obj(raw);
  const base = fresh(), now = Date.now();
  if (!r.v || !r.player || !r.res) throw new Error('Ce fichier n\'est pas une sauvegarde AetherDex.');
  if (r.v > SAVE_VERSION) throw new Error('Cette sauvegarde vient d\'une version plus récente du jeu.');
  if (r.v < 6) r = convert(r);
  const s = base;
  s.createdAt = num(r.createdAt, now); s.savedAt = num(r.savedAt, now);
  s.lastSeen = Math.min(now, num(r.lastSeen, now));
  s.player = { lvl: int(r.player.lvl, 1, 1, 999), xp: num(r.player.xp) };
  const h = obj(r.hero);
  s.hero = { name: cleanName(h.name), cls: typeof h.cls === 'string' && Object.hasOwn(HEROES, h.cls) ? h.cls : null, seen: Object.keys(HEROES).filter((k) => Array.isArray(h.seen) && h.seen.includes(k)), xp: {}, tal: {} };
  for (const k of Object.keys(HEROES)) {
    const x = num(obj(h.xp)[k]), t = obj(h.tal)[k];
    if (x) s.hero.xp[k] = x;
    if (Array.isArray(t)) s.hero.tal[k] = [0, 1].map((i) => (t[i] === 0 || t[i] === 1 ? t[i] : null));
  }
  const st = obj(r.story), ids = (v) => [...new Set((Array.isArray(v) ? v : []).filter((k) => typeof k === 'string' && /^[a-z0-9-]{2,30}$/.test(k)))].slice(0, 500);
  const nats = (v, max) => [...new Set((Array.isArray(v) ? v : []).filter((k) => Number.isInteger(k) && k >= 0 && k <= max))];
  s.story = { done: ids(st.done), on: ids([st.on])[0] || null, found: nats(st.found, 20), bosses: nats(st.bosses, 9).filter((k) => k > 0), tales: Object.fromEntries(TALES.map((t) => [t.who, Math.min(t.steps.length, Math.floor(num(obj(st.tales)[t.who])))]).filter(([, n]) => n > 0)) };
  // Les quêtes de la ville (2 janv. 2027) sont arrivées avant d'autres : une partie commencée ne les refait pas
  { const d = s.story.done, past = (q) => d.includes(q) || s.story.on === q; if (past('compagnons') || past('sentier')) for (const q of past('sentier') ? ['ville', 'lampes'] : ['ville']) if (!d.includes(q)) d.push(q); }
  if (s.hero.cls && !unlocked(s.hero.cls, s.story.done)) s.hero.cls = START_CLASS;
  s.res = like({ ...base.res, essence: 0, poincons: 0 }, r.v < 4 ? { cles: 0, ...r.res } : r.res);
  if (r.res.exp === undefined) s.res.exp = Math.round(num(r.res.gold) / 2);   // avant l'expérience, l'or payait tout le niveau
  s.res.essence = {}; s.res.poincons = {};
  for (const k of Object.keys(GEAR_STATS)) { const n = int(obj(r.res.poincons)[k], 0); if (n) s.res.poincons[k] = n; }
  for (const t of TYPE_KEYS) { const n = int(obj(r.res.essence)[t], 0); if (n) s.res.essence[t] = n; }

  const rar = (v) => (RARITIES.includes(v) ? v : 'commun'), okKey = (k) => /^[a-z0-9]{1,24}$/.test(k);
  for (const [key, x] of Object.entries(obj(r.runes)).slice(0, 400)) {
    // Avant la version 5, une rune donnait des statistiques : elle garde sa rareté, prend un effet, et rend toute sa poussière.
    const old = r.v < 5, kind = old ? Object.hasOwn(FROM_SET, x?.set) && FROM_SET[x.set] : x?.kind;
    if (!okKey(key) || typeof kind !== 'string' || !Object.hasOwn(FX, kind)) continue;
    if (old) s.res.dust += num(x.spent);
    if (Object.keys(s.runes).length >= RUNE_CAP) { s.res.dust += 12; continue; }
    s.runes[key] = { uid: key, kind, rarity: rar(x.rarity), lvl: old ? 0 : int(x.lvl, 0, 0, MAX_RUNE_LEVEL), spent: old ? 0 : num(x.spent), lock: !!x.lock, on: null };
  }
  for (const [key, x] of Object.entries(obj(r.gear)).slice(0, GEAR_CAP + 50)) {
    if (!okKey(key) || typeof x?.tpl !== 'string' || !Object.hasOwn(GEAR, x.tpl)) continue;
    const t = GEAR[x.tpl], rank = int(x.rank, 1, 1, MAX_RANK), exo = obj(x.exo);
    s.gear[key] = {
      uid: key, tpl: x.tpl, rolls: t.stats.map(([, w], i) => num(x.rolls?.[i], 0, 0, w > 0 ? FORGE.over : 1)),
      exo: typeof exo.k === 'string' && Object.hasOwn(GEAR_STATS, exo.k) && !t.stats.some(([k]) => k === exo.k) ? { k: exo.k, roll: num(exo.roll, 0, 0, 1) } : null,
      bank: num(x.bank, 0, 0, 50), lvl: int(x.lvl, 1, 1, levelCap(rank)), rank, spent: num(x.spent), forged: int(x.forged, 0), lock: !!x.lock, on: null,
    };
  }
  for (const [key, m] of Object.entries(obj(r.mons))) {
    const id = int(key, 0); if (!byId(id)) continue;
    const rank = int(m?.rank, 1, 1, MAX_RANK);
    const mon = {
      id, rank, lvl: int(m.lvl, 1, 1, levelCap(rank)), copies: int(m.copies, 0),
      shiny: !!m.shiny, nat: Object.hasOwn(NATURES, m.nat) ? m.nat : 'equilibree', fav: !!m.fav, iv: {}, runes: Array(RUNE_SLOTS).fill(null), gear: SLOTS.map(() => null),
    };
    for (const k of STATS) mon.iv[k] = int(obj(m.iv)[k], 0, 0, 20);
    const own = (bag, u) => (typeof u === 'string' && Object.hasOwn(bag, u) && bag[u].on == null ? bag[u] : null);
    (Array.isArray(m.runes) ? m.runes : []).slice(0, 6).forEach((u, i) => {
      const rune = own(s.runes, u), at = r.v < 5 ? mon.runes.indexOf(null) : i;
      if (rune && at >= 0 && at < RUNE_SLOTS && !mon.runes.some((k) => k && s.runes[k].kind === rune.kind)) { mon.runes[at] = u; rune.on = id; }
    });
    SLOTS.forEach((_, i) => { const it = own(s.gear, m.gear?.[i]); if (it && GEAR[it.tpl].slot === i) { mon.gear[i] = it.uid; it.on = id; } });
    s.mons[id] = mon;
  }
  const teamOf = (t) => {
    const seen = new Set();
    if (r.v < 3) t = fromSix(t, s.mons);
    return emptyTeam().map((_, i) => i).map((i) => { const id = int(t?.[i], 0); if (!s.mons[id] || seen.has(id)) return null; seen.add(id); return id; });
  };
  s.team = teamOf(r.team);
  s.presets = base.presets.map((p, i) => ({ name: text(r.presets?.[i]?.name, p.name) || p.name, team: r.presets?.[i]?.team ? teamOf(r.presets[i].team) : null }));
  s.campaign = like(base.campaign, r.campaign);
  s.campaign.best = int(s.campaign.best, 1, 1, 4000);
  s.idle = like(base.idle, r.idle); s.idle.at = Math.min(now, r.idle ? s.idle.at : s.lastSeen);
  s.upgrades = like(base.upgrades, r.upgrades);
  // Avant la version 4 : la garantie légendaire la plus avancée est reprise, plafonnée juste avant le tirage garanti.
  if (r.v < 4) s.pity.perso = Math.min(BANNERS.perso.hard - 1, Math.max(0, ...['standard', 'focus', 'event'].map((k) => int(obj(obj(r.pity)[k]).sinceLegendaire, 0))));
  else for (const k of Object.keys(s.pity)) s.pity[k] = int(obj(r.pity)[k], 0, 0, BANNERS[k].hard - 1);
  s.dungeons = like(base.dungeons, r.dungeons);
  s.tower = like(base.tower, r.tower); s.raid = like(base.raid, r.raid); s.vague = { n: int(obj(r.vague).n, 0) }; s.login = like(base.login, r.login); s.shop = { day: text(obj(r.shop).day), n: Object.fromEntries(OFFERS.filter((o) => int(obj(obj(r.shop).n)[o.id], 0)).map((o) => [o.id, int(r.shop.n[o.id], 0, 0, o.max)])) }; s.tries = like(base.tries, r.tries);
  const zr = obj(r.zones), known = (v, list) => list.filter((k) => Array.isArray(v) && v.includes(k));
  s.zones = { lit: known(zr.lit, Object.keys(EXTRAS)), cleared: known(zr.cleared, DETOURS.map((d) => d.id)) };
  // Partie d'avant les lanternes : une zone déjà dépassée reste ouverte.
  if (!r.zones) s.zones.lit = Object.keys(EXTRAS).filter((k) => s.campaign.best >= ZONES[ZONES.findIndex((z) => z.id === k) + 1].from);
  for (const k of Object.keys(EXTRAS)) { const n = int(obj(obj(r.exped).best)[k], 0, 0, 999); if (n) s.exped.best[k] = n; }
  s.exped.run = expedRun(obj(r.exped).run, s);
  const w = obj(r.world);
  // Carte redessinée : la position n'a plus de sens, mais tout ce qui est trouvé, résolu ou ouvert le reste.
  const same = w.map === MAP_VERSION;
  s.world = { map: MAP_VERSION, x: same ? num(w.x) : 0, y: same ? num(w.y) : 0, nodes: {}, sites: {}, glows: [], prizes: {}, seen: same && typeof w.seen === 'string' && w.seen.length === SEEN_N && /^[01]+$/.test(w.seen) ? w.seen : base.world.seen, marks: ZONES.map((z) => z.id).filter((k, i) => (same ? Array.isArray(w.marks) && w.marks.includes(k) : s.campaign.best >= (ZONES[i + 1]?.from ?? Infinity))) };
  for (const k of SITES) if (Object.hasOwn(obj(w.sites), k.id)) s.world.sites[k.id] = int(w.sites[k.id], 0, 0, 2);
  s.world.glows = [...new Set((Array.isArray(w.glows) ? w.glows : []).filter((k) => typeof k === 'string' && ZONES.some((z) => k.startsWith(z.id + '-l')) && /-l[0-9]$/.test(k) && Number(k.at(-1)) < GLOWS))];
  for (const z of ZONES) { const n = int(obj(w.prizes)[z.id], 0, 0, PRIZES.length); if (n) s.world.prizes[z.id] = n; }
  if (obj(w.prizes).monde) s.world.prizes.monde = 1;
  for (const [k, v] of Object.entries(obj(w.nodes)).slice(0, 400)) if (/^[a-z0-9-]{3,40}$/.test(k)) s.world.nodes[k] = Math.min(now, num(v));
  const q = obj(r.quests);
  const prog = (o) => Object.fromEntries(Object.entries(obj(o)).slice(0, 40).map(([k, v]) => [k, { n: num(v?.n), done: !!v?.done }]));
  s.quests = { day: text(q.day), week: text(q.week), daily: prog(q.daily), weekly: prog(q.weekly), dailyBonus: !!q.dailyBonus };
  const nums = (o) => Object.fromEntries(Object.entries(obj(o)).slice(0, 80).map(([k, v]) => [k, num(v)]));
  s.ach = nums(r.ach); s.stats = nums(r.stats);
  s.settings = like(base.settings, r.settings);
  s.tips = [...TIPS.map((t) => t.id), 'gestes'].filter((id) => Array.isArray(r.tips) && r.tips.includes(id));
  if (r.v < 2) fromV1(s, r);
  if ((r.v < 5 && Object.keys(s.mons).length) || r.outfit === true) s.outfit = true;   // main.js équipe l'équipe : les anciennes runes portaient sa force
  return s;
}

/** Avant la version 6 : 493 créatures et 18 types. Chacune devient un personnage de même rareté, avec son niveau, son rang, ses runes et ses pièces.
 *  Deux créatures pour un même personnage : la plus avancée reste, l'autre devient des doublons et son or est rendu. */
function convert(r) {
  const out = JSON.parse(JSON.stringify(r)), to = {}, taken = new Set(), worth = (m) => int(m?.rank, 1) * 100 + int(m?.lvl, 1);
  const old = (k) => int(k, 0) > 0 && int(k, 0) <= LEGACY, list = Object.entries(obj(out.mons)).sort((a, b) => worth(b[1]) - worth(a[1]));
  out.mons = {}; out.res = obj(out.res);
  for (const [k, m] of list) if (!old(k)) { out.mons[k] = m; taken.add(int(k, 0)); }
  let gold = 0;
  for (const [k, m] of list) {
    if (!old(k)) continue;
    // Versions 1 à 3 : les étoiles se traduisent en rang tant que l'ancienne rareté est connue.
    if (r.v < 4) Object.assign(m, fromStars(m, legacyRarity(int(k, 0))));
    const id = to[k] = heir(int(k, 0), taken), first = out.mons[id];
    if (!first) { out.mons[id] = { ...m, id }; taken.add(id); continue; }
    for (let i = 1; i < int(m.rank, 1, 1, MAX_RANK); i++) first.copies = int(first.copies, 0) + fuseCost(i).copies;
    first.copies = int(first.copies, 0) + 1 + int(m.copies, 0); first.shiny = !!(first.shiny || m.shiny);
    for (let l = 1; l < int(m.lvl, 1, 1, 60); l++) gold += levelCost(l, legacyRarity(int(k, 0))).gold * 2;
  }
  out.res.gold = num(out.res.gold) + gold;
  const ids = (t) => { const seen = new Set(); return Array.isArray(t) ? t.map((v) => { const id = to[v] || v; return seen.has(id) ? null : (seen.add(id), id); }) : t; };
  out.team = ids(out.team);
  if (Array.isArray(out.presets)) for (const p of out.presets) if (p) p.team = ids(p.team);
  if (obj(out.exped).run) out.exped.run = null;            // abandonnée sans rien coûter
  const sum = (o, f) => { const n = {}; for (const [k, v] of Object.entries(obj(o))) n[f(k)] = (n[f(k)] || 0) + num(v); return n; };
  out.res.essence = sum(out.res.essence, (k) => (Object.hasOwn(OLD_TYPE, k) ? OLD_TYPE[k] : k));
  out.res.poincons = sum(out.res.poincons, oldStat);
  for (const it of Object.values(obj(out.gear))) if (it?.exo) it.exo.k = oldStat(it.exo.k);
  return out;
}

/** Versions 1 à 3 : étoiles et éveil deviennent un rang. Le niveau atteint reste possible, les échos deviennent des exemplaires. */
function fromStars(m, rarity) {
  const awk = int(m?.awk, 0, 0, 5), lvl = int(m?.lvl, 1, 1, 60), start = [1, 2, 3, 4, 5], stars = int(m?.stars, 1, 1, 6);
  const base = start[Math.max(0, RARITIES.indexOf(rarity))];
  let rank = Math.min(MAX_RANK, 1 + Math.max(0, stars - base) + Math.floor(awk / 2));
  while (rank < MAX_RANK && lvl > levelCap(rank)) rank++;
  return { rank, copies: int(m?.echo, 0) + awk % 2 };
}

/** Expédition en cours : reprise si elle est cohérente, sinon abandonnée sans rien coûter. */
function expedRun(x, s) {
  if (!x || !Object.hasOwn(EXTRAS, x.zone) || !Array.isArray(x.home)) return null;
  const hp = {}, id = (v) => (s.mons[int(v, 0)] ? int(v, 0) : null);
  for (const [k, v] of Object.entries(obj(x.hp))) if (id(k)) hp[id(k)] = num(v, 1, 0, 1);
  const home = emptyTeam().map((_, i) => id(x.home[i]));
  if (new Set(home.filter(Boolean)).size !== home.filter(Boolean).length) return null;
  return { zone: x.zone, tier: int(x.tier, 1, 1, (s.exped.best[x.zone] || 0) + 1), step: int(x.step, 0, 0, EXPED.steps - 1), seed: int(x.seed, 1, 1, 1e9), door: null, phase: x.phase === 'dons' ? 'dons' : 'portes', hp, bless: (Array.isArray(x.bless) ? x.bless : []).filter((k) => typeof k === 'string' && Object.hasOwn(BLESSINGS, k)).slice(0, EXPED.steps), home };
}

/** Versions 1 et 2 (3 devant, 3 derrière) → 5 places (2 devant, 3 derrière). Le moins avancé des six retourne dans la collection. */
function fromSix(t, mons) {
  const old = [0, 1, 2, 3, 4, 5].map((i) => ({ id: int(t?.[i], 0), i })).filter((x) => mons[x.id]);
  const worth = (x) => mons[x.id].rank * 100 + mons[x.id].lvl;
  if (old.length > TEAM_SIZE) old.splice(old.indexOf(old.reduce((a, b) => (worth(b) < worth(a) ? b : a))), 1);
  const team = emptyTeam(), left = [];
  for (const x of old) {
    const at = team.findIndex((v, k) => v == null && (k < FRONT) === (x.i < 3));
    if (at >= 0) team[at] = x.id; else left.push(x.id);
  }
  for (const id of left) team[team.indexOf(null)] = id;
  return team;
}

/** Version 1 (clicker) → version 2 (combats d'équipe) : rien n'est perdu, les améliorations de clic sont remboursées. */
function fromV1(s, r) {
  const old = { click: [15, 1.14], factor: [250, 1.45], eye: [200, 1.4] };
  for (const [k, [base, growth]] of Object.entries(old)) {
    for (let i = 0, n = int(obj(r.upgrades)[k], 0, 0, 200); i < n; i++) s.res.gold += Math.round(base * growth ** i);
  }
  s.raid.best = 0;            // l'échelle des dégâts a changé
  s.tower.floor = 1;
  s.migrated = true;          // main.js recale la campagne sur la puissance réelle de l'équipe
}

/* ---------- Stockage de l'appareil ---------- */
function store() { try { return globalThis.localStorage || null; } catch { return null; } }

/** Remise à zéro générale demandée par Romain : augmenter SEASON fait repartir tout le monde du début, une seule fois. L'ancienne partie reste archivée sur l'appareil. */
export const SEASON = 3;
export function newSeason() {
  const ls = store(); try { if (!ls || Number(ls.getItem('aetherdex-saison') || 0) >= SEASON) return false; const old = ls.getItem(KEY); if (old) ls.setItem('aetherdex-archive', old); for (const k of [KEY, BACKUP]) ls.removeItem(k); ls.setItem('aetherdex-saison', String(SEASON)); return true; } catch { return false; }
}
/** restored : copie conservée par l'app native, utilisée si le stockage web a été vidé. */
export function load(restored = '') {
  const ls = store();
  try { if (restored && ls && !ls.getItem(KEY)) ls.setItem(KEY, restored); } catch { /* sans gravité */ }
  for (const key of [KEY, BACKUP]) {
    try {
      const raw = ls?.getItem(key);
      if (raw) { S = hydrate(JSON.parse(raw)); return true; }
    } catch (err) {
      console.error('[sauvegarde] illisible :', key, err);
      // On garde une copie du fichier abîmé au lieu de le perdre.
      try { ls.setItem(key + '.abime', ls.getItem(key)); } catch { /* stockage plein */ }
    }
  }
  S = fresh();
  return false;
}

/** Renvoie false si le navigateur refuse l'écriture. */
export function save(force = false) {
  if (frozen || (!dirty && !force)) return true;
  const now = Date.now();
  S.savedAt = now; S.lastSeen = now;
  try {
    const ls = store();
    if (!ls) return false;
    const json = JSON.stringify(S);
    ls.setItem(KEY, json);
    mirror(json);
    dirty = false;
    return true;
  } catch (err) { console.warn('[sauvegarde] écriture impossible', err); return false; }
}
/** Copie de secours, moins fréquente que la sauvegarde principale. */
export function backup() { try { const ls = store(); const cur = ls?.getItem(KEY); if (cur) ls.setItem(BACKUP, cur); } catch { /* sans gravité */ } }

export const exportSave = () => { save(true); return JSON.stringify(S); };

/** Remplace la partie puis recharge la page (évite tout état intermédiaire). */
export function importSave(json) {
  let parsed;
  try { parsed = JSON.parse(json); } catch { throw new Error('Texte illisible : vérifie qu\'il est complet.'); }
  const next = hydrate(parsed);
  backup();
  S = next;
  store()?.setItem(KEY, JSON.stringify(S));
  mirror(JSON.stringify(S));
  frozen = true;
}
export function resetSave() { frozen = true; mirror(''); const ls = store(); ls?.removeItem(KEY); ls?.removeItem(BACKUP); }

/** Pour les tests et simulations. */
export function newGame() { S = fresh(); return S; }
