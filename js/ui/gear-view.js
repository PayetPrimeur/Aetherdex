// Objets : coffre, filtres, fiche, accordage, choix d'une pièce, recyclage.
import { S } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { fmt, pct } from '../core/formulas.js';
import * as G from '../data/gear-config.js';
import { byId } from '../data/catalog-provider.js';
import * as Gear from '../systems/gear.js';
import { ownedList } from '../systems/progression.js';
import { $, action, ask, esc, openDialog, closeDialog, monCard, costTxt } from './dom.js';
import { toast } from './toasts.js';

let root = null, shown = 40, current = null, last = null;
const f = { slot: '', vein: '', set: '', sort: 'tier' };
const mass = { tier: 2, q: 0.55 };

/** Onglets communs aux runes et aux objets. */
export const tabs = (on) => `<div class="seg" style="justify-self:start">${[['runes', 'Runes'], ['objets', 'Objets']].map(([k, t]) => `<button data-act="go" data-to="${k}" aria-pressed="${k === on}">${t}</button>`).join('')}</div>`;
export const veinTag = (v) => `<span class="type" style="--t:${G.VEINS[v].color}">${G.VEINS[v].label}</span>`;
const kind = (t) => (t.fam ? G.FAMILIES[t.fam].label : G.SLOTS[t.slot].label);
export function gearRow(it, act = 'gear', extra = '', note = '') {
  const t = G.GEAR[it.tpl], q = G.qualityOf(it);
  return `<button class="rune" data-rar="${q.rar}" data-act="${act}" data-id="${it.uid}" ${extra}><span class="gem">${it.tier}</span><span><b>${esc(t.name)}</b><br><span class="meta">${kind(t)} ${G.VEINS[t.vein].label}${t.set ? `, ${esc(G.GEAR_SETS[t.set].label)}` : ''}${note ? `, ${note}` : it.on != null && byId(it.on) ? `, sur ${esc(byId(it.on).name)}` : ''}${it.lock ? ', verrouillé' : ''}</span></span><span class="rar small">${q.label}</span></button>`;
}
const list = () => {
  const by = { tier: (a, b) => b.tier - a.tier || G.qualityOf(b).q - G.qualityOf(a).q, q: (a, b) => G.qualityOf(b).q - G.qualityOf(a).q, fresh: (a, b) => (a.uid < b.uid ? 1 : -1) }[f.sort];
  return Gear.gearList().filter((i) => { const t = G.GEAR[i.tpl]; return (!f.slot || t.slot === Number(f.slot)) && (!f.vein || t.vein === f.vein) && (!f.set || t.set === f.set); }).sort(by);
};
const sel = (k, label, opts) => `<label class="field">${label}<select id="g-${k}" data-change="gearFilter" data-k="${k}">${opts.map(([v, t]) => `<option value="${v}" ${f[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;

export function render(view) {
  root = view;
  view.innerHTML = `<div class="stack">${tabs('objets')}<div class="row between"><h1>Objets</h1><span><b>${fmt(S.res.eclats)}</b> <small>éclats</small></span></div>
    <p class="small">Coffre : ${Gear.gearList().length} sur ${G.GEAR_CAP}. Chaque objet a ses propres jets, de terne à parfait.</p>
    <div class="tools">${sel('slot', 'Emplacement', [['', 'Tous'], ...G.SLOTS.map((s, i) => [String(i), s.label])])}${sel('vein', 'Veine', [['', 'Toutes'], ...G.VEIN_KEYS.map((v) => [v, G.VEINS[v].label])])}${sel('set', 'Panoplie', [['', 'Toutes'], ...Object.entries(G.GEAR_SETS).map(([k, s]) => [k, s.label])])}${sel('sort', 'Trier par', [['tier', 'Palier'], ['q', 'Qualité'], ['fresh', 'Récents']])}</div>
    <button class="btn line" data-act="gearMass">Recycler en masse</button><div id="glist"></div></div>`;
  draw();
}
function draw() {
  const l = list();
  $('#glist', root).innerHTML = l.length
    ? `<div class="runes">${l.slice(0, shown).map((i) => gearRow(i)).join('')}</div>${l.length > shown ? `<button class="btn full" style="margin-top:12px" data-act="moreGear">Afficher la suite (${l.length - shown})</button>` : ''}`
    : `<div class="empty">${Gear.gearList().length ? 'Aucun objet ne correspond à ces filtres.' : 'Aucun objet pour l\'instant. La Forge engloutie en donne à chaque victoire.'}<br><button class="btn main" data-act="go" data-to="donjons">Voir les donjons</button></div>`;
}
export const leave = () => { root = null; };

/* ---------- Fiche ---------- */
const lines = (arr, tier) => arr.map(([k, w]) => `${G.STAT_NAME[k]} ${G.statText(k, G.setValue(k, w, tier))}`).join(', ');
function sheet() {
  const it = S.gear[current];
  if (!it) return '<h2>Objet recyclé</h2>';
  const t = G.GEAR[it.tpl], q = G.qualityOf(it), set = G.GEAR_SETS[t.set], cost = G.tuneCost(it);
  return `<div class="row" data-rar="${q.rar}"><span class="gem">${it.tier}</span><div><h2>${esc(t.name)}</h2><p><span class="rar">${q.label}</span> ${kind(t)} ${veinTag(t.vein)} <small>niveau ${G.REQ_LEVEL[it.tier]}</small></p></div></div>
    ${t.fam ? `<div class="note">${G.FAMILIES[t.fam].fx}. ${G.FAMILIES[t.fam].beast ? 'Pour les monstres.' : 'Pour les humanoïdes.'}</div>` : ''}
    <div>${t.stats.map(([k, w], i) => `<div class="act ${last?.hit === i ? 'flash' : ''}"><div><b>${G.STAT_NAME[k]} ${G.statText(k, G.gearValue(k, w, it.tier, it.rolls[i]))}</b><br><small>au mieux ${G.statText(k, G.gearValue(k, w, it.tier, 1))}</small></div>${it.rolls[i] >= 1 ? '<small>Parfait</small>' : `<button class="btn" style="min-width:0" id="tune-${i}" data-act="tune" data-i="${i}" data-need="eclats:${cost}">Accorder</button>`}</div>`).join('')}</div>
    <p class="small">Accorder coûte ${costTxt({ eclats: cost })} : ${pct(G.TUNE.chance)} de chance de monter la stat choisie. Sinon, une autre baisse un peu.</p>
    ${set ? `<div class="note"><b>${esc(set.label)}</b><br>2 pièces : ${lines(set.two, it.tier)}<br>3 pièces : ${lines(set.three, it.tier)}</div>` : ''}
    <div class="row">${it.on != null ? `<button class="btn grow" data-act="gearOff">Retirer de ${esc(byId(it.on)?.name || 'la créature')}</button>` : '<button class="btn main grow" data-act="gearTo">Équiper sur…</button>'}<button class="btn line grow" data-act="gearLock">${it.lock ? 'Déverrouiller' : 'Verrouiller'}</button></div>
    ${it.on == null && !it.lock ? `<button class="btn danger" data-act="gearSell">Recycler pour ${G.gearRecycle(it)} éclats</button>` : ''}`;
}
action('gear', ({ id }) => { current = id; last = null; openDialog(sheet); });
action('gearFilter', ({ k, value }) => { f[k] = value; shown = 40; draw(); });
action('moreGear', () => { shown += 80; draw(); });
action('tune', ({ i }) => {
  const r = Gear.tuneGear(current, Number(i));
  if (!r) return sfx.no();
  last = r;
  if (r.ok) sfx.ok(); else { sfx.no(); toast(r.hit == null ? 'Raté, sans dégât.' : 'Raté : une autre stat a baissé.'); }
});
action('gearLock', () => Gear.lockGear(current));
action('gearOff', () => Gear.unequipGear(current));
action('gearSell', () => { const g = Gear.recycleGear([current]); closeDialog(); toast(`+${g.eclats} éclats`); });
action('gearTo', () => {
  const it = S.gear[current];
  openDialog(() => { const l = ownedList().filter((m) => !Gear.gearBlocker(it, m)).sort((a, b) => S.team.includes(b.id) - S.team.includes(a.id) || b.lvl - a.lvl).slice(0, 60);
    return `<h2>Équiper sur</h2>${l.length ? `<div class="grid">${l.map((m) => monCard(m, { act: 'gearOn', tag: S.team.includes(m.id) ? 'Équipe' : '' })).join('')}</div>` : `<div class="empty">Aucune créature ne peut le porter : niveau ${G.REQ_LEVEL[it.tier]} requis.</div>`}`; });
});
action('gearOn', ({ id }) => { if (Gear.equipGear(current, Number(id))) sfx.ok(); openDialog(sheet); });

/* Choix d'une pièce depuis la fiche d'une créature */
action('pickGear', ({ slot, mon }) => openDialog(() => {
  const m = S.mons[mon], l = Gear.gearList().filter((i) => G.GEAR[i.tpl].slot === Number(slot) && i.on == null).map((i) => [i, Gear.gearBlocker(i, m)])
    .sort((a, b) => !!a[1] - !!b[1] || b[0].tier - a[0].tier || G.qualityOf(b[0]).q - G.qualityOf(a[0]).q).slice(0, 40);
  return `<h2>${G.SLOTS[slot].label}</h2>${l.length ? `<div class="stack" style="gap:8px">${l.map(([i, why]) => gearRow(i, 'gearHere', `data-mon="${mon}" ${why ? 'disabled' : ''}`, why || '')).join('')}</div>` : '<div class="empty">Aucun objet libre pour cet emplacement.<br><button class="btn main" data-act="go" data-to="donjons">Aller à la Forge engloutie</button></div>'}`;
}));

/* Recyclage en masse */
const massSheet = () => {
  const l = Gear.massGear(mass.tier, mass.q), n = l.reduce((s, i) => s + G.gearRecycle(i), 0);
  return `<h2>Recycler en masse</h2><p class="small">Les objets équipés, verrouillés ou déjà accordés sont épargnés.</p><div class="tools">
    <label class="field">Palier maximal<select id="gm-tier" data-change="gearMassSet" data-k="tier">${[1, 2, 3, 4, 5, 6].map((x) => `<option ${x === mass.tier ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
    <label class="field">Qualité<select id="gm-q" data-change="gearMassSet" data-k="q">${[[0.35, 'Ternes'], [0.55, 'Jusqu\'à Correct'], [0.75, 'Jusqu\'à Beau'], [2, 'Toutes']].map(([v, t]) => `<option value="${v}" ${v === mass.q ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
    <button class="btn danger" data-act="gearMassGo" ${l.length ? '' : 'disabled'}>Recycler ${l.length} objets pour ${fmt(n)} éclats</button>`;
};
action('gearMass', () => openDialog(massSheet));
action('gearMassSet', ({ k, value }) => { mass[k] = Number(value); openDialog(massSheet); });
action('gearMassGo', () => {
  const ids = Gear.massGear(mass.tier, mass.q).map((i) => i.uid), go = () => { const g = Gear.recycleGear(ids); closeDialog(); toast(`${g.n} objets recyclés, +${fmt(g.eclats)} éclats`); sfx.ok(); };
  if (mass.q > 0.75) ask('Des objets superbes ou parfaits sont peut-être inclus. Continuer ?', 'Recycler', go); else go();
});
