// Dialogues avec les personnages : une réplique à la fois, dans une bulle au-dessus de celui qui parle. Les récompenses se lisent dans les Quêtes.
import { sfx } from '../core/audio.js';
import { S } from '../core/state.js';
import { NPCS } from '../data/story-config.js';
import * as Story from '../systems/story.js';
import { haptic } from '../platform/platform.js';
import { action, esc, rewardTxt } from './dom.js';
import { toast } from './toasts.js';

let t = null, typing = 0;
/** Conversation en cours : { who, x, y }, ou null. world-view place la bulle au-dessus de celui qui parle. */
export const speech = () => t;
/** Le texte s'écrit ; un toucher l'affiche en entier, le suivant continue. */
function show() {
  const el = document.getElementById('speech'), text = t.lines[t.i], last = t.i >= t.lines.length - 1; clearInterval(typing);
  el.hidden = false; document.body.classList.add('talking');
  el.innerHTML = `${t.name ? `<b class="who">${esc(t.name)}</b>` : ''}<p aria-live="polite"><span class="sr">${esc(text)}</span><span aria-hidden="true"></span></p>
    ${last && t.mode === 'offre' ? '<div class="row"><button class="btn line" data-act="talkLater">Plus tard</button><button class="btn main" id="talk-next" data-act="talkNext">J\'y vais</button></div>' : `<button class="go-on" id="talk-next" data-act="talkNext">${last ? '<span aria-hidden="true">✓</span><span class="sr">Fermer</span>' : '<span aria-hidden="true">▾</span><span class="sr">Continuer</span>'}</button>`}`;
  const out = el.querySelector('p > span:last-child'); let n = matchMedia('(prefers-reduced-motion: reduce)').matches ? text.length : 0;
  const step = () => { n = Math.min(text.length, n + 2); out.textContent = text.slice(0, n); if (n >= text.length) { clearInterval(typing); typing = 0; el.classList.add('full'); } };
  el.classList.remove('full'); out.textContent = text.slice(0, n); typing = setInterval(step, 26); t.skip = () => { n = text.length; step(); };
  el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
}
function hush() { clearInterval(typing); typing = 0; t = null; document.getElementById('speech').hidden = true; document.body.classList.remove('talking'); }
export function talk(who) {
  const q = Story.current(), mine = q?.npc === who, mode = mine ? Story.stateOf(q) : null;
  const p = mine && Story.progress(q);
  const lines = mode === 'offre' ? q.ask : mode === 'rendre' ? q.end : mode === 'cours' ? [`${q.todo}. ${p.n} sur ${p.goal}.`] : [NPCS[who].idle];
  t = { who, name: NPCS[who].name, ...Story.npcPos(who), mode: mode === 'cours' ? null : mode, lines, i: 0 };
  show();
}
action('talkLater', hush);
action('talkNext', (_, from) => {
  if (!t) return;
  if (typing) return t.skip();
  if (t.mode === 'offre' && t.i === t.lines.length - 1 && !from) return;      // une quête ne se lance que par son bouton
  haptic(); if (t.i < t.lines.length - 1) { t.i++; return show(); }
  const { mode, who } = t;
  hush();
  if (mode === 'offre') { if (Story.accept()) { sfx.ok(); toast(`Quête : ${Story.current().title}`); } }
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
  t = { name: `${q.title} ${p.n} / ${p.goal}`, x: S.world.x, y: S.world.y, lines: [s.text], i: 0 }; show();
}
