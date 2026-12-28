// Runes : sac, filtres, tri, amélioration, équipement, recyclage en masse.
import { S } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { fmt, pct } from '../core/formulas.js';
import { RARITY, RARITIES } from '../data/types.js';
import { SETS, RUNE_STATS, RUNE_CAP, MAX_RUNE_LEVEL, mainValue, upgradeCost, upgradeChance, recycleValue } from '../data/runes-config.js';
import { byId } from '../data/catalog-provider.js';
import * as R from '../systems/runes.js';
import { ownedList } from '../systems/progression.js';
import { $, action, ask, esc, icon, openDialog, closeDialog, monCard, costTxt } from './dom.js';
import { tabs } from './gear-view.js';
import { toast } from './toasts.js';

let root = null, shown = 40, current = null, last = null;
const f = { slot: '', set: '', state: '', sort: 'score' };
const mass = { rar: 1, grade: 3 };

const list = () => {
  const by = { score: (a, b) => R.runeScore(b) - R.runeScore(a), lvl: (a, b) => b.lvl - a.lvl, grade: (a, b) => b.grade - a.grade || R.runeScore(b) - R.runeScore(a), fresh: (a, b) => (a.uid < b.uid ? 1 : -1) }[f.sort];
  return R.runeList().filter((r) => (!f.slot || r.slot === Number(f.slot)) && (!f.set || r.set === f.set)
    && (!f.state || (f.state === 'free' ? r.on == null : f.state === 'on' ? r.on != null : r.lock))).sort(by);
};
const row = (r, act = 'rune', extra = '') => `<button class="rune" data-rar="${r.rarity}" data-act="${act}" data-id="${r.uid}" ${extra}>
  <span class="gem">${r.slot}</span><span><b>${SETS[r.set].label}</b> <span class="stars">${'★'.repeat(r.grade)}</span><br><span class="meta">${RUNE_STATS[r.main].label} <em>${R.runeValue(r.main, mainValue(r))}</em>${r.on != null && byId(r.on) ? `, sur ${esc(byId(r.on).name)}` : ''}${r.lock ? ', verrouillée' : ''}</span></span><span class="lvl">+${r.lvl}</span></button>`;
const sel = (k, label, opts) => `<label class="field">${label}<select id="r-${k}" data-change="runeFilter" data-k="${k}">${opts.map(([v, t]) => `<option value="${v}" ${f[k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;

export function render(view) {
  root = view;
  view.innerHTML = `<div class="stack">${tabs('runes')}
    <div class="row between"><h1>Runes</h1><span class="row" style="gap:5px">${`<span style="width:18px">${icon.dust}</span>`}<b>${fmt(S.res.dust)}</b> <small>poussière</small></span></div>
    <p class="small">Sac : ${R.bagSize()} sur ${RUNE_CAP}. Un set de 4 et un set de 2 tiennent sur une même créature.</p>
    <div class="tools">
      ${sel('slot', 'Emplacement', [['', 'Tous'], ...[1, 2, 3, 4, 5, 6].map((n) => [String(n), String(n)])])}
      ${sel('set', 'Set', [['', 'Tous'], ...Object.entries(SETS).map(([k, s]) => [k, s.label])])}
      ${sel('state', 'État', [['', 'Toutes'], ['free', 'Libres'], ['on', 'Équipées'], ['lock', 'Verrouillées']])}
      ${sel('sort', 'Trier par', [['score', 'Qualité'], ['lvl', 'Niveau'], ['grade', 'Étoiles'], ['fresh', 'Récentes']])}
    </div>
    <button class="btn line" data-act="mass">Recycler en masse</button>
    <div id="rlist"></div></div>`;
  draw();
}
function draw() {
  const l = list();
  $('#rlist', root).innerHTML = l.length
    ? `<div class="runes">${l.slice(0, shown).map((r) => row(r)).join('')}</div>${l.length > shown ? `<button class="btn full" style="margin-top:12px" data-act="moreRunes">Afficher la suite (${l.length - shown})</button>` : ''}`
    : `<div class="empty">${R.bagSize() ? 'Aucune rune ne correspond à ces filtres.' : 'Aucune rune pour l\'instant. Le Donjon de Runes en donne à chaque victoire.'}<br><button class="btn main" data-act="go" data-to="donjons">Voir les donjons</button></div>`;
}
export const leave = () => { root = null; };

/* ---------- Fiche de rune ---------- */
function sheet() {
  const r = S.runes[current];
  if (!r) return '<h2>Rune recyclée</h2>';
  const cost = upgradeCost(r), max = r.lvl >= MAX_RUNE_LEVEL;
  return `<div class="row" data-rar="${r.rarity}"><span class="gem">${r.slot}</span><div><h2>Rune ${SETS[r.set].label} +${r.lvl}</h2><p><span class="rar">${RARITY[r.rarity].label}</span> <span class="stars">${'★'.repeat(r.grade)}</span></p></div></div>
    <p class="small">Set de ${SETS[r.set].size} : ${SETS[r.set].desc}</p>
    <div class="row between"><b>${RUNE_STATS[r.main].label}</b><span class="figure" style="font-size:26px">${R.runeValue(r.main, mainValue(r))}</span></div>
    <ul class="subs">${r.subs.map((s) => `<li class="${last?.k === s.k ? 'flash' : ''}"><span>${RUNE_STATS[s.k].label}</span><b>${R.runeValue(s.k, s.v)}</b></li>`).join('') || '<li><small>Une sous-stat apparaît tous les 3 niveaux.</small></li>'}</ul>
    <div class="act"><div><h3>${max ? 'Niveau maximal' : `Améliorer à +${r.lvl + 1}`}</h3><p class="cost">${max ? 'Stat principale +20 %' : `${costTxt({ dust: cost })}, réussite ${pct(upgradeChance(r.lvl))}`}</p></div>
      ${max ? '' : `<button class="btn main" id="rune-up" data-act="runeUp" data-need="dust:${cost}">Améliorer</button>`}</div>
    <div class="row">${r.on != null ? `<button class="btn grow" data-act="runeOff">Retirer de ${esc(byId(r.on)?.name || 'la créature')}</button>` : '<button class="btn grow" data-act="runeTo">Équiper sur…</button>'}<button class="btn line grow" data-act="runeLock">${r.lock ? 'Déverrouiller' : 'Verrouiller'}</button></div>
    ${r.on == null && !r.lock ? `<button class="btn danger" data-act="runeSell">Recycler pour ${recycleValue(r)} poussière</button>` : ''}`;
}
export function openRune(id) { current = id; last = null; S.runes[id].fresh = false; openDialog(sheet); }

action('rune', ({ id }) => openRune(id));
action('runeFilter', ({ k, value }) => { f[k] = value; shown = 40; draw(); });
action('moreRunes', () => { shown += 80; draw(); });
action('runeUp', () => {
  last = null;
  const r = R.upgradeRune(current);
  if (!r) return sfx.no();
  if (r.ok) { last = r.gain; sfx.ok(); if (r.gain) openDialogKeep(); } else { sfx.no(); toast('Échec : la rune reste intacte.'); }
});
const openDialogKeep = () => { const d = $('#dialog'), t = d.scrollTop; openDialog(sheet); d.scrollTop = t; };
action('runeLock', () => R.toggleLock(current));
action('runeOff', () => R.unequip(current));
action('runeSell', () => { const g = R.recycle([current]); closeDialog(); toast(`+${g.dust} poussière`); });
action('runeTo', () => openDialog(() => `<h2>Équiper sur</h2><div class="grid">${ownedList().sort((a, b) => S.team.includes(b.id) - S.team.includes(a.id) || b.stars - a.stars || b.lvl - a.lvl).slice(0, 60).map((m) => monCard(m, { act: 'runeOn', tag: S.team.includes(m.id) ? 'Équipe' : '' })).join('')}</div>`));
action('runeOn', ({ id }) => { R.equip(current, Number(id)); sfx.ok(); openDialog(sheet); });

/* Choix d'une rune pour un emplacement, depuis la fiche d'une créature */
action('pickRune', ({ slot, mon }) => openDialog(() => {
  const l = R.runeList().filter((r) => r.slot === Number(slot) && r.on == null).sort((a, b) => R.runeScore(b) - R.runeScore(a)).slice(0, 40);
  return `<h2>Emplacement ${slot}</h2>${l.length ? `<div class="stack" style="gap:8px">${l.map((r) => row(r, 'equipHere', `data-mon="${mon}"`)).join('')}</div>` : '<div class="empty">Aucune rune libre pour cet emplacement.<br><button class="btn main" data-act="go" data-to="donjons">Aller au Donjon de Runes</button></div>'}`;
}));

/* ---------- Recyclage en masse ---------- */
const massSheet = () => {
  const sel2 = R.massSelection(mass.rar, mass.grade), dust = sel2.reduce((s, r) => s + recycleValue(r), 0);
  return `<h2>Recycler en masse</h2><p class="small">Les runes équipées, verrouillées ou déjà améliorées ne sont jamais touchées.</p>
    <div class="tools"><label class="field">Rareté maximale<select id="m-rar" data-change="massSet" data-k="rar">${RARITIES.map((r, i) => `<option value="${i}" ${i === mass.rar ? 'selected' : ''}>${RARITY[r].label}</option>`).join('')}</select></label>
    <label class="field">Étoiles maximales<select id="m-grade" data-change="massSet" data-k="grade">${[1, 2, 3, 4, 5, 6].map((n) => `<option ${n === mass.grade ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <button class="btn danger" data-act="massGo" ${sel2.length ? '' : 'disabled'}>Recycler ${sel2.length} runes pour ${fmt(dust)} poussière</button>`;
};
action('mass', () => openDialog(massSheet));
action('massSet', ({ k, value }) => { mass[k] = Number(value); openDialog(massSheet); });
action('massGo', () => {
  const ids = R.massSelection(mass.rar, mass.grade).map((r) => r.uid);
  const go = () => { const g = R.recycle(ids); closeDialog(); toast(`${g.n} runes recyclées, +${fmt(g.dust)} poussière`); sfx.ok(); };
  if (mass.rar >= 3) ask('Des runes légendaires ou mythiques sont incluses. Continuer ?', 'Recycler', go); else go();
});
