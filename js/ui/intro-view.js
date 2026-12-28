// L'arrivée dans le monde : récit, nom du héros, première classe. Le changement de classe est dans hero-view.js.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import { sfx } from '../core/audio.js';
import { firstClass, obtain } from '../systems/progression.js';
import { CLASSES } from '../data/classes.js';
import { HEROES, START_CLASS, PROLOGUE, NAME_MAX, bonusText, cleanName } from '../data/hero-config.js';
import { haptic } from '../platform/platform.js';
import { $, action, esc, img } from './dom.js';
import { heroLook } from './world-art.js';
import { sceneOf } from './sprites.js';

let step = 0, name = '', edit = false, done = null;
/** Image et cadrage de chaque moment du récit. */
const PICS = [[4, ''], [5, 'haut'], [5, 'lueur'], [1, 'titan'], [5, 'lanterne'], [5, '']];
/** Bêta : Liorelle est offerte au départ, pour juger son modèle 3D et son illustration. */
const TEST_GIFT = 553;
const NAME = PROLOGUE.length, GIFT = NAME + 1;

/** first : récit complet. Sinon, on change seulement le nom. */
export function openIntro({ first = true, onDone = null } = {}) {
  edit = !first; done = onDone; step = first ? 0 : NAME; name = S.hero.name;
  draw();
  const d = $('#intro'); if (!d.open) d.showModal();
  focus();
}
function focus() { const f = $(step === NAME ? '#hero-name' : '#intro .btn.main'); f?.focus({ preventScroll: true }); }

function story() {
  const p = PROLOGUE[step];
  return `<div class="tale" data-act="introNext"><h1>${p.title}</h1><p>${p.text}</p></div>
    <div class="intro-foot"><button class="btn line" data-act="introSkip">Passer</button><button class="btn main grow" data-act="introNext">Continuer</button></div>`;
}
function naming() {
  return `<form class="tale" id="name-form"><h1>${edit ? 'Ton nom' : 'Comment t\'appelles-tu ?'}</h1><p>Les autres Appelés te connaîtront sous ce nom.</p>
      <input type="text" id="hero-name" aria-label="Ton nom" maxlength="${NAME_MAX}" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="next" value="${esc(name)}"><p class="small" id="name-err" role="alert"></p></form>
    <div class="intro-foot">${edit ? '<button class="btn line" data-act="introCancel">Annuler</button>' : ''}<button class="btn main grow" data-act="introName">${edit ? 'Enregistrer' : 'Continuer'}</button></div>`;
}
function gift() {
  const h = HEROES[START_CLASS];
  return `<div class="tale gift">${sceneOf(5) ? '' : img(heroLook(START_CLASS), false)}<h1>${esc(name)}, ${h.job.toLowerCase()}</h1><p>${h.memory}</p>
      <div class="note"><b>${CLASSES[START_CLASS].label}</b><br>${bonusText(START_CLASS)}</div>
      <p class="small">Tu ne combats pas : ta classe renforce ton équipe. Elle progresse à chaque victoire. Tu en trouveras d'autres en chemin, et tu en changeras quand tu voudras.</p></div>
    <div class="intro-foot"><button class="btn line" data-act="introBack">Retour</button><button class="btn main grow" data-act="introEnd">Entrer dans le monde</button></div>`;
}
function draw() {
  const d = $('#intro');
  d.style.setProperty('--l', step < NAME ? PROLOGUE[step].light : 1);
  let body = d.querySelector('.intro');
  if (!body) { d.innerHTML = '<div class="sky"><div class="pics"></div><div class="glow"></div></div><div class="intro"></div>'; body = d.querySelector('.intro'); }
  const pic = PICS[Math.min(step, PICS.length - 1)], src = sceneOf(pic[0]), box = d.querySelector('.pics'), last = box.lastElementChild;   // les images se fondent l'une dans l'autre
  if (src && last?.dataset.k !== pic.join()) { box.insertAdjacentHTML('beforeend', `<img class="scene-pic s${pic[0]} ${pic[1]}" data-k="${pic.join()}" src="${src}" alt="">`); const now = box.lastElementChild; setTimeout(() => { while (now.previousElementSibling) now.previousElementSibling.remove(); }, 1300); }
  d.classList.toggle('painted', !!src);
  body.innerHTML = step < NAME ? story() : step === NAME ? naming() : gift();
  body.className = `intro step-${step}`;
}
function go(n) { step = n; draw(); focus(); haptic(); }
function submitName() {
  const typed = $('#hero-name').value, ok = cleanName(typed);
  if (!ok) { $('#name-err').textContent = 'Au moins deux lettres ou chiffres.'; $('#hero-name').focus(); return; }
  name = ok;
  if (!edit) return go(GIFT);
  S.hero.name = name; changed('hero'); emit('key'); $('#intro').close();
}

action('introNext', () => go(step + 1));
action('introSkip', () => go(NAME));
action('introBack', () => go(NAME));
action('introName', submitName);
action('introCancel', () => $('#intro').close());
action('introEnd', () => {
  firstClass(name);
  if (!S.mons[TEST_GIFT]) obtain(TEST_GIFT);
  emit('key');
  sfx.reveal(3); haptic('heavy');
  $('#intro').close();
  done?.();
});
export function init() {
  const d = $('#intro');
  d.addEventListener('cancel', (e) => { if (!edit) e.preventDefault(); });
  // Certains navigateurs ferment quand même au second Échap : tant que la classe manque, on rouvre.
  d.addEventListener('close', () => { if (!S.hero.cls) return d.showModal(); d.innerHTML = ''; });
  d.addEventListener('input', () => { const e = $('#name-err'); if (e) e.textContent = ''; });
  d.addEventListener('submit', (e) => { e.preventDefault(); submitName(); });
}
