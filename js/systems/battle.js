// Moteur de bataille 6 contre 6. Pur : ni sauvegarde, ni DOM. Il produit des événements dans B.out.
//
// - Jauge de tour remplie par la vitesse : le plus rapide joue plus souvent.
// - Énergie : à 100, l'ultime part (auto) ou attend un appui (manuel).
// - Emplacements 0-2 = ligne avant, 3-5 = ligne arrière. L'avant protège l'arrière des attaques de mêlée.
import { rand } from '../core/rng.js';
import { affinity, veinHit } from '../core/formulas.js';
import { FAMILIES } from '../data/gear-config.js';
import { ROLES, STATUS, TYPE_KIT } from '../data/skills.js';

const WINDUP = { basic: 0.16, active: 0.24, ult: 0.75 };   // avant l'impact
const RECOVER = 0.2;                                       // après l'impact
const FILL = 3.4;                                          // remplissage de la jauge
export const ALLY = 0, FOE = 1;

/** spec : { sp, role, slot, hp, atk, def, spd, crit, cdmg, skill, id, shiny, boss } */
export function createBattle({ allies, foes, time = 90, endless = false, rng = rand }) {
  const make = (s, side) => ({
    ...s, uid: `${side}-${s.slot}`, side, max: s.hp, energy: side === ALLY ? 30 : 10, gauge: rng() * 50, cd: 1,
    st: [], shield: 0, alive: true, dealt: 0, healed: 0,
  });
  return {
    units: [...allies.map((s) => make(s, ALLY)), ...foes.map((s) => make(s, FOE))],
    t: 0, time, endless, rng, over: null, cur: null, queue: [], focus: null, auto: true, out: [], score: 0,
  };
}

const alive = (B, side) => B.units.filter((u) => u.side === side && u.alive);
const has = (u, k) => u.st.some((s) => s.k === k);
const sum = (u, prop) => u.st.reduce((v, s) => v + (STATUS[s.k][prop] || 0), 0);
const front = (u) => u.slot < 3;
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
  const aff = affinity(u.sp.types, f.sp.types), vein = u.own ? veinHit(u, f.res, u.fam === 'livre' ? 0.5 : 0) : 1;
  const isCrit = crit || B.rng() < u.crit;
  // Fatigue : passé 45 s, les dégâts montent pour qu'aucun combat ne s'éternise.
  const tired = 1 + Math.max(0, B.t - 45) * 0.03;
  const dmg = atk * mult * (atk / (atk + 1.5 * def)) * aff * vein * (isCrit ? 1 + u.cdmg : 1) * (0.93 + B.rng() * 0.14) * tired;
  damage(B, f, dmg, { from: u, crit: isCrit, aff });
  if (apply && f.alive) afflict(B, u, [f], apply);
  return dmg;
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
    f.hp = 0; f.alive = false; f.st = []; f.shield = 0; f.energy = 0;
    if (B.focus === f.uid) B.focus = null;
    if (from) from.energy = Math.min(100, from.energy + 12);
    say(B, 'dead', { u: f.uid });
  }
}
function heal(B, u, f, v) {
  if (!f.alive) return;
  const got = Math.min(f.max - f.hp, v * (has(f, 'poison') ? 0.5 : 1));
  if (got <= 0) return;
  f.hp += got;
  if (u) u.healed += got;
  say(B, 'heal', { u: f.uid, v: got });
}
function shield(B, u, f, v) { f.shield = Math.max(f.shield, v); say(B, 'shield', { u: f.uid }); }
function put(B, u, f, k, turns = STATUS[k].turns) {
  const cur = f.st.find((s) => s.k === k);
  if (cur) { cur.left = Math.max(cur.left, turns); cur.atk = u.atk; } else f.st.push({ k, left: turns, atk: u.atk });
  say(B, 'status', { u: f.uid, k });
}
/** Pose l'altération du type : sur les cibles, ou sur sa propre équipe si elle est bénéfique. */
function afflict(B, u, targets, chance = 1) {
  const k = TYPE_KIT[u.sp.types[0]].status, s = STATUS[k];
  if (s.good) { if (B.rng() < chance) for (const a of alive(B, u.side)) put(B, u, a, k); return; }
  // Les boss résistent à moitié : un combat de boss ne doit pas devenir un blocage permanent.
  for (const f of targets) if (f.alive && B.rng() < chance * (s.chance ?? 1) * (f.boss ? 0.5 : 1)) put(B, u, f, k);
}

/* ---------- Actions ---------- */
const ACT = {
  // L'attaque de base est celle que la famille d'arme transforme.
  basic(B, u) {
    const f = single(B, u), base = ROLES[u.role].basic, n = FAMILIES[u.fam]?.n, foes = () => alive(B, 1 - u.side);
    const mult = u.fam === 'espadon' || u.fam === 'livre' || (u.fam === 'arc' && !front(f)) ? 1 + n : 1;
    const d = strike(B, u, f, base * mult);
    if (u.fam === 'pavois') shield(B, u, u, u.max * n);
    if (u.fam === 'masse' && f.alive && B.rng() < n * (f.boss ? 0.5 : 1)) put(B, u, f, 'brise');
    if (u.fam === 'croissant') { const near = foes().find((x) => x !== f && front(x) === front(f)); if (near) strike(B, u, near, base * n); }
    if (u.fam === 'orbe') u.energy = Math.min(100, u.energy + n);
    if (u.fam === 'dagues' && B.rng() < n) strike(B, u, f.alive ? f : single(B, u), base * 0.8);
    if (u.fam === 'baton') heal(B, u, [...alive(B, u.side)].sort((a, b) => a.hp / a.max - b.hp / b.max)[0], d * n);
    if (u.fam === 'lanterne') { const a = alive(B, u.side).filter((x) => x !== u).sort((x, y) => x.energy - y.energy)[0]; if (a) a.energy = Math.min(100, a.energy + n); }
    if (u.fam === 'griffes' && f.alive && B.rng() < n * (f.boss ? 0.5 : 1)) put(B, u, f, 'poison');
    if (u.fam === 'crocs') heal(B, u, u, d * n);
  },
  active(B, u) {
    const p = u.skill, mates = alive(B, u.side);
    if (u.role === 'gardien') { for (const a of mates) shield(B, u, a, u.max * 0.13 * p); put(B, u, u, 'provoque'); strike(B, u, single(B, u), 0.6); }
    if (u.role === 'lame') { const f = single(B, u); strike(B, u, f, 0.95 * p); strike(B, u, f, 0.95 * p, { apply: 0.6 }); }
    if (u.role === 'arcaniste') { const l = row(alive(B, 1 - u.side), front(single(B, u))); for (const f of l) strike(B, u, f, 0.85 * p); afflict(B, u, l, 0.5); }
    if (u.role === 'traqueur') strike(B, u, single(B, u, 'back'), 1.35 * p, { crit: true, apply: 0.6 });
    if (u.role === 'soutien') { const m = [...mates].sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; heal(B, u, m, u.atk * 2.6 * p * (1 + (u.heal || 0))); }
  },
  ult(B, u) {
    const p = u.skill * ROLES[u.role].ult.power, foes = alive(B, 1 - u.side);
    if (u.role === 'gardien') { const l = row(foes, true); for (const f of l) strike(B, u, f, p); afflict(B, u, l); shield(B, u, u, u.max * 0.3); }
    if (u.role === 'lame') { const d = strike(B, u, single(B, u), p, { apply: 1 }); heal(B, u, u, d * 0.25); }
    if (u.role === 'arcaniste') { for (const f of foes) strike(B, u, f, p); afflict(B, u, foes, 0.8); }
    if (u.role === 'traqueur') for (let i = 0; i < 4; i++) { const f = alive(B, 1 - u.side).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; strike(B, u, f, p, { apply: i === 3 ? 1 : 0 }); }
    if (u.role === 'soutien') { for (const a of alive(B, u.side)) { a.st = a.st.filter((s) => STATUS[s.k].good); heal(B, u, a, u.atk * p * (1 + (u.heal || 0))); } afflict(B, u, foes, 0.7); }
  },
};
const canHeal = (B, u) => alive(B, u.side).some((a) => a.hp / a.max < 0.8);

function begin(B, u, kind) {
  B.cur = { u, kind, left: WINDUP[kind], hit: false };
  const name = kind === 'ult' ? TYPE_KIT[u.sp.types[0]].ult : kind === 'active' ? ROLES[u.role].active.name : '';
  if (kind === 'ult') { u.energy = 0; } else { u.energy = Math.min(100, u.energy + (u.side === ALLY ? 22 : 16)); }
  if (kind === 'active') u.cd = ROLES[u.role].active.cd;
  say(B, 'act', { u: u.uid, kind, name });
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
  if (B.cur) {
    const c = B.cur;
    c.left -= dt;
    if (c.left <= 0 && !c.hit) { c.hit = true; c.left += RECOVER; if (c.u.alive) ACT[c.kind](B, c.u); check(B); }
    else if (c.left <= 0) B.cur = null;
    if (B.t >= B.time) check(B);
    return;
  }
  while (B.queue.length) {
    const uid = B.queue.shift(), u = B.units.find((x) => x.uid === uid);
    if (u?.alive && u.energy >= 100) { begin(B, u, 'ult'); return; }
  }
  let ready = null;
  for (const u of B.units) {
    if (!u.alive) continue;
    u.gauge += u.spd * Math.max(0.3, 1 + sum(u, 'spd')) * dt * FILL;
    if (u.gauge >= 100 && (!ready || u.gauge > ready.gauge)) ready = u;
  }
  if (ready) {
    turn(B, ready);
    // Raid : le colosse frappe de plus en plus fort, le score reste une question d'endurance.
    if (B.endless && ready.side === FOE) ready.atk *= 1.1;
  }
  check(B);
}

/** Résout une bataille d'un coup (simulation, tests). */
export function resolve(B) { while (!B.over) { step(B, 0.05); B.out.length = 0; } return B; }
