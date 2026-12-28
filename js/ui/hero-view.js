// Les classes du héros : changement libre, et annonce quand une classe s'éveille.
import { S } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { CLASSES } from '../data/classes.js';
import { HEROES, TALENT_AT, bonusText, classCap, effectText, released, unlocked } from '../data/hero-config.js';
import { NPCS, QUESTS } from '../data/story-config.js';
import { freshClass, heroLevel, setClass, setTalent, talentsLeft } from '../systems/progression.js';
import { haptic } from '../platform/platform.js';
import { action, bar, closeDialog, esc, img, openDialog, refreshDialog } from './dom.js';
import { heroLook } from './world-art.js';

const card = (k) => {
  const h = HEROES[k], open = unlocked(k, S.story.done), l = heroLevel(k), q = QUESTS.find((x) => x.id === h.quest);
  return `<button class="hero" id="hero-${k}" role="radio" aria-checked="${S.hero.cls === k}" data-act="heroClass" data-k="${k}" ${open ? '' : 'disabled'}>${img(heroLook(k), false)}<span><b>${h.job}</b><em>${open ? `Niveau <span class="num">${l.lvl}</span>` : CLASSES[k].label}</em><small>${bonusText(k, l.lvl)}</small>${open ? bar(l.ratio) : `<small class="wake">S'éveille avec ${esc(NPCS[q.npc].name)}, à mi-chemin du chapitre</small>`}</span></button>`;
};
function talents() {
  const k = S.hero.cls, h = HEROES[k], { lvl } = heroLevel(k);
  return `<h2>Talents de ${h.job.toLowerCase()}</h2>${h.talents.map((pair, i) => {
    const open = lvl >= TALENT_AT[i];
    return `<div class="tier" role="radiogroup" aria-label="Talent du niveau ${TALENT_AT[i]}"><small>${open ? `Niveau ${TALENT_AT[i]} : choisis-en un` : `Au niveau ${TALENT_AT[i]}`}</small>${pair.map((t, j) => `<button class="tal" id="tal-${i}${j}" role="radio" aria-checked="${open && S.hero.tal[k]?.[i] === j}" data-act="talent" data-i="${i}" data-j="${j}" ${open ? '' : 'disabled'}><b>${t.name}</b><small>${effectText(t)}</small></button>`).join('')}</div>`;
  }).join('')}`;
}
const sheet = () => `<h1>Ta classe</h1><p class="small">La classe portée progresse à chaque victoire. Change de classe ou de talent quand tu veux.</p>
  <div class="heroes" role="radiogroup" aria-label="Classe">${released().map(card).join('')}</div>
  ${HEROES[S.hero.cls]?.talents ? talents() : ''}
  <p class="small">Niveau maximum : ${classCap(S.story.bosses)}. Chaque gardien vaincu le relève de 5.</p>`;
export const openClasses = () => openDialog(sheet);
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
  openDialog(() => `<div class="gift">${img(heroLook(k), false)}<h1>${HEROES[k].job}</h1><p>${HEROES[k].memory}</p></div><div class="note"><b>${CLASSES[k].label}</b><br>${bonusText(k)}</div>
    <div class="row"><button class="btn line grow" data-act="close">Plus tard</button><button class="btn main grow" data-act="heroBecome" data-k="${k}">Devenir ${HEROES[k].job.toLowerCase()}</button></div>`);
}
action('classes', openClasses);
action('heroClass', ({ k }) => { if (setClass(k)) { haptic(); refreshDialog(); } });
action('heroBecome', ({ k }) => { setClass(k); closeDialog(); });
action('talent', ({ i, j }) => { if (setTalent(S.hero.cls, Number(i), Number(j))) { haptic(); refreshDialog(); } });
