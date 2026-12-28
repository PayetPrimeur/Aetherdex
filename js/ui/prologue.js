// Le prologue : la nuit où les cinq plus grands sont tombés. On joue des héros surpuissants, on apprend à combattre, puis tout s'éteint.
// Rien n'est gagné ni perdu : aucun butin, aucune statistique. Le moteur est mis en pause (K.C.hold) dès que quelqu'un parle.
import { S } from '../core/state.js';
import { emit } from '../core/events.js';
import { sfx } from '../core/audio.js';
import { LEGENDS, NIGHT } from '../data/prologue.js';
import * as K from '../systems/combat.js';
import { haptic } from '../platform/platform.js';
import { $, action, bust, esc } from './dom.js';
import * as Duel from './duel.js';
import { draggable } from './drag.js';
import { sceneOf } from './sprites.js';
import { coach, hide } from './coach.js';

let P = null;                                            // { t, i, wait, end }
export const playing = () => !!P;
const unit = (uid) => K.C.battle.units.find((u) => u.uid === uid), boss = () => unit('1-0'), foes = () => K.C.battle.units.filter((u) => u.side === 1 && u.alive), us = () => K.C.battle.units.filter((u) => !u.side && u.alive);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Rectangle à l'écran d'un combattant, pour la bulle et la flèche. */
const around = (uid) => () => { const n = Duel.boxOf(uid); return n && { left: n.x - n.w / 2, top: n.y - n.h, width: n.w, height: n.h }; };
const say = (uid, text, then) => { K.C.hold = true; coach({ name: unit(uid).sp.name, text, at: around(uid), then }); };

export function play(end) {
  P = { queue: [], t: 0, end, stage: 'carton' };
  const speed = S.settings.speed; P.speed = speed; S.settings.speed = 1;
  K.startPrologue(LEGENDS); K.C.hold = true;              // battle-view monte l'écran, on l'habille pour l'occasion
  const bt = $('#battle .bt'); bt.classList.add('night'); $('.bt-top', bt).innerHTML = '<button class="btn" data-act="proSkip">Passer</button>';
  bt.insertAdjacentHTML('beforeend', '<div class="carton" id="carton"></div>');
  cards(NIGHT.open, placing);
}
/** Cartons noirs : une phrase, on touche pour continuer. */
function cards(list, then) {
  const c = $('#carton'); let i = 0;
  const show = () => { const [text, pic] = [].concat(list[i]), src = pic && sceneOf(pic); c.innerHTML = `${src ? `<img class="scene-pic s${pic}" src="${esc(src)}" alt="">` : ''}<p>${esc(text)}</p>`; c.classList.toggle('pic', !!src); }; c.classList.add('on'); show();
  c.onclick = () => { sfx.tap(); if (++i < list.length) return show(); c.onclick = null; c.classList.remove('on'); then(); };
}
/* ---------- Placement : le joueur pose lui-même les cinq héros ---------- */
/** Rectangle qui entoure plusieurs places du terrain. */
const area = (l) => () => { const p = l.map((i) => Duel.slotOn(0, i)).filter(Boolean); if (!p.length) return null; const x = p.map((q) => q.x), y = p.map((q) => q.y); return { left: Math.min(...x) - 38, top: Math.min(...y) - 26, width: Math.max(...x) - Math.min(...x) + 76, height: Math.max(...y) - Math.min(...y) + 52 }; };
function placing() {
  P.stage = 'place'; K.C.hold = true; Duel.setPlacing(true); const bt = $('#battle .bt'); bt.classList.add('placing'); for (const u of us()) Duel.show(u.uid, false);
  bt.insertAdjacentHTML('beforeend', `<div class="posts" id="place">${us().map((u, i) => `<button class="post free" data-i="${i}" aria-label="Place ${i < 2 ? 'devant' : 'derrière'}"><span class="disc"></span></button>`).join('')}</div>
    <div class="prep-foot" id="pfoot"><div class="bench" id="pbench">${us().map((u, i) => `<button data-i="${i}" data-rar="${u.sp.rarity}" aria-label="${esc(u.sp.name)}">${bust(u.sp)}</button>`).join('')}</div><button class="btn main full" id="pgo" disabled>Combattre</button></div>`);
  const card = (i) => `#pbench [data-i="${i}"]`, spot = (i) => `#place [data-i="${i}"]`, left = new Set([0, 1, 2, 3, 4]), unitAt = (slot) => us().find((u) => u.slot === slot), num = (u) => Number(u.uid.slice(2));
  let want = [], next = null;                              // cartes que l'on peut saisir, et la suite une fois posées
  const row = (i) => (i < 2 ? [0, 1] : [2, 3, 4]), free = (slot) => $(spot(slot))?.classList.contains('free');
  const put = (i, slot) => {
    const u = unit(`0-${i}`), v = unitAt(slot), was = u.slot; if (v && v !== u) { Duel.reslot(v.uid, was); } Duel.reslot(u.uid, slot);
    left.delete(i); want = want.filter((k) => k !== i); Duel.show(u.uid, true); $(card(i)).classList.add('in'); $(spot(slot)).classList.remove('free'); sfx.skill(); haptic(); if (!want.length && next) { const f = next; next = null; hide(); later(0.7, f); }
  };
  draggable($('#pfoot'), { scroll: '#pbench', from: (t) => { const b = t.closest('#pbench button'), i = Number(b?.dataset.i); return b && want.includes(i) ? { id: i, html: bust(unit(`0-${i}`).sp), el: b } : null; }, spots: () => [...document.querySelectorAll('#place .post.free')].map((el) => ({ i: Number(el.dataset.i), el })).filter((o) => want.some((k) => row(k).includes(o.i))), drop: (i, slot) => { if (slot != null && row(i).includes(slot) && free(slot)) put(i, slot); } });
  const slide = (i, text, then) => { want = [i]; next = then; coach({ text, at: card(i), to: spot(i) }); };
  const last = () => coach({ text: NIGHT.element, at: around('0-4'), then: () => { $('#pgo').disabled = false; coach({ text: NIGHT.go, at: '#pgo', press: () => { $('#place').remove(); $('#pfoot').remove(); bt.classList.remove('placing'); Duel.setPlacing(false); begin(); } }); } });
  later(0.8, () => coach({ text: NIGHT.place, then: () => coach({ text: NIGHT.front, at: area([0, 1]), then: () => slide(0, NIGHT.pick, () => slide(1, NIGHT.second, () => coach({ text: NIGHT.back, at: area([2, 3, 4]), then: () => { want = [2, 3, 4]; next = last; $('#pbench').classList.add('go'); } }))) }) }));
}
/** Les places restent collées au sol, où que soit la caméra. */
function follow() { for (const n of document.querySelectorAll('#place .post')) { const p = Duel.slotOn(0, Number(n.dataset.i)); if (p) n.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`; } }
/** File d'actions espacées dans le temps, avancée par frame(). */
const later = (d, f) => P.queue.push([d, f]);
function begin() {
  P.stage = 'lecon'; sfx.charge(); K.C.hold = false;          // le combat part dès qu'on touche « Combattre »
  later(2.2, () => { K.C.hold = true; coach({ text: NIGHT.auto, at: around('0-0'), then: () => {
    K.C.hold = false;
    later(2.4, () => {
      K.C.hold = true; const u = unit('0-1'); u.energy = 100;
      coach({ text: NIGHT.ult, at: `.ult[data-id="${u.uid}"]`, press: () => { K.C.hold = false; K.castUlt(u.uid); later(3.4, aim); } });
    });
  } }); });
}
function aim() {
  K.C.hold = true; const add = foes().find((u) => !u.boss) || boss();
  coach({ text: NIGHT.focus, at: around(add.uid), press: () => { K.setFocus(add.uid); Duel.setFocus(add.uid); haptic(); K.C.hold = false; later(3.2, together); } });
}
function together() {
  say('0-3', NIGHT.all, () => {
    for (const u of us()) u.energy = 100;
    coach({ text: NIGHT.press, at: '#ults', press: () => { K.C.hold = false; for (const u of us()) K.castUlt(u.uid); P.stage = 'tous'; later(us().length * 1.15 + 0.8, hunger); } });
  });
}
/** Le Mangeur d'aubes cesse de jouer : un à un, ils tombent. */
function hunger() {
  P.stage = 'fin'; K.C.hold = true; const b = boss(); b.hp = b.max * 0.31; for (const u of foes()) if (u !== b) { u.hp = 0; u.alive = false; emit('battle', [{ t: 'dead', u: u.uid }]); }
  later(0.7, () => { $('#battle .bt').classList.add('eaten'); say(b.uid, NIGHT.boss, () => {
    const order = ['0-3', '0-2', '0-4', '0-0'];
    emit('battle', [{ t: 'act', u: b.uid, kind: 'ult', name: NIGHT.devour, to: null, aim: order[0] }]); haptic('heavy');
    order.forEach((uid, i) => later(i ? 0.62 : 0.95, () => fall(uid)));
    later(1.2, () => say('0-1', NIGHT.last, () => {
      later(0.2, () => emit('battle', [{ t: 'act', u: '0-1', kind: 'active', name: '', to: b.uid, aim: b.uid }]));
      later(0.42, () => emit('battle', [{ t: 'hit', u: b.uid, by: '0-1', v: 1, crit: false, aff: 0.5 }]));
      later(0.8, () => emit('battle', [{ t: 'act', u: b.uid, kind: 'active', name: '', to: '0-1', aim: '0-1' }]));
      later(0.42, () => fall('0-1'));
      later(calm() ? 0.6 : 2, () => cards(NIGHT.close, finish));
    }));
  }); });
}
function fall(uid) {
  const u = unit(uid), b = boss(); u.hp = 0; u.alive = false; u.energy = 0; u.st = [];
  emit('battle', [{ t: 'hit', u: uid, by: b.uid, v: 999999, crit: true, aff: 2 }, { t: 'dead', u: uid }]); haptic('heavy');
}
function finish() { if (!P) return; Duel.setPlacing(false); const { end, speed } = P; P = null; K.C.hold = false; hide(); S.settings.speed = speed; action.run('leave'); end?.(); }
export function frame(dt) {
  if (!P || document.hidden) return; follow();
  // Personne ne tombe avant l'heure, et le monstre non plus.
  if (P.stage !== 'fin' && K.C.battle) { for (const u of us()) u.hp = Math.max(u.hp, u.max * 0.45); const b = boss(); if (b) b.hp = Math.max(b.hp, b.max * 0.32); }
  // Filet de sécurité : rien à lire, rien de prévu, et le combat figé ? Il repart.
  if (P.stage === 'lecon' && K.C.hold && !P.queue.length && !document.querySelector('.coach')) { if ((P.stuck = (P.stuck || 0) + dt) > 3) { P.stuck = 0; aim(); } } else P.stuck = 0;
  if (P.queue.length && !document.querySelector('.coach') && (P.queue[0][0] -= dt) <= 0) P.queue.shift()[1]();
}
action('proSkip', finish);
