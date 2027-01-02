// Tests du moteur, sans navigateur ni dépendance : node tests/smoke.mjs
import assert from 'node:assert/strict';
import { S, newGame, hydrate } from '../js/core/state.js';
import * as State from '../js/core/state.js';
import { CLASSES } from '../js/data/classes.js';
import { STATUS, kitOf, roleOf } from '../js/data/skills.js';
import { figureSvg } from '../js/ui/figures.js';
import * as Cam from '../js/ui/camera.js';
import { LOST, TITANS } from '../js/data/foes.js';
import { LEGACY, legacyRarity } from '../js/data/legacy.js';
import { seeded, setRandomSource } from '../js/core/rng.js';
import { on } from '../js/core/events.js';
import * as F from '../js/core/formulas.js';
import { TYPES, TYPE_KEYS, RARITIES } from '../js/data/types.js';
import * as Cat from '../js/data/characters.js';
import * as P from '../js/systems/progression.js';
import * as K from '../js/systems/combat.js';
import * as G from '../js/systems/gacha.js';
import * as R from '../js/systems/runes.js';
import * as E from '../js/systems/gear.js';
import * as Gc from '../js/data/gear-config.js';
import * as Rc from '../js/data/runes-config.js';
import * as Wd from '../js/systems/world.js';
import * as Wc from '../js/data/world-config.js';
import * as Q from '../js/systems/quests.js';
import * as I from '../js/systems/idle.js';
import * as B from '../js/systems/battle.js';
import { BANNERS } from '../js/data/banners.js';
import * as H from '../js/data/hero-config.js';
import * as St from '../js/systems/story.js';
import * as Exp from '../js/systems/expedition.js';
import * as Zn from '../js/systems/zones.js';
import * as Ex from '../js/systems/explore.js';
import * as Xc from '../js/data/explore-config.js';
import { BLESSINGS, DETOURS, EXPED, EXTRAS, MINIBOSS, SHELL, traitText } from '../js/data/zones-config.js';
import { expedition, explore } from './auto.mjs';
import { CHAPTERS, GUARDIANS_TOTAL, NPCS, QUESTS } from '../js/data/story-config.js';
import { readFileSync, readdirSync } from 'node:fs';
import { activeEvents, weekKey } from '../js/data/events-config.js';

let n = 0;
const test = async (name, fn) => { await fn(); n++; console.log('  ok', name); };
setRandomSource(seeded(1));
on('mons team runes gear upgrades', P.invalidateTeam);
Q.initQuests();

await test('personnages : 60, tous humanoïdes, un par élément et par classe, noms et ultimes uniques', () => {
  const c = Cat.all(), uniq = (f) => new Set(c.map(f)).size; assert.equal(c.length, 60); assert.deepEqual(TYPE_KEYS, ['terre', 'air', 'feu', 'eau', 'ombre', 'lumiere']);
  for (const f of [(x) => x.id, (x) => x.name, (x) => x.key, (x) => x.title, (x) => x.ult, (x) => x.types[0] + x.cls]) assert.equal(uniq(f), 60);
  for (const x of c) { assert(x.id > LEGACY && CLASSES[x.cls] && x.types.length === 1 && x.lore.length > 20 && STATUS[kitOf(x).status], x.name); for (const v of Object.values(x.base)) assert(v > 20); }
  for (const t of TYPE_KEYS) assert.deepEqual(RARITIES.map((r) => c.filter((x) => x.types[0] === t && x.rarity === r).length), [2, 3, 2, 2, 1], t);
  for (const r of ['gardien', 'lame', 'traqueur', 'soutien', 'arcaniste']) for (const q of RARITIES.slice(0, 4)) assert(c.some((x) => roleOf(x) === r && x.rarity === q), `${r} ${q}`);
});
await test('portraits : personnages, tenues dorées, Égarés et titans se dessinent sans erreur', () => {
  for (const x of [...Cat.all(), ...LOST, ...TITANS]) for (const gold of [false, true]) assert(!/undefined|NaN|null/.test(figureSvg(x, gold)), x.name);
});
await test('adversaires : jamais un personnage du joueur, trois éléments au plus, un boss à chaque étage qui en demande un', () => {
  for (let f = 1; f <= 120; f++) { const e = K.encounter('campaign', f); for (const u of e.units) { assert(!Cat.byId(u.sp.id) && (u.sp.lost || u.sp.boss), u.sp.name); assert.equal(!!u.sp.boss, !!u.boss); } assert(new Set(e.units.map((u) => u.sp.types[0])).size <= 3); }
  assert.match(K.encounter('campaign', 5).units[0].sp.name, /Vieille-Écorce/); assert(K.encounter('raid', 1).units[0].sp.boss);
});
await test('affinités : boucle feu, air, terre, eau ; ombre et lumière se craignent', () => {
  for (const [a, b] of [['feu', 'air'], ['air', 'terre'], ['terre', 'eau'], ['eau', 'feu']]) { assert.equal(F.affinity([a], [b]), 1.35); assert.equal(F.affinity([b], [a]), 0.75); }
  assert.equal(F.affinity(['ombre'], ['lumiere']), 1.35); assert.equal(F.affinity(['lumiere'], ['ombre']), 1.35); assert.equal(F.affinity(['feu'], ['terre']), 1); assert.equal(F.affinity(['feu'], ['feu']), 1);
});
await test('partie d\'avant les personnages : rareté, niveau, rang, runes, équipe et essences gardés, doublons rendus', () => {
  newGame(); S.res.cles = 20; G.pull('perso', 10); P.autoTeam(); const tpl = Object.values(S.mons)[0], old = JSON.parse(JSON.stringify(S)); old.v = 5; old.mons = {}; old.res.gold = 0; old.res.essence = { plante: 5, sol: 7, feu: 3 }; old.res.poincons = { p_sang: 2, atk: 1 };
  old.gear = { g1: { uid: 'g1', tpl: 'a8', rolls: [1, 1, 1, 1], exo: { k: 'r_maree', roll: 0.5 }, lvl: 4, rank: 1 } }; old.runes = { r1: { uid: 'r1', kind: 'rempart', rarity: 'rare', lvl: 3, spent: 9 } };
  const ids = Array.from({ length: LEGACY }, (_, i) => i + 1); for (const i of ids) old.mons[i] = { ...tpl, id: i, lvl: 1 + i % 20, rank: 1, copies: i % 3, runes: [], gear: [] }; Object.assign(old.mons[7], { rank: 5, lvl: 60, runes: ['r1'], gear: ['g1'] });
  old.team = [7, 1, 2, 3, 4]; old.presets[0].team = [4, 3, 2, 1, 7]; const h = hydrate(old), list = Object.values(h.mons);
  assert.equal(list.length, 60); assert(list.every((m) => Cat.byId(m.id))); const n = (r) => ids.filter((i) => legacyRarity(i) === r).reduce((t, i) => t + 1 + i % 3, 0);
  for (const r of RARITIES) assert.equal(list.filter((m) => Cat.byId(m.id).rarity === r).reduce((t, m) => t + 1 + m.copies, 0), n(r), r);
  const top = list.find((m) => m.rank === 5); assert.equal(top.lvl, 60); assert.equal(Cat.byId(top.id).rarity, legacyRarity(7)); assert.equal(h.team[0], top.id); assert.equal(h.runes.r1.on, top.id); assert.equal(h.gear.g1.on, top.id); assert.equal(h.gear.g1.exo.k, 'r_eau');
  assert.deepEqual(h.res.essence, { terre: 12, feu: 3 }); assert.deepEqual(h.res.poincons, { atk: 1, p_air: 2 }); assert(h.res.gold > 0); assert.deepEqual(hydrate(JSON.parse(JSON.stringify(h))).mons, h.mons);
});
await test('caméra : horizon au-dessus du héros, toucher et affichage se répondent, directions justes', () => {
  for (const [w, h] of [[340, 620], [390, 844], [1280, 800], [780, 360]]) for (const yaw of [-0.4, 0, 0.35]) {
    Cam.lens(w, h); Cam.turn(yaw); Cam.cam.x = 700; Cam.cam.y = 5000; const c = Cam.project(700, 5000); assert(Math.abs(c.x - w / 2) < 1e-6 && c.y > 0 && c.y < h);
    for (const [x, y] of [[700, 5000], [620, 4700], [900, 4300], [760, 5120]]) { const q = Cam.project(x, y), g = Cam.ground(q.x, q.y); assert(Math.hypot(g.x - x, g.y - y) < 1e-6, `${w} ${yaw}`); }
    const [ux, uy] = Cam.heading(0, -1), far = Cam.project(700 + ux * 200, 5000 + uy * 200), [rx, ry] = Cam.heading(1, 0), side = Cam.project(700 + rx * 90, 5000 + ry * 90);
    assert(Math.abs(far.x - w / 2) < 1e-6 && far.y < c.y && far.s < c.s, 'haut = vers le fond'); assert(side.x > c.x && Math.abs(side.y - c.y) < 1e-6, 'droite = droite');
  }
});
await test('invocation : taux de base et chromatiques conformes, taux affichés toujours à 100 %', () => {
  for (const key of ['perso', 'aube']) {
    newGame(); const count = {}, N = 40000, b = BANNERS[key]; let shiny = 0;
    assert(Math.abs(Object.values(b.rates).reduce((x, y) => x + y) - 1) < 1e-9);
    for (let i = 0; i < N; i++) { S.res[b.key] = 1; S.pity[key] = 0; const [x] = G.pull(key, 1); count[x.rarity] = (count[x.rarity] || 0) + 1; shiny += x.shiny; }
    for (const [k, p] of Object.entries(b.rates)) assert(Math.abs((count[k] || 0) / N - p) <= 4 * Math.sqrt(p * (1 - p) / N), `${key} ${k} ${count[k] / N}`);
    const ps = G.shinyRate(key); assert(Math.abs(shiny / N - ps) < 4 * Math.sqrt(ps / N));
    for (let n = 0; n < b.hard; n++) { S.pity[key] = n; const rt = G.currentRates(key); assert(Math.abs(Object.values(rt).reduce((x, y) => x + y) - 1) < 1e-9 && Object.values(rt).every((x) => x >= -1e-12), `${key} ${n}`); }
  }
});
await test('invocation : garantie 80 et 40 jamais dépassée, vedette assurée dès la chance croissante', () => {
  for (const [key, hard] of [['perso', 80], ['aube', 40]]) {
    newGame(); const b = BANNERS[key]; assert.equal(b.hard, hard); let n = 0, max = 0;
    for (let i = 0; i < 30000; i++) {
      S.res[b.key] = 1; const [x] = G.pull(key, 1); n++;
      if (x.rarity === b.goal) { if (n >= b.soft) assert(x.star, `${key} au ${n}e`); max = Math.max(max, n); n = 0; } else assert(n < hard, `${key} ${n}`);
    }
    assert(max > b.soft); S.pity[key] = hard - 1; S.res[b.key] = 1; const [x] = G.pull(key, 1); assert(x.star && S.pity[key] === 0);
  }
});
await test('invocation : clés d\'abord, cristaux ensuite, clé d\'aube jamais achetable, ×10 avec une épique', () => {
  newGame(); assert.equal(S.res.cles, 10);
  for (let i = 0; i < 200; i++) { S.res.cles = 10; assert(G.pull('perso', 10).some((x) => RARITIES.indexOf(x.rarity) >= 2)); }
  S.res.cles = 4; S.res.crystals = 540; assert(G.pull('perso', 10)); assert.equal(S.res.cles, 0); assert.equal(S.res.crystals, 0);
  S.res.cles = 4; S.res.crystals = 539; assert.equal(G.pull('perso', 10), null); assert.equal(S.res.cles, 4); assert.equal(S.res.crystals, 539);
  S.res.crystals = 1e6; assert.equal(G.pull('aube', 1), null); S.res.aube = 9; assert.equal(G.pull('aube', 10), null); assert.equal(S.res.aube, 9);
});
await test('doublons : exemplaires en réserve, brisés à la demande, le personnage n\'est jamais touchée', () => {
  newGame(); const id = Cat.pool('rare')[0].id, ep = Cat.pool('epique')[0].id;
  assert(P.obtain(id).isNew); for (let i = 0; i < 5; i++) assert(!P.obtain(id).isNew); assert.equal(S.mons[id].copies, 5);
  const before = S.res.frags; assert.equal(P.breakCopies(id, 2), 20); assert.equal(S.res.frags, before + 20); assert.equal(S.mons[id].copies, 3);
  P.obtain(ep); P.obtain(ep); S.team = F.emptyTeam(); const plan = P.breakSurplus(); assert.equal(plan.n, 3); assert.equal(S.mons[id].copies, 3); P.breakSurplus(true); assert.equal(S.mons[id].copies, 0); assert.equal(S.mons[ep].copies, 1);
  assert.equal(P.breakCopies(id, 9), 0); assert(S.mons[id]); assert(P.obtain(id, true).newShiny && S.mons[id].shiny);
});
await test('fusion : niveau, doublons, essences et larme exigés ; fragments en remplacement ; cinq rangs', () => {
  const id = Number(Object.keys(S.mons)[0]), m = S.mons[id], type = Cat.byId(id).types[0]; Object.assign(m, { rank: 1, lvl: 1, copies: 0 });
  S.res.gold = S.res.exp = 1e12; S.res.frags = 0; S.res.essence[type] = 1e5; const d0 = P.monPower(m);
  assert(!P.fuse(id)); P.levelUp(id, 99); assert.equal(m.lvl, 20); assert(!P.fuse(id)); m.copies = 1; assert(P.fuse(id)); assert.equal(m.copies, 0); assert.equal(m.rank, 2);
  P.levelUp(id, 99); assert.equal(m.lvl, 20, 'après 20, il faut des fragments'); S.res.frags = 1e6; P.levelUp(id, 99); assert.equal(m.lvl, 30);
  const f = S.res.frags, price = P.fuseCheck(m).frags; assert(price > 0); assert(P.fuse(id)); assert.equal(S.res.frags, f - price);
  P.levelUp(id, 99); assert(P.fuse(id)); P.levelUp(id, 99); assert.equal(m.lvl, 50); assert(!P.fuse(id), 'larme d\'aube'); S.res.larmes = 1; assert(P.fuse(id)); assert.equal(S.res.larmes, 0);
  assert.equal(m.rank, F.MAX_RANK); assert.equal(F.RANKS[m.rank], 'Aube'); P.levelUp(id, 99); assert.equal(m.lvl, 60); assert(P.fuseCheck(m).max && !P.fuse(id)); assert(P.monPower(m) > d0 * 10); m.copies = 3; assert.equal(P.spare(m), 3); m.copies = 0;
});
await test('runes : trois effets différents, amélioration jusqu\'au niveau 10, recyclage sans toucher aux équipées', () => {
  const id = Number(Object.keys(S.mons)[0]), m = S.mons[id], mk = (kind, rarity = 'rare') => R.createRune({ kind, rarity: { [rarity]: 1 } });
  const a = mk('rempart'), b = mk('rempart', 'epique'), c = mk('epines'), d = mk('souffle'), e = mk('traque');
  R.equip(a.uid, id); R.equip(b.uid, id); assert.equal(a.on, null); assert.equal(m.runes.filter(Boolean).length, 1);
  R.equip(c.uid, id); R.equip(d.uid, id); assert.equal(m.runes.filter(Boolean).length, 3); R.equip(e.uid, id, 1); assert.equal(m.runes[1], e.uid); assert.equal(c.on, null); assert.equal(m.runes.length, 3);
  S.res.dust = 1e9; const f0 = Rc.runeForce(e); while (R.upgradeRune(e.uid)); assert.equal(e.lvl, 10); assert(Rc.runeForce(e) > f0 + 0.49); assert.equal(R.recycle([e.uid]).n, 0);
  for (let i = 0; i < 300; i++) R.createRune({ rarity: { commun: 1, mythique: 1 } }); assert(R.bagFull()); R.autoEquip(id); assert.equal(new Set(m.runes.map((u) => S.runes[u].kind)).size, 3); for (const u of m.runes) assert.equal(S.runes[u].on, id);
  R.recycle(R.massSelection(4).map((r) => r.uid)); assert(R.bagSize() < 10); for (const k of Rc.FX_KEYS) assert(!/undefined|NaN|\{/.test(Rc.fxText(k, 0.5)));
});
await test('équipement : modèles valides, jets toujours entre le minimum et le maximum, deux pièces jamais identiques', () => {
  const T = Object.entries(Gc.GEAR); assert.equal(new Set(T.map(([, t]) => t.name)).size, T.length); for (let s = 0; s < 8; s++) for (const r of ['commun', 'rare', 'epique', 'legendaire']) if (s === 0) assert(T.some(([, t]) => t.slot === s && t.rarity === r));
  for (let s = 1; s < 8; s++) assert(T.filter(([, t]) => t.slot === s).length >= 4, Gc.SLOTS[s].label);
  for (const [k, t] of T) { assert(t.stats.every(([s, w]) => Gc.STATS[s] && w), k); assert.equal(new Set(t.stats.map(([s]) => s)).size, t.stats.length, k); if (t.fx) assert(Rc.FX[t.fx]); }
  for (const t of TYPE_KEYS) assert(Gc.STATS[`p_${t}`] && Gc.STATS[`r_${t}`] && T.some(([, x]) => x.stats.some(([k]) => k === `p_${t}`)), t);
  S.gear = {}; const seen = new Set(); for (let i = 0; i < 200; i++) { const it = E.createGear({ tpl: 'a19' }); seen.add(it.rolls.join()); for (const l of Gc.gearLines(it)) assert(l.v >= l.min - 1e-9 && l.v <= l.max + 1e-9 && l.min > 0 === l.w > 0); } assert(seen.size > 195);
  for (let i = 0; i < 200; i++) E.createGear({ rarity: { rare: 1 } }); assert(E.gearFull()); assert.equal(E.createGear(), null); S.gear = {};
});
await test('équipement : port, transmission du niveau sans perte d\'éclats, meilleur choix, panoplie, fusion, bris', () => {
  const ids = Object.keys(S.mons).map(Number), id = ids[0], m = S.mons[id]; for (const x of Object.values(S.mons)) x.gear = Gc.SLOTS.map(() => null); S.gear = {}; S.res.gold = S.res.exp = 1e12; S.res.eclats = 1e6;
  const p0 = P.monPower(m), a = E.createGear({ tpl: 'rodeur_casque' }), b = E.createGear({ tpl: 'eclipse_casque' }); E.equipGear(a.uid, id); assert.equal(a.on, id); assert(P.monPower(m) > p0);
  assert.equal(E.levelGear(a.uid, 99), 19); const total = () => S.res.eclats + Object.values(S.gear).reduce((n, i) => n + i.spent, 0), before = total(); assert.equal(a.spent, Gc.eclatsTo(20));
  E.equipGear(b.uid, id); assert.equal(b.lvl, 20); assert.equal(a.lvl, 1); assert.equal(a.on, null); assert.equal(total(), before); E.equipGear(b.uid, ids[1]); assert.equal(m.gear[1], null); assert.equal(S.mons[ids[1]].gear[1], b.uid);
  for (const s of ['cape', 'ceinture', 'bottes', 'anneau']) E.createGear({ tpl: `rodeur_${s}` }); E.autoGear(id); assert(m.gear.filter(Boolean).length === 5); const tot = Gc.gearTotals(m.gear.map((u) => S.gear[u])); assert.deepEqual(tot.sets, [{ id: 'rodeur', n: 5 }]); assert(tot.stats.cdmg > 0, 'bonus de 5 pièces');
  const p1 = P.monPower(m); assert.equal(E.autoGear(id), 0); assert.equal(P.monPower(m), p1);
  const w = E.createGear({ tpl: 'a14' }); assert(!E.fuseGear(w.uid)); E.levelGear(w.uid, 99); assert(!E.fuseGear(w.uid)); const c = E.createGear({ tpl: 'a14' }); E.lockGear(c.uid); assert(!E.fuseGear(w.uid), 'verrouillé'); E.lockGear(c.uid); assert(E.fuseGear(w.uid)); assert.equal(w.rank, 2); assert(!S.gear[c.uid]); E.levelGear(w.uid, 99); assert.equal(w.lvl, 30);
  const e0 = S.res.eclats, sp = w.spent, g = E.breakGear([w.uid, b.uid]); assert.equal(g.n, 1); assert(S.gear[b.uid] && !S.gear[w.uid]); assert(S.res.eclats >= e0 + sp); for (const k of Object.keys(g.poincons)) assert(Gc.GEAR.a14.stats.some(([s]) => s === k));
  const t = E.autoTeamGear(); assert(t >= 0); for (const x of Object.values(S.mons)) x.gear.forEach((u, i) => { if (u) { assert.equal(S.gear[u].on, x.id); assert.equal(Gc.tplOf(S.gear[u]).slot, i); } });
});
await test('forge : trois issues, minimum garanti, réserve, plafond, une seule ligne étrangère, probabilités exactes', () => {
  S.gear = {}; for (const x of Object.values(S.mons)) x.gear = Gc.SLOTS.map(() => null); S.res.gold = S.res.exp = 1e12; const it = E.createGear({ tpl: 'a8' }), n = { net: 0, echange: 0, rate: 0 };
  S.res.poincons = {}; assert.equal(E.forge(it.uid, 'atk'), null); S.res.eclats = 80; assert(E.press('atk')); assert.equal(S.res.eclats, 0); assert(!E.press('atk')); assert.equal(S.res.poincons.atk, 1);
  for (let i = 0; i < 6000; i++) { it.rolls = [0.4, 0.5, 0.5, 0.5]; it.bank = 0; S.res.poincons.atk = 1; n[E.forge(it.uid, 'atk').kind]++; } const o = Gc.forgeOdds({ ...it, rolls: [0.4, 0.5, 0.5, 0.5] }, 'atk'); assert(Math.abs(o.net + o.echange + o.rate - 1) < 1e-9); for (const k of Object.keys(n)) assert(Math.abs(n[k] / 6000 - o[k]) < 0.03, `${k} ${n[k] / 6000} ${o[k]}`);
  for (let i = 0; i < 4000; i++) { const k = Gc.tplOf(it).stats[i % 4][0]; S.res.poincons[k] = 1; E.forge(it.uid, k); assert(it.rolls.every((r) => r >= 0 && r <= Gc.FORGE.over) && it.bank >= 0); }
  S.res.poincons = { mag: 500, crit: 5 }; let tries = 0; while (!it.exo && tries++ < 400) E.forge(it.uid, 'mag'); assert.equal(it.exo.k, 'mag'); assert.match(E.forgeBlocker(it, 'crit'), /étrangère/); assert.equal(E.forge(it.uid, 'constructor'), null);
  const copy = hydrate(JSON.parse(JSON.stringify(S))); assert.deepEqual(copy.gear, S.gear); assert.deepEqual(copy.res, S.res);
});
await test('bannière Armes : vedette au plus tard au 80ᵉ, objets créés, coffre plein refusé', () => {
  S.gear = {}; S.pity.armes = 79; S.res.armes = 1; S.res.crystals = 0; const [x] = G.pull('armes', 1); assert(x.star && x.rarity === 'legendaire' && S.gear[x.item.uid] && Gc.tplOf(x.item).slot === 0); assert.equal(S.pity.armes, 0);
  S.res.armes = 1000; let last = 0, i = 0; for (; i < 2000; i++) { S.gear = {}; S.res.armes = 1; const [y] = G.pull('armes', 1); if (y.rarity === 'legendaire') last = i; assert(i - last < 80); }
  S.gear = {}; while (!E.gearFull()) E.createGear(); S.res.armes = 5; assert.equal(G.pull('armes', 1), null); assert.equal(S.res.armes, 5); S.gear = {};
});
await test('effets de combat : bouclier, énergie, soins, épines, second souffle, résistances', () => {
  newGame(); S.res.cles = 10; G.pull('perso', 10); P.autoTeam(); const foes = K.encounter('campaign', 12).units, mk = (fx, more = {}) => P.teamStats().members.map((u) => ({ ...u, fx, ...more }));
  const b = B.createBattle({ allies: mk({ rempart: 0.2, etincelle: 40 }), foes, rng: seeded(2) }); for (const u of b.units.filter((x) => x.side === 0)) { assert(Math.abs(u.shield - u.max * 0.2) < 1e-6); assert.equal(u.energy, 70); }
  for (const k of Rc.FX_KEYS) { const x = B.createBattle({ allies: mk({ [k]: Rc.fxValue(k, 1) }), foes: foes.map((f) => ({ ...f, fx: { [k]: Rc.fxValue(k, 1) } })), rng: seeded(5) }); while (!x.over) { B.step(x, 0.05); for (const u of x.units) assert(Number.isFinite(u.hp) && u.hp >= 0 && u.hp <= u.max + 1e-6 && u.energy <= 100, k); } }
  // PV démultipliés : personne ne tombe, on mesure donc bien les dégâts reçus.
  const lost = (res) => { let n = 0; for (let k = 0; k < 6; k++) { const x = B.createBattle({ allies: mk({}, { res }).map((u) => ({ ...u, hp: u.hp * 50, role: 'lame' })), foes: foes.map((f) => ({ ...f, hp: f.hp * 50 })), rng: seeded(6 + k) }); for (let i = 0; i < 300; i++) B.step(x, 0.05); n += x.units.filter((u) => u.side === 0).reduce((a, u) => a + u.max - u.hp, 0); } return n; };
  assert(lost(Object.fromEntries(TYPE_KEYS.map((v) => [v, 0.6]))) < lost({}) * 0.6);
});
await test('partie d\'avant l\'équipement : runes converties, poussière rendue, trois au plus par personnage, équipe habillée', () => {
  newGame(); S.res.cles = 10; G.pull('perso', 10); P.autoTeam(); const old = JSON.parse(JSON.stringify(S)), id = S.team[0]; old.v = 4; old.runes = {}; delete old.gear; delete old.res.eclats; delete old.res.poincons; old.res.dust = 100; for (const m of Object.values(old.mons)) delete m.gear;
  ['attaque', 'attaque', 'rage', 'rapidite', 'vie', 'x'].forEach((set, i) => { old.runes['r' + i] = { uid: 'r' + i, set, main: 'atkP', slot: i + 1, grade: 6, rarity: 'epique', lvl: 12, subs: [], spent: 50 }; }); old.mons[id].runes = ['r0', 'r1', 'r2', 'r3', 'r4', 'r5'];
  const h = hydrate(old); assert.equal(Object.keys(h.runes).length, 5); assert.equal(h.res.dust, 350); assert.deepEqual(h.mons[id].runes, ['r0', 'r2', 'r3']); assert.equal(h.runes.r1.on, null); assert(h.outfit); assert.equal(h.mons[id].gear.length, 8);
  E.outfit(); for (const x of S.team) assert.equal(S.mons[x].gear.filter(Boolean).length, 8);
  const bad = JSON.parse(JSON.stringify(S)), g = Object.values(bad.gear)[0]; g.rolls = ['x', 99]; g.rank = 77; g.lvl = 999; g.exo = { k: 'constructor' }; bad.gear['<b>'] = g; bad.gear.zz = { tpl: 'constructor' }; const c = hydrate(bad); assert(!c.gear['<b>'] && !c.gear.zz); const k = c.gear[g.uid]; assert(k.rolls.every((r) => r >= 0 && r <= 1.2) && k.rolls.length === Gc.tplOf(k).stats.length && k.rank === 5 && k.lvl === 60 && k.exo === null);
});
const fight = (key, floor, type) => { let r = null; if (!K.startBattle(key, floor, type)) return null; const off = on('battleEnd', (x) => { r = x; }); while (!K.C.battle.over) K.tick(0.1); off(); K.leaveBattle(); return r; };
const strong = () => { S.upgrades.train = S.upgrades.guard = 200; P.invalidateTeam(); };
await test('bataille : toujours une fin, valeurs saines, aucune unité ne dépasse ses PV', () => {
  newGame(); S.res.cles = 20; G.pull('perso', 10); G.pull('perso', 10); P.autoTeam();
  for (let i = 1; i <= 120; i++) {
    const b = B.createBattle({ allies: P.teamStats().members, foes: K.encounter('campaign', i).units, rng: seeded(i) });
    while (!b.over) { B.step(b, 0.05); for (const u of b.units) assert(u.hp >= 0 && u.hp <= u.max + 1e-6 && u.energy <= 100 && Number.isFinite(u.hp)); }
    assert(b.t <= 90.1, `durée ${b.t}`);
  }
});
await test('bataille : l\'issue suit la puissance', () => {
  let weak = 0, ok = 0;
  for (let i = 0; i < 60; i++) {
    const mk = (m) => P.teamStats().members.map((u) => ({ ...u, hp: u.hp * m, atk: u.atk * m, def: u.def * m }));
    ok += B.resolve(B.createBattle({ allies: mk(1.6), foes: mk(1), rng: seeded(i) })).over === 'win';
    weak += B.resolve(B.createBattle({ allies: mk(0.6), foes: mk(1), rng: seeded(i) })).over === 'win';
  }
  assert(ok >= 57 && weak <= 3, `${ok}/${weak}`);
});
await test('bataille : ultime manuel seulement à 100 d\'énergie, cible prioritaire respectée', () => {
  let b;
  for (let n = 0; n < 5; n++) {
    b = B.createBattle({ allies: P.teamStats().members, foes: K.encounter('campaign', 12).units, rng: seeded(3) });
    b.auto = false; const u = b.units.filter((x) => x.side === 0)[n];
    assert(!B.castUlt(b, u.uid)); u.energy = 100; assert(B.castUlt(b, u.uid)); assert(!B.castUlt(b, u.uid));
    let ult = false; for (let i = 0; i < 60 && !ult; i++) { B.step(b, 0.05); ult = b.out.some((e) => e.t === 'act' && e.kind === 'ult' && e.u === u.uid); }
    assert(ult, `ultime de la créature ${n + 1}`);
  }
  const f = b.units.find((x) => x.side === 1 && x.alive); B.setFocus(b, f.uid); assert.equal(b.focus, f.uid); B.setFocus(b, f.uid); assert.equal(b.focus, null);
});
await test('campagne : victoire = palier suivant et butin ; défaite = rien de perdu', () => {
  newGame(); G.pull('perso', 10); strong();
  const r = fight('campaign', 1); assert(r.win && r.loot.gold > 0); assert.equal(S.campaign.best, 2); assert.equal(K.startBattle('campaign', 1), false);
  S.upgrades.train = S.upgrades.guard = 0; P.invalidateTeam(); S.campaign.best = 150; S.zones.lit = ['lisiere']; const gold = S.res.gold;
  assert(!fight('campaign', 150).win); assert.equal(S.campaign.best, 150); assert.equal(S.res.gold, gold);
});
await test('donjons : essais par jour, défaite gratuite, balayage après victoire, remise à zéro le lendemain', () => {
  strong(); S.player.lvl = 60; S.campaign.best = 50; K.rollSeasons(); const max = K.triesLeft('runes'); assert.equal(max, 2);
  assert.equal(K.sweep('runes', 1, 5), null);
  assert(fight('runes', 1).win); assert.equal(K.triesLeft('runes'), max - 1); assert.equal(S.dungeons.runes, 2);
  assert.equal(K.extraPrice('runes'), null); assert(!K.buyTry('runes')); const w = K.sweep('runes', 1, 5); assert.equal(w.done, 1); assert.match(w.reason, /essai/); assert(w.loot.runes.length >= 3);
  S.res.crystals = 119; assert.equal(K.extraPrice('runes'), 40); assert(K.buyTry('runes')); assert(!K.buyTry('runes')); assert.equal(K.sweep('runes', 1, 5).done, 1); assert.equal(K.extraPrice('runes'), 80); assert(!K.buyTry('runes')); S.res.crystals = 80; assert(K.buyTry('runes')); assert.equal(K.sweep('runes', 1, 5).done, 1); S.res.crystals = 999; assert.equal(K.extraPrice('runes'), null); assert(!K.buyTry('runes'));
  assert(fight('eveil', 1, 'eau').win); assert(S.res.essence.eau > 0);
  S.upgrades.train = S.upgrades.guard = 0; P.invalidateTeam(); S.dungeons.eveil = 10; const left = K.triesLeft('eveil'); assert(!fight('eveil', 10, 'eau').win); assert.equal(K.triesLeft('eveil'), left); S.dungeons.eveil = 2;
  K.rollSeasons(Date.now() + 864e5); assert.equal(K.triesLeft('runes'), 2); K.rollSeasons(); strong();
});
await test('tour : un palier gagné ne peut pas être refait', () => {
  K.rollSeasons(); const f = S.tower.floor; assert(fight('tour', f).win);
  assert.equal(S.tower.floor, f + 1); assert.match(K.blocker('tour', f), /déjà/); assert(!K.startBattle('tour', f));
});
await test('raid : 60 s, score fini, 3 essais par jour', () => {
  for (let i = 0; i < 3; i++) { const r = fight('raid', 1); assert(r.score > 0 && Number.isFinite(r.score) && r.time <= 60.2); }
  assert(!K.startBattle('raid', 1));
});
await test('coffre : proportionnel au temps, plafonné, vide après ouverture, horloge reculée sans effet', () => {
  const now = Date.now(); S.idle.at = now - 3600e3; const one = I.chest(now).gold; S.idle.at = now - 2 * 3600e3;
  assert(Math.abs(I.chest(now).gold / one - 2) < 0.01);
  S.idle.at = now - 90 * 3600e3; assert(I.chest(now).full); const l = I.openChest(now); assert.equal(l.sec, 12 * 3600); assert(l.gold > 0);
  assert.equal(I.openChest(now), null); S.idle.at = now + 1e7; assert.equal(I.chest(now).sec, 0);
});
await test('coffre et combats : un palier gagné augmente le débit, l\'expérience monte l\'équipe sans jamais dépenser trop', () => {
  const keep = S.campaign.best; S.campaign.best = 20; const a = I.rates(); S.campaign.best = 21; const b = I.rates(); assert(b.gold > a.gold && b.exp > a.exp);
  const [, x, y] = I.step(20).find((s) => s[0] === 'exp'); assert(Math.abs(x - a.exp) < 1e-6 && Math.abs(y - b.exp) < 1e-6); S.campaign.best = keep;
  S.res.gold = S.res.exp = 5000; S.res.frags = 50; const plan = P.teamPlan(), sum = () => S.team.reduce((t, id) => t + (S.mons[id]?.lvl || 0), 0), before = sum();
  if (plan.n) assert.equal(P.levelTeam(), plan.n); assert.equal(sum(), before + plan.n); assert(S.res.exp >= 0 && S.res.gold >= 0 && S.res.frags >= 0); assert.equal(P.teamPlan().n, 0);
  const old = JSON.parse(JSON.stringify(S)); delete old.res.exp; old.res.gold = 900; const h = hydrate(old); assert.equal(h.res.exp, 450); assert.equal(h.res.gold, 900);
});
await test('veille accélérée : première gratuite, puis payante, limitée par jour', () => {
  S.idle.day = ''; S.res.crystals = 1000; assert(I.useQuick()); assert.equal(S.idle.quick, 1); const c = S.res.crystals;
  assert(I.useQuick()); assert(S.res.crystals < c); for (let i = 0; i < 3; i++) I.useQuick(); assert.equal(I.useQuick(), null);
});
await test('résonance : le 5e niveau tire la collection, dans la limite des étoiles', () => {
  assert.equal(F.resonance([30, 28, 25, 24, 21, 1]), 21); assert.equal(F.effectiveLevel({ lvl: 1, rank: 1 }, 21), 20); assert.equal(F.effectiveLevel({ lvl: 40, rank: 3 }, 21), 40);
});
await test('ancienne partie : personnages et runes conservées, clics remboursés', () => {
  const old = JSON.parse(JSON.stringify(S)); old.v = 1; old.runes = {}; for (const m of Object.values(old.mons)) m.runes = [null, null, null]; old.res.gold = 0; delete old.idle; old.lastSeen = Date.now() - 7200e3;
  old.upgrades = { click: 3, factor: 0, eye: 1, train: 7, gold: 2, beacon: 1 }; old.campaign = { stage: 9, best: 12, wave: 3, auto: true };
  const h = hydrate(old); assert.deepEqual(Object.values(h.mons).map((m) => [m.id, m.lvl, m.rank, m.gear]), Object.values(S.mons).map((m) => [m.id, m.lvl, m.rank, m.gear])); assert.equal(h.upgrades.train, 7); assert.equal(h.upgrades.guard, 0);
  assert.equal(h.res.gold, 15 + 17 + 19 + 200); assert.equal(h.campaign.best, 12); assert(h.migrated); assert.equal(h.idle.at, h.lastSeen);
});
await test('quêtes : réclamation unique, remise à zéro le lendemain', () => {
  S.quests.daily.battle = { n: 5, done: false };
  assert(Q.claim('daily', 'battle')); assert.equal(Q.claim('daily', 'battle'), null);
  Q.rollQuests(Date.now() + 86400000); assert.equal(Q.progress('daily', Q.DAILY[1]).n, 0);
});
await test('événements : toujours un actif, semaine du lundi au dimanche', () => {
  const day = (d) => new Date(2027, 0, d, 12).getTime();
  for (let d = 1; d < 30; d++) assert(activeEvents(day(d)).length >= 1);
  assert.equal(weekKey(day(4)), weekKey(day(10))); assert.notEqual(weekKey(day(10)), weekKey(day(11)));
});
await test('monde : carte stable et large, zones ouvertes une à une, ennemis dans une zone ouverte', () => {
  newGame(); const m = Wd.map(); assert.equal(m, Wd.map()); assert.equal(new Set(m.nodes.map((n) => n.id)).size, Wc.ZONES.length * 16); assert(m.props.length > 6000, 'forêt dense');
  for (const n of [...m.nodes, ...m.glows]) assert.equal(Wd.zoneAt(n.x, n.y), n.zone, n.id);
  S.zones.lit = ['lisiere']; for (let s = 1; s <= 220; s++) { S.campaign.best = s; const p = Wd.stagePos(s); assert(Wd.isOpen(Wd.zoneAt(p.x, p.y)), `palier ${s}`); assert(Wd.openness(p.x, p.y) > 20, `palier ${s} dans les arbres`); }
  for (const t of m.trails.filter((x) => x.main && x.zone >= 0)) { const l = t.pts.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - t.pts[i].x, p.y - t.pts[i].y), 0), d = Math.hypot(t.pts.at(-1).x - t.pts[0].x, t.pts.at(-1).y - t.pts[0].y); assert(l > d * 1.15 && l > 1500, `sentier ${t.zone} trop droit`); }
});
/** Toutes les cases où l'on peut se tenir, en partant du campement et en marchant. */
const walk = () => { const G = 20, N = Wc.WIDTH / G, seen = new Uint8Array(N * N), id = (x, y) => Math.round(y / G) * N + Math.round(x / G), q = [[Wc.SPAWN.x, Wc.SPAWN.y]]; seen[id(...q[0])] = 1; for (let h = 0; h < q.length; h++) for (const [a, b] of [[G, 0], [-G, 0], [0, G], [0, -G]]) { const x = q[h][0] + a, y = q[h][1] + b, k = id(x, y); if (seen[k]) continue; seen[k] = Wd.free(x, y) ? 1 : 2; if (seen[k] === 1) q.push([x, y]); } return { n: q.length, near: (p, r) => { for (let a = -r; a <= r; a += G) for (let b = -r; b <= r; b += G) if (Math.hypot(a, b) <= r && seen[id(p.x + a, p.y + b)] === 1) return true; return false; } }; };
await test('monde : la brume retient dans les zones ouvertes, puis tout devient accessible à pied', () => {
  newGame(); const first = walk(); S.campaign.best = 60; S.zones.lit = ['lisiere']; const w = walk(); assert(first.n > 5000 && w.n > first.n * 2.4, `${first.n} ${w.n}`);
  newGame(); const p = { ...Wc.SPAWN }; for (const goal of Wc.ZONES.slice(1)) for (let i = 0; i < 1500; i++) { const dx = goal.at[0] - p.x, dy = goal.at[1] - p.y, d = Math.hypot(dx, dy) || 1; Wd.move(p, dx / d * 5, dy / d * 5); assert(Wd.zoneAt(p.x, p.y) <= 0); }
  for (const pl of Wc.PLACES) assert(w.near({ x: pl.x + (pl.spot?.[0] || 0), y: pl.y + (pl.spot?.[1] || 0) }, 80), pl.id); for (const [k, s] of Object.entries(Wd.map().slots)) { assert(w.near(s, 60), k); for (const f of s.fires || []) assert(w.near(f, 30), k); } for (const n of [...Wd.map().nodes, ...Wd.map().glows]) assert(w.near(n, 30), n.id);
});
await test('monde : la carte se découvre en marchant, un monument trouvé sert au voyage', () => {
  newGame(); Wd.place(); assert(Wd.discover() && !Wd.discover()); const n = S.world.seen.split('1').length - 1; assert(n > 5 && n < 30);
  const l = Wd.landmarks[0]; assert(!Wd.travel(l.id)); assert(Wd.meet(l) && !Wd.meet(l)); assert(Wd.travel(l.id)); assert(Math.hypot(S.world.x - l.x, S.world.y - l.y) < 180); assert.equal(Wd.travel('constructor'), false);
  const h = hydrate(JSON.parse(JSON.stringify(S))); assert.deepEqual(h.world, S.world);
  const old = JSON.parse(JSON.stringify(S)); delete old.world.map; old.campaign.best = 22; old.zones.lit = ['lisiere']; old.world.glows = ['lisiere-l1']; const o = hydrate(old); assert.equal(o.world.x, 0); assert.deepEqual(o.world.marks, ['lisiere', 'souches', 'gue']); assert.deepEqual(o.world.glows, ['lisiere-l1']);
  const bad = JSON.parse(JSON.stringify(S)); bad.world.seen = '<img>'; bad.world.marks = ['x', '<b>']; const b = hydrate(bad); assert(/^0+$/.test(b.world.seen)); assert.deepEqual(b.world.marks, []);
});
await test('rivières : on ne passe que par les ponts et les gués, chaque gué a ses pierres', () => {
  newGame(); S.campaign.best = 60; S.zones.lit = ['lisiere']; const m = Wd.map(); assert(m.bridges.length >= 8); let wetN = 0;
  for (const b of m.bridges) { const c = b.pts[b.pts.length >> 1]; assert(Wd.free(c.x, c.y), b.kind); if (b.kind === 'gue') { const l = Wd.stones(b); assert(l.length >= 3); for (let i = 1; i < l.length; i++) assert(Math.hypot(l[i].x - l[i - 1].x, l[i].y - l[i - 1].y) > 42); for (const k of b.banks) { const p = { ...k }; Wd.move(p, 0, 0); assert(Wd.water(p.x, p.y) < -8, 'rive'); } } }
  for (const r of m.rivers) for (const q of r.pts) if (m.bridges.every((b) => b.pts.every((k) => Math.hypot(k.x - q.x, k.y - q.y) > 110)) && q.x > 200 && q.y > 200 && q.x < Wc.WIDTH - 200 && q.y < Wc.HEIGHT - 200) { wetN++; assert(!Wd.free(q.x, q.y), 'eau'); }
  assert(wetN > 60);
});
await test('monde : ramassage, repousse, coffre unique, brume respectée', () => {
  newGame(); const now = Date.now(), n = Wd.map().nodes, or = n.find((x) => x.kind === 'or' && x.zone === 0), co = n.find((x) => x.kind === 'coffre' && x.zone === 0), far = n.find((x) => x.zone === 3);
  assert(Wd.pickNode(or, now).gold > 0); assert.equal(Wd.pickNode(or, now), null); assert(Wd.pickNode(or, now + 6.1 * 3600e3));
  assert(Wd.pickNode(co, now).cles === 1); assert.equal(Wd.pickNode(co, now + 1e11), null); assert.equal(Wd.pickNode(far, now), null);
  assert.deepEqual(Object.keys(hydrate(JSON.parse(JSON.stringify(S))).world.nodes), Object.keys(S.world.nodes));
});
await test('sauvegarde : aller-retour fidèle, contenu invalide refusé ou nettoyé', () => {
  const copy = hydrate(JSON.parse(JSON.stringify(S)));
  assert.deepEqual(copy.mons, S.mons); assert.deepEqual(copy.team, S.team); assert.deepEqual(copy.res, S.res);
  assert.deepEqual(copy.runes, S.runes); assert.deepEqual(copy.gear, S.gear);
  assert.throws(() => hydrate({ a: 1 }));
  const bad = JSON.parse(JSON.stringify(S));
  bad.res.gold = 'NaN'; bad.team = [999999, '<img>', null]; bad.runes = { '"><script>': { kind: 'rempart' }, ok1: { kind: 'constructor' } };
  const h = hydrate(bad); assert.equal(h.res.gold, 0); assert.deepEqual(h.runes, {}); assert(h.team.every((x) => x === null));
});
await test('hors connexion : tous les fichiers du jeu sont dans sw.js', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const walk = (d) => readdirSync(new URL('../' + d, import.meta.url), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  for (const f of [...walk('js'), ...walk('css')]) if (/\.(js|css)$/.test(f)) assert(sw.includes(`"${f}"`), `${f} manque : lance npm run build`);
});
await test('équipe : 5 places, 2 devant et 3 derrière, équipe automatique complète et bien rangée', () => {
  newGame(); S.res.cles = 20; G.pull('perso', 10); G.pull('perso', 10); P.autoTeam();
  assert.equal(S.team.length, 5); assert.equal(S.team.filter(Boolean).length, 5); assert.equal(P.toggleTeam(P.ownedList().find((m) => !S.team.includes(m.id)).id), 'full');
  const [a, b] = S.team; P.swapSlots(0, 1); assert.deepEqual(S.team.slice(0, 2), [b, a]);
  for (let f = 1; f <= 60; f++) for (const k of ['campaign', 'tour', 'runes', 'raid']) { const u = K.encounter(k, f).units; assert(u.length <= 5 && new Set(u.map((x) => x.slot)).size === u.length && u.every((x) => x.slot < 5)); }
});
await test('bataille : tous agissent en même temps, l\'avant protège l\'arrière de la mêlée', () => {
  let together = 0;
  for (let i = 0; i < 20; i++) {
    const b = B.createBattle({ allies: P.teamStats().members, foes: K.encounter('campaign', 14).units, rng: seeded(i) });
    while (!b.over) {
      B.step(b, 0.05); together = Math.max(together, b.units.filter((u) => u.act).length);
      for (const e of b.out) if (e.t === 'act' && e.to) { const u = b.units.find((x) => x.uid === e.u), f = b.units.find((x) => x.uid === e.to); assert(F.isFront(f.slot) || !b.units.some((x) => x.side === f.side && x.alive && F.isFront(x.slot))|| f.st.some((s) => s.k === 'provoque') || b.out.some((x) => x.t === 'dead'), `${u.sp.name}`); }
      b.out = [];
    }
  }
  assert(together >= 3, `${together}`);
});
await test('ancienne équipe de six : cinq gardées, chacune sur sa ligne, personne de perdu', () => {
  const old = JSON.parse(JSON.stringify(S)); old.v = 2; const ids = Object.keys(old.mons).map(Number).slice(0, 6);
  ids.forEach((id) => { old.mons[id].stars = Math.min(6, RARITIES.indexOf(Cat.byId(id).rarity) + 2); old.mons[id].lvl = 20; }); old.mons[ids[1]].lvl = 5; old.team = ids; old.presets[0].team = [null, null, null, ...ids.slice(3)];
  const h = hydrate(old); assert.deepEqual(h.team, [ids[0], ids[2], ids[3], ids[4], ids[5]]); assert.deepEqual(h.presets[0].team, [null, null, ...ids.slice(3)]);
  assert.equal(Object.keys(h.mons).length, Object.keys(old.mons).length); assert.equal(h.v, State.SAVE_VERSION);
  old.team = [null, null, null, ids[0], ids[1], ids[2]]; old.mons[ids[1]].lvl = 20; assert.equal(hydrate(old).team.filter(Boolean).length, 3);
});
await test('aucune capture : seules les Sphères donnent des personnages', () => {
  const before = Object.keys(S.mons).length; strong(); S.zones.lit = ['lisiere']; for (let i = 0; i < 40; i++) fight('campaign', S.campaign.best); assert(S.campaign.best > 30); assert.equal(Object.keys(S.mons).length, before);
});
await test('héros : bonus appliqué à la bonne ligne, texte exact, classe et nom conservés ou nettoyés', () => {
  newGame(); S.res.cles = 20; G.pull('perso', 10); G.pull('perso', 10); P.autoTeam(); P.invalidateTeam();
  const plain = P.teamStats().members;
  for (const [k, h] of Object.entries(H.HEROES)) {
    assert(CLASSES[k], k); assert(!/undefined|NaN/.test(H.bonusText(k))); S.story.done = Object.values(H.HEROES).map((x) => x.quest).filter(Boolean); if (h.chapter > 1) S.story.done = ['x'];
    S.hero = { name: 'Romain', cls: k, seen: [k], xp: {}, tal: {} }; P.invalidateTeam();
    P.teamStats().members.forEach((u, i) => { const hit = { tous: true, avant: F.isFront(u.slot), magie: H.isMagic(u.sp), physique: !H.isMagic(u.sp) }[h.who]; for (const s of ['hp', 'atk', 'def', 'spd']) assert(Math.abs(u[s] / plain[i][s] - (hit ? 1 + (h[s] || 0) : 1)) < 1e-9, `${k} ${s}`); });
    if (h.chapter < 2) assert.deepEqual(hydrate(JSON.parse(JSON.stringify(S))).hero, S.hero);
  }
  assert.equal(H.bonusText('portecime'), 'Ligne avant : +15 % PV et défense');
  assert.equal(H.cleanName('  Élo-ïse   l\'Âme '), 'Élo-ïse l\'Âme'); assert.equal(H.cleanName('<b>'), ''); assert.equal(H.cleanName('<script>alert(1)</script>'), 'scriptalert1scri'); assert.equal([...H.cleanName('a'.repeat(50))].length, 16);
  const old = JSON.parse(JSON.stringify(S)); delete old.hero; assert.deepEqual(hydrate(old).hero, { name: '', cls: null, seen: [], xp: {}, tal: {} });
  old.hero = { name: '<img src=x>', cls: 'constructor' }; assert.equal(hydrate(old).hero.cls, null); assert(!/[<>]/.test(hydrate(old).hero.name));
  old.hero = { name: 'Ancien', cls: 'tissebraise' }; old.story = { done: ['pierres'] }; assert.equal(hydrate(old).hero.cls, H.START_CLASS);
  newGame(); 
});
await test('héros : guerrier au départ, une classe par chapitre, annonce unique, changement libre', () => {
  assert.deepEqual(H.released(), ['rougeserment', 'portecime']); assert(GUARDIANS_TOTAL + 1 === Object.keys(CLASSES).length);
  newGame(); P.firstClass('Romain'); assert.equal(S.hero.cls, H.START_CLASS); assert.deepEqual(S.hero.seen, [H.START_CLASS]);
  S.campaign.best = 200; assert.equal(P.setClass('portecime'), false); assert.equal(P.freshClass(), null);
  S.story.done = ['pierres']; assert.equal(P.freshClass(), 'portecime'); assert.equal(P.freshClass(), null); assert.equal(P.setClass('tissebraise'), false);
  assert(P.setClass('portecime') && S.hero.cls === 'portecime'); assert(P.setClass(H.START_CLASS)); assert.equal(P.setClass('constructor'), false);
});
await test('début adouci : force toujours croissante, sans saut brutal, courbe normale ensuite', () => {
  for (let s = 1; s < 120; s++) { const k = F.foeMult(s + 1) / F.foeMult(s); assert(k > 1.02 && k < 1.1, `palier ${s} : ${k}`); }
  assert(Math.abs(F.foeMult(60) - 0.9 * 1.068 ** 59) < 1e-9); assert.deepEqual(F.foeStart(14), { hp: 1, atk: 1 }); assert.deepEqual(F.bossMult(25), { hp: 4, atk: 1.25 });
  assert(F.foeStart(1).atk < 0.7 && F.foeStart(1).hp > 2);
});
await test('mini-boss : un par fin de zone, nommé, de plus en plus fort ; la carapace se fend, étourdit et revient', () => {
  assert.deepEqual(Object.keys(MINIBOSS).map(Number), Wc.ZONES.slice(1).map((z) => z.from - 1)); let last = 0;
  for (const [f, m] of Object.entries(MINIBOSS)) { const e = K.encounter('campaign', Number(f)); assert.equal(e.title, m.name); assert.equal(e.units[0].sp.name, m.name); assert(e.power > last && traitText(e.trait)); last = e.power; assert(e.power > K.encounter('campaign', Number(f) - 1).power * 1.3, f); }
  newGame(); S.res.cles = 10; G.pull('perso', 10); P.autoTeam();
  const boss = (types) => ({ ...K.encounter('campaign', 5).units[0], hp: 1e9, trait: { shell: types } });
  const run = (types) => { const b = B.createBattle({ allies: P.teamStats().members, foes: [boss(types)], rng: seeded(4), time: 60 }); const out = []; while (!b.over) { B.step(b, 0.05); out.push(...b.out.map((e) => e.t)); b.out = []; } return out; };
  const good = run(TYPE_KEYS), none = run([]); assert(good.includes('break') && good.includes('shell')); assert(none.includes('crack'), 'les ultimes fendent toujours'); assert(good.filter((t) => t === 'break').length > none.filter((t) => t === 'break').length);
});
await test('expédition : portes stables, blessures gardées, repos, bénédictions, défaite sans perte, équipe rendue', () => {
  newGame(); S.res.cles = 20; G.pull('perso', 10); G.pull('perso', 10); P.autoTeam(); P.firstClass('Romain'); strong(); const home = [...S.team];
  assert(!Exp.start('lisiere', 2)); assert(!Exp.start('nulle')); assert(Exp.start('lisiere')); assert(!Exp.start('lisiere'));
  for (let step = 0; step < EXPED.steps; step++) { const r = { ...Exp.run(), step }; assert.deepEqual(Exp.doors(r), Exp.doors(r)); assert(Exp.doors(r).some(Exp.isFight)); if (step === 3 || step === 6) assert(Exp.doors(r).some((d) => d.kind === 'repos')); }
  assert.equal(Exp.choose(9), null); Exp.choose(0); assert.match(K.blocker('exped', 1), /Aucune/); const w = fight('exped', 0, Exp.token()); assert(w.win && !w.done && w.loot.gold > 0);
  assert.equal(Exp.choose(0), null); assert(!Exp.bless('rien')); assert.equal(new Set(Exp.offers()).size, 3); assert(Exp.bless(Exp.offers()[0])); assert.equal(Exp.run().step, 1);
  const id = S.team[0]; Exp.run().hp[id] = 0; assert(!Exp.allies().some((u) => u.id === id)); Exp.run().hp[S.team[2]] = 0.4; assert.equal(Exp.allies().find((u) => u.id === S.team[2]).start, 0.4);
  const copy = hydrate(JSON.parse(JSON.stringify(S))).exped; assert.deepEqual(copy.run, S.exped.run);
  Exp.run().step = 3; const i = Exp.doors().findIndex((d) => d.kind === 'repos'); Exp.choose(i); assert.equal(Exp.hpOf(id), EXPED.raise); assert(Math.abs(Exp.hpOf(S.team[2]) - 0.8) < 1e-9);
  P.toggleTeam(S.team[4]); Exp.stop(); assert.deepEqual(S.team, home); assert.equal(Exp.best('lisiere'), 0);
  S.upgrades.train = S.upgrades.guard = 0; P.invalidateTeam(); S.exped.best.lisiere = 30; assert(Exp.start('lisiere', 31)); Exp.choose(0); const l = fight('exped', 0, Exp.token()); assert.equal(l.done, 'perdu'); assert.equal(Exp.run(), null); assert.deepEqual(S.team, home); S.exped.best = {};
  strong(); const c = S.res.cles; assert(expedition(fight, 'lisiere')); assert.equal(Exp.best('lisiere'), 1); assert(S.res.cles >= c + 2); const c2 = S.res.cles; assert(expedition(fight, 'lisiere', 1)); assert.equal(S.res.cles, c2);
  const bad = JSON.parse(JSON.stringify(S)); bad.exped = { best: { lisiere: 2, x: 5 }, run: { zone: 'lisiere', tier: 99, step: 99, seed: 'a', home: S.team, hp: { 1: 'x', '<b>': 1 }, bless: ['constructor', 'braise'], phase: 'combat' } };
  const h = hydrate(bad).exped; assert.deepEqual(h.best, { lisiere: 2 }); assert.equal(h.run.tier, 3); assert.equal(h.run.step, EXPED.steps - 1); assert.deepEqual(h.run.bless, ['braise']); assert.equal(h.run.phase, 'portes');
  bad.exped.run.home = 'x'; assert.equal(hydrate(bad).exped.run, null); for (const b of Object.values(BLESSINGS)) assert(!/undefined|NaN/.test(H.effectText(b)));
});
await test('zone : détours une seule fois, lanterne après les trois pièces, ancienne partie jamais bloquée', () => {
  newGame(); S.res.cles = 10; G.pull('perso', 10); P.autoTeam(); P.firstClass('Romain'); strong(); K.rollSeasons();
  assert.equal(Zn.openDetours().length, 4); const w = fight('detour', 0, 'terrier'); assert(w.win && w.loot.cles === 1); assert(!K.startBattle('detour', 0, 'terrier')); assert.equal(Zn.openDetours().length, 3);
  for (let i = 0; i < 5; i++) fight('campaign', S.campaign.best); assert.equal(S.campaign.best, 6); assert(!K.startBattle()); explore(fight); assert(Zn.isLit('lisiere')); assert(fight('campaign', 6).win);
  const old = JSON.parse(JSON.stringify(S)); delete old.zones; old.campaign.best = 40; assert.deepEqual(hydrate(old).zones.lit, ['lisiere']); old.campaign.best = 3; assert.deepEqual(hydrate(old).zones.lit, []);
});
await test('niveaux de classe : seule la classe portée apprend, rattrapage, plafond relevé par le gardien, talents libres', () => {
  newGame(); S.res.cles = 10; G.pull('perso', 10); P.autoTeam(); P.firstClass('Romain'); S.story.done = ['pierres'];
  assert(QUESTS.some((q) => q.id === H.HEROES.portecime.quest)); const mid = QUESTS.findIndex((q) => q.id === 'pierres') / QUESTS.length; assert(mid > 0.4 && mid < 0.7);
  assert.equal(P.heroLevel().lvl, 1); P.classXp(H.xpFor(5)); assert.equal(P.heroLevel().lvl, 5); assert.equal(P.heroLevel('portecime').lvl, 1);
  assert.equal(P.talentsLeft(), 1); assert.equal(P.setTalent('rougeserment', 1, 0), false); assert.equal(P.setTalent('rougeserment', 0, 5), false);
  const before = P.teamStats().members.map((u) => u.spd); assert(P.setTalent('rougeserment', 0, 0)); P.teamStats().members.forEach((u, i) => assert(Math.abs(u.spd / before[i] - 1.03) < 1e-9)); assert(P.setTalent('rougeserment', 0, 1)); assert.equal(P.talentsLeft(), 0);
  P.setClass('portecime'); P.classXp(10); assert.equal(S.hero.xp.portecime, 20); P.classXp(1e6); assert.equal(P.heroLevel().lvl, 10); assert(P.heroLevel().max);
  S.story.bosses = [1]; assert.equal(P.heroLevel().lvl, 10); assert(!P.heroLevel().max); P.classXp(1e6); assert.equal(P.heroLevel().lvl, 15);
  assert.deepEqual(hydrate(JSON.parse(JSON.stringify(S))).hero, S.hero); assert.equal(H.bonusText('portecime', 3), 'Ligne avant : +16,5 % PV et défense');
  const bad = JSON.parse(JSON.stringify(S)); bad.hero.xp = { rougeserment: 'x', constructor: 5 }; bad.hero.tal = { rougeserment: [7, '<b>'] }; const h = hydrate(bad).hero; assert.deepEqual(h.xp, {}); assert.deepEqual(h.tal, { rougeserment: [null, null] });
  for (const k of H.released()) for (const t of H.HEROES[k].talents.flat()) assert(!/undefined|NaN/.test(H.effectText(t)) && t.name);
});
await test('histoire : données complètes, personnages et lieux accessibles à pied', () => {
  newGame(); assert.equal(new Set(QUESTS.map((q) => q.id)).size, QUESTS.length); S.campaign.best = 75; S.zones.lit = ['lisiere'];
  let zone = -1;
  for (const q of QUESTS) { assert(NPCS[q.npc] && q.ask.length && q.end.length && q.todo && Object.keys(q.reward).length, q.id); assert(NPCS[q.npc].zone >= zone, `${q.id} dans l'ordre`); zone = NPCS[q.npc].zone; if (q.kind === 'find') assert.equal(q.spots.length, q.goal); if (q.kind === 'pick') assert(q.goal <= Wd.map().nodes.filter((n) => n.zone === zone).length); }
  const targets = [...Object.keys(NPCS).map((k) => ({ k, reach: 84, ...St.npcPos(k) })), ...QUESTS.filter((q) => q.kind === 'find').flatMap((q) => St.spotsOf(q).map((x) => ({ k: q.id + x.i, reach: 74, x: x.x, y: x.y }))), { k: 'gardien', reach: 150, ...St.guardian() }, ...DETOURS.map((d) => ({ k: d.id, reach: 125, ...Zn.detourPos(d) })), ...Object.keys(EXTRAS).flatMap((z) => [{ k: 'expédition', reach: 115, ...Zn.expedPos(z) }, { k: 'lanterne', reach: 105, ...Zn.lampPos(z) }])];
  const w = walk(); for (const t of targets) assert(w.near(t, t.reach - 20), t.k);
});
await test('histoire : le chapitre entier se joue, sans saut ni double récompense, et survit à une sauvegarde', () => {
  newGame(); P.firstClass('Romain'); assert.equal(St.objective().text, 'Parle à Ysée'); assert.equal(St.finish(), null);
  assert(St.accept()); assert(!St.accept()); assert.equal(St.stateOf(), 'cours'); assert.match(St.objective().text, /0 sur 4/); assert.equal(St.spots().length, 4); for (const x of St.spots()) assert(St.find(x.i)); assert.equal(St.finish().id, 'ville'); assert(St.accept()); assert.match(St.objective().text, /compagnons, 0 sur 5/);
  S.res.cles = 10; G.pull('perso', 10); assert.equal(St.stateOf(), 'rendre'); const gold = S.res.gold; assert.equal(St.finish().id, 'compagnons'); assert.equal(S.res.gold, gold + 300); assert.equal(St.finish(), null);
  assert(St.accept()); assert.equal(St.current().id, 'lampes'); for (const x of St.spots()) assert(St.find(x.i)); assert(St.finish());
  for (const [done, on, want] of [[['compagnons'], null, 'lampes'], [['compagnons'], 'sentier', 'sentier'], [['compagnons', 'sentier'], 'bois', 'bois'], [[], 'compagnons', 'compagnons'], [[], null, 'ville']]) { const o = JSON.parse(JSON.stringify(S)); o.story.done = done; o.story.on = on; const k = hydrate(o).story; assert.equal(QUESTS.find((q) => !k.done.includes(q.id)).id, want); }
  assert(St.accept()); S.campaign.best = 3; assert(St.finish()); assert(St.accept());
  assert.deepEqual(St.progress(St.current()), { n: 0, goal: 4 }); Wd.map().nodes.filter((n) => n.zone === 0).slice(0, 4).forEach((n) => Wd.pickNode(n)); assert(St.finish());
  assert(St.accept()); assert.equal(St.current().id, 'brouillon'); for (const x of St.spots()) assert(St.find(x.i)); assert(!St.memoryOf('liorelle').open); assert(St.finish()); assert(St.memoryOf('liorelle').open);
  assert(St.accept()); assert.equal(St.objective().text, 'La Ravine aux racines'); assert(!St.finish()); S.exped.best.lisiere = 1; assert(St.finish());
  assert(St.accept()); assert.match(St.objective().text, /1 sur 3/); S.campaign.best = 6; assert(!Wd.isOpen(1)); assert.match(K.blocker('campaign', 6), /lanterne/); assert(!Zn.light('lisiere'));
  S.zones.cleared.push('rodeurs'); assert.equal(St.objective().text, 'Rallume la lanterne'); assert(!St.finish()); assert(Zn.light('lisiere')); assert(!Zn.light('lisiere')); assert(Wd.isOpen(1) && !K.blocker('campaign', 6)); assert(St.finish());
  assert(St.accept()); assert.equal(St.spots().length, 3); assert(St.find(1)); assert.equal(St.find(1), null);
  assert.deepEqual(hydrate(JSON.parse(JSON.stringify(S))).story, S.story);
  assert(St.find(0) && St.find(2) && St.finish()); assert.match(K.blocker('gardien', 1), /parler/);
  S.campaign.best = 61; strong(); Wd.map().nodes.forEach((n) => Wd.pickNode(n));
  while (St.current().kind !== 'boss') { assert(St.accept()); for (const x of St.spots()) St.find(x.i); assert(St.finish()); }
  assert(K.blocker('gardien', 1)); assert(St.accept()); assert.equal(St.objective().text, CHAPTERS[0].boss);
  const f = K.encounter('gardien', 1).units; assert.equal(f[0].sp.name, CHAPTERS[0].boss); assert(f[0].boss && f[0].sp.types.includes('ombre'));
  const w = fight('gardien', 1); assert(w.win && w.loot.aube === 3 && w.loot.larmes === 1); assert.equal(K.startBattle('gardien', 1), false); assert.equal(St.guardian(), null);
  assert(St.finish()); assert.equal(St.current(), null); assert.equal(St.objective().text, 'Palier 61');
  const bad = JSON.parse(JSON.stringify(S)); bad.story = { done: ['<b>', 3, 'bois', 'bois'], on: {}, found: ['x', -1, 2], bosses: [0, 1, 99, '1'] };
  assert.deepEqual(hydrate(bad).story, { done: ['bois'], on: null, found: [2], bosses: [1], tales: {} }); delete bad.story; assert.deepEqual(hydrate(bad).story, { done: [], on: null, found: [], bosses: [], tales: {} });
});
await test('écriture : bulles courtes, aucun texte qui déborde, chaque légendaire et chaque ami a son souvenir', async () => {
  const { TALES, MEMORIES, DUOS } = await import('../js/data/tales-config.js'), { EXTRAS: X, MINIBOSS: M } = await import('../js/data/zones-config.js'), key = (k) => Cat.all().find((c) => c.key === k);
  const fits = (l, max, who) => { const n = l.replace('{nom}', 'W'.repeat(H.NAME_MAX)).length; assert(n <= max, `${who} : ${n} signes, ${l}`); };
  for (const q of QUESTS) { fits(q.title, 28, q.id); fits(q.todo, 45, q.id); assert(q.ask.length <= 4 && q.end.length <= 4, q.id); for (const l of [...q.ask, ...q.end, ...(q.spots || []), ...(q.own?.[1] || [])]) fits(l, 110, q.id); if (q.own) assert(key(q.own[0])); if (q.memory) assert(MEMORIES[q.memory]); }
  for (const [k, n] of Object.entries(NPCS)) { assert.equal(n.idle.length, 3, k); n.idle.forEach((l) => fits(l, 110, k)); }
  for (const t of TALES) { fits(t.title, 28, t.who); assert.equal(t.steps.length, t.at.length); assert(QUESTS.some((q) => q.id === t.after)); [...t.steps.flat(), ...t.own].forEach((l) => fits(l, 110, t.who)); }
  for (const [k, m] of Object.entries(MEMORIES)) { assert(key(k), k); fits(m, 300, k); } for (const k of Object.keys(DUOS)) assert(key(k));
  for (const b of [...Object.values(M), ...Object.values(X).map((x) => x.expedition.boss), ...CHAPTERS]) { assert.equal(b.say.length, 2); b.say.forEach((l) => fits(l, 60, b.name || b.boss)); }
  assert.deepEqual(Cat.all().filter((c) => ['legendaire', 'mythique'].includes(c.rarity)).map((c) => c.key).sort(), Object.keys(MEMORIES).sort());
});
await test('histoires des personnages : accessibles à pied, dans l\'ordre, une seule récompense, sauvegardées', async () => {
  const { TALES, TALE_REWARD } = await import('../js/data/tales-config.js'); newGame(); assert.equal(St.tales().length, 0); S.campaign.best = 75; S.zones.lit = ['lisiere']; const w = walk();
  S.story.done = ['brouillon']; assert.deepEqual(St.tales().map((t) => t.tale.who), ['varoc']); assert.equal(St.read('ambrun'), null); assert.equal(St.read('constructor'), null);
  S.story.done = QUESTS.map((q) => q.id); assert.equal(St.tales().length, TALES.length);
  const spots = QUESTS.filter((q) => q.at).flatMap((q) => St.spotsOf(q)); assert.equal(new Set(spots.map((p) => `${p.x},${p.y}`)).size, spots.length); for (const a of spots) for (const b of spots) if (a !== b && a.id !== b.id) assert(Math.hypot(a.x - b.x, a.y - b.y) > 80);
  for (let i = 0; i < 2; i++) for (const t of St.tales()) { assert(w.near(t, 44), `${t.id} ${i}`); const cles = S.res.cles, r = St.read(t.tale.who); assert(r.lines.length >= 2); assert(!r.lines.flat().some((l) => /undefined/.test(l) || l.length > 130)); assert.equal(r.end, i === 1); assert.equal(S.res.cles, cles + (i ? TALE_REWARD.cles : 0)); if (!i) assert(!St.memoryOf(t.tale.who).open); }
  assert.equal(St.tales().length, 0); assert.equal(St.read('varoc'), null); assert(TALES.every((t) => St.memoryOf(t.who).open)); assert.equal(St.memoryOf('miro'), null);
  assert.deepEqual(hydrate(JSON.parse(JSON.stringify(S))).story, S.story); const bad = JSON.parse(JSON.stringify(S)); bad.story.tales = { varoc: 99, kessia: '<b>', constructor: 1 }; assert.deepEqual(hydrate(bad).story.tales, { varoc: 2 });
  P.obtain(504); S.story.tales = { varoc: 1 }; assert.deepEqual(St.read('varoc').lines.at(-1)[0], 'Varoc'); newGame();
});
await test('héros : Chanteracine soigne toute l\'équipe à chaque ultime', () => {
  newGame(); S.res.cles = 20; G.pull('perso', 10); P.autoTeam();
  const mk = (cls) => P.teamStats().members.map((u) => H.withHero(u, cls));
  const run = (cls) => { const b = B.createBattle({ allies: mk(cls), foes: mk(null), rng: seeded(5) }); b.auto = false; const u = b.units.find((x) => x.side === 0 && x.role !== 'soutien'); for (const a of b.units) if (a.side === 0) a.hp = a.max * 0.5; u.energy = 100; B.castUlt(b, u.uid); let n = 0; while (!b.cur?.hit && n++ < 40) { B.step(b, 0.05); } return b.out.filter((e) => e.t === 'heal' && e.u.startsWith('0-')).length; };
  assert(run('chanteracine') >= 5 && run('chanteracine') > run('portecime'));
});
await test('anciennes étoiles : converties en rang, niveau conservé, échos rendus en doublons, garantie reprise', () => {
  const num = (r) => Array.from({ length: LEGACY }, (_, i) => i + 1).find((i) => legacyRarity(i) === r), c0 = num('commun'), l0 = num('legendaire'); newGame(); P.obtain(501); const old = JSON.parse(JSON.stringify(S)), one = old.mons[501]; old.v = 3; old.mons = {}; old.team = []; old.res = { gold: 5, crystals: 450, dust: 1, frags: 1, essence: {} };
  old.mons[c0] = { ...one, id: c0, stars: 6, awk: 5, echo: 0, lvl: 60 }; old.mons[l0] = { ...one, id: l0, stars: 4, awk: 1, echo: 2, lvl: 38 }; old.pity = { standard: { sinceLegendaire: 12 }, event: { sinceLegendaire: 59 } };
  const h = hydrate(old), of = (r) => Object.keys(h.mons).find((k) => Cat.byId(k).rarity === r), c = of('commun'), l = of('legendaire'); assert.equal(h.mons[c].rank, 5); assert.equal(h.mons[c].lvl, 60); assert.equal(h.mons[l].rank, 3); assert.equal(h.mons[l].lvl, 38); assert.equal(h.mons[l].copies, 3);
  assert.equal(h.pity.perso, 59); assert.equal(h.res.crystals, 450); assert.equal(h.res.cles, 0); assert.deepEqual(hydrate(JSON.parse(JSON.stringify(h))).mons, h.mons);
  const bad = JSON.parse(JSON.stringify(h)); bad.pity = { perso: 9999, aube: 'x' }; bad.res.aube = 'x'; bad.mons[l].rank = 99; const b = hydrate(bad); assert.equal(b.pity.perso, 79); assert.equal(b.pity.aube, 0); assert.equal(b.res.aube, 0); assert.equal(b.mons[l].rank, 5);
});
const allOpen = () => { S.campaign.best = 75; S.zones.lit = ['lisiere']; };
await test('biome : un seul décor pour ses six zones, traces et nuit croissantes vers le world boss', () => {
  const z = Wc.ZONES, n = (x) => Object.keys(Wc.BIOMES[0].traces).reduce((a, k) => a + x.under[k], 0); assert.equal(Wc.BIOMES[0].boss, CHAPTERS[0].boss);
  for (const k of ['ground', 'path', 'air', 'biome']) assert.equal(new Set(z.map((x) => x[k])).size, 1, k); for (let i = 1; i < z.length; i++) { assert(z[i].night[3] > z[i - 1].night[3]); assert(n(z[i]) >= n(z[i - 1])); } assert(n(z.at(-1)) > n(z[0]) * 3);
});
await test('exploration : 36 lieux et 48 lucioles, à l\'écart les uns des autres, tous accessibles à pied', () => {
  newGame(); allOpen(); const s = Ex.sites(), g = Ex.glows(); assert.equal(s.length, 36); assert.equal(g.length, 48); assert.equal(new Set(s.map((x) => x.name)).size, 36);
  const others = [...Object.keys(NPCS).filter((k) => NPCS[k].zone >= 0).map((k) => ({ k, ...St.npcPos(k) })), ...DETOURS.map((d) => ({ k: d.id, ...Zn.detourPos(d) })), ...Object.keys(EXTRAS).flatMap((z) => [{ k: 'expédition', ...Zn.expedPos(z) }, { k: 'lanterne', ...Zn.lampPos(z) }])];
  s.forEach((a, i) => { assert.equal(Wd.zoneAt(a.x, a.y), a.zone); for (const b of [...s.slice(i + 1), ...others]) assert(Math.hypot(a.x - b.x, a.y - b.y) > 230, `${a.id} trop près de ${b.id || b.k}`); });
  const w = walk(), reach = (t, r) => w.near(t, r);
  // Un puzzle ne se voit pas depuis le sentier principal : il faut s'enfoncer dans la forêt.
  for (const a of s) for (const t of Wd.map().trails) if (t.main) for (const q of t.pts) assert(Math.hypot(q.x - a.x, q.y - a.y) > 210, `${a.id} au bord du sentier`);
  for (const a of s) { assert(reach(a, 60), a.id); for (const q of a.stones || []) assert(reach(q, 28), a.id + ' pierre'); for (const q of a.fires || []) assert(reach(q, 40), a.id + ' feu'); if (a.kind === 'offrande') for (const q of Ex.offrandeOf(a)) assert(reach(q, 40), a.id + ' objet'); }
  for (const x of g) assert(reach(x, 36), x.id);
});
await test('exploration : tous les puzzles se résolvent en marchant, sans état bloquant dès le départ', () => {
  for (const s of Ex.sites()) {
    if (s.kind === 'echo') { const e = Ex.echoOf(s); assert(e.length >= 3 && e.length <= 6 && e.every((k, i) => k >= 0 && k < 4 && k !== e[i - 1])); assert.deepEqual(e, Ex.echoOf(s)); }
    if (s.kind === 'dalles') { const { w, h, path, tiles } = Ex.dallesOf(s); assert.equal(new Set(path).size, tiles.length); path.forEach((c, i) => { if (i) assert(Ex.near(path[i - 1], w, h).includes(c)); }); }
    if (s.kind === 'miroirs') { const m = Ex.miroirsOf(s); assert(!Ex.beam(m).hit); assert(Ex.beam({ ...m, statues: m.statues.map((k) => ({ ...k, d: k.good })) }).hit, s.id); assert(new Set([m.src, m.goal, ...m.statues].map((c) => c.y * 9 + c.x)).size === m.statues.length + 2); }
    if (s.kind === 'offrande') { const o = Ex.offrandeOf(s); assert.equal(new Set(o.map((x) => x.item)).size, 4); assert(o.some((x) => x.item === Xc.riddleOf(s).item)); assert(Xc.riddleOf(s).text.length <= 60); }
    if (s.kind === 'statues') {
      // Recherche complète : positions des statues et zone accessible au joueur, qui peut contourner le terrain.
      const st0 = Ex.statuesOf(s), N = Ex.STATUE_GRID, key = (b) => b.map((k) => k.y * N + k.x).sort((p, q) => p - q).join(); let todo = [[st0.boxes, { x: -1, y: -1 }, 0]], found = -1; const seen = new Set();
      while (todo.length && found < 0) {
        const [boxes, me, n] = todo.shift(), st = { ...st0, boxes }, block = (x, y) => [...st.rocks, ...boxes].some((k) => k.x === x && k.y === y), area = new Set([`${me.x},${me.y}`]), q = [me];
        while (q.length) { const c = q.pop(); for (const [a, b] of Ex.DIRS) { const x = c.x + a, y = c.y + b; if (x < -1 || y < -1 || x > N || y > N || block(x, y) || area.has(`${x},${y}`)) continue; area.add(`${x},${y}`); q.push({ x, y }); } }
        const id = key(boxes) + '|' + [...area].sort()[0]; if (seen.has(id)) continue; seen.add(id);
        if (Ex.solvedStatues(st)) { found = n; break; }
        boxes.forEach((b, i) => Ex.DIRS.forEach(([a, c], d) => { if (Ex.canPush(st, i, d) && area.has(`${b.x - a},${b.y - c}`)) todo.push([boxes.map((k, j) => (j === i ? { x: k.x + a, y: k.y + c } : k)), { ...b }, n + 1]); }));
      }
      assert(found >= 2, `${s.id} : ${found} poussées`);
    }
    if (s.kind === 'course') { assert(s.fires.length >= 5, s.id); const p = { x: s.x, y: s.y + 40 }; let t = 0; for (const f of s.fires) for (let i = 0; i < 900 && Math.hypot(f.x - p.x, f.y - p.y) > 44; i++) { const dx = f.x - p.x, dy = f.y - p.y, d = Math.hypot(dx, dy); Wd.move(p, dx / d * Wc.SPEED * 0.05, dy / d * Wc.SPEED * 0.05); t += 0.05; } assert(t < s.time * 0.75, `${s.id} : ${t.toFixed(1)} s sur ${s.time}`); }
  }
});
await test('exploration : coffres et lucioles une seule fois, zones fermées refusées, paliers réclamés dans l\'ordre, sauvegarde fidèle', () => {
  newGame(); S.res.cles = 10; G.pull('perso', 10); const s = Ex.site('lisiere-dalles'), t = Ex.site('lisiere-statues'), far = Ex.site('gue-echo');
  assert(!Ex.solve(far.id)); assert(!Ex.solve('constructor')); assert.equal(Ex.openChest(s.id), null); const c = S.res.cles; assert(Ex.solve(s.id)); assert(!Ex.solve(s.id)); const l = Ex.openChest(s.id); assert(l.gear.length === 2 && S.res.cles === c + 1); assert.equal(Ex.openChest(s.id), null); assert(!Ex.solve(s.id));
  assert(Ex.solve(t.id)); assert(Ex.openChest(t.id));
  const g = Ex.glows()[0]; assert(Ex.takeGlow(g)); assert.equal(Ex.takeGlow(g), null); assert.equal(Ex.takeGlow(Ex.glows().at(-1)), null);
  assert.equal(Ex.progress(0).n, 3); assert(Ex.progress(0).ratio < 0.35); assert.equal(Ex.claimPrize(0), null);
  strong(); S.campaign.best = 5; K.rollSeasons(); fight('campaign', 5); explore(fight); for (const x of Ex.sites().filter((k) => k.zone === 0)) { Ex.solve(x.id); Ex.openChest(x.id); } Ex.glows().filter((x) => x.zone === 0).forEach(Ex.takeGlow); Wd.map().nodes.filter((n) => n.zone === 0).forEach((n) => Wd.pickNode(n));
  // Tout trouvé sans avoir parcouru la carte : la moitié seulement. Et chaque case demandée se découvre bien à pied.
  { const p = Ex.progress(0); assert.equal(p.n, p.of); assert(Math.abs(p.ratio - (0.5 + p.walked / 2)) < 1e-9 && p.ratio < 0.7, String(p.ratio)); }
  { const pos = { ...S.world }, best = S.campaign.best; allOpen(); const w = walk(), F = Wd.FOG_CELL; for (let z = 0; z < 6; z++) for (const [i, j] of Ex.groundOf(z)) assert(w.near({ x: (i + 0.5) * F, y: (j + 0.5) * F }, F * 2 - 20), `zone ${z}, case ${i},${j} hors d'atteinte`); S.campaign.best = best; for (const [i, j] of Ex.groundOf(0)) { S.world.x = (i + 0.5) * F; S.world.y = (j + 0.5) * F; Wd.discover(); } S.world.x = pos.x; S.world.y = pos.y; }
  assert.equal(Ex.progress(0).ratio, 1, JSON.stringify(Ex.progress(0).rows)); for (const p of Xc.PRIZES) assert.deepEqual(Ex.claimPrize(0), p.reward); assert.equal(Ex.claimPrize(0), null); assert(Ex.total() < 1 && !Ex.claimWorld());
  assert.deepEqual(hydrate(JSON.parse(JSON.stringify(S))).world, S.world); const bad = JSON.parse(JSON.stringify(S)); bad.world.sites = { 'lisiere-echo': 99, '<b>': 1 }; bad.world.glows = ['<b>', 'lisiere-l3', 'lisiere-l3', 'lisiere-l9', 5]; bad.world.prizes = { lisiere: 50, x: 1 }; const h = hydrate(bad).world; assert.deepEqual(h.sites, { 'lisiere-echo': 2 }); assert.deepEqual(h.glows, ['lisiere-l3']); assert.deepEqual(h.prizes, { lisiere: 3 });
  S.upgrades.train = S.upgrades.guard = 0; newGame();
});
assert(State.SAVE_VERSION === 6);
await test('prologue et guide : aucune conséquence sur la partie, conseils uniques et sauvegardés', async () => {
  const { LEGENDS } = await import('../js/data/prologue.js'), { TIPS } = await import('../js/data/tutorial.js'), { byId } = await import('../js/data/characters.js');
  newGame(); assert.equal(new Set(LEGENDS.map((id) => byId(id).types[0])).size, 5); const before = JSON.stringify({ r: S.res, s: S.stats, m: S.mons, q: S.quests });
  K.startPrologue(LEGENDS); K.C.hold = true; K.tick(1); assert.equal(K.C.battle.t, 0); K.C.hold = false; for (let i = 0; i < 80; i++) K.tick(0.1);
  assert(!K.C.battle.over && K.C.battle.units.filter((u) => !u.side).every((u) => u.alive)); K.C.battle.units.find((u) => u.uid === '0-1').energy = 100; assert(K.castUlt('0-1')); K.leaveBattle(); assert(!K.C.hold);
  assert.equal(JSON.stringify({ r: S.res, s: S.stats, m: S.mons, q: S.quests }), before);
  assert.equal(new Set(TIPS.map((t) => t.id)).size, TIPS.length); for (const t of TIPS) assert(t.text.length < 90, t.id);
  S.tips = ['marcher']; const bad = JSON.parse(JSON.stringify(S)); bad.tips.push('<b>', 'constructor'); assert.deepEqual(hydrate(bad).tips, ['marcher']);
});
await test('déferlante : sans limite d\'essais, ordre strict, arme épique ou légendaire au 50e, défaite sans perte, sauvegarde', async () => {
  newGame(); assert(!K.startBattle('vague', 1)); S.res.cles = 20; G.pull('perso', 10); G.pull('perso', 10); P.autoTeam(); strong(); S.campaign.best = 12; const guns = () => Object.values(S.gear).filter((g) => Gc.GEAR[g.tpl].slot === 0), had = guns().length;
  assert(!K.startBattle('vague', 2));
  for (let i = 1; i <= 50; i++) { const gold = S.res.gold, r = fight('vague', i); assert(r.win, `combat ${i}`); assert(S.res.gold > gold && S.vague.n === i); assert.equal(r.loot.gear.length, i === 50 ? 1 : 0); }
  const w = guns(); assert.equal(w.length, had + 1); assert(['epique', 'legendaire'].includes(Gc.GEAR[w.at(-1).tpl].rarity)); assert(!K.startBattle('vague', 50));
  assert.equal(hydrate(JSON.parse(JSON.stringify(S))).vague.n, 50); const bad = JSON.parse(JSON.stringify(S)); bad.vague = { n: '<b>' }; assert.equal(hydrate(bad).vague.n, 0); newGame();
});
await test('connexion et boutique : une fois par jour, jours manqués sans perte, limites, prix payés, jamais de clé d\'aube', async () => {
  const D = await import('../js/systems/daily.js'), { LOGIN, OFFERS } = await import('../js/data/daily-config.js'), day = 86400000, t = Date.now(); newGame();
  const k = S.res.cles; assert(D.login(t).ready); assert.deepEqual(D.claimLogin(t), LOGIN[0]); assert.equal(S.res.cles, k + 1); assert.equal(D.claimLogin(t), null); assert.equal(D.login(t).i, 0); assert.deepEqual(D.claimLogin(t + 5 * day), LOGIN[1]); for (let i = 2; i < 8; i++) assert.deepEqual(D.claimLogin(t + (5 + i) * day), LOGIN[i % 7]);
  for (const o of OFFERS) { assert(!o.give.aube); S.res.gold = S.res.crystals = 1e6; for (let i = 0; i < o.max; i++) { const c = D.priceOf(o), g = c && Object.keys(c)[0], had = g && S.res[g]; assert(D.buy(o.id)); if (g) assert.equal(S.res[g], had - c[g]); } assert.equal(D.buy(o.id), null); }
  newGame(); S.res.crystals = 0; assert.equal(D.buy('cle'), null); assert.equal(D.buy('constructor'), null); D.buy('cadeau'); assert.deepEqual(hydrate(JSON.parse(JSON.stringify(S))).shop, S.shop); const bad = JSON.parse(JSON.stringify(S)); bad.shop.n = { cle: 99, '<b>': 3 }; assert.deepEqual(hydrate(bad).shop.n, { cle: 2 }); newGame();
});
await test('déblocage progressif : une activité à la fois, jamais avant qu\'elle serve, rien ne se referme', async () => {
  const { ACCESS, isAvailable, newOnes } = await import('../js/data/access-config.js'), { DUNGEONS } = await import('../js/data/dungeons.js');
  for (const k of ['spheres', 'collection', 'quetes', 'menu']) assert(isAvailable(k, 1)); const seen = []; for (let b = 1; b < 40; b++) { const l = newOnes(b, b + 1); assert(l.length <= 2); seen.push(...l); } assert.deepEqual([...seen].sort(), Object.keys(ACCESS).sort());
  assert(ACCESS.vague >= DUNGEONS.vague.unlock && ACCESS.donjons >= DUNGEONS.forge.unlock);
});
console.log(`${n} tests réussis`);
