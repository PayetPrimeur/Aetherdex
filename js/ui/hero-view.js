// Les classes du héros : changement libre, et annonce quand une classe s'éveille.
import { S } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { CLASSES } from '../data/classes.js';
import { HEROES, TALENT_AT, bonusText, effectText, released, unlocked } from '../data/hero-config.js';
import { freshClass, heroLevel, setClass, setTalent, talentsLeft } from '../systems/progression.js';
import { haptic } from '../platform/platform.js';
import { action, bar, bust, closeDialog, esc, img, openDialog, refreshDialog } from './dom.js';
import { backdrop, drawing } from './stage-art.js';
import { heroLook } from './world-art.js';

const card = (k) => {
  const open = unlocked(k, S.story.done), l = heroLevel(k);
  return `<button class="medal ${open ? '' : 'shut'}" id="hero-${k}" role="radio" aria-checked="${S.hero.cls === k}" aria-label="${HEROES[k].job}" data-act="heroClass" data-k="${k}" ${open ? '' : 'disabled'}><span>${open ? bust(heroLook(k), false) : drawing('verrou')}</span><b>${HEROES[k].job}</b><small class="num">${open ? l.lvl : '?'}</small></button>`;
};
function talents() {
  const k = S.hero.cls, h = HEROES[k], { lvl } = heroLevel(k);
  return `<div class="talents">${h.talents.map((pair, i) => { const open = lvl >= TALENT_AT[i];
    return `<div class="tier ${open ? '' : 'shut'}" role="radiogroup" aria-label="Talent du niveau ${TALENT_AT[i]}">${pair.map((t, j) => `<button class="tal" id="tal-${i}${j}" role="radio" aria-checked="${open && S.hero.tal[k]?.[i] === j}" data-act="talent" data-i="${i}" data-j="${j}" ${open ? '' : 'disabled'}><b>${t.name}</b><small>${effectText(t)}</small></button>`).join(`<span class="at num">${TALENT_AT[i]}</span>`)}</div>`; }).join('')}</div>`;
}
/** Le héros au centre dans sa tenue ; ses classes en médaillons, ses talents en branches. */
const sheet = () => { const k = S.hero.cls, h = HEROES[k], l = heroLevel(k);
  return `<div class="scene klass"><div class="plate"><h1>${esc(S.hero.name)}</h1><em>${h.job}</em><button class="pen" data-act="heroEdit" aria-label="Changer de nom">${drawing('plume')}</button></div>
    <div class="idol">${img(heroLook(k), false)}</div>
    <div class="grow-l"><b class="num">${l.lvl}</b>${bar(l.ratio)}</div><p class="boon-l">${bonusText(k, l.lvl)}</p>
    ${h.talents ? talents() : ''}<div class="medals" role="radiogroup" aria-label="Classe">${released().map(card).join('')}</div></div>`; };
export const openClasses = () => openDialog(sheet, backdrop('lanterne'));
/** Bouton « classe actuelle », réutilisé par la Lanterne et la préparation. */
export const classChip = () => { const k = S.hero.cls; return k ? `<button class="class-chip" data-act="classes"><b>${HEROES[k].job} <span class="num">${heroLevel(k).lvl}</span></b><span>${talentsLeft(k) ? 'Un talent à choisir' : bonusText(k, heroLevel(k).lvl)}</span></button>` : ''; };

/** Progression de la classe, sur l'écran de victoire. */
export const heroLine = () => { const l = heroLevel(); return `<div class="hero-line"><small>${HEROES[S.hero.cls]?.job || ''} niveau ${l.lvl}${l.max ? ', maximum' : ''}</small>${bar(l.ratio)}</div>`; };

/** À appeler quand le monde est à l'écran : annonce une classe éveillée depuis la dernière fois. */
export function announce() {
  if (!S.hero.cls || document.querySelector('dialog[open]')) return;
  const k = freshClass();
  if (!k) return;
  sfx.reveal(3); haptic('heavy');
  openDialog(() => `<div class="scene award"><span class="rays"></span><div class="plate"><h1>${HEROES[k].job}</h1><em>${CLASSES[k].label}</em></div><div class="idol">${img(heroLook(k), false)}</div><p class="say">${HEROES[k].memory}</p><p class="boon-l">${bonusText(k)}</p>
    <div class="row"><button class="btn line grow" data-act="close">Plus tard</button><button class="btn main grow" data-act="heroBecome" data-k="${k}">Porter</button></div></div>`, backdrop('lanterne'));
}
action('classes', openClasses);
action('heroClass', ({ k }) => { if (setClass(k)) { haptic(); refreshDialog(); } });
action('heroBecome', ({ k }) => { setClass(k); closeDialog(); });
action('talent', ({ i, j }) => { if (setTalent(S.hero.cls, Number(i), Number(j))) { haptic(); refreshDialog(); } });
