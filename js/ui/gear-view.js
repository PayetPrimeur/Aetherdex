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
import { $, action, ask, esc, img, openDialog, closeDialog, monCard, costTxt, more, icon, rankTxt, resIco } from './dom.js';
import { toast } from './toasts.js';
import { ghost, itemImg } from './stage-art.js';
import { orb } from './collection-view.js';

let root = null, shown = 40, current = null, last = null, back = null;
const f = { slot: '', rarity: '', set: '', sort: 'rar' };
const mass = { rank: 0 };
const rankOf = (it) => RARITY[G.tplOf(it).rarity].rank;

/** Case d'objet : image, niveau, rang, porteur. Le reste se lit en la touchant. */
export function gearTile(it, act = 'gear', extra = '') {
  const t = G.tplOf(it), on = it.on != null && byId(it.on);
  return `<button class="cell" data-rar="${t.rarity}" data-act="${act}" data-id="${it.uid}" ${extra} aria-label="${esc(t.name)}, ${RARITY[t.rarity].label}, niveau ${it.lvl}${on ? `, sur ${esc(on.name)}` : ''}"><span class="in">${itemImg(it)}</span>${it.rank > 1 ? rankTxt(it.rank) : ''}${on ? `<span class="who">${img(on, S.mons[it.on].shiny)}</span>` : ''}<span class="lv">${it.lvl}</span></button>`;
}
const SORT = { rar: (a, b) => rankOf(b) - rankOf(a) || b.rank - a.rank || b.lvl - a.lvl, lvl: (a, b) => b.lvl - a.lvl || rankOf(b) - rankOf(a), q: (a, b) => G.qualityOf(b).q - G.qualityOf(a).q, fresh: (a, b) => (a.uid < b.uid ? 1 : -1) };
const list = () => E.gearList().filter((i) => { const t = G.tplOf(i); return (!f.slot || t.slot === Number(f.slot)) && (!f.rarity || t.rarity === f.rarity) && (!f.set || t.set === f.set); }).sort(SORT[f.sort]);
const sel = (k, label, opts) => `<label class="field">${label}<select id="g-${k}" data-change="gearFilter" data-k="${k}">${opts.map(([v, x]) => `<option value="${v}" ${f[k] === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
const punches = () => Object.entries(S.res.poincons).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);

export function render(view) {
  root = view;
  view.innerHTML = `<div class="smith"><div class="rail" role="group" aria-label="Emplacement"><button data-act="gearSlot" data-s="" aria-pressed="${f.slot === ''}"><span>Tout</span></button>${G.SLOTS.map((s, i) => `<button data-act="gearSlot" data-s="${i}" aria-pressed="${f.slot === String(i)}" aria-label="${s.label}">${ghost(i)}</button>`).join('')}</div>
    <div class="bag"><div id="glist"></div></div>
    <div class="bagbar">${orb('auto', 'Équiper', 'teamGear')}${orb('sort', 'Trier', 'gearTools')}${orb('stats', `Poinçons ${punches().reduce((n, [, v]) => n + v, 0)}`, 'punches')}${orb('hammer', 'Briser', 'gearMass')}</div></div>`;
  draw();
}
function draw() {
  const l = list();
  $('#glist', root).innerHTML = l.length
    ? `<div class="cells">${l.slice(0, shown).map((i) => gearTile(i)).join('')}</div>${l.length > shown ? `<button class="btn full" style="margin-top:12px" data-act="moreGear">Afficher la suite (${l.length - shown})</button>` : ''}`
    : `<div class="empty">${E.gearList().length ? 'Rien ici.' : 'Aucune pièce. Gagne des combats.'}</div>`;
}
export const leave = () => { root = null; };

/* ---------- Fiche ---------- */
const bonusTxt = (list, m) => list.map(([k, w]) => `${G.STATS[k].label} ${G.statText(k, w * G.STATS[k].u * m)}`).join(', ');
function setBlock(it) {
  const t = G.tplOf(it), s = G.GEAR_SETS[t.set];
  if (!s) return '';
  const worn = it.on != null ? S.mons[it.on].gear.filter((u) => u && G.tplOf(S.gear[u]).set === t.set).length : 0;
  return `<p>${s.steps.map(([n, l]) => `<span class="${worn >= n ? 'set-on' : 'set-off'}">${n} pièces : ${bonusTxt(l, G.gearMult(it))}</span>`).join('<br>')}</p>`;
}
const lineBar = (l) => { const r = l.exo ? l.roll : l.roll / G.FORGE.over; return `<div class="bar jet"><i style="transform:scaleX(${Math.max(0.02, r).toFixed(3)})"></i>${l.exo ? '' : `<u style="left:${(100 / G.FORGE.over).toFixed(1)}%"></u>`}</div>`; };
function sheet() {
  const it = S.gear[current];
  if (!it) return '<h2>Pièce brisée</h2>';
  const t = G.tplOf(it), cap = levelCap(it.rank), fu = E.fuseGearCheck(it), c = G.gearLevelCost(it), ok = canPay(c);
  return `<div class="relic" data-rar="${t.rarity}">${gearTile(it, 'none')}<div><h2>${esc(t.name)}</h2><p class="rank-line">${rankTxt(it.rank)}</p><small>${G.qualityOf(it).label}</small></div></div>
    <div class="jets">${G.gearLines(it).map((l) => `<div class="${last?.k === l.k ? (last.kind === 'rate' ? 'flash-bad' : 'flash') : last?.lost.includes(l.i) ? 'flash-bad' : ''}"><span>${G.STATS[l.k].label}${l.exo ? ' <small>étrangère</small>' : ''}</span><b class="num ${l.v < 0 ? 'neg' : ''}">${G.statText(l.k, l.v)}</b><span class="rng">▸ ${G.statText(l.k, l.max)}</span>${lineBar(l)}</div>`).join('')}</div>
    ${t.fx ? `<div class="note"><b>${FX[t.fx].label}</b><br>${fxText(t.fx, G.weaponFx(it))}.</div>` : ''}
        ${it.exo || t.set ? '' : ''}<div class="lvbar"><div class="lvl"><b>Niv. <span>${it.lvl}</span><small> / ${cap}</small></b><div class="bar"><i style="transform:scaleX(${it.lvl / cap})"></i></div></div>
      <button class="btn ${it.lvl < cap ? 'main' : ''} hold" data-act="gearLevel" data-n="1" ${it.lvl < cap && ok ? '' : 'disabled'}>${it.lvl >= cap ? 'Max' : 'Niveau'}${it.lvl >= cap ? '' : `<span class="cost2">${costTxt(c)}</span>`}</button>
      ${fu.max ? '' : `<button class="btn ${fu.ok ? 'main' : ''} hold" data-act="gearFuse" ${fu.ok ? '' : 'disabled'}>Fusion<span class="c-i">${fu.have}/${fu.copies}${fu.larmes ? icon.larmes : ''}</span></button>`}</div>
    <button class="btn main full" data-act="openForge">Forger</button>
    ${t.set ? more('gset', setBlock(it), esc(G.GEAR_SETS[t.set].label)) : ''}
    <div class="row">${it.on != null ? '<button class="btn grow" data-act="gearOff">Retirer</button>' : '<button class="btn grow" data-act="gearTo">Équiper</button>'}<button class="btn grow" data-act="gearLock" aria-pressed="${it.lock}">${it.lock ? 'Libérer' : 'Garder'}</button>${it.on == null && !it.lock ? '<button class="btn danger grow" data-act="gearBreak">Briser</button>' : ''}</div>${back ? `<button class="btn full" data-act="gearSwap">Changer</button><button class="btn full" data-act="gearBack">Retour</button>` : ''}`;
}
export function openGear(id, from = null) { current = id; last = null; back = from; if (S.gear[id]) openDialog(sheet); }

/* ---------- Forge ---------- */
let pick = null;
const exact = (v) => pct(v);
function forgeSheet() {
  const it = S.gear[current], t = G.tplOf(it), lines = G.gearLines(it);
  if (!pick || !G.STATS[pick]) pick = lines.find((l) => l.w > 0 && l.roll < 1)?.k || lines[0].k;
  const o = G.forgeOdds(it, pick), why = E.forgeBlocker(it, pick), gold = G.forgeGold(it), have = S.res.poincons[pick] || 0, foreign = Object.keys(G.STATS).filter((k) => !t.stats.some(([s]) => s === k) && it.exo?.k !== k);
  const said = last && { net: last.exo ? 'Ligne gravée' : 'Net', echange: 'Échange', rate: 'Raté' }[last.kind];
  return `<div class="relic" data-rar="${t.rarity}">${gearTile(it, 'none')}<div><h2>${esc(t.name)}</h2><small>Réserve <b class="num">${it.bank.toFixed(1).replace('.', ',')}</b></small></div></div>
    <div class="jets pickable">${lines.map((l) => `<button data-act="forgePick" data-k="${l.k}" aria-pressed="${pick === l.k}" class="${last?.k === l.k ? (last.kind === 'rate' ? 'flash-bad' : 'flash') : last?.lost.includes(l.i) ? 'flash-bad' : ''}"><span>${G.STATS[l.k].label}${l.exo ? ' <small>étrangère</small>' : ''}</span><b class="num ${l.v < 0 ? 'neg' : ''}">${G.statText(l.k, l.v)}</b><span class="cnt" aria-label="${S.res.poincons[l.k] || 0} poinçons">×${S.res.poincons[l.k] || 0}</span>${lineBar(l)}</button>`).join('')}</div>
    ${it.exo ? '' : more('exo', `<label class="field">Statistique<select id="g-exo" data-change="forgePick"><option value="">Choisir une statistique</option>${foreign.map((k) => `<option value="${k}" ${pick === k ? 'selected' : ''}>${G.STATS[k].label} (${S.res.poincons[k] || 0})</option>`).join('')}</select></label>`, 'Tenter une ligne étrangère')}
    <div class="odds"><span class="ok"><b class="num">${exact(o.net)}</b><small>${o.exo ? 'gravée' : 'net'}</small></span>${o.exo ? '' : `<span><b class="num">${exact(o.echange)}</b><small>échange</small></span>`}<span class="ko"><b class="num">${exact(o.rate)}</b><small>raté</small></span></div>
    <p class="said" aria-live="polite">${said || ''}</p>
    <button class="btn main full" id="strike" data-act="strike" ${why ? 'disabled' : ''}>${why || `Frapper ${resIco('gold', gold)}`}</button>
    ${have ? '' : `<button class="btn full" data-act="press" data-k="${pick}" data-need="eclats:${G.PRESS_COST}">+1 poinçon ${resIco('eclats', G.PRESS_COST)}</button>`}
    <button class="btn full" data-act="gearSheet">Retour</button>
    ${more('forge', `<p>Choisis une ligne, puis frappe. <b>Net</b> : elle monte. <b>Échange</b> : elle monte, mais la réserve ou une autre ligne paie. <b>Raté</b> : une autre ligne baisse, et une partie rejoint la réserve.</p><p>Aucune ligne ne descend sous son minimum. Le repère marque le jet parfait : au-delà, chaque gain devient rare. Une seule ligne étrangère par pièce.</p>`)}`;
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
action('gearSwap', () => action.run('pickGear', { slot: G.tplOf(S.gear[current]).slot, mon: back }));
action('none', () => {});
action('gearBack', () => action.run('mon', { id: back }));
action('teamGear', () => { const n = E.autoTeamGear(); if (n) sfx.ok(); toast(n ? `${n} pièce${n > 1 ? 's' : ''} changée${n > 1 ? 's' : ''}` : 'Ton équipe porte déjà le meilleur.'); });
action('gearTools', () => openDialog(() => `<h1>Trier</h1><div class="tools">${sel('sort', 'Ordre', [['rar', 'Rareté'], ['lvl', 'Niveau'], ['q', 'Qualité des jets'], ['fresh', 'Récents']])}${sel('rarity', 'Rareté', [['', 'Toutes'], ...RARITIES.map((k) => [k, RARITY[k].label])])}${sel('set', 'Panoplie', [['', 'Toutes'], ...Object.entries(G.GEAR_SETS).map(([k, s]) => [k, s.label])])}</div><button class="btn main full" data-act="close">Voir</button>`));
action('punches', () => openDialog(() => `<h1>Poinçons</h1><div class="punches">${Object.entries(G.STATS).map(([k, s]) => `<button data-act="press" data-k="${k}" data-need="eclats:${G.PRESS_COST}"><b class="num">${S.res.poincons[k] || 0}</b><small>${s.label}</small></button>`).join('')}</div><p class="rank-line">+1 ${resIco('eclats', G.PRESS_COST)}</p>${more('punch', '<p>Un poinçon retouche une statistique d\'une pièce, à la forge. Briser une pièce en rend. Touche une case pour en presser un.</p>')}`));
action('gearSlot', ({ s }) => { f.slot = s; shown = 40; render(root); });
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
action('gearTo', () => openDialog(() => `<h2>Équiper sur</h2><div class="grid">${ownedList().sort((a, b) => S.team.includes(b.id) - S.team.includes(a.id) || b.rank - a.rank || b.lvl - a.lvl).slice(0, 60).map((m) => monCard(m, { act: 'gearOn', tag: S.team.includes(m.id) ? 'Équipe' : '' })).join('')}</div>`));
action('gearOn', ({ id }) => { if (E.equipGear(current, Number(id))) sfx.ok(); openDialog(sheet); });

/* Choix d'une pièce depuis la fiche d'une créature */
action('pickGear', ({ slot, mon }) => openDialog(() => {
  const l = E.gearList().filter((i) => G.tplOf(i).slot === Number(slot) && i.on !== Number(mon)).sort((a, b) => (a.on != null) - (b.on != null) || SORT.rar(a, b)).slice(0, 40);
  return `<h1>${G.SLOTS[slot].label}</h1>${l.length ? `<div class="cells">${l.map((i) => gearTile(i, 'gearHere', `data-mon="${mon}"`)).join('')}</div>` : `<div class="empty">Rien en réserve.<br><button class="btn main" data-act="go" data-to="${Number(slot) ? 'donjons' : 'spheres'}">${Number(slot) ? 'Fonderie noyée' : 'Invoquer'}</button></div>`}<button class="btn full" data-act="mon" data-id="${mon}">Retour</button>`;
}));
action('gearHere', ({ id, mon }) => { E.equipGear(id, Number(mon)); sfx.ok(); action.run('mon', { id: mon }); });

/* Bris en masse */
const massSheet = () => {
  const l = E.massGear(mass.rank), n = l.reduce((s, i) => s + G.breakEclats(i), 0);
  return `<h1>Briser</h1>
    <label class="field">Jusqu'à la rareté<select id="gm-rar" data-change="gearMassSet">${RARITIES.slice(0, 4).map((k, i) => `<option value="${i}" ${i === mass.rank ? 'selected' : ''}>${RARITY[k].label}</option>`).join('')}</select></label>
    <button class="btn danger" data-act="gearMassGo" ${l.length ? '' : 'disabled'}>Briser ${l.length} ${resIco('eclats', n)}</button>${more('gmass', '<p>Les pièces portées, verrouillées, renforcées, fusionnées ou forgées sont toujours gardées.</p>')}`;
};
action('gearMass', () => openDialog(massSheet));
action('gearMassSet', ({ value }) => { mass.rank = Number(value); openDialog(massSheet); });
action('gearMassGo', () => {
  const ids = E.massGear(mass.rank).map((i) => i.uid), go = () => { const g = E.breakGear(ids); closeDialog(); toast(`${g.n} pièces brisées : ${gain(g)}`); sfx.ok(); };
  if (mass.rank >= 3) ask('Des pièces légendaires sont incluses. Continuer ?', 'Briser', go); else go();
});
