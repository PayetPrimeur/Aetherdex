// Écran de combat : ce qui se touche (placement, ultimes, vitesse, résultat). Le combat lui-même est joué dans le monde par duel.js.
import { fondOf, ultOf } from './sprites.js';
import { S, markDirty } from '../core/state.js';
import { on, emit } from '../core/events.js';
import { sfx } from '../core/audio.js';
import { MAX_RANK, fmt, affinity, isFront } from '../core/formulas.js';
import { TYPES } from '../data/types.js';
import { kitOf, ROLES, roleOf } from '../data/skills.js';
import { DUNGEONS } from '../data/dungeons.js';
import { byId } from '../data/characters.js';
import * as K from '../systems/combat.js';
import * as P from '../systems/progression.js';
import { haptic } from '../platform/platform.js';
import { $, action, esc, img, bust, elIco } from './dom.js';
import * as Duel from './duel.js';
import { lootHtml } from './arena-view.js';
import { classChip, heroLine } from './hero-view.js';
import { traitText } from '../data/zones-config.js';
import * as Exp from '../systems/expedition.js';
import { LESSONS } from '../data/lessons.js';

const { C } = K;
let el = null, chain = 0, endT = 0, result = null;
const stick = (n, p) => { if (p) n.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`; };

const title = (x) => (x.title || x.enc?.title ? esc(x.title || x.enc.title) : x.key === 'campaign' ? `Palier ${x.floor}` : x.key === 'raid' ? DUNGEONS.raid.label : `${x.key === 'tour' ? 'Tour, palier' : `Donjon ${DUNGEONS[x.key].label}, étage`} ${x.floor}`);

/* ---------- Préparation : on place ses cinq personnages face à l'équipe ennemie ---------- */
let prep = null;
/** Ouvre la préparation d'un combat. Renvoie false si ce combat est impossible. */
export function prepare(key = 'campaign', floor = S.campaign.best, type = null) {
  if ((C.battle && !C.battle.over) || (K.blocker(key, floor, type) && !(key === 'exped' && Exp.run()))) return false;
  prep = { key, floor, type, pick: null, enc: K.encounter(key, floor, type), hint: '', list: P.ownedList().sort((a, b) => P.monPower(b) - P.monPower(a)).map((m) => m.id) };
  drawPrep();
  return true;
}
/** Bilan d'affinité d'un de mes personnages face à l'équipe adverse. */
function edge(sp) {
  const v = prep.enc.units.reduce((s, f) => s + affinity(sp.types, f.sp.types) - affinity(f.sp.types, sp.types), 0) / prep.enc.units.length;
  return v > 0.12 ? '<i class="edge plus" title="Avantage de type">▲</i>' : v < -0.12 ? '<i class="edge minus" title="Désavantage de type">▼</i>' : '';
}
const down = (id) => prep.key === 'exped' && Exp.isDown(id);
const life = (id) => (prep.key === 'exped' ? `<span class="hpb ${Exp.hpOf(id) < 0.35 ? 'low' : ''}"><i style="transform:scaleX(${Exp.hpOf(id)})"></i></span>` : '');
function drawPrep() {
  const d = $('#battle'), { enc } = prep, mine = P.teamStats().power, scroll = $('#bench')?.scrollLeft || 0, mates = S.team.map((id) => S.mons[id]);
  Duel.stage(prep.key, prep.floor, prep.type, [...mates.map((m, i) => m && { uid: `0-${i}`, side: 0, slot: i, sp: byId(m.id), shiny: m.shiny }).filter(Boolean), ...enc.units.map((u) => ({ uid: `1-${u.slot}`, side: 1, slot: u.slot, sp: u.sp, boss: u.boss }))]);
  const slot = (i) => {
    const m = mates[i], sp = m && byId(m.id), row = isFront(i) ? 'avant' : 'arrière';
    return `<button class="post ${prep.pick === i ? 'on' : ''} ${sp ? '' : 'free'} ${sp && down(sp.id) ? 'fallen' : ''}" data-act="spot" data-i="${i}" data-slot="0-${i}" aria-label="${sp ? esc(sp.name) : 'Place libre'}, ligne ${row}"><span class="disc"></span>${sp ? `<small>${down(sp.id) ? 'À terre' : elIco(sp.types[0]) + edge(sp)}${life(sp.id)}</small>` : ''}</button>`;
  };
  d.innerHTML = `<div class="bt prep">
    <div class="bt-top"><button class="btn" data-act="leave">Quitter</button><div class="bt-title"><b>${title(prep)}</b><small><span class="num ${mine >= enc.power ? 'good' : 'bad'}">${fmt(mine)}</span> contre <span class="num">${fmt(enc.power)}</span></small></div><button class="btn" data-act="prepBest">Auto</button></div>
    <div class="posts" id="posts">${S.team.map((_, i) => slot(i)).join('')}${enc.units.map((u) => `<div class="post foe" data-slot="1-${u.slot}"><small aria-label="${esc(u.sp.name)}, ${TYPES[u.sp.types[0]].label}">${u.sp.types.map((t) => elIco(t)).join('')}</small></div>`).join('')}</div>
    <div class="prep-foot">${enc.trait ? `<p class="trait">${esc(traitText(enc.trait))}</p>` : ''}${classChip()}<p id="prep-hint" role="status" ${!prep.hint && prep.pick == null && (enc.trait || prep.key !== 'campaign' || !LESSONS[prep.floor]) ? 'hidden' : ''}>${prep.hint || (prep.pick == null ? (prep.key === 'campaign' && LESSONS[prep.floor]) || '' : `Ligne ${isFront(prep.pick) ? 'avant' : 'arrière'}`)}</p>
      <div class="bench" id="bench">${prep.list.map((id) => { const m = S.mons[id], sp = byId(id); return `<button class="${S.team.includes(id) ? 'in' : ''} ${down(id) ? 'fallen' : ''} ${m.rank >= MAX_RANK ? 'dawn' : ''}" data-act="bench" data-id="${id}" data-rar="${sp.rarity}" aria-pressed="${S.team.includes(id)}" aria-label="${esc(sp.name)}, ${ROLES[roleOf(sp)].label}, niveau ${P.levelOf(m)}">${bust(sp, m.shiny)}${edge(sp)}<small class="num">${P.levelOf(m)}</small>${life(id)}</button>`; }).join('')}</div>
      <button class="btn main full" data-act="engage">Combattre</button></div></div>`;
  $('#bench').scrollLeft = scroll;
  if (!d.open) d.showModal();
  document.body.classList.add('fight'); follow();
}
/** Les places touchables restent collées aux personnages, où que soit la caméra. */
function follow() { for (const n of document.querySelectorAll('#posts .post')) { const [side, slot] = n.dataset.slot.split('-').map(Number); stick(n, Duel.slotOn(side, slot)); } }
on('hero', () => { if (prep) drawPrep(); });
action('spot', ({ i }) => {
  i = Number(i); prep.hint = '';
  if (prep.pick == null) prep.pick = i;
  else { if (prep.pick !== i) P.swapSlots(prep.pick, i); prep.pick = null; }
  haptic(); drawPrep();
});
action('bench', ({ id }) => {
  id = Number(id); prep.hint = '';
  if (down(id) && !S.team.includes(id)) { prep.hint = 'Elle est à terre. Un coin tranquille pourra la relever.'; return drawPrep(); }
  if (prep.pick != null) { P.setSlot(prep.pick, id); prep.pick = null; } else {
    const r = P.toggleTeam(id);
    if (r === 'full') prep.hint = 'Équipe complète : touche d\'abord la place à changer.';
    if (r === 'last') prep.hint = 'Il faut au moins un personnage.';
  }
  haptic(); drawPrep();
});
action('prepBest', () => { P.autoTeam(down); prep.pick = null; prep.hint = 'Meilleure équipe placée.'; drawPrep(); });
action('engage', () => {
  const { key, floor, type } = prep;
  if (K.startBattle(key, floor, type)) return;
  prep.hint = K.blocker(key, floor, type) || 'Un combat est déjà en cours.'; drawPrep();
});

function build() {
  prep = null;
  const b = C.battle, d = $('#battle');
  clearTimeout(chain); clearTimeout(endT); result = null;
  Duel.stage(C.ctx.key, C.ctx.floor, C.ctx.type, b.units, true);
  d.innerHTML = `<div class="bt">
    <div class="bt-top"><button class="btn" data-act="leave">Quitter</button><div class="bt-title"><b>${title(C.ctx)}</b><small id="bt-time"></small></div>
      <button class="btn" data-act="speed" id="bt-speed" aria-label="Vitesse"></button><button class="btn" data-act="autoUlt" id="bt-auto"></button></div>
    <div class="posts" id="field"><div class="cut" id="cut" hidden></div></div>
    <div class="ults" id="ults">${b.units.filter((u) => !u.side).sort((p, q) => p.slot - q.slot).map((u) => `<button class="ult" data-act="ult" data-id="${u.uid}" style="--t:${TYPES[u.sp.types[0]].color}" aria-label="Ultime de ${esc(u.sp.name)} : ${kitOf(u.sp).ult}"><span class="ring"></span>${bust(u.sp, u.shiny)}</button>`).join('')}</div>
    <div id="bt-end"></div></div>`;
  if (!d.open) d.showModal();
  document.body.classList.add('fight');
  el = { d, time: $('#bt-time'), cut: $('#cut'), end: $('#bt-end'), ults: [...$('#ults').children] };
  $('#field').addEventListener('pointerdown', (e) => { const uid = Duel.pickFoe(e.clientX, e.clientY); if (uid) { K.setFocus(uid); Duel.setFocus(C.battle?.focus); haptic(); } });
  buttons();
}
function buttons() {
  $('#bt-speed').textContent = `×${S.settings.speed}`;
  $('#bt-auto').textContent = S.settings.autoUlt ? 'Ultimes auto' : 'Ultimes manuels';
  $('#bt-auto').setAttribute('aria-pressed', S.settings.autoUlt);
}
function close() { const was = prep?.key || result?.key || C.ctx?.key; clearTimeout(chain); clearTimeout(endT); prep = null; K.leaveBattle(); Duel.leave(); document.body.classList.remove('fight'); el = null; result = null; const d = $('#battle'); if (d.open) d.close(); d.innerHTML = ''; emit('battleClosed', was); }

/* ---------- Événements du moteur ---------- */
const unit = (uid) => C.battle.units.find((u) => u.uid === uid);
on('battle', (events) => {
  if (!el) return;
  for (const e of events) {
    Duel.on(e);
    if (e.t === 'act' && e.kind === 'ult') {
      const u = unit(e.u);
      el.cut.hidden = false; el.cut.className = `cut ${u.side ? 'right' : ''}`; el.cut.style.setProperty('--t', TYPES[u.sp.types[0]].color);
      const art = !u.side && ultOf(u.sp); el.cut.classList.toggle('art', !!art);
      el.cut.innerHTML = `${art ? `<span class="cut-pic"><img class="far" src="${esc(fondOf(u.sp) || '')}" alt=""><img class="near" src="${esc(art)}" alt=""><i></i></span>` : ''}<b>${esc(e.name)}</b><small>${esc(u.sp.name)}</small>`;
      void el.cut.offsetWidth; el.cut.classList.add('show'); clearTimeout(el.cutT);
      el.cutT = setTimeout(() => { if (el) el.cut.hidden = true; }, (el.cut.classList.contains('art') ? 1150 : 1000) / Math.min(2, S.settings.speed));
    }
  }
});

/* ---------- Rendu par image ---------- */
export function frame() {
  if (prep) return follow();
  if (!el || !C.battle) return;
  const b = C.battle, left = `${Math.max(0, Math.ceil(b.time - b.t))} s${b.endless ? `, ${fmt(b.score)} dégâts` : ''}`;
  if (el.time.textContent !== left) el.time.textContent = left;
  if (C.ctx.key !== 'prologue') Duel.setFocus(b.focus);
  for (const n of el.ults) {
    const u = unit(n.dataset.id), ready = u.alive && u.energy >= 100;
    n.style.setProperty('--e', `${u.energy * 3.6}deg`);
    if (n.classList.contains('ready') !== ready) n.classList.toggle('ready', ready);
    if (n.classList.contains('off') === u.alive) n.classList.toggle('off', !u.alive);
  }
}

/* ---------- Fin de combat ---------- */
on('battleStart', build);
// Le dernier coup se voit au ralenti, l'équipe fête sa victoire, puis le résultat arrive.
on('battleEnd', (r) => {
  if (!el) return;
  result = r; el.d.querySelector('.bt').classList.add('over');
  setTimeout(() => { if (result === r) Duel.finish(r.win); }, 650);
  endT = setTimeout(() => { if (el && result === r) verdict(r); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 300 : 1900);
});
function verdict(r) {
  const next = r.win && (r.key === 'campaign' || r.key === 'tour') && !K.blocker(r.key, r.floor + 1);
  sfx.reveal(r.win ? 3 : 0); haptic(r.win ? 'heavy' : 'medium');
  const head = r.key === 'raid' ? (r.record ? 'Nouveau record' : 'Raid terminé') : r.done === 'fin' ? 'Expédition réussie' : r.done === 'perdu' ? 'Expédition perdue' : r.win ? 'Victoire' : r.reason === 'time' ? 'Temps écoulé' : 'Défaite';
  const top = r.mvp[0], peak = Math.max(1, top.dealt + top.healed);
  el.end.innerHTML = `<div class="bt-end ${r.win ? 'win' : 'lost'}">${r.win ? '<span class="rays"></span>' : ''}<div class="bt-card">
    <h1>${head}</h1><small>${title(r)}${r.key === 'raid' ? ` · ${fmt(r.score)}` : ''}</small>
    <div class="best">${r.mvp.map((u, i) => `<div class="b${i}" style="--t:${TYPES[u.sp.types[0]].color}" aria-label="${esc(u.sp.name)}, ${fmt(u.dealt)} dégâts, ${fmt(u.healed)} soins">${img(u.sp, u.shiny)}<span class="tower"><i style="transform:scaleY(${Math.max(0.04, (u.dealt + u.healed) / peak).toFixed(3)})"></i></span><b class="num">${fmt(u.dealt + u.healed)}</b></div>`).join('')}</div>
    ${r.win ? `<div class="haul">${lootHtml(r.loot)}</div>${heroLine()}` : ''}
    ${next ? `<label class="check"><input type="checkbox" data-change="chainSet" ${S.settings.chain ? 'checked' : ''}> Enchaîner</label>` : ''}
    <div class="row"><button class="btn line grow" data-act="leave">${r.key === 'exped' && !r.done ? 'Continuer' : r.win ? 'Fermer' : 'Retour'}</button>${next ? '<button class="btn main grow" data-act="nextFight">Suivant</button>' : r.win || r.key === 'exped' ? '' : `<button class="btn main grow" data-act="retry">Réessayer</button>`}</div></div></div>`;
  if (next && S.settings.chain) chain = setTimeout(nextFight, 1600);
}
function nextFight() {
  if (!result) return;
  const { key, floor, type, win } = result, to = win ? floor + 1 : floor, why = K.blocker(key, to);
  if (why) return close();
  K.leaveBattle(); K.startBattle(key, to, type);
}

action('leave', close);
/** Hors enchaînement automatique, on repasse par la préparation. */
function again() {
  if (!result) return;
  const { key, floor, type, win } = result;
  clearTimeout(chain); clearTimeout(endT); K.leaveBattle(); el = null; result = null;
  if (!prepare(key, win ? floor + 1 : floor, type)) close();
}
action('nextFight', again);
action('retry', again);
action('ult', ({ id }) => { if (K.castUlt(id)) haptic('medium'); });
action('speed', () => { S.settings.speed = { 1: 2, 2: 4, 4: 1 }[S.settings.speed] || 1; markDirty(); buttons(); });
action('autoUlt', () => { S.settings.autoUlt = !S.settings.autoUlt; markDirty(); buttons(); });
action('chainSet', ({ value }) => { S.settings.chain = value; clearTimeout(chain); markDirty(); });
export function init() { $('#battle').addEventListener('cancel', (e) => { e.preventDefault(); if (C.ctx?.key !== 'prologue') close(); }); }
