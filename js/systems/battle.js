// Moteur de bataille 5 contre 5. Pur : ni sauvegarde, ni DOM. Il produit des événements dans B.out.
//
// - Tout le monde agit en même temps. La vitesse remplit la jauge : le plus rapide agit plus souvent.
// - Énergie : à 100, l'ultime part (auto) ou attend un appui (manuel).
// - Emplacements 0-1 = ligne avant, 2-4 = ligne arrière. L'avant protège l'arrière des attaques de mêlée.
import { rand } from '../core/rng.js';
import { affinity, isFront, TEMPO, RAID_RAGE } from '../core/formulas.js';
import { NEST_HEAL, SHELL } from '../data/zones-config.js';
import { ROLES, STATUS, kitOf } from '../data/skills.js';

export const ALLY = 0, FOE = 1;

/** spec : { sp, role, slot, hp, atk, def, spd, crit, cdmg, skill, id, shiny, boss, heal, res: {élément: part}, fx: {effet: valeur} } */
export function createBattle({ allies, foes, time = 90, endless = false, rng = rand }) {
  const make = (s, side) => ({
    ...s, uid: `${side}-${s.slot}`, side, max: s.hp, hp: s.hp * (s.start ?? 1), energy: Math.min(100, (side === ALLY ? 30 : 10) + (s.spark || 0) + (s.fx?.etincelle || 0)), gauge: rng() * 50, cd: 1,
    st: [], act: null, shield: s.hp * (s.fx?.rempart || 0), alive: true, fx: s.fx || {}, moved: false, saved: false, dealt: 0, healed: 0,
    shell: s.trait?.shell ? { left: SHELL.hits, types: s.trait.shell, back: 0 } : null,
  });
  return {
    units: [...allies.map((s) => make(s, ALLY)), ...foes.map((s) => make(s, FOE))],
    t: 0, time, endless, rng, over: null, cur: null, queue: [], focus: null, auto: true, out: [], score: 0,
  };
}

const alive = (B, side) => B.units.filter((u) => u.side === side && u.alive);
const has = (u, k) => u.st.some((s) => s.k === k);
const sum = (u, prop) => u.st.reduce((v, s) => v + (STATUS[s.k][prop] || 0), 0);
const front = (u) => isFront(u.slot);
const say = (B, t, data) => B.out.push({ t, ...data });

/* ---------- Choix des cibles ---------- */
function row(list, wantFront) {
  const r = list.filter((u) => front(u) === wantFront);
  return r.length ? r : list;
}
function single(B, u, zone = null) {
  const foes = alive(B, 1 - u.side);
  const taunt = foes.filter((f) => has(f, 'provoque'));
  if (taunt.length && zone !== 'back') return taunt[0];
  const reach = ROLES[u.role].reach;
  let list = zone === 'back' ? row(foes, false) : reach ? foes : row(foes, true);
  const mark = u.side === ALLY && B.units.find((x) => x.uid === B.focus && x.alive);
  if (mark && (reach || list.includes(mark))) return mark;
  // Priorité : avantage de type, puis cible la plus entamée.
  const value = (f) => affinity(u.sp.types, f.sp.types) * 1.2 - f.hp / f.max + (u.role === 'traqueur' && !front(f) ? 0.3 : 0);
  list = [...list].sort((a, b) => value(b) - value(a));
  return list[0];
}

/* ---------- Effets ---------- */
function strike(B, u, f, mult, { crit = false, apply = 0 } = {}) {
  if (!f || !f.alive) return 0;
  const atk = u.atk * Math.max(0.2, 1 + sum(u, 'atk'));
  const def = f.def * Math.max(0.1, 1 + sum(f, 'def'));
  const aff = affinity(u.sp.types, f.sp.types);
  const isCrit = crit || B.rng() < u.crit;
  // Fatigue : passé 45 s, les dégâts montent pour qu'aucun combat ne s'éternise.
  const tired = 1 + Math.max(0, B.t - 45) * 0.03;
  const cover = shellHit(B, u, f);
  const boon = 1 + (f.hp / f.max < 0.4 ? u.fx.acharne || 0 : 0) + (u.moved ? 0 : u.fx.premier || 0) + (front(f) ? 0 : u.fx.traque || 0);
  const guard = front(f) ? Math.max(0, ...alive(B, f.side).map((a) => a.fx.lanterne || 0)) : 0;
  const dmg = boon * (1 - guard) * (1 - (f.res?.[u.sp.types[0]] || 0)) * cover * atk * mult * (atk / (atk + 1.5 * def)) * aff * (isCrit ? 1 + u.cdmg : 1) * (0.93 + B.rng() * 0.14) * tired;
  const felt = Math.min(dmg, f.max);                 // les effets en retour se mesurent aux PV réels, pas aux coups démesurés
  damage(B, f, dmg, { from: u, crit: isCrit, aff });
  if (u.fx.sangsue) heal(B, u, u, felt * u.fx.sangsue);
  if (f.fx.epines && u.alive) damage(B, u, Math.min(u.max * 0.25, felt * f.fx.epines), { from: f, dot: true });
  if (apply && f.alive) afflict(B, u, [f], apply);
  return dmg;
}
/** Carapace : freine les coups. Un type efficace ou un ultime la fend ; brisée, elle laisse la cible étourdie puis revient. */
function shellHit(B, u, f) {
  const s = f.shell;
  if (!s || s.left <= 0) return 1;
  if (u.sp.types.some((t) => s.types.includes(t)) || B.cur?.u === u) {
    s.left--;
    if (s.left <= 0) { s.back = B.t + SHELL.back; put(B, u, f, 'etourdi', SHELL.stun); say(B, 'break', { u: f.uid }); return 1; }
    say(B, 'crack', { u: f.uid });
  }
  return SHELL.cut;
}
function damage(B, f, dmg, { from = null, crit = false, aff = 1, dot = false } = {}) {
  const block = Math.min(f.shield, dmg);
  f.shield -= block;
  const real = dmg - block;
  if (from) from.dealt += dmg;
  if (f.side === FOE) B.score += dmg;
  if (B.endless && f.side === FOE) f.hp = f.max; else f.hp -= real;
  if (!dot) f.energy = Math.min(100, f.energy + (f.side === ALLY ? 6 : 3));
  say(B, 'hit', { u: f.uid, by: from?.uid, v: dmg, crit, aff, dot });
  if (f.hp <= 0) {
    f.hp = 0; f.alive = false; f.act = null; f.st = []; f.shield = 0; f.energy = 0;
    if (B.focus === f.uid) B.focus = null;
    if (from) { from.energy = Math.min(100, from.energy + 12); if (from.fx.moisson) heal(B, from, from, from.max * from.fx.moisson); }
    say(B, 'dead', { u: f.uid });
  } else if (f.fx.souffle && !f.saved && f.hp < f.max * 0.3) { f.saved = true; heal(B, f, f, f.max * f.fx.souffle); }
}
function heal(B, u, f, v) {
  if (!f.alive) return;
  const got = Math.min(f.max - f.hp, v * (1 + (u?.heal || 0)) * (has(f, 'poison') ? 0.5 : 1));
  if (got <= 0) return;
  f.hp += got;
  if (u) u.healed += got;
  say(B, 'heal', { u: f.uid, v: got });
}
function shield(B, u, f, v) { f.shield = Math.max(f.shield, v); say(B, 'shield', { u: f.uid }); }
function put(B, u, f, k, turns = STATUS[k].turns) {
  if (!STATUS[k].good && f.fx.ecorce && B.rng() < f.fx.ecorce) return;
  const cur = f.st.find((s) => s.k === k);
  if (cur) { cur.left = Math.max(cur.left, turns); cur.atk = u.atk; } else f.st.push({ k, left: turns, atk: u.atk });
  say(B, 'status', { u: f.uid, k });
}
/** Pose l'altération du type : sur les cibles, ou sur sa propre équipe si elle est bénéfique. */
function afflict(B, u, targets, chance = 1) {
  const k = kitOf(u.sp).status, s = STATUS[k];
  if (s.good) { if (B.rng() < chance) for (const a of alive(B, u.side)) put(B, u, a, k); return; }
  // Les boss résistent à moitié : un combat de boss ne doit pas devenir un blocage permanent.
  for (const f of targets) if (f.alive && B.rng() < chance * (s.chance ?? 1) * (f.boss ? 0.5 : 1)) put(B, u, f, k);
}

/* ---------- Actions ---------- */
const ACT = {
  basic(B, u) { strike(B, u, single(B, u), ROLES[u.role].basic); },
  active(B, u) {
    const p = u.skill, mates = alive(B, u.side);
    if (u.role === 'gardien') { for (const a of mates) shield(B, u, a, u.max * 0.13 * p); put(B, u, u, 'provoque'); strike(B, u, single(B, u), 0.6); }
    if (u.role === 'lame') { const f = single(B, u); strike(B, u, f, 0.95 * p); strike(B, u, f, 0.95 * p, { apply: 0.6 }); }
    if (u.role === 'arcaniste') { const l = row(alive(B, 1 - u.side), front(single(B, u))); for (const f of l) strike(B, u, f, 0.85 * p); afflict(B, u, l, 0.5); }
    if (u.role === 'traqueur') strike(B, u, single(B, u, 'back'), 1.35 * p, { crit: true, apply: 0.6 });
    if (u.role === 'soutien') { const m = [...mates].sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; heal(B, u, m, u.atk * 2.6 * p); }
  },
  ult(B, u) {
    const p = u.skill * ROLES[u.role].ult.power, foes = alive(B, 1 - u.side);
    if (u.role === 'gardien') { const l = row(foes, true); for (const f of l) strike(B, u, f, p); afflict(B, u, l); shield(B, u, u, u.max * 0.3); }
    if (u.role === 'lame') { const d = strike(B, u, single(B, u), p, { apply: 1 }); heal(B, u, u, d * 0.25); }
    if (u.role === 'arcaniste') { for (const f of foes) strike(B, u, f, p); afflict(B, u, foes, 0.8); }
    if (u.role === 'traqueur') for (let i = 0; i < 4; i++) { const f = alive(B, 1 - u.side).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; strike(B, u, f, p, { apply: i === 3 ? 1 : 0 }); }
    if (u.role === 'soutien') { for (const a of alive(B, u.side)) { a.st = a.st.filter((s) => STATUS[s.k].good); heal(B, u, a, u.atk * p); } afflict(B, u, foes, 0.7); }
  },
};
const canHeal = (B, u) => alive(B, u.side).some((a) => a.hp / a.max < 0.8);

function begin(B, u, kind) {
  const act = { u, kind, left: TEMPO[kind], hit: false };
  if (kind === 'ult') B.cur = act; else u.act = act;
  const name = kind === 'ult' ? kitOf(u.sp).ult : kind === 'active' ? ROLES[u.role].active.name : '';
  if (kind === 'ult') { u.energy = 0; } else { u.energy = Math.min(100, u.energy + (u.side === ALLY ? 22 : 16)); }
  if (kind === 'active') u.cd = ROLES[u.role].active.cd;
  // Pour l'affichage : un personnage de mêlée court jusqu'à sa cible.
  const to = kind !== 'ult' && !ROLES[u.role].reach ? single(B, u)?.uid : null;
  const aim = single(B, u, u.role === 'traqueur' && kind === 'active' ? 'back' : null)?.uid;
  say(B, 'act', { u: u.uid, kind, name, to, aim });
}

/** Début de tour : altérations, puis choix de l'action. */
function turn(B, u) {
  u.gauge = 0;
  const stunned = has(u, 'etourdi');
  for (const s of [...u.st]) {
    const d = STATUS[s.k];
    if (d.dot) damage(B, u, s.atk * d.dot * (u.boss ? 0.7 : 1), { dot: true });
    if (!u.alive) return;
    if (d.hot) heal(B, null, u, u.max * d.hot);
    s.left--;
  }
  if (u.trait?.nest && alive(B, u.side).length > 1) heal(B, null, u, u.max * NEST_HEAL);
  u.st = u.st.filter((s) => s.left > 0);
  if (stunned) { say(B, 'stun', { u: u.uid }); return; }
  if (u.cd > 0) u.cd--;
  if (u.energy >= 100 && (u.side === FOE || B.auto)) return begin(B, u, 'ult');
  if (u.cd <= 0 && (u.role !== 'soutien' || canHeal(B, u))) return begin(B, u, 'active');
  begin(B, u, 'basic');
}

/** Ultime demandé par le joueur : il passe devant tout le monde. */
export function castUlt(B, uid) {
  const u = B.units.find((x) => x.uid === uid);
  if (B.over || !u?.alive || u.side !== ALLY || u.energy < 100 || has(u, 'etourdi') || B.queue.includes(uid)) return false;
  B.queue.push(uid);
  return true;
}
/** Désigne une cible prioritaire (ou l'annule). */
export function setFocus(B, uid) {
  const u = B.units.find((x) => x.uid === uid);
  if (!u?.alive || u.side !== FOE) return;
  B.focus = B.focus === uid ? null : uid;
}

function check(B) {
  if (!alive(B, FOE).length) B.over = 'win';
  else if (!alive(B, ALLY).length) B.over = 'lose';
  else if (B.t >= B.time) B.over = 'time';
}

/** Avance la bataille de dt secondes (petit pas conseillé : 0,05). */
export function step(B, dt) {
  if (B.over) return;
  B.t += dt;
  if (B.cur) {                                    // un ultime suspend tout le monde le temps de son effet
    const c = B.cur;
    c.left -= dt;
    if (c.left <= 0 && !c.hit) {
      c.hit = true; c.left += TEMPO.recover;
      if (c.u.alive) { ACT.ult(B, c.u); c.u.moved = true; if (c.u.fx.veille) for (const a of alive(B, c.u.side)) if (a !== c.u) a.energy = Math.min(100, a.energy + c.u.fx.veille); if (c.u.bloom) for (const a of alive(B, c.u.side)) heal(B, null, a, a.max * c.u.bloom); }
    }
    else if (c.left <= 0) B.cur = null;
    return check(B);
  }
  while (B.queue.length) {
    const uid = B.queue.shift(), u = B.units.find((x) => x.uid === uid);
    if (u?.alive && u.energy >= 100) { u.act = null; begin(B, u, 'ult'); return; }
  }
  // Tout le monde agit en même temps : chacun finit son geste ou remplit sa jauge.
  const ready = [];
  for (const u of B.units) {
    if (!u.alive) continue;
    if (u.shell && u.shell.left <= 0 && B.t >= u.shell.back) { u.shell.left = SHELL.hits; say(B, 'shell', { u: u.uid }); }
    if (u.act) {
      const c = u.act;
      c.left -= dt;
      if (c.left <= 0 && !c.hit) { c.hit = true; c.left += TEMPO.recover; ACT[c.kind](B, u); u.moved = true; check(B); if (B.over) return; }
      else if (c.left <= 0) u.act = null;
      continue;
    }
    u.gauge += u.spd * Math.max(0.3, 1 + sum(u, 'spd')) * dt * TEMPO.fill;
    if (u.gauge >= 100) ready.push(u);
  }
  for (const u of ready.sort((a, b) => b.gauge - a.gauge)) {
    if (!u.alive) continue;
    turn(B, u);
    // Raid : le colosse frappe de plus en plus fort, le score reste une question d'endurance.
    if (B.endless && u.side === FOE) u.atk *= RAID_RAGE;
    if (B.cur) break;
  }
  check(B);
}

/** Résout une bataille d'un coup (simulation, tests). */
export function resolve(B) { while (!B.over) { step(B, 0.05); B.out.length = 0; } return B; }
