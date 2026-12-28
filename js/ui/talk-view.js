// Dialogues avec les personnages : une réplique à la fois, puis la quête ou sa récompense.
import { sfx } from '../core/audio.js';
import { NPCS } from '../data/story-config.js';
import * as Story from '../systems/story.js';
import { haptic } from '../platform/platform.js';
import { action, closeDialog, esc, img, openDialog, rewardTxt, tokens } from './dom.js';
import { npcLook } from './world-art.js';
import { toast } from './toasts.js';

let t = null;
/** Le personnage en grand, sa voix en bas de l'écran. On touche n'importe où pour continuer. */
const sheet = () => {
  const c = NPCS[t.who], last = t.i >= t.lines.length - 1;
  return `<div class="scene vn" data-act="talkNext">${img(npcLook(t.who), false)}
    ${last && t.quest ? `<div class="deal"><b>${esc(t.mode === 'rendre' ? t.quest.title : t.quest.todo)}</b><div class="toks">${tokens(t.quest.reward)}</div></div>` : '<span></span>'}
    <div class="voice"><b class="name">${esc(c.name)}<small>${esc(c.job)}</small></b><p class="say" aria-live="polite">${esc(t.lines[t.i])}</p>
      <button class="${last ? 'btn main' : 'go-on'}" id="talk-next" data-act="talkNext">${!last ? '<span aria-hidden="true">▾</span><span class="sr">Continuer</span>' : { offre: 'J\'y vais', rendre: 'Merci' }[t.mode] || 'Au revoir'}</button></div></div>`;
};
export function talk(who) {
  const q = Story.current(), mine = q?.npc === who, mode = mine ? Story.stateOf(q) : null;
  const p = mine && Story.progress(q);
  const lines = mode === 'offre' ? q.ask : mode === 'rendre' ? q.end : mode === 'cours' ? [`${q.todo}. ${p.n} sur ${p.goal}.`] : [NPCS[who].idle];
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
  openDialog(() => `<div class="scene vn alone" data-act="close"><span></span><span></span><div class="voice"><b class="name">${esc(q.title)}<small>${p.n} / ${p.goal}</small></b><p class="say">${esc(s.text)}</p><button class="btn main" data-act="close">Continuer</button></div></div>`);
}
