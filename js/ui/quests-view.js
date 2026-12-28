// Quêtes, succès et événements en cours.
import { S } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { fmt, duration } from '../core/formulas.js';
import { activeEvents, secondsToMidnight } from '../data/events-config.js';
import * as Q from '../systems/quests.js';
import * as Story from '../systems/story.js';
import { CHAPTERS, GUARDIANS_TOTAL, NPCS, QUESTS } from '../data/story-config.js';
import { action, bar, esc, rewardTxt } from './dom.js';
import { toast } from './toasts.js';

let root = null;
const line = ({ label, n, goal, reward, done, ready, act, attrs = '' }) => `<li class="quest ${done ? 'done' : ''}"><div><b>${label}</b><br><small>${done ? 'Réclamée' : `${fmt(Math.min(n, goal))} sur ${fmt(goal)}, ${rewardTxt(reward)}`}</small></div>${bar(n / goal)}
  <button class="btn ${ready ? 'main' : ''}" data-act="${act}" ${attrs} ${ready ? '' : 'disabled'}>${done ? 'Fait' : 'Réclamer'}</button></li>`;
const quest = (scope, q) => { const p = Q.progress(scope, q); return line({ ...q, n: p.n, done: p.done, ready: !p.done && p.n >= q.goal, act: 'claim', attrs: `data-s="${scope}" data-id="${q.id}"` }); };

/** Histoire : le chapitre et ce qu'il reste à faire. */
function story() {
  const q = Story.current(), done = QUESTS.length - QUESTS.filter((k) => !S.story.done.includes(k.id)).length, p = q && Story.progress(q), st = Story.stateOf(q);
  const step = !q ? 'Le Mangeur d\'aubes est tombé. La suite se prépare sur une autre terre.' : st === 'offre' ? `Va parler à ${esc(NPCS[q.npc].name)}` : st === 'rendre' ? `Reviens voir ${esc(NPCS[q.npc].name)}` : `${esc(q.todo)} (${p.n} sur ${p.goal})`;
  return `<section class="note"><h2>Chapitre 1 : ${CHAPTERS[0].name}</h2><p><b>${q ? esc(q.title) : 'Chapitre terminé'}</b><br>${step}</p>${bar(done / QUESTS.length)}<small>${done} étape${done > 1 ? 's' : ''} sur ${QUESTS.length}. ${S.story.bosses.length} gardien${S.story.bosses.length > 1 ? 's' : ''} vaincu${S.story.bosses.length > 1 ? 's' : ''} sur ${GUARDIANS_TOTAL}.</small></section>`;
}
export function render(view) {
  root = view;
  const ready = Q.readyCount(), done = Q.dailyDone(), b = Q.DAILY_BONUS;
  view.innerHTML = `<div class="stack">
    <div class="row between"><h1>Quêtes</h1><button class="btn main" data-act="claimAll" ${ready ? '' : 'disabled'}>Tout réclamer${ready ? ` (${ready})` : ''}</button></div>
    ${story()}
    ${activeEvents().map((e) => `<div class="event"><b>${e.label}</b><br><small>${e.desc}, encore ${e.daysLeft} jour${e.daysLeft > 1 ? 's' : ''}</small></div>`).join('')}
    <div class="arena-cols">
    <section><div class="row between"><h2>Aujourd'hui</h2><small>Nouvelles quêtes dans ${duration(secondsToMidnight())}</small></div><ul>${Q.DAILY.map((q) => quest('daily', q)).join('')}
      ${line({ label: `Réclamer ${b.need} quêtes du jour`, n: done, goal: b.need, reward: b.reward, done: S.quests.dailyBonus, ready: !S.quests.dailyBonus && done >= b.need, act: 'claimBonus' })}</ul></section>
    <section><h2>Cette semaine</h2><ul>${Q.WEEKLY.map((q) => quest('weekly', q)).join('')}</ul></section></div>
    <section><h2>Succès</h2><ul>${Q.ACHIEVEMENTS.map((a) => { const s = Q.achState(a); return line({ label: a.label, n: s.value, goal: s.goal || a.tiers.at(-1), reward: Q.achReward(s.tier), done: !s.goal, ready: s.ready, act: 'claimAch', attrs: `data-id="${a.id}"` }); }).join('')}</ul></section></div>`;
}
export const leave = () => { root = null; };

const got = (r) => { if (r) { sfx.ok(); toast(`+${rewardTxt(r)}`, 'legendaire'); } };
action('claim', ({ s, id }) => got(Q.claim(s, id)));
action('claimBonus', () => got(Q.claimBonus()));
action('claimAch', ({ id }) => got(Q.claimAch(id)));
action('claimAll', () => { const n = Q.claimAll(); if (n) { sfx.ok(); toast(`${n} récompense${n > 1 ? 's' : ''} réclamée${n > 1 ? 's' : ''}`, 'legendaire'); } });
