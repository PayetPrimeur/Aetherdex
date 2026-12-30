// Expédition à l'écran : préparation, portes au choix, bénédictions.
import { S } from '../core/state.js';
import { on } from '../core/events.js';
import { sfx } from '../core/audio.js';
import { fmt } from '../core/formulas.js';
import { byId } from '../data/characters.js';
import { BLESSINGS, EXPED, EXTRAS, PIECES, expedFirst, expedReward } from '../data/zones-config.js';
import { effectText } from '../data/hero-config.js';
import * as Exp from '../systems/expedition.js';
import * as K from '../systems/combat.js';
import { haptic } from '../platform/platform.js';
import { action, ask, bust, closeDialogs, elIco, esc, img, openDialog, rewardTxt, tok, tokens } from './dom.js';
import { backdrop, drawing, runeImg } from './stage-art.js';
import { namedBoss } from '../data/foes.js';
import { prepare } from './battle-view.js';
import { toast } from './toasts.js';

let zone = null, tier = 1, hint = '';
const LABEL = { combat: 'Un passage gardé', elite: 'Un ennemi redoutable', repos: 'Un coin tranquille', tresor: 'Une cache', boss: 'Le fond' };

const GEM = { braise: 'moisson', ecorce: 'ecorce', souffle: 'souffle', pas: 'traque', oeil: 'veille', seve: 'sangsue', pointe: 'premier', rempart: 'rempart', tireurs: 'epines', etincelle: 'etincelle' };
/** Les huit étapes en descente, de l'entrée au boss. */
const trail = (now) => `<div class="descent" role="img" aria-label="${EXPED.steps} étapes">${Array.from({ length: EXPED.steps }, (_, i) => `<i class="${i < now ? 'past' : i === now ? 'now' : ''} ${i === EXPED.steps - 1 ? 'last' : ''}"></i>`).join('')}</div>`;
/** L'entrée : la descente, ce qui attend au fond, ce qu'on y gagne. */
function gate() {
  const c = EXTRAS[zone].expedition, top = Exp.best(zone), first = tier > top, team = S.team.some(Boolean);
  const gain = first && tier === 1 && c.piece ? tok(drawing(c.piece), '1', PIECES[c.piece].name, 'rare') : '';
  return `<div class="scene rav"><div class="plate"><h1>${esc(c.name)}</h1></div>
    <div class="pit">${trail(-1)}<div class="lord">${img(namedBoss(c.boss.type, c.boss.name), false)}<b>${esc(c.boss.name)}</b></div>
      <div class="side west">${tokens(expedReward(tier))}</div><div class="side east">${first ? tokens(expedFirst(tier), 'rare') + gain : ''}</div></div>
    ${top ? `<div class="depth"><button class="arrow" data-act="exTier" data-d="-1" ${tier > 1 ? '' : 'disabled'} aria-label="Moins profond">‹</button><b><small>Profondeur</small><span class="num">${tier}</span></b><button class="arrow" data-act="exTier" data-d="1" ${tier <= top ? '' : 'disabled'} aria-label="Plus profond">›</button></div>` : '<span></span>'}
    <button class="btn main big" data-act="exStart" ${team ? '' : 'disabled'}>${team ? 'Descendre' : 'Équipe vide'}</button></div>`;
}
function team() {
  return `<ul class="ex-team" aria-label="État de l'équipe">${S.team.filter(Boolean).map((id) => { const hp = Exp.hpOf(id), sp = byId(id); return `<li class="${hp <= 0 ? 'down' : ''}" aria-label="${esc(sp.name)}, ${Math.round(hp * 100)} % de ses PV">${bust(sp, S.mons[id].shiny)}<span class="hpb ${hp < 0.35 ? 'low' : ''}"><i style="transform:scaleX(${hp})"></i></span></li>`; }).join('')}</ul>`;
}
/** Une arche par passage : on voit ce qui attend derrière. */
function door(d, i) {
  const label = esc(d.name || LABEL[d.kind]);
  if (d.kind === 'repos' || d.kind === 'tresor') return `<button class="arch ${d.kind}" data-act="exDoor" data-i="${i}" aria-label="${label}"><span class="hole">${drawing(d.kind === 'repos' ? 'feu' : 'coffre')}</span><b>${d.kind === 'repos' ? `+${Math.round(EXPED.rest * 100)} % PV` : 'Butin'}</b></button>`;
  const e = K.encounter('exped', i, Exp.token(i)), types = [...new Set(e.units.map((u) => u.sp.types[0]))].slice(0, 3), lead = e.units.find((u) => u.boss) || e.units[0];
  return `<button class="arch ${d.kind}" data-act="exDoor" data-i="${i}" aria-label="${label}, puissance ${fmt(e.power)}"><span class="hole">${img(lead.sp, false)}</span><b class="num">${fmt(e.power)}</b><span class="els">${types.map(elIco).join('')}</span></button>`;
}
function inside() {
  const r = Exp.run(), gifts = r.phase === 'dons', list = gifts ? Exp.offers() : Exp.doors();
  return `<div class="scene rav in"><button class="flee" data-act="exQuit" aria-label="Abandonner l'expédition">Fuir</button>
    <div class="plate"><h1>${gifts ? 'Bénédiction' : esc(EXTRAS[r.zone].expedition.name)}</h1></div>${trail(r.step)}
    <div class="arches n${list.length}">${gifts ? list.map((k) => `<button class="boon" data-act="exBless" data-k="${k}">${runeImg(GEM[k], 'legendaire')}<b>${BLESSINGS[k].name}</b><small>${effectText(BLESSINGS[k])}</small></button>`).join('') : list.map(door).join('')}</div>
    <p class="said" role="status">${esc(hint)}</p>
    ${r.bless.length ? `<div class="blessed" aria-label="Bénédictions : ${r.bless.map((k) => BLESSINGS[k].name).join(', ')}">${r.bless.map((k) => runeImg(GEM[k], 'legendaire')).join('')}</div>` : '<span></span>'}
    ${team()}</div>`;
}
const sheet = () => (Exp.run() ? inside() : gate());
export function openExpedition(z = Exp.run()?.zone) {
  if (Exp.run() && z !== Exp.run().zone) z = Exp.run().zone;
  if (zone !== z) tier = Exp.best(z) + 1;
  zone = z; tier = Math.min(Math.max(1, tier), Exp.best(z) + 1); hint = '';
  redraw();
}
const redraw = () => openDialog(sheet, backdrop('ravine'));

action('exTier', ({ d }) => { tier = Math.min(Exp.best(zone) + 1, Math.max(1, tier + Number(d))); redraw(); });
action('exStart', () => { if (Exp.start(zone, tier)) { sfx.skill(); haptic('medium'); hint = ''; redraw(); } });
action('exDoor', ({ i }) => {
  const d = Exp.choose(Number(i));
  if (!d) return;
  if (Exp.isFight(d)) {
    closeDialogs();
    if (!prepare('exped', Number(i), Exp.token(Number(i)))) { toast('Place au moins un personnage debout.'); redraw(); }
    return;
  }
  sfx.ok(); haptic();
  hint = d.kind === 'repos' ? 'Repos' : `+${rewardTxt(d.gain)}`;
  redraw();
});
action('exBless', ({ k }) => { if (Exp.bless(k)) { sfx.reveal(1); haptic(); hint = ''; redraw(); } });
action('exQuit', () => ask('Quitter la Ravine ? Il faudra repartir du début.', 'Fuir', () => Exp.stop()));
// Retour de combat : on revient aux portes, sauf si l'expédition est terminée.
on('battleClosed', (key) => { if (key === 'exped' && Exp.run()) { hint = ''; openExpedition(); } });
