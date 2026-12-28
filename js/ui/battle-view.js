// Écran de bataille plein écran : traduit les événements du moteur en mouvements, jauges et nombres.
import { S, markDirty } from '../core/state.js';
import { on } from '../core/events.js';
import { sfx } from '../core/audio.js';
import { fmt, duration } from '../core/formulas.js';
import { TYPES } from '../data/types.js';
import { STATUS, TYPE_KIT } from '../data/skills.js';
import { DUNGEONS } from '../data/dungeons.js';
import * as K from '../systems/combat.js';
import { haptic } from '../platform/platform.js';
import { $, action, esc, img } from './dom.js';
import { sceneUrl, spriteUrl } from './sprites.js';
import { lootHtml } from './arena-view.js';

const { C } = K;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let el = null, nodes = {}, ctx = null, parts = [], W = 0, H = 0, dpr = 1, prev = 0, chain = 0, result = null, runes = [];

// Position des 6 emplacements, en % du terrain, côté allié. L'ennemi est en miroir.
const POS = [[36, 35], [36, 61], [36, 88], [14, 30], [16, 57], [14, 84]];

const title = (x) => (x.key === 'campaign' ? `Palier ${x.floor}` : x.key === 'raid' ? DUNGEONS.raid.label : `${DUNGEONS[x.key].label}, ${x.key === 'tour' ? 'palier' : 'étage'} ${x.floor}`);

function build() {
  const b = C.battle, d = $('#battle');
  clearTimeout(chain); result = null; parts = [];
  d.innerHTML = `<div class="bt">
    <div class="bt-top"><button class="btn" data-act="leave">Quitter</button><div class="bt-title"><b>${title(C.ctx)}</b><small id="bt-time"></small></div>
      <button class="btn" data-act="speed" id="bt-speed" aria-label="Vitesse"></button><button class="btn" data-act="autoUlt" id="bt-auto"></button></div>
    <div class="bfield" id="field" style='background-image:${sceneUrl(C.ctx.region)}'>
      ${b.units.map((u) => { const [x, y] = POS[u.slot]; return `<div class="unit ${u.side ? 'foe' : 'ally'} ${u.boss ? 'boss' : ''} ${u.shiny ? 'shiny' : ''}" id="u${u.uid}" ${u.side ? `data-act="focus" data-id="${u.uid}"` : ''} style="left:${u.side ? 100 - x : x}%;top:${y}%;z-index:${Math.round(y)}">
        <div class="body"><img src="${esc(spriteUrl(u.sp, u.shiny))}" alt="${esc(u.sp.name)}" draggable="false"></div><div class="st"></div><div class="hp"><i></i><u></u></div>${u.side ? '' : '<div class="en"><i></i></div>'}</div>`; }).join('')}
      <canvas id="bt-fx"></canvas><div class="cut" id="cut" hidden></div></div>
    <div class="ults" id="ults">${b.units.filter((u) => !u.side).sort((p, q) => p.slot - q.slot).map((u) => `<button class="ult" data-act="ult" data-id="${u.uid}" style="--t:${TYPES[u.sp.types[0]].color}" aria-label="Ultime de ${esc(u.sp.name)} : ${TYPE_KIT[u.sp.types[0]].ult}"><span class="ring"></span>${img(u.sp, u.shiny)}</button>`).join('')}</div>
    <div id="bt-end"></div></div>`;
  if (!d.open) d.showModal();
  el = { d, field: $('#field'), time: $('#bt-time'), cut: $('#cut'), fx: $('#bt-fx'), end: $('#bt-end'), ults: [...$('#ults').children] };
  nodes = Object.fromEntries(b.units.map((u) => { const n = $(`#u${u.uid}`); return [u.uid, { n, body: n.querySelector('.body'), hp: n.querySelector('.hp i'), sh: n.querySelector('.hp u'), en: n.querySelector('.en i'), st: n.querySelector('.st'), key: '' }]; }));
  ctx = el.fx.getContext('2d');
  size(); buttons();
}
function size() {
  if (!el) return;
  const b = el.field.getBoundingClientRect();
  W = b.width; H = b.height; dpr = Math.min(2, devicePixelRatio || 1);
  el.fx.width = W * dpr; el.fx.height = H * dpr;
}
function buttons() {
  $('#bt-speed').textContent = `×${S.settings.speed}`;
  $('#bt-auto').textContent = S.settings.autoUlt ? 'Ultimes auto' : 'Ultimes manuels';
  $('#bt-auto').setAttribute('aria-pressed', S.settings.autoUlt);
}
function close() { clearTimeout(chain); K.leaveBattle(); el = null; ctx = null; nodes = {}; result = null; const d = $('#battle'); if (d.open) d.close(); d.innerHTML = ''; }

/* ---------- Événements du moteur ---------- */
const unit = (uid) => C.battle.units.find((u) => u.uid === uid);
function centre(uid) { const u = unit(uid), [x, y] = POS[u.slot]; return [W * (u.side ? 100 - x : x) / 100, H * y / 100 - (u.boss ? 80 : 42)]; }
function play(node, cls) { if (calm.matches) return; node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); }
function float(uid, text, color, px) {
  if (!S.settings.floats || parts.length > 160) return;
  const [x, y] = centre(uid);
  parts.push({ text, color, px, x: x + (Math.random() - 0.5) * 34, y: y - 6 - Math.random() * 18, vx: 0, vy: -62, g: 40, life: 0.85, max: 0.85 });
}
function burst(uid, n, color, power = 1) {
  if (calm.matches || parts.length > 160) return;
  const [x, y] = centre(uid);
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (40 + Math.random() * 150) * power; parts.push({ color, r: 1.5 + Math.random() * 3, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 120, life: 0.45, max: 0.45 }); }
}
function trail(from, to, color) {
  if (calm.matches) return;
  const [ax, ay] = centre(from), [bx, by] = centre(to);
  for (let i = 0; i < 9; i++) { const k = i / 9; parts.push({ color, r: 4 - k * 2, x: ax + (bx - ax) * k, y: ay + (by - ay) * k - Math.sin(k * 3.14) * 26, vx: 0, vy: 0, g: 0, life: 0.16 + k * 0.16, max: 0.32 }); }
}
on('battle', (events) => {
  if (!el) return;
  let sound = false;
  for (const e of events) {
    const nd = nodes[e.u];
    if (!nd) continue;
    if (e.t === 'act') {
      const u = unit(e.u), color = TYPES[u.sp.types[0]].color;
      play(nd.body, e.kind === 'ult' ? 'rise' : 'lunge');
      if (e.kind === 'ult') {
        sfx.skill(); haptic('medium');
        el.cut.hidden = false; el.cut.className = `cut ${u.side ? 'right' : ''}`; el.cut.style.setProperty('--t', color);
        el.cut.innerHTML = `${img(u.sp, u.shiny)}<div><b>${esc(e.name)}</b><small>${esc(u.sp.name)}</small></div>`;
        play(el.cut, 'show'); clearTimeout(el.cutT);
        el.cutT = setTimeout(() => { if (el) el.cut.hidden = true; }, 900 / Math.min(2, S.settings.speed));
      }
    }
    if (e.t === 'hit') {
      play(nd.body, 'hurt');
      const from = e.by && unit(e.by), color = from ? TYPES[from.sp.types[0]].color : '#d9a0ff';
      if (from) trail(e.by, e.u, color);
      burst(e.u, e.crit ? 12 : 5, color);
      float(e.u, fmt(e.v), e.dot ? '#d9a0ff' : e.crit ? '#ffd257' : e.aff > 1 ? '#ffc3a8' : e.aff < 1 ? '#a9bcc0' : '#ffffff', e.crit ? 25 : e.dot ? 14 : 18);
      if (!sound) { sfx.hit(e.crit); sound = true; }
      if (e.crit && S.settings.shake) play(el.field, 'shake');
    }
    if (e.t === 'heal') { float(e.u, `+${fmt(e.v)}`, '#8fe0a0', 17); burst(e.u, 4, '#8fe0a0', 0.5); }
    if (e.t === 'shield') burst(e.u, 5, '#cfe4ff', 0.6);
    if (e.t === 'stun') float(e.u, 'Étourdi', '#ffe07a', 15);
    if (e.t === 'dead') { nd.n.classList.add('dead'); burst(e.u, 22, '#f3e7c6', 1.2); sfx.kill(); }
  }
});

/* ---------- Rendu par image ---------- */
export function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
  if (!el || !C.battle) return;
  const b = C.battle;
  const left = `${Math.max(0, Math.ceil(b.time - b.t))} s${b.endless ? `, ${fmt(b.score)} dégâts` : ''}`;
  if (el.time.textContent !== left) el.time.textContent = left;
  for (const u of b.units) {
    const nd = nodes[u.uid];
    nd.hp.style.transform = `scaleX(${u.hp / u.max})`;
    nd.sh.style.transform = `scaleX(${Math.min(1, u.shield / u.max)})`;
    if (nd.en) nd.en.style.transform = `scaleX(${u.energy / 100})`;
    const key = u.st.map((s) => s.k).join() + (b.focus === u.uid ? '*' : '');
    if (key !== nd.key) {
      nd.key = key;
      nd.n.classList.toggle('marked', b.focus === u.uid);
      nd.st.innerHTML = u.st.map((s) => `<i style="background:${STATUS[s.k].icon}" title="${STATUS[s.k].label}"></i>`).join('');
    }
  }
  for (const n of el.ults) {
    const u = unit(n.dataset.id), ready = u.alive && u.energy >= 100;
    n.style.setProperty('--e', `${u.energy * 3.6}deg`);
    if (n.classList.contains('ready') !== ready) n.classList.toggle('ready', ready);
    if (n.classList.contains('off') === u.alive) n.classList.toggle('off', !u.alive);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  parts = parts.filter((p) => (p.life -= dt) > 0);
  for (const p of parts) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt;
    ctx.globalAlpha = Math.min(1, p.life / p.max * 2);
    if (p.text) { ctx.font = /^[+\d]/.test(p.text) ? `400 ${p.px}px 'Share Tech Mono', monospace` : `600 ${p.px}px 'Chakra Petch', sans-serif`; ctx.lineWidth = 3.5; ctx.strokeStyle = '#0d1a20'; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); }
    else { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * p.life / p.max, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}

/* ---------- Fin de combat ---------- */
on('battleStart', build);
on('battleEnd', (r) => {
  if (!el) return;
  result = r; runes = r.loot.runes;
  const next = r.win && (r.key === 'campaign' || r.key === 'tour');
  sfx.reveal(r.win ? 3 : 0); haptic(r.win ? 'heavy' : 'medium');
  const head = r.key === 'raid' ? (r.record ? 'Nouveau record' : 'Raid terminé') : r.win ? 'Victoire' : r.reason === 'time' ? 'Temps écoulé' : 'Défaite';
  const top = r.mvp[0], peak = Math.max(1, top.dealt + top.healed);
  el.end.innerHTML = `<div class="bt-end ${r.win ? 'win' : ''}"><div class="bt-card">
    <h1>${head}</h1><p class="small">${title(r)}, ${duration(r.time)}${r.key === 'raid' ? `. ${fmt(r.score)} dégâts, rang ${r.tier}` : ''}</p>
    ${r.win ? lootHtml(r.loot) : '<p>Monte des niveaux, équipe des runes, ou change de formation. Ouvrir le coffre de veille aide aussi. Cette défaite ne t\'a rien coûté.</p>'}
    <ul class="mvp">${r.mvp.slice(0, 6).map((u) => `<li>${img(u.sp, u.shiny)}<div class="bar"><i style="transform:scaleX(${((u.dealt + u.healed) / peak).toFixed(3)});background:${TYPES[u.sp.types[0]].color}"></i></div><small>${fmt(u.dealt)}${u.healed >= 1 ? ` et ${fmt(u.healed)} soins` : ''}</small></li>`).join('')}</ul>
    ${next ? `<label class="check"><input type="checkbox" data-change="chainSet" ${S.settings.chain ? 'checked' : ''}> Enchaîner automatiquement</label>` : ''}
    <div class="row"><button class="btn line grow" data-act="leave">${r.win ? 'Fermer' : 'Retour'}</button>${next ? '<button class="btn main grow" data-act="nextFight">Palier suivant</button>' : r.win ? '' : `<button class="btn main grow" data-act="retry">Réessayer</button>`}</div></div></div>`;
  if (next && S.settings.chain) chain = setTimeout(nextFight, 1600);
});
function nextFight() {
  if (!result) return;
  const { key, floor, type, win } = result, to = win ? floor + 1 : floor, why = K.blocker(key, to);
  if (why) return close();
  K.leaveBattle(); K.startBattle(key, to, type);
}
export const battleRunes = () => runes;

action('leave', close);
action('nextFight', nextFight);
action('retry', nextFight);
action('ult', ({ id }) => { if (K.castUlt(id)) haptic('medium'); });
action('focus', ({ id }) => { K.setFocus(id); haptic(); });
action('speed', () => { S.settings.speed = { 1: 2, 2: 4, 4: 1 }[S.settings.speed] || 1; markDirty(); buttons(); });
action('autoUlt', () => { S.settings.autoUlt = !S.settings.autoUlt; markDirty(); buttons(); });
action('chainSet', ({ value }) => { S.settings.chain = value; clearTimeout(chain); markDirty(); });
addEventListener('resize', size);
export function init() { $('#battle').addEventListener('cancel', (e) => { e.preventDefault(); close(); }); }
