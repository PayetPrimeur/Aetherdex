// Quêtes quotidiennes, hebdomadaires et succès. Tout avance via l'événement « track ».
import { S, changed } from '../core/state.js';
import { on, emit } from '../core/events.js';
import { dayKey, weekKey } from '../data/events-config.js';
import { grant, ownedList } from './progression.js';

export const DAILY = [
  { id: 'chest',   type: 'chest',   goal: 2,   label: 'Ouvrir 2 coffres de veille',       reward: { crystals: 30 } },
  { id: 'battle',  type: 'battle',  goal: 5,   label: 'Gagner 5 combats',                 reward: { crystals: 30 } },
  { id: 'pick',    type: 'pick',    goal: 12,  label: 'Ramasser 12 ressources dans le monde', reward: { crystals: 30 } },
  { id: 'skill',   type: 'skill',   goal: 5,   label: 'Lancer 5 ultimes à la main',       reward: { crystals: 20 } },
  { id: 'levelUp', type: 'levelUp', goal: 5,   label: 'Entraîner tes personnages 5 fois',   reward: { frags: 8 } },
  { id: 'pull',    type: 'pull',    goal: 1,   label: 'Faire une invocation',             reward: { dust: 60 } },
  { id: 'dungeon', type: 'dungeon', goal: 2,   label: 'Terminer 2 donjons',               reward: { crystals: 30 } },
];
export const DAILY_BONUS = { need: 4, reward: { cles: 1 } };

export const WEEKLY = [
  { id: 'battle',  type: 'battle',  goal: 40,   label: 'Gagner 40 combats',           reward: { cles: 3 } },
  { id: 'dungeon', type: 'dungeon', goal: 14,   label: 'Terminer 14 donjons',         reward: { cles: 3 } },
  { id: 'runeUp',  type: 'runeUp',  goal: 8,    label: 'Améliorer des runes 8 fois', reward: { dust: 400 } },
  { id: 'gearUp',  type: 'gearUp',  goal: 40,   label: 'Renforcer des pièces 40 fois', reward: { armes: 3 } },
  { id: 'forge',   type: 'forge',   goal: 10,   label: 'Frapper 10 poinçons à la forge', reward: { armes: 2 } },
  { id: 'pull',    type: 'pull',    goal: 20,   label: 'Faire 20 invocations',        reward: { frags: 60 } },
  { id: 'raid',    type: 'raid',    goal: 6,    label: 'Affronter 6 fois le raid',    reward: { aube: 1 } },
];

// Succès à paliers. value() lit une valeur à vie.
export const ACHIEVEMENTS = [
  { id: 'stage',   label: 'Palier atteint',            tiers: [10, 25, 50, 75, 100, 150, 200], value: () => S.campaign.best },
  { id: 'dex',     label: 'Personnages rencontrés',    tiers: [10, 20, 30, 40, 48, 55, 60], value: () => ownedList().length },
  { id: 'kills',   label: 'Combats gagnés',            tiers: [10, 50, 200, 600, 2000], value: () => S.stats.battle || 0 },
  { id: 'pulls',   label: 'Invocations',               tiers: [10, 50, 150, 400, 1000], value: () => S.stats.pull || 0 },
  { id: 'shiny',   label: 'Personnages dorés',     tiers: [1, 3, 10, 25, 50], value: () => ownedList().filter((m) => m.shiny).length },
  { id: 'runes',   label: 'Runes au niveau 10',        tiers: [1, 5, 15, 30], value: () => Object.values(S.runes).filter((r) => r.lvl >= 10).length },
  { id: 'gear',    label: 'Pièces au niveau 30',       tiers: [1, 8, 20, 40], value: () => Object.values(S.gear).filter((i) => i.lvl >= 30).length },
  { id: 'secrets', label: 'Puzzles et énigmes résolus', tiers: [3, 8, 16, 26, 36], value: () => Object.values(S.world.sites).filter((n) => n === 2).length },
  { id: 'glows',   label: 'Lucioles ramenées',         tiers: [5, 15, 30, 48], value: () => S.world.glows.length },
  { id: 'aube',    label: 'Personnages au rang Aube',     tiers: [1, 3, 5, 10], value: () => ownedList().filter((m) => m.rank >= 5).length },
  { id: 'tower',   label: 'Meilleur palier de tour',   tiers: [10, 25, 50, 75, 100], value: () => S.tower.best },
];
export const achReward = (tierIndex) => ({ crystals: 30 + tierIndex * 15 });

/** Nouveau jour / nouvelle semaine : remet les compteurs à zéro. */
export function rollQuests(now = Date.now()) {
  const q = S.quests, d = dayKey(now), w = weekKey(now);
  if (q.day !== d) { q.day = d; q.daily = {}; q.dailyBonus = false; changed('quests'); }
  if (q.week !== w) { q.week = w; q.weekly = {}; changed('quests'); }
}

export function initQuests() {
  rollQuests();
  on('track', ({ type, n }) => {
    for (const [list, bag] of [[DAILY, S.quests.daily], [WEEKLY, S.quests.weekly]]) {
      for (const q of list) {
        if (q.type !== type) continue;
        const p = (bag[q.id] ||= { n: 0, done: false });
        const before = p.n;
        if (before >= q.goal) continue;
        p.n = Math.min(q.goal, before + n);
        if (p.n >= q.goal) emit('toast', { text: `Quête prête : ${q.label}`, rarity: 'rare' });
        emit('quests');
      }
    }
  });
}

export const progress = (scope, q) => S.quests[scope][q.id] || { n: 0, done: false };
export function claim(scope, id) {
  const q = (scope === 'daily' ? DAILY : WEEKLY).find((x) => x.id === id), p = progress(scope, q);
  if (p.done || p.n < q.goal) return null;
  p.done = true;
  grant(q.reward);
  changed('quests'); emit('key');
  return q.reward;
}
export const dailyDone = () => DAILY.filter((q) => progress('daily', q).done).length;
export function claimBonus() {
  if (S.quests.dailyBonus || dailyDone() < DAILY_BONUS.need) return null;
  S.quests.dailyBonus = true;
  grant(DAILY_BONUS.reward);
  changed('quests'); emit('key');
  return DAILY_BONUS.reward;
}
export function achState(a) {
  const got = S.ach[a.id] || 0, v = a.value();
  return { tier: got, value: v, goal: a.tiers[got] ?? null, ready: got < a.tiers.length && v >= a.tiers[got] };
}
export function claimAch(id) {
  const a = ACHIEVEMENTS.find((x) => x.id === id), st = achState(a);
  if (!st.ready) return null;
  S.ach[id] = st.tier + 1;
  const reward = achReward(st.tier);
  grant(reward);
  changed('quests'); emit('key');
  return reward;
}
export function claimAll() {
  let n = 0;
  for (const q of DAILY) if (claim('daily', q.id)) n++;
  for (const q of WEEKLY) if (claim('weekly', q.id)) n++;
  if (claimBonus()) n++;
  for (const a of ACHIEVEMENTS) while (claimAch(a.id)) n++;
  return n;
}
export function readyCount() {
  let n = 0;
  for (const [s, l] of [['daily', DAILY], ['weekly', WEEKLY]]) for (const q of l) { const p = progress(s, q); if (!p.done && p.n >= q.goal) n++; }
  if (!S.quests.dailyBonus && dailyDone() >= DAILY_BONUS.need) n++;
  for (const a of ACHIEVEMENTS) if (achState(a).ready) n++;
  return n;
}

/** Quêtes du jour prêtes à être prises, prime comprise. */
export const readyToday = () => DAILY.filter((q) => { const p = progress('daily', q); return !p.done && p.n >= q.goal; }).length + (!S.quests.dailyBonus && dailyDone() >= DAILY_BONUS.need ? 1 : 0);
