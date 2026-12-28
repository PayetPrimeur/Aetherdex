// La Forge : coffre d'équipement, fiche d'une pièce, renfort, fusion, poinçons et bris.
import { S } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { fmt, pct, levelCap, RANKS, MAX_RANK } from '../core/formulas.js';
import { RARITY, RARITIES } from '../data/types.js';
import { FX, fxText } from '../data/runes-config.js';
import * as G from '../data/gear-config.js';
import { byId } from '../data/catalog-provider.js';
import * as E from '../systems/gear.js';
import { canPay, ownedList } from '../systems/progression.js';
import { $, action, ask, esc, openDialog, closeDialog, monCard, costTxt, rankTxt, slotIcon } from './dom.js';
import { toast } from './toasts.js';

let root = null, shown = 40, current = null, last = null, back = null;
const f = { slot: '', rarity: '', set: '', sort: 'rar' };
const mass = { rank: 0 };
const rankOf = (it) => RARITY[G.tplOf(it).rarity].rank;

/** Ligne d'un objet, réutilisée par le coffre et le choix d'une pièce. */
export function gearRow(it, act = 'gear', extra = '') {
  const t = G.tplOf(it), on = it.on != null && byId(it.on);
  return `<button class="rune" data-rar="${t.rarity}" data-act="${act}" data-id="${it.uid}" ${extra}><span class="gem">${slotIcon[t.slot]}</span><span><b>${esc(t.name)}</b> ${it.rank > 1 ? rankTxt(it.rank) : ''}<br>
    <span class="meta">${G.gearLines(it).slice(0, 3).map((l) => `${G.STATS[l.k].label} <em class="${l.v < 0 ? 'neg' : ''}">${G.statText(l.k, l.v)}</em>`).join(', ')}</span><br><span class="meta">${G.qualityOf(it).label}${on ? `, sur ${esc(on.name)}` : ''}${it.lock ? ', verrouillé' : ''}</span></span><span class="lvl">${it.lvl}</span></button>`;
}
const SORT = { rar: (a, b) => rankOf(b) - rankOf(a) || b.rank - a.rank || b.lvl - a.lvl, lvl: (a, b) => b.lvl - a.lvl || rankOf(b) - rankOf(a), q: (a, b) => G.qualityOf(b).q - G.qualityOf(a).q, fresh: (a, b) => (a.uid < b.uid ? 1 : -1) };
const list = () => E.gearList().filter((i) => { const t = G.tplOf(i); return (!f.slot || t.slot === Number(f.slot)) && (!f.rarity || t.rarity === f.rarity) && (!f.set || t.set === f.set); }).sort(SORT[f.sort]);
const sel = (k, label, opts) => `<label class="field">${label}<select id="g-${k}" data-change="gearFilter" data-k="${k}">${opts.map(([v, x]) => `<option value="${v}" ${f[k] === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
const punches = () => Object.entries(S.res.poincons).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);

export function render(view) {
  root = view;
  const p = punches(), open = view.querySelector('details')?.open;
  view.innerHTML = `<div class="stack"><div class="row between"><h1>Équipement</h1><span><b class="num">${fmt(S.res.eclats)}</b> <small>éclats</small></span></div>
    <button class="btn main full" data-act="teamGear">Équiper toute l'équipe</button>
    <details class="panel" ${open ? 'open' : ''}><summary><b>Poinçons</b> <small>${p.reduce((n, [, v]) => n + v, 0)} en réserve</small></summary><div class="stack" style="margin-top:10px;gap:10px"><p class="small">Un poinçon retouche une statistique d'une pièce. Briser une pièce rend des poinçons de ses propres statistiques. Tu peux aussi en presser un pour ${G.PRESS_COST} éclats.</p>
      <div class="punches">${Object.entries(G.STATS).map(([k, s]) => `<button data-act="press" data-k="${k}" data-need="eclats:${G.PRESS_COST}"><b class="num">${S.res.poincons[k] || 0}</b><small>${s.label}</small></button>`).join('')}</div></div></details>
    <div class="tools">${sel('slot', 'Emplacement', [['', 'Tous'], ...G.SLOTS.map((s, i) => [String(i), s.label])])}${sel('rarity', 'Rareté', [['', 'Toutes'], ...RARITIES.map((k) => [k, RARITY[k].label])])}${sel('set', 'Panoplie', [['', 'Toutes'], ...Object.entries(G.GEAR_SETS).map(([k, s]) => [k, s.label])])}${sel('sort', 'Trier par', [['rar', 'Rareté'], ['lvl', 'Niveau'], ['q', 'Qualité des jets'], ['fresh', 'Récents']])}</div>
    <div class="row between"><small>${E.gearList().length} pièces sur ${G.GEAR_CAP}</small><button class="btn line" data-act="gearMass">Briser en masse</button></div>
    <div id="glist"></div></div>`;
  draw();
}
function draw() {
  const l = list();
  $('#glist', root).innerHTML = l.length
    ? `<div class="runes">${l.slice(0, shown).map((i) => gearRow(i)).join('')}</div>${l.length > shown ? `<button class="btn full" style="margin-top:12px" data-act="moreGear">Afficher la suite (${l.length - shown})</button>` : ''}`
    : `<div class="empty">${E.gearList().length ? 'Aucune pièce ne correspond à ces filtres.' : 'Aucune pièce pour l\'instant. Les premiers combats en donnent.'}</div>`;
}
export const leave = () => { root = null; };

/* ---------- Fiche ---------- */
const bonusTxt = (list, m) => list.map(([k, w]) => `${G.STATS[k].label} ${G.statText(k, w * G.STATS[k].u * m)}`).join(', ');
function setBlock(it) {
  const t = G.tplOf(it), s = G.GEAR_SETS[t.set];
  if (!s) return '';
  const worn = it.on != null ? S.mons[it.on].gear.filter((u) => u && G.tplOf(S.gear[u]).set === t.set).length : 0;
  return `<div class="note"><b>${esc(s.label)}</b>${worn ? ` <small>${worn} portées sur 5</small>` : ''}<br>${s.steps.map(([n, l]) => `<span class="${worn >= n ? 'set-on' : 'set-off'}">${n} pièces : ${bonusTxt(l, G.gearMult(it))}</span>`).join('<br>')}</div>`;
}
const lineBar = (l) => { const r = l.exo ? l.roll : l.roll / G.FORGE.over; return `<div class="bar jet"><i style="transform:scaleX(${Math.max(0.02, r).toFixed(3)})"></i>${l.exo ? '' : `<u style="left:${(100 / G.FORGE.over).toFixed(1)}%"></u>`}</div>`; };
function sheet() {
  const it = S.gear[current];
  if (!it) return '<h2>Pièce brisée</h2>';
  const t = G.tplOf(it), cap = levelCap(it.rank), fu = E.fuseGearCheck(it), c = G.gearLevelCost(it), ok = canPay(c);
  return `${back ? `<button class="btn line" data-act="gearBack">Revenir à ${esc(byId(back).name)}</button>` : ''}
    <div class="row" data-rar="${t.rarity}"><span class="gem big">${slotIcon[t.slot]}</span><div class="grow"><h2>${esc(t.name)}</h2><p><span class="rar">${RARITY[t.rarity].label}</span> <small>${G.SLOTS[t.slot].label.toLowerCase()}, jets : ${G.qualityOf(it).label.toLowerCase()}</small></p><p class="rank-line">${rankTxt(it.rank)} <b>${RANKS[it.rank]}</b></p></div></div>
    <div class="jets">${G.gearLines(it).map((l) => `<div class="${last?.k === l.k ? (last.kind === 'rate' ? 'flash-bad' : 'flash') : last?.lost.includes(l.i) ? 'flash-bad' : ''}"><span>${G.STATS[l.k].label}${l.exo ? ' <small>étrangère</small>' : ''}</span><b class="num ${l.v < 0 ? 'neg' : ''}">${G.statText(l.k, l.v)}</b>${lineBar(l)}<small>${l.exo ? `au mieux ${G.statText(l.k, l.max)}` : `de ${G.statText(l.k, l.min)} à ${G.statText(l.k, l.max)}`}</small></div>`).join('')}</div>
    ${t.fx ? `<div class="note"><b>${FX[t.fx].label}</b><br>${fxText(t.fx, G.weaponFx(it))}.</div>` : ''}
    <button class="btn full" data-act="openForge">Forger</button>
    <div><div class="act"><div><h3>Niveau ${it.lvl} sur ${cap}</h3><p class="cost">${it.lvl >= cap ? (fu.max ? 'Niveau maximal' : 'Fusionne pour aller plus haut') : costTxt(c)}</p></div>${it.lvl >= cap ? '<button class="btn" disabled>Renforcer</button>' : `<div class="row"><button class="btn main" style="min-width:0" data-act="gearLevel" data-n="1" ${ok ? '' : 'disabled'}>+1</button><button class="btn" style="min-width:0" data-act="gearLevel" data-n="10" ${ok ? '' : 'disabled'}>+10</button></div>`}</div>
    ${fu.max ? '' : `<div class="act"><div><h3>Fusion : rang ${RANKS[it.rank + 1]}</h3><p class="cost">${fu.levelOk ? '' : `<span class="no">Niveau ${cap} requis.</span> `}<span class="${fu.have >= fu.copies ? '' : 'no'}">${fu.copies} exemplaire${fu.copies > 1 ? 's' : ''} identique${fu.copies > 1 ? 's' : ''} (${fu.have})</span>${fu.larmes ? `, <span class="${S.res.larmes ? '' : 'no'}">1 larme d'aube (${S.res.larmes})</span>` : ''}</p><p class="cost">Stats ×${(G.RANK_POWER[it.rank + 1] / G.RANK_POWER[it.rank]).toFixed(2).replace('.', ',')}, niveau max ${levelCap(it.rank + 1)}</p></div><button class="btn main" data-act="gearFuse" ${fu.ok ? '' : 'disabled'}>Fusionner</button></div>`}</div>
    ${setBlock(it)}
    <div class="row">${it.on != null ? `<button class="btn line grow" data-act="gearOff">Retirer de ${esc(byId(it.on)?.name || 'la créature')}</button>` : '<button class="btn main grow" data-act="gearTo">Équiper sur…</button>'}<button class="btn line grow" data-act="gearLock">${it.lock ? 'Déverrouiller' : 'Verrouiller'}</button></div>
    ${it.on == null && !it.lock ? `<button class="btn danger" data-act="gearBreak">Briser : ${G.breakEclats(it)} éclats et des poinçons</button>` : ''}`;
}
export function openGear(id, from = null) { current = id; last = null; back = from; if (S.gear[id]) openDialog(sheet); }

/* ---------- Forge ---------- */
let pick = null;
const exact = (v) => pct(v);
function forgeSheet() {
  const it = S.gear[current], t = G.tplOf(it), lines = G.gearLines(it);
  if (!pick || !G.STATS[pick]) pick = lines.find((l) => l.w > 0 && l.roll < 1)?.k || lines[0].k;
  const o = G.forgeOdds(it, pick), why = E.forgeBlocker(it, pick), gold = G.forgeGold(it), have = S.res.poincons[pick] || 0, foreign = Object.keys(G.STATS).filter((k) => !t.stats.some(([s]) => s === k) && it.exo?.k !== k);
  const said = last && { net: last.exo ? 'Ligne étrangère gravée' : 'Coup net : gain sans perte', echange: last.lost.length ? 'Échange : une autre ligne a payé' : 'Échange : la réserve a payé', rate: 'Raté : une autre ligne a baissé' }[last.kind];
  return `<button class="btn line" data-act="gearSheet">Revenir à la pièce</button><h2>Forger ${esc(t.name)}</h2>
    <p class="small">Choisis une ligne, puis frappe. Aucune ligne ne descend sous son minimum. Le repère marque le jet parfait : au-delà, chaque gain devient rare.</p>
    <div class="jets pickable">${lines.map((l) => `<button data-act="forgePick" data-k="${l.k}" aria-pressed="${pick === l.k}" class="${last?.k === l.k ? (last.kind === 'rate' ? 'flash-bad' : 'flash') : last?.lost.includes(l.i) ? 'flash-bad' : ''}"><span>${G.STATS[l.k].label}${l.exo ? ' <small>étrangère</small>' : ''}</span><b class="num ${l.v < 0 ? 'neg' : ''}">${G.statText(l.k, l.v)}</b>${lineBar(l)}<small>${S.res.poincons[l.k] || 0} poinçon${(S.res.poincons[l.k] || 0) > 1 ? 's' : ''}</small></button>`).join('')}</div>
    ${it.exo ? '' : `<label class="field">Tenter une ligne étrangère<select id="g-exo" data-change="forgePick"><option value="">Choisir une statistique</option>${foreign.map((k) => `<option value="${k}" ${pick === k ? 'selected' : ''}>${G.STATS[k].label} (${S.res.poincons[k] || 0})</option>`).join('')}</select></label>`}
    <div class="odds"><span><b class="num">${exact(o.net)}</b><small>${o.exo ? 'gravée' : 'net'}</small></span>${o.exo ? '' : `<span><b class="num">${exact(o.echange)}</b><small>échange</small></span>`}<span><b class="num">${exact(o.rate)}</b><small>raté</small></span><span><b class="num">${it.bank.toFixed(1).replace('.', ',')}</b><small>réserve</small></span></div>
    <p class="small" aria-live="polite">${said ? `<b>${said}.</b> ` : ''}La réserve garde une partie de ce que les ratés font perdre. Elle paie les échanges suivants.</p>
    <button class="btn main full" id="strike" data-act="strike" ${why ? 'disabled' : ''}>${why || `Frapper ${G.STATS[pick].label}, ${fmt(gold)} or`}</button>
    ${have ? '' : `<button class="btn full" data-act="press" data-k="${pick}" data-need="eclats:${G.PRESS_COST}">Presser un poinçon ${G.STATS[pick].label}, ${G.PRESS_COST} éclats</button>`}`;
}
action('openForge', () => { pick = null; last = null; openDialog(forgeSheet); });
action('gearSheet', () => { last = null; openDialog(sheet); });
action('forgePick', ({ k, value }) => { pick = k || value || null; last = null; const d = $('#dialog'), y = d.scrollTop; openDialog(forgeSheet); d.scrollTop = y; });
action('strike', () => {
  const r = E.forge(current, pick);
  if (!r) return sfx.no();
  last = r; if (r.kind === 'rate') sfx.no(); else sfx.ok();
  const d = $('#dialog'), y = d.scrollTop; openDialog(forgeSheet); d.scrollTop = y; $('#strike')?.focus({ preventScroll: true });
});
action('press', ({ k }) => { if (E.press(k)) { sfx.ok(); toast(`+1 poinçon ${G.STATS[k].label}`); if (root && !$('#dialog').open) render(root); } else sfx.no(); });

/* ---------- Actions ---------- */
action('gear', ({ id }) => openGear(id));
action('gearOf', ({ id, mon }) => openGear(id, Number(mon)));
action('gearBack', () => action.run('mon', { id: back }));
action('teamGear', () => { const n = E.autoTeamGear(); if (n) sfx.ok(); toast(n ? `${n} pièce${n > 1 ? 's' : ''} changée${n > 1 ? 's' : ''}` : 'Ton équipe porte déjà le meilleur.'); });
action('gearFilter', ({ k, value }) => { f[k] = value; shown = 40; draw(); });
action('moreGear', () => { shown += 80; draw(); });
action('gearLevel', ({ n }) => { if (E.levelGear(current, Number(n))) sfx.ok(); else sfx.no(); });
action('gearFuse', () => {
  const it = S.gear[current], name = G.tplOf(it).name;
  // Les exemplaires forgés ou de plus haut rang ne disparaissent pas sans prévenir.
  const used = E.copiesOf(it).slice(0, G.gearFuseCost(it.rank).copies), go = () => { if (E.fuseGear(current)) { sfx.reveal(it.rank >= MAX_RANK ? 4 : 3); toast(`${name} : rang ${RANKS[it.rank]}`, 'legendaire'); } openDialog(sheet); };
  if (used.some((x) => x.forged || x.rank > 1)) ask('Un des exemplaires sacrifiés a été forgé ou fusionné. Continuer ?', 'Fusionner', go); else go();
});
action('gearLock', () => E.lockGear(current));
action('gearOff', () => E.unequipGear(current));
const gain = (g) => { const n = Object.values(g.poincons).reduce((a, b) => a + b, 0); return `+${fmt(g.eclats)} éclats${n ? `, +${n} poinçon${n > 1 ? 's' : ''}` : ''}`; };
action('gearBreak', () => {
  const it = S.gear[current], go = () => { const g = E.breakGear([it.uid]); closeDialog(); toast(gain(g)); sfx.ok(); };
  if (rankOf(it) >= 3 || it.rank > 1 || it.forged) ask(`Briser ${G.tplOf(it).name} ? C'est définitif.`, 'Briser', go); else go();
});
action('gearTo', () => openDialog(() => `<h2>Équiper sur</h2><p class="small">Si une pièce est déjà portée, elle transmet son niveau à la nouvelle.</p><div class="grid">${ownedList().sort((a, b) => S.team.includes(b.id) - S.team.includes(a.id) || b.rank - a.rank || b.lvl - a.lvl).slice(0, 60).map((m) => monCard(m, { act: 'gearOn', tag: S.team.includes(m.id) ? 'Équipe' : '' })).join('')}</div>`));
action('gearOn', ({ id }) => { if (E.equipGear(current, Number(id))) sfx.ok(); openDialog(sheet); });

/* Choix d'une pièce depuis la fiche d'une créature */
action('pickGear', ({ slot, mon }) => openDialog(() => {
  const l = E.gearList().filter((i) => G.tplOf(i).slot === Number(slot) && i.on !== Number(mon)).sort((a, b) => (a.on != null) - (b.on != null) || SORT.rar(a, b)).slice(0, 40), cur = S.mons[mon].gear[slot];
  return `<button class="btn line" data-act="mon" data-id="${mon}">Revenir à ${esc(byId(mon).name)}</button><h2>${G.SLOTS[slot].label}</h2>${cur ? '<p class="small">La nouvelle pièce reprend le niveau de celle qu\'elle remplace.</p>' : ''}${l.length ? `<div class="stack" style="gap:8px">${l.map((i) => gearRow(i, 'gearHere', `data-mon="${mon}"`)).join('')}</div>` : `<div class="empty">Aucune pièce pour cet emplacement.<br><button class="btn main" data-act="go" data-to="${Number(slot) ? 'donjons' : 'spheres'}">${Number(slot) ? 'Aller à la Fonderie noyée' : 'Invoquer des armes'}</button></div>`}`;
}));
action('gearHere', ({ id, mon }) => { E.equipGear(id, Number(mon)); sfx.ok(); action.run('mon', { id: mon }); });

/* Bris en masse */
const massSheet = () => {
  const l = E.massGear(mass.rank), n = l.reduce((s, i) => s + G.breakEclats(i), 0);
  return `<h2>Briser en masse</h2><p class="small">Les pièces portées, verrouillées, renforcées, fusionnées ou forgées sont gardées.</p>
    <label class="field">Jusqu'à la rareté<select id="gm-rar" data-change="gearMassSet">${RARITIES.slice(0, 4).map((k, i) => `<option value="${i}" ${i === mass.rank ? 'selected' : ''}>${RARITY[k].label}</option>`).join('')}</select></label>
    <button class="btn danger" data-act="gearMassGo" ${l.length ? '' : 'disabled'}>Briser ${l.length} pièces pour ${fmt(n)} éclats</button>`;
};
action('gearMass', () => openDialog(massSheet));
action('gearMassSet', ({ value }) => { mass.rank = Number(value); openDialog(massSheet); });
action('gearMassGo', () => {
  const ids = E.massGear(mass.rank).map((i) => i.uid), go = () => { const g = E.breakGear(ids); closeDialog(); toast(`${g.n} pièces brisées : ${gain(g)}`); sfx.ok(); };
  if (mass.rank >= 3) ask('Des pièces légendaires sont incluses. Continuer ?', 'Briser', go); else go();
});
