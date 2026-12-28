// Runes : trois effets de combat par créature. Sac, amélioration, équipement, recyclage.
import { S } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { fmt } from '../core/formulas.js';
import { RARITY, RARITIES } from '../data/types.js';
import { FX, FX_KEYS, FX_FOR, RUNE_CAP, MAX_RUNE_LEVEL, fxText, recycleValue, runeForce, upgradeCost } from '../data/runes-config.js';
import { ROLES, roleOf } from '../data/skills.js';
import { byId } from '../data/catalog-provider.js';
import * as R from '../systems/runes.js';
import { ownedList } from '../systems/progression.js';
import { $, action, ask, esc, icon, openDialog, closeDialog, monCard, costTxt } from './dom.js';
import { toast } from './toasts.js';

let root = null, shown = 40, current = null;
const f = { kind: '', rarity: '', state: '' };
const mass = { rar: 0 };
const list = () => R.runeList().filter((r) => (!f.kind || r.kind === f.kind) && (!f.rarity || r.rarity === f.rarity) && (!f.state || (f.state === 'free' ? r.on == null : r.on != null))).sort((a, b) => runeForce(b) - runeForce(a));
const row = (r, act = 'rune', extra = '') => `<button class="rune" data-rar="${r.rarity}" data-act="${act}" data-id="${r.uid}" ${extra}><span class="gem">${FX[r.kind].label[0]}</span><span><b>${FX[r.kind].label}</b><br><span class="meta">${fxText(r.kind, runeForce(r))}</span>${r.on != null && byId(r.on) ? `<br><span class="meta">Sur ${esc(byId(r.on).name)}</span>` : ''}${r.lock ? '<br><span class="meta">Verrouillée</span>' : ''}</span><span class="lvl">${r.lvl}</span></button>`;
const sel = (k, label, opts) => `<label class="field">${label}<select id="r-${k}" data-change="runeFilter" data-k="${k}">${opts.map(([v, t]) => `<option value="${v}" ${f[k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;

export function render(view) {
  root = view;
  view.innerHTML = `<div class="stack"><div class="row between"><h1>Runes</h1><span class="row" style="gap:5px"><span style="width:18px">${icon.dust}</span><b class="num">${fmt(S.res.dust)}</b> <small>poussière</small></span></div>
    <p class="small">L'équipement donne la force, les runes donnent un effet en combat. Trois par créature, toutes différentes.</p>
    <div class="tools">${sel('kind', 'Effet', [['', 'Tous'], ...FX_KEYS.map((k) => [k, FX[k].label])])}${sel('rarity', 'Rareté', [['', 'Toutes'], ...RARITIES.map((k) => [k, RARITY[k].label])])}${sel('state', 'État', [['', 'Toutes'], ['free', 'Libres'], ['on', 'Équipées']])}</div>
    <div class="row between"><small>${R.bagSize()} runes sur ${RUNE_CAP}</small><button class="btn line" data-act="mass">Recycler en masse</button></div><div id="rlist"></div></div>`;
  draw();
}
function draw() {
  const l = list();
  $('#rlist', root).innerHTML = l.length ? `<div class="runes">${l.slice(0, shown).map((r) => row(r)).join('')}</div>${l.length > shown ? `<button class="btn full" style="margin-top:12px" data-act="moreRunes">Afficher la suite (${l.length - shown})</button>` : ''}`
    : `<div class="empty">${R.bagSize() ? 'Aucune rune ne correspond à ces filtres.' : 'Aucune rune pour l\'instant. Le Donjon de Runes en donne à chaque victoire.'}<br><button class="btn main" data-act="go" data-to="donjons">Voir les donjons</button></div>`;
}
export const leave = () => { root = null; };

function sheet() {
  const r = S.runes[current];
  if (!r) return '<h2>Rune recyclée</h2>';
  const cost = upgradeCost(r), max = r.lvl >= MAX_RUNE_LEVEL, who = Object.entries(FX_FOR).filter(([, l]) => l.slice(0, 4).includes(r.kind)).map(([k]) => ROLES[k].label.toLowerCase());
  return `<div class="row" data-rar="${r.rarity}"><span class="gem">${FX[r.kind].label[0]}</span><div><h2>${FX[r.kind].label}</h2><p><span class="rar">${RARITY[r.rarity].label}</span> <small>niveau ${r.lvl} sur ${MAX_RUNE_LEVEL}</small></p></div></div>
    <p>${fxText(r.kind, runeForce(r))}.</p>${who.length ? `<p class="small">Conseillée pour : ${who.join(', ')}.</p>` : ''}
    <div class="act"><div><h3>${max ? 'Niveau maximal' : `Niveau ${r.lvl + 1}`}</h3><p class="cost">${max ? '' : `${fxText(r.kind, runeForce({ ...r, lvl: r.lvl + 1 }))}. ${costTxt({ dust: cost })}`}</p></div>${max ? '' : `<button class="btn main" id="rune-up" data-act="runeUp" data-need="dust:${cost}">Améliorer</button>`}</div>
    <div class="row">${r.on != null ? `<button class="btn grow" data-act="runeOff">Retirer de ${esc(byId(r.on)?.name || 'la créature')}</button>` : '<button class="btn grow" data-act="runeTo">Équiper sur…</button>'}<button class="btn line grow" data-act="runeLock">${r.lock ? 'Déverrouiller' : 'Verrouiller'}</button></div>
    ${r.on == null && !r.lock ? `<button class="btn danger" data-act="runeSell">Recycler pour ${fmt(recycleValue(r))} poussière</button>` : ''}`;
}
export function openRune(id) { current = id; if (S.runes[id]) openDialog(sheet); }
action('rune', ({ id }) => openRune(id));
action('runeFilter', ({ k, value }) => { f[k] = value; shown = 40; draw(); });
action('moreRunes', () => { shown += 80; draw(); });
action('runeUp', () => { if (R.upgradeRune(current)) sfx.ok(); else sfx.no(); });
action('runeLock', () => R.toggleLock(current));
action('runeOff', () => R.unequip(current));
action('runeSell', () => { const g = R.recycle([current]); closeDialog(); toast(`+${fmt(g.dust)} poussière`); });
action('runeTo', () => openDialog(() => `<h2>Équiper sur</h2><div class="grid">${ownedList().sort((a, b) => S.team.includes(b.id) - S.team.includes(a.id) || b.rank - a.rank || b.lvl - a.lvl).slice(0, 60).map((m) => monCard(m, { act: 'runeOn', tag: S.team.includes(m.id) ? 'Équipe' : '' })).join('')}</div>`));
action('runeOn', ({ id }) => { R.equip(current, Number(id)); sfx.ok(); openDialog(sheet); });

/* Choix d'une rune depuis la fiche d'une créature : les effets conseillés d'abord. */
action('pickRune', ({ slot, mon }) => openDialog(() => {
  const m = S.mons[mon], want = FX_FOR[roleOf(byId(m.id))], on = m.runes.filter(Boolean).map((u) => S.runes[u].kind);
  const l = R.runeList().filter((r) => r.on == null && !on.includes(r.kind)).sort((a, b) => want.includes(b.kind) - want.includes(a.kind) || runeForce(b) - runeForce(a)).slice(0, 40);
  return `<button class="btn line" data-act="mon" data-id="${m.id}">Revenir à ${esc(byId(m.id).name)}</button><h2>Choisir une rune</h2>${l.length ? `<div class="stack" style="gap:8px">${l.map((r) => row(r, 'runeHere', `data-mon="${m.id}" data-slot="${slot}"`)).join('')}</div>` : '<div class="empty">Aucune rune libre avec un autre effet.<br><button class="btn main" data-act="go" data-to="donjons">Aller au Donjon de Runes</button></div>'}`;
}));
action('runeHere', ({ id, mon, slot }) => { R.equip(id, Number(mon), Number(slot)); sfx.ok(); action.run('mon', { id: mon }); });

const massSheet = () => {
  const l = R.massSelection(mass.rar), dust = l.reduce((s, r) => s + recycleValue(r), 0);
  return `<h2>Recycler en masse</h2><p class="small">Les runes équipées, verrouillées ou déjà améliorées sont gardées.</p>
    <label class="field">Jusqu'à la rareté<select id="m-rar" data-change="massSet">${RARITIES.map((r, i) => `<option value="${i}" ${i === mass.rar ? 'selected' : ''}>${RARITY[r].label}</option>`).join('')}</select></label>
    <button class="btn danger" data-act="massGo" ${l.length ? '' : 'disabled'}>Recycler ${l.length} runes pour ${fmt(dust)} poussière</button>`;
};
action('mass', () => openDialog(massSheet));
action('massSet', ({ value }) => { mass.rar = Number(value); openDialog(massSheet); });
action('massGo', () => {
  const ids = R.massSelection(mass.rar).map((r) => r.uid), go = () => { const g = R.recycle(ids); closeDialog(); toast(`${g.n} runes recyclées, +${fmt(g.dust)} poussière`); sfx.ok(); };
  if (mass.rar >= 3) ask('Des runes légendaires ou mythiques sont incluses. Continuer ?', 'Recycler', go); else go();
});
