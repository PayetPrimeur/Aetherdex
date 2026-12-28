// Exploration à l'écran : lieux et lucioles sur la carte, puzzles, coffres, carte et complétion.
import { S } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { pct } from '../core/formulas.js';
import * as W from '../data/world-config.js';
import * as X from '../data/explore-config.js';
import * as World from '../systems/world.js';
import * as E from '../systems/explore.js';
import { haptic } from '../platform/platform.js';
import * as Art from './world-art.js';
import { $, action, bar, esc, openDialog, closeDialog, dialogOpen, rewardTxt } from './dom.js';
import { lootHtml } from './arena-view.js';
import { toast } from './toasts.js';

const NOTES = ['#8fd8e8', '#ffd98a', '#c9a6ff', '#a6e8a0'];
let live = null;                                         // épreuve en cours sur la carte : { kind, s, … }
let board = null;                                        // puzzle ouvert dans une fenêtre
const clean = (s) => (E.state(s.id) || 0) !== X.OPENABLE;

/* ---------- Ce qu'on peut toucher ---------- */
export function things() {
  const out = [];
  for (const s of E.open()) {
    if (Math.abs(s.y - S.world.y) > 1100) continue;
    const st = E.state(s.id), k = X.KINDS[s.kind], c = E.chestPos(s);
    if (st === X.OPENABLE) { out.push({ id: 'xc-' + s.id, x: c.x, y: c.y, reach: 80, chest: true, name: 'Un coffre', sub: s.name, verb: 'Ouvrir', run: () => openChest(s) }); continue; }
    if (s.kind === 'tresor' && st === X.READ && Math.hypot(s.dig.x - S.world.x, s.dig.y - S.world.y) < 78) out.push({ id: 'xd-' + s.id, x: s.dig.x, y: s.dig.y, reach: 62, dig: true, name: 'De la terre remuée', verb: 'Creuser', run: () => { if (E.solve(s.id)) appear(s); } });
    const busy = live?.s.id === s.id;
    out.push({ id: 'xs-' + s.id, x: s.x, y: s.y, reach: 72, site: s, name: s.name, sub: busy ? 'Épreuve en cours' : k.label, verb: busy && live.kind === 'echo' ? 'Réécouter' : st === X.READ ? 'Relire' : k.verb, run: () => begin(s) });
  }
  return out;
}
export const reserved = () => E.sites().flatMap((s) => [s, ...(s.stones || []), ...(s.dig ? [s.dig] : [])]);

function begin(s) {
  E.see(s.id);
  if (s.kind === 'echo') { live = { kind: 'echo', s, seq: E.echoOf(s), at: 0, t: -0.4, playing: true, on: null, glow: null }; toast('Écoute la suite, puis marche sur les pierres dans le même ordre.'); return; }
  if (s.kind === 'course') { live = { kind: 'course', s, left: s.time, got: new Set() }; sfx.skill(); toast(`${s.fires.length} feux à rattraper, en ${s.time} secondes.`); return; }
  if (s.kind === 'dalles') { if (board?.id !== s.id) board = { id: s.id, s, ...E.dallesOf(s), moves: 0 }; return openDialog(dalles); }
  if (s.kind === 'canal') { if (board?.id !== s.id) board = { id: s.id, s, ...E.canalOf(s) }; return openDialog(canal); }
  if (s.kind === 'enigme') { if (board?.id !== s.id) board = { id: s.id, s, tries: 0, said: '' }; return openDialog(enigme); }
  if (s.kind === 'tresor') { E.readNote(s.id); board = { id: s.id, s }; return openDialog(() => `<div class="talk"><h1>${esc(s.name)}</h1><p class="say paper">${esc(E.note(s))}</p><p class="small">Ta distance au billet s'affiche en haut de l'écran pendant la recherche.</p><button class="btn main full" data-act="close">Je pars chercher</button></div>`); }
}
/** Un puzzle est réussi : le coffre apparaît sur la carte. */
function appear(s) {
  if (dialogOpen()) closeDialog();
  live = null; board = null; sfx.reveal(3); haptic('heavy');
  toast(`${s.name} : un coffre apparaît`, 'legendaire');
}
const finish = (s) => { if (E.solve(s.id)) appear(s); };
function openChest(s) {
  const l = E.openChest(s.id);
  if (!l) return;
  sfx.reveal(3); haptic('medium');
  const p = E.progress(s.zone), n = Object.values(l.poincons).reduce((a, b) => a + b, 0);
  openDialog(() => `<h1>${esc(s.name)}</h1>${lootHtml(l)}<p class="small">Et ${n} poinçons pour la Forge.</p><div class="note"><b>${esc(W.ZONES[s.zone].name)} explorée à ${pct(p.ratio)}</b>${bar(p.ratio)}</div><button class="btn main full" data-act="close">Continuer</button>`);
}

/* ---------- Épreuves jouées en marchant ---------- */
export function tick(p, dt) {
  for (const g of E.glows()) if (Math.abs(g.y - p.y) < 40 && Math.hypot(g.x - p.x, g.y - p.y) < 40 && E.glowFree(g)) {
    const r = E.takeGlow(g); sfx.ok(); haptic(); toast(`Luciole perdue ${r.n} sur ${X.GLOWS} : ${rewardTxt(r.reward)}`, 'rare');
  }
  for (const s of E.open()) if (E.state(s.id) == null && Math.hypot(s.x - p.x, s.y - p.y) < 260) E.see(s.id);
  if (live?.kind === 'echo') echo(p, dt);
  else if (live?.kind === 'course') course(p, dt);
  hud(p);
}
function echo(p, dt) {
  const L = live;
  if (Math.hypot(L.s.x - p.x, L.s.y - p.y) > 330) { live = null; return; }
  if (L.glow && (L.glow.t -= dt) <= 0) L.glow = null;
  if (L.playing) {
    L.t += dt;
    if (L.t >= 0.75 || (L.at === 0 && L.t >= 0 && !L.started)) {
      L.started = true; L.t = 0;
      if (L.at >= L.seq.length) { L.playing = false; L.at = 0; L.on = E.site(L.s.id).stones.findIndex((q) => Math.hypot(q.x - p.x, q.y - p.y) < 34); return; }
      const k = L.seq[L.at++]; L.glow = { k, t: 0.5 }; sfx.tone(k);
    }
    return;
  }
  const k = L.s.stones.findIndex((q) => Math.hypot(q.x - p.x, q.y - p.y) < 34);
  if (k === L.on) return;
  L.on = k;
  if (k < 0) return;
  L.glow = { k, t: 0.5 }; sfx.tone(k); haptic();
  if (k !== L.seq[L.at]) { sfx.no(); toast('La suite se brise. Les pierres recommencent.'); Object.assign(L, { playing: true, at: 0, t: -1.1, started: false }); return; }
  if (++L.at === L.seq.length) finish(L.s);
}
function course(p, dt) {
  const L = live;
  L.left -= dt;
  L.s.fires.forEach((f, i) => { if (!L.got.has(i) && Math.hypot(f.x - p.x, f.y - p.y) < 46) { L.got.add(i); sfx.tone(i % 4); haptic(); } });
  if (L.got.size === L.s.fires.length) return finish(L.s);
  if (L.left <= 0) { live = null; sfx.no(); toast('La flamme s\'est éteinte. Rallume-la pour réessayer.'); }
}
/** Pastille d'aide : chrono de la course, étape des pierres, ou distance au billet. */
function hud(p) {
  const el = $('#hunt');
  let t = '';
  if (live?.kind === 'course') t = `${live.got.size} sur ${live.s.fires.length} feux, ${Math.ceil(live.left)} s`;
  else if (live?.kind === 'echo') t = live.playing ? 'Écoute la suite' : `À toi : ${live.at} sur ${live.seq.length}`;
  else {
    const s = E.open().filter((k) => k.kind === 'tresor' && E.state(k.id) === X.READ).map((k) => [k, Math.hypot(k.x - p.x, k.y - p.y)]).sort((a, b) => a[1] - b[1])[0];
    if (s && s[1] < 620) { const dy = Math.round((p.y - s[0].y) / 10), dx = Math.round((p.x - s[0].x) / 10); t = `${Math.abs(dy)} ${dy < 0 ? 'nord' : 'sud'}, ${Math.abs(dx)} ${dx < 0 ? 'ouest' : 'est'} du billet`; }
  }
  if (el.hidden !== !t) el.hidden = !t;
  if (el.textContent !== t) el.textContent = t;
}

/* ---------- Dessin ---------- */
export function draw({ g, items, lights, inside, clock, calm, baked, mark }) {
  const wave = (k) => (calm ? 0 : Math.sin(clock * 2 + k));
  for (const q of E.glows()) if (inside(q.x, q.y) && E.glowFree(q)) {
    const x = q.x + wave(q.x) * 9, y = q.y - 22 + wave(q.y * 2) * 6;
    items.push([q.y, () => { g.globalAlpha = 0.35; g.fillStyle = '#d9ffb0'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = '#f7ffe2'; g.beginPath(); g.arc(x, y, 3.6, 0, 7); g.fill(); }]);
    lights.push([x, y, 48, 0.7]);
  }
  for (const t of things()) {
    if (!inside(t.x, t.y, 220)) continue;
    if (t.chest) { items.push([t.y, () => { baked(Art.nodeArt('coffre'), t.x, t.y, 1.5); mark(t.x, t.y - 76); }]); lights.push([t.x, t.y - 20, 150, 0.95]); continue; }
    if (t.dig) { items.push([t.y, () => { g.fillStyle = '#6b5140'; g.beginPath(); g.ellipse(t.x, t.y, 27, 11, 0, 0, 7); g.fill(); g.fillStyle = '#846650'; g.beginPath(); g.ellipse(t.x, t.y - 5, 18, 8, 0, 0, 7); g.fill(); }]); continue; }
    const s = t.site, mine = live?.s.id === s.id;
    items.push([s.y, () => { baked(Art.siteArt(s.kind), s.x, s.y); if (E.state(s.id) !== X.READ && !mine) mark(s.x, s.y - Art.siteArt(s.kind).h - 2, '#9fe3e6'); }]);
    lights.push([s.x, s.y - 30, 135, 0.8]);
    if (s.stones) s.stones.forEach((q, i) => {
      const on = mine && live.glow?.k === i;
      items.push([q.y - 14, () => { g.fillStyle = '#4b5562'; g.beginPath(); g.ellipse(q.x, q.y + 3, 33, 15, 0, 0, 7); g.fill(); g.globalAlpha = on ? 1 : 0.42; g.fillStyle = NOTES[i]; g.beginPath(); g.ellipse(q.x, q.y - 1, 25, 11, 0, 0, 7); g.fill(); g.globalAlpha = 1; }]);
      if (on) lights.push([q.x, q.y, 130, 1]); else lights.push([q.x, q.y, 54, 0.55]);
    });
    if (mine && s.fires) s.fires.forEach((f, i) => { if (live.got.has(i)) return; const y = f.y - 20 + wave(i) * 5; items.push([f.y, () => { g.globalAlpha = 0.4; g.fillStyle = '#7fe0ff'; g.beginPath(); g.arc(f.x, y, 17, 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = '#e8fbff'; g.beginPath(); g.arc(f.x, y, 7.5, 0, 7); g.fill(); }]); lights.push([f.x, y, 120, 1]); });
  }
}
/** Pendant la course, la boussole montre le feu le plus proche. */
export function target(p) {
  if (live?.kind !== 'course') return null;
  const f = live.s.fires.filter((_, i) => !live.got.has(i)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  return f && { ...f, text: 'Le feu le plus proche' };
}

/* ---------- Puzzles en fenêtre ---------- */
const frame = (s, body) => `<h1>${esc(s.name)}</h1><p class="small">${X.KINDS[s.kind].how}</p>${body}`;
const dalles = () => frame(board.s, `<div class="tiles" style="--n:${board.size}">${board.board.map((on, i) => `<button id="tile-${i}" data-act="xTile" data-i="${i}" class="${on ? 'on' : ''}" aria-label="Dalle ${i + 1}, ${on ? 'allumée' : 'éteinte'}"></button>`).join('')}</div><button class="btn line full" data-act="xReset">Remettre au départ</button>`);
const stub = (m) => [[1, 'M20 20V0'], [2, 'M20 20H40'], [4, 'M20 20V40'], [8, 'M20 20H0']].filter(([b]) => m & b).map(([, d]) => `<path d="${d}"/>`).join('');
function canal() {
  const { cells, n } = board, on = E.lit(cells, n);
  return frame(board.s, `<div class="tiles roots" style="--n:${n}">${cells.map((m, i) => `<button id="tile-${i}" data-act="xTurn" data-i="${i}" class="${on.has(i) ? 'on' : ''} ${i === 0 ? 'from' : i === n * n - 1 ? 'goal' : ''}" aria-label="Racine ${i + 1}${on.has(i) ? ', éclairée' : ''}"><svg viewBox="0 0 40 40" aria-hidden="true">${stub(m)}<circle cx="20" cy="20" r="${i === 0 || i === n * n - 1 ? 9 : 4}"/></svg></button>`).join('')}</div><p class="small">La source est en haut à gauche, le coffre en bas à droite.</p><button class="btn line full" data-act="xReset">Remettre au départ</button>`);
}
const enigme = () => `<div class="talk"><h1>${esc(board.s.name)}</h1><p class="say">${esc(X.riddleOf(board.s).riddle)}</p>
  ${board.tries ? `<p class="small" role="status">« ${esc(board.said)} » ? Non, souffle la voix.${board.tries >= 2 ? ` <b>Indice :</b> ${esc(X.riddleOf(board.s).hint)}` : ''}${board.tries >= 4 ? ` Le mot commence par « ${X.riddleOf(board.s).answers[0][0].toUpperCase()} » et compte ${X.riddleOf(board.s).answers[0].length} lettres.` : ''}</p>` : ''}
  <label class="field">Ta réponse<input id="riddle" type="text" maxlength="30" autocomplete="off" autocapitalize="off" enterkeyhint="done"></label><button class="btn main full" data-act="xSay">Répondre</button></div>`;
const redraw = (fn) => { const d = $('#dialog'), y = d.scrollTop, id = document.activeElement?.id; openDialog(fn); d.scrollTop = y; if (id) document.getElementById(id)?.focus({ preventScroll: true }); };
/** Laisse voir la solution un instant avant de refermer. */
const win = (s) => { sfx.ok(); board.won = true; setTimeout(() => { if (board?.id === s.id) finish(s); }, 650); };
action('xTile', ({ i }) => { if (!board?.board || board.won) return; board.board = E.press(board.board, board.size, Number(i)); sfx.tone(Number(i) % 4); redraw(dalles); if (board.board.every(Boolean)) win(board.s); });
action('xTurn', ({ i }) => { if (!board?.cells || board.won) return; board.cells = board.cells.map((m, k) => (k === Number(i) ? E.turn(m) : m)); haptic(); redraw(canal); if (E.lit(board.cells, board.n).has(board.n ** 2 - 1)) win(board.s); });
action('xReset', () => { if (!board || board.won) return; const s = board.s, flat = s.kind === 'dalles'; board = { id: s.id, s, ...(flat ? E.dallesOf(s) : E.canalOf(s)) }; redraw(flat ? dalles : canal); });
action('xSay', () => {
  const v = $('#riddle').value.trim();
  if (!v || !board) return;
  if (E.answer(board.s, v)) return finish(board.s);
  board.tries++; board.said = v; sfx.no(); openDialog(enigme); $('#riddle')?.focus();
});
addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'riddle') { e.preventDefault(); action.run('xSay'); } });

/* ---------- Carte et complétion ---------- */
/** Points à montrer sur la carte : lieux déjà vus et pas encore terminés. */
export const mapDots = () => E.open().filter((s) => E.state(s.id) != null).map((s) => (clean(s) ? s : { ...s, ...E.chestPos(s), chest: true }));
export const zoneLine = (i) => `Explorée à ${pct(Math.floor(E.progress(i).ratio * 100) / 100)}`;
export const mapPip = () => E.prizesReady() > 0;
function zoneSheet(i) {
  const z = W.ZONES[i], p = E.progress(i), next = E.nextPrize(i), got = E.claimed(i);
  return `<button class="btn line" data-act="map">Revenir à la carte</button><h1>${esc(z.name)}</h1><div class="row between"><b>Explorée à ${pct(Math.floor(p.ratio * 100) / 100)}</b><small>${p.n} sur ${p.of}</small></div>
    <div class="prize-bar">${bar(p.ratio)}${X.PRIZES.map((k, n) => `<i class="${n < got ? 'got' : p.ratio >= k.at ? 'ready' : ''}" style="left:${k.at * 100}%"></i>`).join('')}</div>
    <ul class="subs">${p.rows.map((r) => `<li class="${r.n === r.of ? 'full' : ''}"><span>${r.label}</span><b class="num">${r.n} sur ${r.of}</b></li>`).join('')}</ul>
    ${X.PRIZES.map((k, n) => `<div class="act"><div><h3>${k.at === 1 ? 'Zone complète' : pct(k.at)}</h3><p class="cost">${rewardTxt(k.reward)}</p></div><button class="btn ${next?.i === n && next.ready ? 'main' : ''}" data-act="xPrize" data-i="${i}" ${next?.i === n && next.ready ? '' : 'disabled'}>${n < got ? 'Reçu' : 'Réclamer'}</button></div>`).join('')}`;
}
export function worldLine() {
  const t = E.total();
  return `<div class="row between"><span>Monde exploré à <b>${pct(Math.floor(t * 100) / 100)}</b></span>${E.worldPrizeReady() ? '<button class="btn main" data-act="xWorld">Réclamer</button>' : ''}</div><p class="small">Toutes les zones complètes : ${rewardTxt(X.WORLD_PRIZE)}. Touche une zone pour voir ce qu'il y reste.</p>`;
}
action('zoneInfo', ({ i }) => openDialog(() => zoneSheet(Number(i))));
action('xPrize', ({ i }) => { const r = E.claimPrize(Number(i)); if (r) { sfx.reveal(3); toast(`+${rewardTxt(r)}`, 'legendaire'); openDialog(() => zoneSheet(Number(i))); } });
action('xWorld', () => { const r = E.claimWorld(); if (r) { sfx.reveal(4); toast(`Monde complet : +${rewardTxt(r)}`, 'mythique'); action.run('map'); } });
