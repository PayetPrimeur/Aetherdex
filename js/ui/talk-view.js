// Dialogues avec les personnages : une réplique à la fois, puis la quête ou sa récompense.
import { S } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { NPCS } from '../data/story-config.js';
import * as Story from '../systems/story.js';
import { haptic } from '../platform/platform.js';
import { action, closeDialog, esc, img, openDialog, rewardTxt } from './dom.js';
import { npcLook } from './world-art.js';
import { toast } from './toasts.js';

let t = null;
const sheet = () => {
  const c = NPCS[t.who], last = t.i >= t.lines.length - 1;
  return `<div class="talk"><div class="who">${img(npcLook(t.who), false)}<div><h1>${esc(c.name)}</h1><small>${esc(c.job)}</small></div></div>
    <p class="say" aria-live="polite">${esc(t.lines[t.i])}</p>
    ${last && t.quest ? `<div class="note"><b>${esc(t.quest.title)}</b><br>${esc(t.mode === 'rendre' ? 'Quête terminée' : t.quest.todo)}<br><small>${rewardTxt(t.quest.reward)}</small></div>` : ''}
    <button class="btn main full" id="talk-next" data-act="talkNext">${!last ? 'Continuer' : { offre: 'J\'y vais', rendre: 'Merci' }[t.mode] || 'Au revoir'}</button></div>`;
};
export function talk(who) {
  const q = Story.current(), mine = q?.npc === who, mode = mine ? Story.stateOf(q) : null;
  const p = mine && Story.progress(q);
  const lines = mode === 'offre' ? q.ask : mode === 'rendre' ? q.end : mode === 'cours' ? [`${q.todo}. Tu en es à ${p.n} sur ${p.goal}.`] : [NPCS[who].idle];
  t = { who, mode, lines, i: 0, quest: mode === 'offre' || mode === 'rendre' ? q : null };
  openDialog(sheet);
}
action('talkNext', () => {
  if (t.i < t.lines.length - 1) { t.i++; haptic(); openDialog(sheet); document.getElementById('talk-next')?.focus({ preventScroll: true }); return; }
  const { mode, who } = t;
  closeDialog();
  if (mode === 'offre') { if (Story.accept()) sfx.ok(); }
  if (mode === 'rendre') {
    const q = Story.finish();
    if (!q) return;
    sfx.reveal(2); haptic('medium'); toast(`${q.title} : ${rewardTxt(q.reward)}`, 'legendaire');
    if (Story.current()?.npc === who) talk(who);          // le même personnage enchaîne
  }
});
/** Un lieu de recherche : on lit ce qu'on y trouve. */
export function look(i) {
  const s = Story.find(i);
  if (!s) return;
  sfx.ok(); haptic();
  const q = Story.current(), p = Story.progress(q);
  openDialog(() => `<div class="talk"><p class="say">${esc(s.text)}</p><p class="small">${esc(q.title)}, ${p.n} sur ${p.goal}</p><button class="btn main full" data-act="close">Continuer</button></div>`);
}
