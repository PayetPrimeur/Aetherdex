// Quêtes, succès et événements en cours.
import { S } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { fmt, duration } from '../core/formulas.js';
import { activeEvents, secondsToMidnight } from '../data/events-config.js';
import * as Q from '../systems/quests.js';
import * as Story from '../systems/story.js';
import { CHAPTERS, NPCS, QUESTS } from '../data/story-config.js';
import { action, bust, esc, img, rewardTxt, tokens } from './dom.js';
import { namedBoss } from '../data/foes.js';
import { npcLook } from './world-art.js';
import { toast } from './toasts.js';

let root = null;
let tab = 'histoire';
/** Une affiche clouée au mur : ce qu'il faut faire, où on en est, ce qu'on gagne. Prête, elle se décroche d'un geste. */
const line = ({ label, n, goal, reward, done, ready, act, attrs = '' }) => `<li><button class="poster-q ${done ? 'done' : ready ? 'ready' : ''}" data-act="${act}" ${attrs} ${ready ? '' : 'disabled'} aria-label="${label}, ${fmt(Math.min(n, goal))} sur ${fmt(goal)}${done ? ', réclamée' : ready ? ', à réclamer' : ''}"><b>${label}</b><span class="toks">${tokens(reward)}</span><span class="fill"><i style="transform:scaleX(${Math.min(1, n / goal).toFixed(3)})"></i><em>${fmt(Math.min(n, goal))}/${fmt(goal)}</em></span></button></li>`;
const quest = (scope, q) => { const p = Q.progress(scope, q); return line({ ...q, n: p.n, done: p.done, ready: !p.done && p.n >= q.goal, act: 'claim', attrs: `data-s="${scope}" data-id="${q.id}"` }); };

/** Histoire : le world boss en ombre, et le chemin jusqu'à lui. */
function story() {
  const q = Story.current(), p = q && Story.progress(q), st = Story.stateOf(q), at = QUESTS.findIndex((k) => k === q), c = CHAPTERS[0], who = q && NPCS[q.npc];
  return `<div class="saga"><div class="foe-s ${S.story.bosses.includes(c.id) ? 'beaten' : ''}">${img(namedBoss(c.type, c.boss, c.art, true), false)}</div><h2>${esc(c.boss)}</h2>
    <div class="road" role="img" aria-label="Étape ${at < 0 ? QUESTS.length : at + 1} sur ${QUESTS.length}">${QUESTS.map((k) => `<i class="${S.story.done.includes(k.id) ? 'past' : k === q ? 'now' : ''}"></i>`).join('')}</div>
    ${q ? `<div class="step-s">${bust(npcLook(q.npc), false)}<div><b>${esc(q.title)}</b><small>${st === 'cours' ? `${esc(q.todo)} · ${p.n}/${p.goal}` : esc(who.name)}</small></div><div class="toks">${tokens(q.reward)}</div></div>` : '<b class="num">Chapitre terminé</b>'}</div>`;
}
const TABS = { histoire: 'Histoire', jour: 'Du jour', semaine: 'Semaine', succes: 'Succès' };
export function render(view) {
  root = view;
  const ready = Q.readyCount(), done = Q.dailyDone(), b = Q.DAILY_BONUS;
  const body = { histoire: story,
    jour: () => `<ul class="wall">${Q.DAILY.map((q) => quest('daily', q)).join('')}${line({ label: `${b.need} affiches du jour`, n: done, goal: b.need, reward: b.reward, done: S.quests.dailyBonus, ready: !S.quests.dailyBonus && done >= b.need, act: 'claimBonus' })}</ul>`,
    semaine: () => `<ul class="wall">${Q.WEEKLY.map((q) => quest('weekly', q)).join('')}</ul>`,
    succes: () => `<ul class="wall">${Q.ACHIEVEMENTS.map((a) => { const s = Q.achState(a); return line({ label: a.label, n: s.value, goal: s.goal || a.tiers.at(-1), reward: Q.achReward(s.tier), done: !s.goal, ready: s.ready, act: 'claimAch', attrs: `data-id="${a.id}"` }); }).join('')}</ul>` }[tab];
  const note = tab === 'jour' ? duration(secondsToMidnight()) : tab === 'semaine' ? activeEvents().map((e) => e.label).join(' · ') : '';
  view.innerHTML = `<div class="tableau plein"><div class="onglets quatre">${Object.entries(TABS).map(([k, t]) => `<button data-act="qTab" data-k="${k}" aria-pressed="${k === tab}">${t}</button>`).join('')}</div>
    <div class="feuillet"><div class="defile ${tab === 'histoire' ? 'recit' : ''}">${body()}</div>${note || ready ? `<div class="foot"><small>${note}</small>${ready ? `<button class="btn main" data-act="claimAll">Tout prendre (${ready})</button>` : ''}</div>` : ''}</div></div>`;
}
action('journal', () => { tab = 'histoire'; if (root) render(root); action.run('go', { to: 'quetes' }); });
action('dayQuests', () => { tab = 'jour'; if (root) render(root); action.run('go', { to: 'quetes' }); });
action('qTab', ({ k }) => { tab = k; render(root); });
export const leave = () => { root = null; };

const got = (r) => { if (r) { sfx.ok(); toast(`+${rewardTxt(r)}`, 'legendaire'); } };
action('claim', ({ s, id }) => got(Q.claim(s, id)));
action('claimBonus', () => got(Q.claimBonus()));
action('claimAch', ({ id }) => got(Q.claimAch(id)));
action('claimAll', () => { const n = Q.claimAll(); if (n) { sfx.ok(); toast(`${n} récompense${n > 1 ? 's' : ''} réclamée${n > 1 ? 's' : ''}`, 'legendaire'); } });
