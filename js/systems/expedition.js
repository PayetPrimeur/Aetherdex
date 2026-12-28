// Expéditions : une suite de portes au choix. Les blessures restent d'un combat à l'autre. Sans limite d'essais, sans affichage.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import { seeded, pick, randInt } from '../core/rng.js';
import { winGold } from '../core/formulas.js';
import { ZONES } from '../data/world-config.js';
import { BLESSINGS, EXPED, EXTRAS, expedFirst, expedReward, expedRune } from '../data/zones-config.js';
import { armorRarity } from '../data/gear-config.js';
import { applyEffects } from '../data/hero-config.js';
import { autoTeam, grant, teamStats, track } from './progression.js';

export const run = () => S.exped.run;
export const best = (zone) => S.exped.best[zone] || 0;
const conf = () => EXTRAS[run().zone].expedition;
export const hpOf = (id) => run()?.hp[id] ?? 1;
export const isDown = (id) => !!run() && hpOf(id) <= 0;

export function start(zone, tier = 1) {
  if (run() || !EXTRAS[zone]?.expedition || tier < 1 || tier > best(zone) + 1 || !S.team.some(Boolean)) return false;
  S.exped.run = { zone, tier, step: 0, seed: randInt(1, 1e9), door: null, phase: 'portes', hp: {}, bless: [], home: [...S.team] };
  changed('exped'); emit('key');
  return true;
}
/** Fin, réussie ou non : l'équipe habituelle reprend sa place. */
export function stop() {
  const r = run();
  if (!r) return;
  const home = r.home.map((id) => (S.mons[id] ? id : null));
  S.exped.run = null;
  if (home.some(Boolean)) S.team = home; else autoTeam();
  changed('exped', 'team'); emit('key');
}

/* ---------- Portes ---------- */
const FIGHTS = ['combat', 'elite'];
export const isFight = (d) => d.kind !== 'repos' && d.kind !== 'tresor';
/** Portes de l'étape en cours, toujours les mêmes pour une expédition donnée. */
export function doors(r = run()) {
  if (r.step === EXPED.steps - 1) return [{ kind: 'boss', name: conf().boss.name }];
  const rng = seeded(r.seed + r.step * 7717);
  if (r.step === 0) return [{ kind: 'combat' }, { kind: 'combat' }];
  const list = [{ kind: 'combat' }, { kind: r.step === 1 ? 'combat' : pick(FIGHTS, rng) }];
  if (!EXPED.noRest.includes(r.step)) list.push({ kind: r.step === 3 || r.step === 6 ? 'repos' : pick(['repos', 'tresor', 'tresor'], rng) });
  return list;
}
/** Ouvre une porte. Un combat attend d'être lancé ; un repos ou un trésor se résout aussitôt et renvoie ce qu'il donne. */
export function choose(i) {
  const r = run(), d = r?.phase === 'portes' && doors()[i];
  if (!d) return null;
  if (isFight(d)) { r.door = i; changed('exped'); return d; }
  let gain = null;
  if (d.kind === 'repos') for (const id of Object.keys(r.hp)) r.hp[id] = r.hp[id] > 0 ? Math.min(1, r.hp[id] + EXPED.rest) : EXPED.raise;
  else { gain = { gold: Math.round(winGold(level()) * 2), dust: 10 + r.tier * 6 }; grant(gain); }
  next();
  return { ...d, gain };
}
function next() { const r = run(); r.step++; r.door = null; r.phase = 'portes'; changed('exped'); emit('key'); }

/* ---------- Combat ---------- */
const level = () => conf().level + run().step * EXPED.climb + (run().tier - 1) * EXPED.tier;
export const token = (i = run().door) => `${run().seed}-${run().step}-${i}`;
/** Adversaires derrière une porte (lu par combat.js). */
export function foeSpec(i = run().door) {
  const d = doors()[i], b = conf().boss, up = d.kind === 'elite' ? EXPED.elite : d.kind === 'boss' ? EXPED.boss : 0;
  const base = { level: level() + up, seed: run().seed + run().step * 101 + i * 13, title: `${conf().name}, étape ${run().step + 1}`, region: 1 + (i + run().step) % 4 };
  return d.kind === 'boss' ? { ...base, boss: true, name: b.name, type: b.type, trait: b.trait, adds: 3, title: b.name } : base;
}
/** Mon équipe pour ce combat : personnages debout, blessures et bénédictions comprises. */
export function allies() {
  const list = run().bless.map((k) => BLESSINGS[k]), spark = list.reduce((n, b) => n + (b.energy || 0), 0);
  return teamStats().members.filter((u) => !isDown(u.id)).map((u) => ({ ...applyEffects(u, list), start: hpOf(u.id), spark }));
}
/** Après un combat. Renvoie { reward, rune, gear, done } ; done vaut « fin » si le boss est tombé, « perdu » si l'équipe est tombée. */
export function afterFight(units, win) {
  const r = run(), boss = doors()[r.door]?.kind === 'boss', elite = doors()[r.door]?.kind === 'elite';
  for (const u of units) r.hp[u.id] = u.alive ? Math.min(1, u.hp / u.max + (win ? EXPED.breath : 0)) : 0;
  if (!win) { stop(); return { done: 'perdu' }; }
  const gold = Math.round(winGold(level()) * (elite ? 1.6 : 1));
  if (!boss) { r.phase = 'dons'; changed('exped'); return { reward: elite ? { gold, frags: 2, dust: 10 } : { gold } }; }
  const first = r.tier > best(r.zone), { zone, tier } = r;
  if (first) S.exped.best[zone] = tier;
  stop(); track('exped');
  return { reward: { gold: gold * 3, ...expedReward(tier), ...(first ? expedFirst(tier) : {}) }, rune: expedRune(tier), gear: armorRarity(Math.min(10, 1 + tier / 2)), done: 'fin' };
}
/** Trois bénédictions au choix après une victoire. */
export function offers(r = run()) {
  const rng = seeded(r.seed * 3 + r.step), left = Object.keys(BLESSINGS), out = [];
  while (out.length < 3) { const k = pick(left, rng); left.splice(left.indexOf(k), 1); out.push(k); }
  return out;
}
export function bless(k) {
  const r = run();
  if (r?.phase !== 'dons' || !offers().includes(k)) return false;
  r.bless.push(k); next();
  return true;
}
export const zoneName = () => ZONES.find((z) => z.id === run().zone).name;
