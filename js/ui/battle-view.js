// Écran de combat : ce qui se touche (placement, ultimes, vitesse, résultat). Le combat lui-même est joué dans le monde par duel.js.
import { fondOf, ultOf } from './sprites.js';
import { S, markDirty } from '../core/state.js';
import { on, emit } from '../core/events.js';
import { sfx } from '../core/audio.js';
import { MAX_RANK, fmt, affinity, isFront } from '../core/formulas.js';
import { TYPES } from '../data/types.js';
import { kitOf, ROLES, roleOf } from '../data/skills.js';
import { DUNGEONS, RUSH } from '../data/dungeons.js';
import { byId } from '../data/characters.js';
import * as K from '../systems/combat.js';
import * as P from '../systems/progression.js';
import { haptic } from '../platform/platform.js';
import { resIco, $, action, esc, img, bust, elIco, tokens } from './dom.js';
import { artUrl } from './stage-art.js';
import * as Duel from './duel.js';
import { draggable } from './drag.js';
import { step } from '../systems/idle.js';
import { lootHtml, spoils } from './arena-view.js';
import { classChip, heroLine } from './hero-view.js';
import { CHAPTERS } from '../data/story-config.js';
import { EXTRAS, MINIBOSS, traitText } from '../data/zones-config.js';
import * as Exp from '../systems/expedition.js';
import { LESSONS } from '../data/lessons.js';

const { C } = K;
let el = null, endT = 0, result = null;
const stick = (n, p) => { if (p) n.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`; };

/** Déferlante : butin de la série en cours. */
let haul = null;
const rushAt = (n) => ((n - 1) % RUSH) + 1;
const gather = (l) => { haul ||= { n: 0, essence: {}, gear: [], runes: [] }; haul.n++; for (const [k, v] of Object.entries(l)) { if (k === 'essence') for (const [t, n] of Object.entries(v)) haul.essence[t] = (haul.essence[t] || 0) + n; else if (Array.isArray(v)) haul[k].push(...v); else haul[k] = (haul[k] || 0) + v; } };
const title = (x) => (x.key === 'vague' ? `Combat ${rushAt(x.floor)} / ${RUSH}` : x.title || x.enc?.title ? esc(x.title || x.enc.title) : x.key === 'campaign' ? `Palier ${x.floor}` : x.key === 'raid' ? DUNGEONS.raid.label : `${x.key === 'tour' ? 'Tour, palier' : `Donjon ${DUNGEONS[x.key].label}, étage`} ${x.floor}`);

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
  document.body.classList.add('fight'); follow(); placeDrag();
}
/** Les places touchables restent collées aux personnages, où que soit la caméra. */
function follow() { for (const n of document.querySelectorAll('#posts .post')) { const [side, slot] = n.dataset.slot.split('-').map(Number); stick(n, Duel.slotOn(side, slot)); } }
on('hero', () => { if (prep) drawPrep(); });
/* Placer = glisser : du banc vers une place, d'une place à l'autre, ou hors du terrain pour retirer. */
function placeDrag() {
  const d = $('#battle'); if (d.dataset.drag) return; d.dataset.drag = '1';
  draggable(d, { scroll: '#bench',
    from: (t) => { if (!prep) return null; const b = t.closest('#bench button'), p = t.closest('#posts .post:not(.foe)'), id = b ? Number(b.dataset.id) : p ? S.team[Number(p.dataset.i)] : null; if (id == null) return null; const sp = byId(id), m = S.mons[id]; return { id, html: bust(sp, m.shiny), el: b || p }; },
    spots: () => [...document.querySelectorAll('#posts .post:not(.foe)')].map((el) => ({ i: Number(el.dataset.i), el })),
    drop: (id, i) => { prep.hint = '';
      if (i == null) { if (S.team.includes(id) && P.toggleTeam(id) === 'last') prep.hint = 'Il faut au moins un personnage.'; }
      else if (down(id) && !S.team.includes(id)) prep.hint = 'À terre. Un coin tranquille pourra le relever.';
      else { P.setSlot(i, id); sfx.skill(); }
      haptic(); drawPrep(); },
    tap: () => { prep.hint = 'Fais-le glisser jusqu\'à sa place.'; const n = $('#prep-hint'); if (n) { n.hidden = false; n.textContent = prep.hint; } } });
}
// Au clavier (sans doigt ni souris), Entrée place ou retire
action('bench', ({ id }) => { if (!keys) return; id = Number(id); const r = P.toggleTeam(id); prep.hint = r === 'full' ? 'Équipe complète.' : r === 'last' ? 'Il faut au moins un personnage.' : ''; drawPrep(); });
action('spot', () => {});
let keys = false; addEventListener('keydown', () => { keys = true; }, true); addEventListener('pointerdown', () => { keys = false; }, true);
action('prepBest', () => { P.autoTeam(down); prep.pick = null; prep.hint = 'Meilleure équipe placée.'; drawPrep(); });
action('engage', () => {
  const { key, floor, type } = prep;
  if (K.startBattle(key, floor, type)) return;
  prep.hint = K.blocker(key, floor, type) || 'Un combat est déjà en cours.'; drawPrep();
});

function build() {
  prep = null;
  const b = C.battle, d = $('#battle');
  clearTimeout(endT); result = null;
  Duel.stage(C.ctx.key, C.ctx.floor, C.ctx.type, b.units, true);
  d.innerHTML = `<div class="bt">
    <div class="bt-top"><button class="btn" data-act="leave">Quitter</button><div class="bt-title"><b>${title(C.ctx)}</b><small id="bt-time"></small></div>
      <button class="btn" data-act="speed" id="bt-speed" aria-label="Vitesse"></button><button class="btn" data-act="autoUlt" id="bt-auto"></button></div>
    ${C.ctx.key === 'vague' ? `<div class="rush" aria-hidden="true"><i style="transform:scaleX(${(rushAt(C.ctx.floor) - 1) / RUSH})"></i><img src="${artUrl('rendus/ncoffre') || ''}" alt=""></div>` : ''}<div class="posts" id="field"><div class="cut" id="cut" hidden></div></div>
    <div class="ults" id="ults">${b.units.filter((u) => !u.side).sort((p, q) => p.slot - q.slot).map((u) => `<button class="ult" data-act="ult" data-id="${u.uid}" style="--t:${TYPES[u.sp.types[0]].color}" aria-label="Ultime de ${esc(u.sp.name)} : ${kitOf(u.sp).ult}"><span class="ring"></span>${bust(u.sp, u.shiny)}</button>`).join('')}</div>
    <div id="bt-end"></div></div>`;
  if (!d.open) d.showModal();
  document.body.classList.add('fight');
  el = { d, time: $('#bt-time'), cut: $('#cut'), end: $('#bt-end'), ults: [...$('#ults').children] };
  $('#field').addEventListener('pointerdown', (e) => { const uid = Duel.pickFoe(e.clientX, e.clientY); if (uid) { K.setFocus(uid); Duel.setFocus(C.battle?.focus); haptic(); } });
  seat = null; buttons(); say(0, 4.5);
}
/** Ce que dit un boss, dans un nuage au-dessus de lui. Le combat continue : personne n'a rien à toucher. */
const wordsOf = (name) => (Object.values(MINIBOSS).find((m) => m.name === name) || Object.values(EXTRAS).map((x) => x.expedition?.boss).find((m) => m?.name === name) || CHAPTERS.find((c) => c.boss === name))?.say;
let bark = null, seat = null;                              // seat : dernière place connue du boss, même tombé
function say(i, secs) {
  const u = C.battle?.units.find((k) => k.side && k.boss), text = u && C.ctx.key !== 'prologue' && wordsOf(u.sp.name)?.[i]; if (!text) return;
  bark?.n.remove(); const n = document.createElement('div'); n.className = 'coach voice-of bark'; n.innerHTML = `<div class="tip"><b class="who">${esc(u.sp.name)}</b><p>${esc(text)}</p></div>`;
  el.d.querySelector('.bt').append(n); bark = { n, uid: u.uid, until: performance.now() + secs * 1000 };
}
function barking() {
  const chief = C.battle.units.find((k) => k.side && k.boss); if (chief) seat = Duel.boxOf(chief.uid) || seat;
  if (!bark) return; if (!bark.n.isConnected || performance.now() > bark.until) { bark.n.remove(); bark = null; return; }
  const o = seat; if (!o) return; const tip = bark.n.firstElementChild, w = tip.offsetWidth, h = tip.offsetHeight, x = Math.max(40, Math.min(innerWidth - w - 40, o.x - w / 2)), y = Math.max(120, o.y - o.h - h - 50);
  tip.style.transform = `translate(${x}px, ${y}px)`; tip.style.setProperty('--tail', `${Math.max(24, Math.min(w - 24, o.x - x))}px`);
}
function buttons() {
  $('#bt-speed').textContent = `×${S.settings.speed}`;
  $('#bt-auto').textContent = S.settings.autoUlt ? 'Ultimes auto' : 'Ultimes manuels';
  $('#bt-auto').setAttribute('aria-pressed', S.settings.autoUlt);
}
function close() { const got = haul; haul = null; const was = prep?.key || result?.key || C.ctx?.key; clearTimeout(endT); prep = null; K.leaveBattle(); Duel.leave(); document.body.classList.remove('fight'); el = null; result = null; const d = $('#battle'); if (d.open) d.close(); d.innerHTML = ''; emit('battleClosed', was); if (got?.n) spoils(`${got.n} victoire${got.n > 1 ? 's' : ''}`, got); }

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
  barking(); const b = C.battle, left = `${Math.max(0, Math.ceil(b.time - b.t))} s${b.endless ? `, ${fmt(b.score)} dégâts` : ''}`;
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
  result = r; el.d.querySelector('.bt').classList.add('over'); if (r.win) say(1, 2.8);
  if (r.key === 'vague' && r.win) { gather(r.loot); if (r.floor % RUSH) return onward(r); }
  setTimeout(() => { if (result === r) Duel.finish(r.win); }, 650);
  endT = setTimeout(() => { if (el && result === r) verdict(r); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 300 : 2900);
});
/** Déferlante : le gain s'affiche en passant, et le combat suivant arrive tout seul. */
function onward(r) {
  const gain = Object.fromEntries(['gold', 'exp', 'dust', 'eclats', 'frags'].map((k) => [k, Math.floor(r.loot[k] || 0)]).filter(([, v]) => v));
  el.end.innerHTML = `<div class="rush-gain">${tokens(gain)}</div>`; sfx.ok();
  endT = setTimeout(() => { if (!el || result !== r) return; const why = K.blocker('vague', r.floor + 1); K.leaveBattle(); if (why || !K.startBattle('vague', r.floor + 1)) close(); }, 1500);
}
/** Le coffre s'enrichit à chaque palier gagné : avant et après, par heure. */
const richer = (floor) => floor < 2 ? '' : `<div class="richer" aria-label="Coffre, par heure"><img src="${artUrl('rendus/ncoffre')}" alt="">${step(floor).map(([k, a, b]) => `<span>${resIco(k, a)}<b>${fmt(b)}</b><small>/h</small></span>`).join('')}</div>`;
function verdict(r) {
  const next = r.win && r.key === 'tour' && !K.blocker(r.key, r.floor + 1);
  sfx.reveal(r.win ? 3 : 0); haptic(r.win ? 'heavy' : 'medium');
  const head = r.key === 'raid' ? (r.record ? 'Nouveau record' : 'Raid terminé') : r.key === 'vague' && r.win ? 'Coffre rare' : r.done === 'fin' ? 'Expédition réussie' : r.done === 'perdu' ? 'Expédition perdue' : r.win ? 'Victoire' : r.reason === 'time' ? 'Temps écoulé' : 'Défaite';
  const top = r.mvp[0], peak = Math.max(1, top.dealt + top.healed);
  el.end.innerHTML = `<div class="bt-end ${r.win ? 'win' : 'lost'}">${r.win ? '<span class="rays"></span>' : ''}<div class="bt-card">
    <h1>${head}</h1><small>${title(r)}${r.key === 'raid' ? ` · ${fmt(r.score)}` : ''}</small>
    <div class="best">${r.mvp.map((u, i) => `<div class="b${i}" style="--t:${TYPES[u.sp.types[0]].color};--part:${Math.max(0.04, (u.dealt + u.healed) / peak).toFixed(3)}" aria-label="${esc(u.sp.name)}, ${fmt(u.dealt)} dégâts, ${fmt(u.healed)} soins"><span class="card" data-rar="${u.sp.rarity}" data-rank="${S.mons[u.sp.id]?.rank || 1}">${bust(u.sp, u.shiny)}<b>${esc(u.sp.name)}</b></span><span class="tower"><i style="transform:scaleY(${Math.max(0.04, (u.dealt + u.healed) / peak).toFixed(3)})"></i></span><b class="num">${fmt(u.dealt + u.healed)}</b></div>`).join('')}</div>
    ${r.win ? `<div class="haul">${lootHtml(r.loot)}</div>${r.key === 'campaign' ? richer(r.floor) : ''}${heroLine()}` : ''}
    <div class="row"><button class="btn ${r.win && !next && r.key !== 'vague' ? 'main' : 'line'} grow" data-act="leave">${r.key === 'exped' && !r.done || (r.win && !next && r.key !== 'vague') ? 'Continuer' : r.win ? 'Fermer' : 'Retour'}</button>${r.key === 'vague' && r.win ? '<button class="btn main grow" data-act="onward">Continuer</button>' : next ? '<button class="btn main grow" data-act="nextFight">Étage suivant</button>' : r.win || r.key === 'exped' ? '' : `<button class="btn line grow" data-act="fixTeam">Équipe</button><button class="btn main grow" data-act="retry">Réessayer</button>`}</div></div></div>`;
}

action('leave', close);
/** Après une défaite : revoir l'équipe, puis retrouver le même défi au retour. Rien ne se lance tout seul. */
action('fixTeam', () => { const { key, floor, type } = result; close(); action.run('go', { to: 'collection', then: () => prepare(key, floor, type) }); });
/** On repasse par la préparation. */
function again() {
  if (!result) return;
  const { key, floor, type, win } = result;
  clearTimeout(endT); K.leaveBattle(); el = null; result = null;
  if (!prepare(key, win ? floor + 1 : floor, type)) close();
}
action('nextFight', again);
action('retry', again);
action('ult', ({ id }) => { if (K.castUlt(id)) haptic('medium'); });
action('speed', () => { S.settings.speed = { 1: 2, 2: 4, 4: 1 }[S.settings.speed] || 1; markDirty(); buttons(); });
action('autoUlt', () => { S.settings.autoUlt = !S.settings.autoUlt; markDirty(); buttons(); });
action('onward', () => { const n = result.floor + 1; K.leaveBattle(); if (!K.startBattle('vague', n)) close(); });
export function init() { $('#battle').addEventListener('cancel', (e) => { e.preventDefault(); if (C.ctx?.key !== 'prologue') close(); }); }
