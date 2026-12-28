// Expédition à l'écran : préparation, portes au choix, bénédictions.
import { S } from '../core/state.js';
import { on } from '../core/events.js';
import { sfx } from '../core/audio.js';
import { fmt } from '../core/formulas.js';
import { TYPES } from '../data/types.js';
import { byId } from '../data/catalog-provider.js';
import { BLESSINGS, EXPED, EXTRAS, PIECES, expedFirst, expedReward, traitText } from '../data/zones-config.js';
import { effectText } from '../data/hero-config.js';
import * as Exp from '../systems/expedition.js';
import * as K from '../systems/combat.js';
import { haptic } from '../platform/platform.js';
import { action, ask, closeDialog, esc, img, openDialog, rewardTxt } from './dom.js';
import { prepare } from './battle-view.js';
import { toast } from './toasts.js';

let zone = null, tier = 1, hint = '';
const LABEL = { combat: 'Un passage gardé', elite: 'Un ennemi redoutable', repos: 'Un coin tranquille', tresor: 'Une cache', boss: 'Le fond' };

function gate() {
  const c = EXTRAS[zone].expedition, top = Exp.best(zone), first = tier > top;
  return `<h1>${esc(c.name)}</h1><p>${EXPED.steps} étapes, puis plus de retour. Tes créatures gardent leurs blessures d'un combat à l'autre, et tu peux remplacer celles qui tombent.</p>
    ${top ? `<div class="row between"><button class="btn" data-act="exTier" data-d="-1" ${tier > 1 ? '' : 'disabled'} aria-label="Moins profond">−</button><b>Profondeur <span class="num">${tier}</span></b><button class="btn" data-act="exTier" data-d="1" ${tier <= top ? '' : 'disabled'} aria-label="Plus profond">+</button></div>` : ''}
    <div class="note"><b>Au bout</b><br>${rewardTxt(expedReward(tier))}, deux pièces d'équipement et une rune${first ? `<br>Première fois : ${rewardTxt(expedFirst(tier))}${tier === 1 && c.piece ? `, et ${PIECES[c.piece].name} de la lanterne` : ''}` : ''}</div>
    <p class="small">Aucune limite : tu peux recommencer autant que tu veux.</p>
    <button class="btn main full" data-act="exStart" ${S.team.some(Boolean) ? '' : 'disabled'}>${S.team.some(Boolean) ? 'Descendre' : 'Il te faut une équipe'}</button>`;
}
function team() {
  return `<ul class="ex-team" aria-label="État de l'équipe">${S.team.filter(Boolean).map((id) => { const hp = Exp.hpOf(id), sp = byId(id); return `<li class="${hp <= 0 ? 'down' : ''}" aria-label="${esc(sp.name)}, ${Math.round(hp * 100)} % de ses PV">${img(sp, S.mons[id].shiny)}<span class="hpb ${hp < 0.35 ? 'low' : ''}"><i style="transform:scaleX(${hp})"></i></span></li>`; }).join('')}</ul>`;
}
function door(d, i) {
  let sub;
  if (d.kind === 'repos') sub = `Rend ${Math.round(EXPED.rest * 100)} % des PV et relève les créatures à terre`;
  else if (d.kind === 'tresor') sub = 'De l\'or et de la poussière, sans combat';
  else {
    const e = K.encounter('exped', i, Exp.token(i)), types = [...new Set(e.units.map((u) => u.sp.types[0]))].slice(0, 4);
    sub = `Puissance <span class="num">${fmt(e.power)}</span><br><span class="types">${types.map((t) => `<i class="dot" style="background:${TYPES[t].color}"></i>${TYPES[t].label}`).join(' ')}</span>${d.kind === 'elite' ? '<br>Or, fragments et poussière' : ''}${e.trait ? `<br>${esc(traitText(e.trait))}` : ''}`;
  }
  return `<button class="door ${d.kind}" data-act="exDoor" data-i="${i}"><b>${esc(d.name || LABEL[d.kind])}</b><small>${sub}</small></button>`;
}
function inside() {
  const r = Exp.run(), dots = Array.from({ length: EXPED.steps }, (_, i) => `<i class="${i < r.step ? 'past' : i === r.step ? 'now' : ''}"></i>`).join('');
  const gifts = r.phase === 'dons';
  return `<h1>${gifts ? 'Une bénédiction' : esc(EXTRAS[r.zone].expedition.name)}</h1><div class="ex-steps" role="img" aria-label="Étape ${r.step + 1} sur ${EXPED.steps}">${dots}</div>${team()}
    ${hint ? `<p class="small" role="status">${esc(hint)}</p>` : ''}
    <div class="doors">${gifts ? Exp.offers().map((k) => `<button class="door don" data-act="exBless" data-k="${k}"><b>${BLESSINGS[k].name}</b><small>${effectText(BLESSINGS[k])}</small></button>`).join('') : Exp.doors().map(door).join('')}</div>
    ${r.bless.length ? `<p class="small">Bénédictions : ${r.bless.map((k) => BLESSINGS[k].name).join(', ')}</p>` : ''}
    <button class="btn line full" data-act="exQuit">Abandonner l'expédition</button>`;
}
const sheet = () => (Exp.run() ? inside() : gate());
export function openExpedition(z = Exp.run()?.zone) {
  if (Exp.run() && z !== Exp.run().zone) z = Exp.run().zone;
  if (zone !== z) tier = Exp.best(z) + 1;
  zone = z; tier = Math.min(Math.max(1, tier), Exp.best(z) + 1); hint = '';
  openDialog(sheet);
}
const redraw = () => openDialog(sheet);

action('exTier', ({ d }) => { tier = Math.min(Exp.best(zone) + 1, Math.max(1, tier + Number(d))); redraw(); });
action('exStart', () => { if (Exp.start(zone, tier)) { sfx.skill(); haptic('medium'); hint = 'Choisis un passage.'; redraw(); } });
action('exDoor', ({ i }) => {
  const d = Exp.choose(Number(i));
  if (!d) return;
  if (Exp.isFight(d)) {
    closeDialog();
    if (!prepare('exped', Number(i), Exp.token(Number(i)))) { toast('Place au moins une créature debout.'); redraw(); }
    return;
  }
  sfx.ok(); haptic();
  hint = d.kind === 'repos' ? 'Tout le monde a repris des forces.' : `Trouvé : ${rewardTxt(d.gain)}.`;
  redraw();
});
action('exBless', ({ k }) => { if (Exp.bless(k)) { sfx.reveal(1); haptic(); hint = `${BLESSINGS[k].name} : ${effectText(BLESSINGS[k])}.`; redraw(); } });
action('exQuit', () => ask('Abandonner ? Tu gardes ce que tu as trouvé, mais il faudra repartir du début.', 'Abandonner', () => Exp.stop()));
// Retour de combat : on revient aux portes, sauf si l'expédition est terminée.
on('battleClosed', (key) => { if (key === 'exped' && Exp.run()) { hint = ''; openExpedition(); } });
