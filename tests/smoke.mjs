// Tests du moteur, sans navigateur ni dépendance : node tests/smoke.mjs
import assert from 'node:assert/strict';
import { S, newGame, hydrate } from '../js/core/state.js';
import * as State from '../js/core/state.js';
import { CLASSES, classOf } from '../js/data/classes.js';
import { roleOf } from '../js/data/skills.js';
import { creatureSvg } from '../js/ui/sprites.js';
import { seeded, setRandomSource } from '../js/core/rng.js';
import { on } from '../js/core/events.js';
import * as F from '../js/core/formulas.js';
import { TYPES, TYPE_KEYS, RARITIES } from '../js/data/types.js';
import * as Cat from '../js/data/catalog-provider.js';
import * as P from '../js/systems/progression.js';
import * as K from '../js/systems/combat.js';
import * as G from '../js/systems/gacha.js';
import * as R from '../js/systems/runes.js';
import * as Ge from '../js/systems/gear.js';
import * as Gc from '../js/data/gear-config.js';
import * as Q from '../js/systems/quests.js';
import * as I from '../js/systems/idle.js';
import * as B from '../js/systems/battle.js';
import { readFileSync, readdirSync } from 'node:fs';
import { activeEvents, weekKey } from '../js/data/events-config.js';

let n = 0;
const test = async (name, fn) => { await fn(); n++; console.log('  ok', name); };
setRandomSource(seeded(1));
on('mons team runes gear upgrades', P.invalidateTeam);
await Cat.loadCatalog();
Q.initQuests();

await test('catalogue : 493 créatures uniques, 4 régions, 18 types, 5 raretés', () => {
  const c = Cat.all();
  assert.equal(c.length, 493);
  assert.equal(new Set(c.map((x) => x.id)).size, 493);
  assert.equal(new Set(c.map((x) => x.name)).size, 493);
  assert.equal(new Set(c.map((x) => x.region)).size, 4);
  for (const t of TYPE_KEYS) assert(c.some((x) => x.types.includes(t)), t);
  for (const r of RARITIES) assert(c.some((x) => x.rarity === r), r);
});
await test('classes : 10 classes présentes, accordées au rôle, une seule par lignée, portraits valides', () => {
  const c = Cat.all(), seen = new Set(), line = new Map();
  for (const s of c) {
    const k = classOf(s);
    if (k) { seen.add(k); assert.equal(CLASSES[k].role, roleOf(s)); }
    if (line.has(s.line)) assert.equal(line.get(s.line), !!k, `lignée ${s.line}`); else line.set(s.line, !!k);
    for (const shiny of [false, true]) { const svg = creatureSvg(s, shiny); assert(!/undefined|NaN/.test(svg), s.name); }
  }
  assert.equal(seen.size, 10);
});
await test('affinités : ×1,35 / ×0,75 / ×1', () => {
  assert.equal(F.affinity(['feu'], ['plante']), 1.35);
  assert.equal(F.affinity(['plante'], ['feu']), 0.75);
  assert.equal(F.affinity(['feu'], ['psy']), 1);
  for (const t of TYPE_KEYS) for (const s of TYPES[t].strong) { assert(TYPES[s], s); assert(!TYPES[s].strong.includes(t), `${t}/${s}`); }
});
await test('gacha : taux de base et chromatiques conformes', () => {
  newGame();
  const count = {}; let shiny = 0;
  const N = 60000;
  for (let i = 0; i < N; i++) {
    S.res.crystals = 100; S.pity.standard = {};                 // pity neutralisée
    const [r] = G.pull('standard', 1);
    count[r.rarity] = (count[r.rarity] || 0) + 1; shiny += r.shiny;
  }
  for (const [r, p] of Object.entries({ commun: 0.6, rare: 0.25, epique: 0.11, legendaire: 0.035, mythique: 0.005 })) {
    assert(Math.abs(count[r] / N - p) < 4 * Math.sqrt(p * (1 - p) / N), `${r} ${count[r] / N}`);
  }
  const ps = G.shinyRate('standard');
  assert(Math.abs(shiny / N - ps) < 4 * Math.sqrt(ps / N), `chromatique ${shiny / N}`);
});
await test('gacha : pity dure jamais dépassée, taux affichés = 100 %', () => {
  newGame();
  let leg = 0, myth = 0;
  for (let i = 0; i < 20000; i++) {
    S.res.crystals = 100;
    assert(Math.abs(Object.values(G.currentRates('event')).reduce((a, b) => a + b) - 1) < 1e-9);
    const [r] = G.pull('event', 1);
    leg = ['legendaire', 'mythique'].includes(r.rarity) ? 0 : leg + 1;
    myth = r.rarity === 'mythique' ? 0 : myth + 1;
    assert(leg < 60 && myth < 280, `${leg}/${myth}`);
  }
});
await test('gacha : ×10 = au moins une épique ; refus sans cristaux', () => {
  newGame();
  for (let i = 0; i < 300; i++) { S.res.crystals = 900; assert(G.pull('standard', 10).some((r) => RARITIES.indexOf(r.rarity) >= 2)); }
  S.res.crystals = 99; assert.equal(G.pull('standard', 1), null); assert.equal(S.res.crystals, 99);
});
await test('doublons : écho jusqu\'à l\'Éveil max, puis fragments', () => {
  newGame(); const id = Cat.pool('rare')[0].id;
  assert(P.obtain(id).isNew);
  for (let i = 0; i < 5; i++) assert.equal(P.obtain(id).echo, 1);
  const before = S.res.frags; P.obtain(id); assert.equal(S.res.frags, before + 10);
  assert(P.obtain(id, true).newShiny && S.mons[id].shiny);
});
await test('niveaux, étoiles, éveil : coûts respectés', () => {
  const id = Number(Object.keys(S.mons)[0]), m = S.mons[id], type = Cat.byId(id).types[0];
  S.res.gold = 1e12; S.res.frags = 1e6; S.res.essence[type] = 1e5;
  const d0 = P.monPower(m);
  while (m.stars < 6) { P.levelUp(id, 99); assert.equal(m.lvl, F.levelCap(m.stars)); assert(P.starUp(id)); }
  while (m.awk < 5) assert(P.awaken(id));
  assert(!P.awaken(id) && !P.starUp(id) && P.monPower(m) > d0 * 10);
});
await test('runes : équiper, échanger, améliorer à +15, recycler sans toucher aux équipées', () => {
  const ids = Object.keys(S.mons).map(Number), a = R.createRune({ slot: 1, grades: [6, 6], rarity: { mythique: 1 } }), b = R.createRune({ slot: 1 });
  assert.equal(a.subs.length, 4);
  R.equip(a.uid, ids[0]); R.equip(b.uid, ids[0]);
  assert.equal(S.runes[a.uid].on, null); assert.equal(S.mons[ids[0]].runes[0], b.uid);
  S.res.dust = 1e7; while (a.lvl < 15) R.upgradeRune(a.uid);
  assert.equal(R.upgradeRune(a.uid), null);
  R.toggleLock(a.uid);
  assert.equal(R.recycle([a.uid, b.uid]).n, 0);
  for (let i = 0; i < 400; i++) R.createRune();
  assert(R.bagFull());
  R.autoEquip(ids[0]);
  S.mons[ids[0]].runes.forEach((u, i) => { assert.equal(S.runes[u].slot, i + 1); assert.equal(S.runes[u].on, ids[0]); });
  R.recycle(R.massSelection(4, 6).map((r) => r.uid)); assert(R.bagSize() < 10);
});
const fight = (key, floor, type) => { let r = null; if (!K.startBattle(key, floor, type)) return null; const off = on('battleEnd', (x) => { r = x; }); while (!K.C.battle.over) K.tick(0.1); off(); K.leaveBattle(); return r; };
const strong = () => { S.upgrades.train = S.upgrades.guard = 200; P.invalidateTeam(); };
await test('bataille : toujours une fin, valeurs saines, aucune unité ne dépasse ses PV', () => {
  newGame(); S.res.crystals = 1800; G.pull('standard', 10); G.pull('standard', 10); P.autoTeam();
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
  for (let n = 0; n < 6; n++) {
    b = B.createBattle({ allies: P.teamStats().members, foes: K.encounter('campaign', 12).units, rng: seeded(3) });
    b.auto = false; const u = b.units.filter((x) => x.side === 0)[n];
    assert(!B.castUlt(b, u.uid)); u.energy = 100; assert(B.castUlt(b, u.uid)); assert(!B.castUlt(b, u.uid));
    let ult = false; for (let i = 0; i < 60 && !ult; i++) { B.step(b, 0.05); ult = b.out.some((e) => e.t === 'act' && e.kind === 'ult' && e.u === u.uid); }
    assert(ult, `ultime de la créature ${n + 1}`);
  }
  const f = b.units.find((x) => x.side === 1 && x.alive); B.setFocus(b, f.uid); assert.equal(b.focus, f.uid); B.setFocus(b, f.uid); assert.equal(b.focus, null);
});
await test('campagne : victoire = palier suivant et butin ; défaite = rien de perdu', () => {
  newGame(); G.pull('standard', 10); strong();
  const r = fight('campaign', 1); assert(r.win && r.loot.gold > 0); assert.equal(S.campaign.best, 2); assert.equal(K.startBattle('campaign', 1), false);
  S.upgrades.train = S.upgrades.guard = 0; P.invalidateTeam(); S.campaign.best = 150; const gold = S.res.gold;
  assert(!fight('campaign', 150).win); assert.equal(S.campaign.best, 150); assert.equal(S.res.gold, gold);
});
await test('donjons : énergie prise à la victoire, balayage seulement après victoire, arrêts respectés', () => {
  strong(); S.player.lvl = 60; S.res.energy = 60; S.campaign.best = 50;
  assert.equal(K.sweep('runes', 1, 5), null);
  assert(fight('runes', 1).win); assert.equal(S.res.energy, 55); assert.equal(S.dungeons.runes, 2);
  const w = K.sweep('runes', 1, 5); assert.equal(w.done, 5); assert.equal(S.res.energy, 30); assert(w.loot.runes.length >= 5);
  const all = K.sweep('runes', 1, 50); assert.equal(all.done, 6); assert.match(all.reason, /nergie/); assert.equal(S.res.energy, 0);
  S.res.energy = 50; assert(fight('eveil', 1, 'eau').win); assert(S.res.essence.eau > 0);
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
await test('veille accélérée : première gratuite, puis payante, limitée par jour', () => {
  S.idle.day = ''; S.res.crystals = 1000; assert(I.useQuick()); assert.equal(S.idle.quick, 1); const c = S.res.crystals;
  assert(I.useQuick()); assert(S.res.crystals < c); for (let i = 0; i < 3; i++) I.useQuick(); assert.equal(I.useQuick(), null);
});
await test('résonance : le 6e niveau tire la collection, dans la limite des étoiles', () => {
  assert.equal(F.resonance([30, 28, 25, 24, 22, 21, 1]), 21); assert.equal(F.effectiveLevel({ lvl: 1, stars: 1 }, 21), 10); assert.equal(F.effectiveLevel({ lvl: 40, stars: 4 }, 21), 40);
});
await test('ancienne partie : créatures et runes conservées, clics remboursés', () => {
  const old = JSON.parse(JSON.stringify(S)); old.v = 1; old.res.gold = 0; delete old.idle; old.lastSeen = Date.now() - 7200e3;
  old.upgrades = { click: 3, factor: 0, eye: 1, train: 7, gold: 2, beacon: 1 }; old.campaign = { stage: 9, best: 12, wave: 3, auto: true };
  const h = hydrate(old); assert.deepEqual(h.mons, S.mons); assert.deepEqual(h.runes, S.runes); assert.equal(h.upgrades.train, 7); assert.equal(h.upgrades.guard, 0);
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
await test('objets : 60 modèles valides, 5 Veines pour 18 types, 12 familles d\'armes', () => {
  assert.equal(Object.keys(Gc.GEAR).length, 60); assert.equal(new Set(Object.values(Gc.GEAR).map((g) => g.name)).size, 60);
  for (const t of TYPE_KEYS) assert(Gc.veinOf(t), t);
  for (const v of Gc.VEIN_KEYS) assert(Gc.VEIN_KEYS.includes(Gc.VEINS[v].weak));
  for (const [k, g] of Object.entries(Gc.GEAR)) {
    for (const [st, w] of g.stats) { assert(Gc.UNIT[st] && Gc.STAT_NAME[st], `${k} ${st}`); assert(Gc.gearValue(st, w, 3, 1) > Gc.gearValue(st, w, 3, 0)); }
    const sum = g.stats.reduce((a, [, w]) => a + w, 0); assert(sum >= 8 && sum <= 14, `${g.name} : ${sum} points`);
  }
  for (const f of Object.keys(Gc.FAMILIES)) assert.equal(Object.values(Gc.GEAR).filter((g) => g.fam === f).length, 2, f);
});
await test('objets : port, restrictions, panoplie, accordage, recyclage', () => {
  newGame();
  const human = Cat.all().find((c) => classOf(c)), beast = Cat.all().find((c) => !classOf(c));
  P.obtain(human.id); P.obtain(beast.id); const m = S.mons[beast.id];
  const [a, b, c] = ['meuteA', 'meuteP', 'meuteR'].map((tpl) => Ge.createGear({ tpl })), sword = Ge.createGear({ tpl: 'parjureA' }), high = Ge.createGear({ tpl: 'meuteP', tiers: [6, 6] });
  assert(!Ge.equipGear(sword.uid, beast.id) && !Ge.equipGear(a.uid, human.id) && !Ge.equipGear(high.uid, beast.id));
  const p0 = P.monPower(m); for (const g of [a, b, c]) assert(Ge.equipGear(g.uid, beast.id));
  assert(P.monPower(m) > p0); assert.equal(P.monStats(m).gear.sets[0].n, 3);
  S.res.eclats = 1e9; for (let i = 0; i < 400; i++) { Ge.tuneGear(a.uid, 0); assert(a.rolls.every((r) => r >= 0 && r <= 1)); }
  assert.equal(a.rolls[0], 1);
  assert.equal(Ge.recycleGear([a.uid]).n, 0); assert.equal(Ge.recycleGear([sword.uid]).n, 1);
  for (let i = 0; i < 260; i++) Ge.createGear(); assert(Ge.gearFull());
  Ge.autoGear(beast.id); m.gear.forEach((u, s) => { if (u) { assert.equal(S.gear[u].on, beast.id); assert.equal(Gc.GEAR[S.gear[u].tpl].slot, s); } });
  assert.deepEqual(hydrate(JSON.parse(JSON.stringify(S))).gear, S.gear);
  const old = JSON.parse(JSON.stringify(S)); delete old.gear; for (const x of Object.values(old.mons)) delete x.gear; delete old.dungeons.forge; delete old.res.eclats;
  const h = hydrate(old); assert.deepEqual(h.gear, {}); assert.deepEqual(h.mons[beast.id].gear, [null, null, null]); assert.equal(h.dungeons.forge, 1); assert.equal(h.res.eclats, 0);
});
await test('Veines : résistance, faiblesse et arme d\'une autre Veine', () => {
  const u = { own: 'braise', weapon: null, pts: { braise: 50 } };
  assert(Math.abs(F.veinHit(u) - 1.5) < 1e-9); assert(Math.abs(F.veinHit(u, { braise: 20 }) - 1.2) < 1e-9); assert(Math.abs(F.veinHit(u, { braise: -20 }) - 1.8) < 1e-9);
  assert(Math.abs(F.veinHit({ ...u, weapon: 'maree' }, { braise: 20 }) - (0.6 * 1.2 + 0.4)) < 1e-9);
});
await test('Forge : objets de la Veine choisie, balayage', () => {
  newGame(); G.pull('standard', 10); strong(); S.player.lvl = 60; S.campaign.best = 50; S.res.energy = 60;
  const r = fight('forge', 1, 'maree'); assert(r.win && r.loot.gear.length === 1 && Gc.GEAR[r.loot.gear[0].tpl].vein === 'maree' && S.res.eclats > 0);
  assert.equal(K.sweep('forge', 1, 4, { type: 'ombre' }).loot.gear.length, 4);
});
await test('sauvegarde : aller-retour fidèle, contenu invalide refusé ou nettoyé', () => {
  const copy = hydrate(JSON.parse(JSON.stringify(S)));
  assert.deepEqual(copy.mons, S.mons); assert.deepEqual(copy.team, S.team); assert.deepEqual(copy.res, S.res);
  assert.deepEqual(copy.runes, S.runes);
  assert.throws(() => hydrate({ a: 1 }));
  const bad = JSON.parse(JSON.stringify(S));
  bad.res.gold = 'NaN'; bad.team = [999999, '<img>', null]; bad.runes = { '"><script>': { set: 'attaque', main: 'atkP' } };
  const h = hydrate(bad); assert.equal(h.res.gold, 0); assert.deepEqual(h.runes, {}); assert(h.team.every((x) => x === null));
});
await test('adaptateur externe : utilisé s\'il est valide, sinon retour au catalogue local', async () => {
  const warn = console.warn; console.warn = () => {};
  Cat.registerCatalogAdapter(async (p) => { p(0.5); return Array.from({ length: 493 }, (_, i) => ({ id: i + 1, name: `Test ${i}`, types: ['eau'], region: 1 + (i % 4), rarity: RARITIES[i % 5], base: { hp: 50, atk: 50, def: 50, spa: 50, spd: 50, spe: 50 } })); });
  await Cat.loadCatalog(); assert.equal(Cat.catalogSource(), 'externe'); assert.equal(Cat.byId(1).name, 'Test 0');
  Cat.registerCatalogAdapter(async () => { throw new Error('réseau'); });
  await Cat.loadCatalog(); assert.equal(Cat.catalogSource(), 'local'); assert.equal(Cat.all().length, 493);
  console.warn = warn;
});
await test('hors connexion : tous les fichiers du jeu sont dans sw.js', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const walk = (d) => readdirSync(new URL('../' + d, import.meta.url), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  for (const f of [...walk('js'), ...walk('css')]) if (/\.(js|css)$/.test(f)) assert(sw.includes(`"${f}"`), `${f} manque : lance npm run build`);
});
assert(State.SAVE_VERSION === 2);
console.log(`${n} tests réussis`);
