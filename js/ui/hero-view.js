// Les classes du héros : changement libre, et annonce quand une classe s'éveille.
import { S } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { CLASSES } from '../data/classes.js';
import { HEROES, bonusText, unlocked } from '../data/hero-config.js';
import { ZONES } from '../data/world-config.js';
import { setClass, freshClass } from '../systems/progression.js';
import { haptic } from '../platform/platform.js';
import { action, closeDialog, img, openDialog, refreshDialog } from './dom.js';
import { heroLook } from './world-art.js';

const sheet = () => `<h1>Ta classe</h1><p class="small">Change quand tu veux, même juste avant un combat.</p>
  <div class="heroes" role="radiogroup" aria-label="Classe">${Object.entries(HEROES).map(([k, h]) => {
    const open = unlocked(k, S.campaign.best), zone = ZONES.find((z) => z.from === h.from);
    return `<button class="hero" id="hero-${k}" role="radio" aria-checked="${S.hero.cls === k}" data-act="heroClass" data-k="${k}" ${open ? '' : 'disabled'}>${img(heroLook(k), false)}<span><b>${h.job}</b><em>${CLASSES[k].label}</em><small>${bonusText(k)}</small>${open ? '' : `<small class="wake">S'éveille au palier ${h.from}, ${zone?.name || 'plus loin'}</small>`}</span></button>`;
  }).join('')}</div>`;
export const openClasses = () => openDialog(sheet);
/** Bouton « classe actuelle », réutilisé par la Lanterne et la préparation. */
export const classChip = () => `<button class="class-chip" data-act="classes"><b>${HEROES[S.hero.cls]?.job || 'Classe'}</b><span>${S.hero.cls ? bonusText(S.hero.cls) : ''}</span></button>`;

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
