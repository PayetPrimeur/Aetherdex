// Collection : équipe, presets, tous les personnages, fiche détaillée.
import { DUOS } from '../data/tales-config.js';
import * as Story from '../systems/story.js';
import { S } from '../core/state.js';
import { sfx } from '../core/audio.js';
import * as F from '../core/formulas.js';
import { COMBOS, PRISM } from '../data/types.js';
import { TYPES, TYPE_KEYS, RARITY, RARITIES, STATS, STAT_LABEL, NATURES } from '../data/types.js';
import { CLASSES, classOf } from '../data/classes.js';
import { FX } from '../data/runes-config.js';
import { GEAR_SETS, SLOTS, STATS as GSTATS, statText, tplOf } from '../data/gear-config.js';
import { all, byId } from '../data/characters.js';
import * as P from '../systems/progression.js';
import { autoEquip } from '../systems/runes.js';
import { autoGear, autoTeamGear } from '../systems/gear.js';
import { ROLES, STATUS, kitOf, roleOf } from '../data/skills.js';
import { action, ask, bar, bust, chips, costTxt, elIco, esc, icon, img, monCard, more, openDialog, rankTxt, refreshDialog, resIco, tok, typeTag, $ } from './dom.js';
import { march } from './arena-view.js';
import { draggable } from './drag.js';
import { backdrop, ghost, itemImg, runeImg } from './stage-art.js';
import { toast } from './toasts.js';

let root = null, bag = null, shown = 60, openId = null;                  // root : l'écran Équipe. bag : l'écran Échos
const f = { sort: 'power', type: '', rarity: '', form: '', scope: 'owned' };

/* ---------- Bloc équipe (aussi utilisé par le panneau de droite) ---------- */
export function teamBlock() {
  return `<div class="team">${S.team.map((id, i) => {
    const m = S.mons[id];
    return m && byId(id) ? monCard(m) : `<button class="slot" data-act="go" data-to="collection" aria-label="Emplacement ${i + 1} vide">+</button>`;
  }).join('')}</div>`;
}
export function synBlock() {
  const t = P.teamStats();
  return t.syn.list.length
    ? `<ul class="syn">${t.syn.list.map((s) => `<li><b style="color:${TYPES[s.type].color}">${s.label}</b><span>${s.effect}</span></li>`).join('')}</ul>`
    : '<p class="small">Aucune synergie : place deux personnages du même élément.</p>';
}
export const presetBlock = () => `<div class="stack" style="gap:6px">${S.presets.map((p, i) => `<div class="row"><b class="grow">${esc(p.name)}</b><button class="btn line" data-act="presetSave" data-i="${i}">Enregistrer</button><button class="btn" data-act="presetLoad" data-i="${i}" ${p.team ? '' : 'disabled'}>Charger</button></div>`).join('')}</div>`;

/* ---------- L'équipe sur la page : deux cartes à l'avant (en haut, face à l'ennemi, comme en combat), trois à l'arrière. Un appui ouvre la fiche, un glisser échange deux places ---------- */
const poste = (i) => { const m = S.mons[S.team[i]]; return `<div class="poste t${i}">${m && byId(m.id) ? monCard(m, { act: 'place', extra: `data-i="${i}"`, foot: force(P.monPower(m)) }) : `<button class="card libre" data-act="place" data-i="${i}" aria-label="Place libre, ${F.isFront(i) ? 'avant' : 'arrière'}"><span class="bust"></span><b>+</b></button>`}</div>`; };
const force = (n) => `<img src="art/livre/epees.webp" alt="Force">${F.fmt(n)}`;
/** Les synergies en cours, en une ligne : un appui ouvre le détail et ce qu'il manque pour les autres. */
const liens = () => { const l = P.teamStats().syn.list; return `<button class="liens" data-act="teamInfo" aria-label="Synergies">${l.length ? l.slice(0, 4).map((s) => `<span>${elIco(s.type)}<b>${s.effect.match(/^\+[\d,]+ %/)?.[0] || ''}</b></span>`).join('') : '<span>Aucune synergie</span>'}</button>`; };
const rangs = () => { const all5 = S.team.map((_, i) => i), rang = (t, l) => `<h2>${t}</h2><div class="rang">${l.map(poste).join('')}</div>`; return `<div class="feuillet"><div class="rangs">${rang('Avant', all5.filter(F.isFront))}${rang('Arrière', all5.filter((i) => !F.isFront(i)))}${liens()}</div><b class="ecart num" id="ecart" aria-live="polite"></b></div>`; };
action('place', ({ i }) => { if (S.team[Number(i)]) return openMon(S.team[Number(i)]); const b = $('#banc', root); if (!b) return action.run('go', { to: 'spheres' }); b.scrollTo({ left: 0, behavior: 'smooth' }); b.classList.remove('appel'); void b.offsetWidth; b.classList.add('appel'); });
/** Avant même de lâcher : ce que l'échange change à la force de l'équipe. */
function ecart(id, i) {
  const e = $('#ecart'); if (!e) return; if (i == null || S.team[i] === id) { e.className = 'ecart num'; return; }
  const t = [...S.team], from = t.indexOf(id); if (from >= 0) t[from] = t[i]; t[i] = id; const d = P.teamStatsOf(t).power - P.teamStats().power;
  e.textContent = `${d >= 0 ? '+' : '−'}${F.fmt(Math.abs(d))}`; e.className = `ecart num on ${d >= 0 ? 'plus' : 'moins'}`;
}
/** On déplace un personnage en le faisant glisser vers une autre place. */
function troupeDrag(view) { const t = view.querySelector('.rangs'); if (!t) return; draggable(view.querySelector('.lineup'), { scroll: '#banc', from: (e) => { const b = e.closest('.rangs [data-i]'), k = e.closest('#banc [data-id]'), id = k ? Number(k.dataset.id) : b && S.team[Number(b.dataset.i)]; return id ? { id, html: bust(byId(id), S.mons[id].shiny), el: k || b } : null; }, spots: () => [...t.querySelectorAll('[data-i]')].map((el) => ({ i: Number(el.dataset.i), el })), over: ecart, drop: (id, b) => { if (b != null && S.team[b] !== id) { P.setSlot(b, id); sfx.skill(); render(root); } } }); }

/* ---------- Liste ---------- */
function filtered() {
  const okSp = (s) => (!f.type || s.types.includes(f.type)) && (!f.rarity || s.rarity === f.rarity) && (!f.form || roleOf(s) === f.form);
  if (f.scope === 'missing') return all().filter((s) => okSp(s) && !S.mons[s.id]).sort((a, b) => RARITY[b.rarity].rank - RARITY[a.rarity].rank).map((s) => ({ id: s.id, locked: true }));
  const list = P.ownedList().filter((m) => okSp(byId(m.id)));
  const pow = new Map(f.sort === 'power' ? list.map((m) => [m.id, P.monPower(m)]) : []);
  const by = {
    power: (a, b) => pow.get(b.id) - pow.get(a.id),
    rarity: (a, b) => RARITY[byId(b.id).rarity].rank - RARITY[byId(a.id).rarity].rank || b.rank - a.rank,
    level: (a, b) => b.lvl - a.lvl || b.rank - a.rank,
    rank: (a, b) => b.rank - a.rank || b.lvl - a.lvl,
    copies: (a, b) => b.copies - a.copies,
    id: (a, b) => a.id - b.id,
  }[f.sort];
  return list.sort((a, b) => b.fav - a.fav || by(a, b));
}
const sel = (k, label, list) => chips('filter', k, label, list, f[k]);

const ICO = {
  auto: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.600 6.200L21 9l-5 4.200L17.600 20 12 16.200 6.400 20 8 13.200 3 9l6.400-.800Z"/></svg>',
  move: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h14l-4-4M20 16H6l4 4"/></svg>',
  sort: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
  syn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.400"><circle cx="8" cy="9" r="5"/><circle cx="16" cy="9" r="5"/><circle cx="12" cy="16" r="5"/></svg>',
  hammer: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 7 11 2l4 4-3 3 9 9-3 3-9-9-3 3-4-4Z"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 4q5-1 8 2v14q-3-3-8-2ZM21 4q-5-1-8 2v14q3-3 8-2Z"/></svg>',
  stats: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 12h4v8H4ZM10 4h4v16h-4ZM16 9h4v11h-4Z"/></svg>',
  out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M5 12h14"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21C2 14 2 5 8 4q3 0 4 3 1-3 4-3c6 1 6 10-4 17Z"/></svg>',
};
export const orb = (ico, label, act, attrs = '', on = false) => `<button class="orb-lab ${on ? 'on' : ''}" data-act="${act}" ${attrs}><i>${ICO[ico]}</i>${label}</button>`;
/** La barre du bas : deux à quatre actions, objets peints sur la nuit. */
export const lutrin = (l) => `<div class="lutrin">${l.map(([img, t, act, attrs = '', on]) => `<button data-act="${act}" ${attrs} class="${on ? 'on' : ''}">${img[0] === '<' ? img : `<img src="art/livre/${img}.webp" alt="" draggable="false">`}<span>${t}</span></button>`).join('')}</div>`;
/** Deux outils dessinés dans la même encre ivoire que les autres. */
const ivoire = (d) => `<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="#f4e3c9" stroke="#0c2036" stroke-width="1.6" stroke-linejoin="round">${d}</g></svg>`;
export const OUTIL = { marteau: ivoire('<path d="M22 19 29 26 12 43Q8 46 5 43 2 40 5 36Z" fill="#d9b98c"/><path d="M17 14 28 4Q38 5 45 17L38 23 34 21 27 28Z"/><path d="M28 4Q38 5 45 17L42 19.500Q36 10 25 6.500Z" fill="#fff6e4"/>'), poincon: ivoire('<path d="M18 5H30V17L27 21V34L24 44 21 34V21L18 17Z"/><path d="M16 3H32V9H16Z" fill="#d9b98c"/><path d="M20 11H23V17L22.500 20Z" fill="#fff6e4" stroke="none"/>') };
export function render(view) {
  root = view;
  const left = $('#banc', view)?.scrollLeft || 0, own = P.ownedList(), rest = own.filter((m) => !only || byId(m.id).types.includes(only)).sort((a, b) => S.team.includes(a.id) - S.team.includes(b.id) || P.monPower(b) - P.monPower(a));
  view.innerHTML = `<div class="tableau lineup">${rangs()}
    ${lutrin([['auto', 'Auto', 'autoTeam'], ['elements', 'Synergies', 'teamInfo'], ['equipes', 'Équipes', 'teamSets']])}
    ${own.length ? `<div class="tri" role="group" aria-label="Élément"><button data-act="benchEl" data-t="" aria-pressed="${!only}">Tous</button>${TYPE_KEYS.map((t) => `<button data-act="benchEl" data-t="${t}" aria-pressed="${only === t}">${elIco(t)}</button>`).join('')}</div><div class="bench" id="banc" aria-label="Échos obtenus">${rest.map((m) => { const sp = byId(m.id); return `<button class="${S.team.includes(m.id) ? 'in' : ''}" data-act="mon" data-id="${m.id}" data-rar="${sp.rarity}" aria-label="${esc(sp.name)}, niveau ${P.levelOf(m)}${S.team.includes(m.id) ? ', dans l\'équipe' : ''}">${bust(sp, m.shiny)}${elIco(sp.types[0])}<small class="num">${F.fmt(P.monPower(m))}</small></button>`; }).join('')}</div>` : '<div class="empty">Personne pour l\'instant.<br><button class="btn main" data-act="go" data-to="spheres">Invoquer</button></div>'}${own.length ? march() : ''}</div>`;
  const b = $('#banc', view); if (b) b.scrollLeft = left; troupeDrag(view);
}
/** Les Échos : toute la collection, obtenus d'un côté, à trouver de l'autre. */
export const Echos = {
  render(view) {
    bag = view; const n = P.ownedList().length;
    view.innerHTML = `<div class="tableau plein"><div class="onglets">${[['owned', 'Obtenus', n], ['missing', 'À trouver', all().length - n]].map(([k, t, c]) => `<button data-act="scope" data-v="${k}" aria-pressed="${f.scope === k}">${t} <small>${c}</small></button>`).join('')}</div>
      <div class="feuillet"><div class="defile" id="list"></div></div>${lutrin([['trier', 'Trier', 'listTools'], ['filtrer', 'Filtrer', 'listFilter', '', !!(f.type || f.rarity || f.form)], ['doublons', 'Doublons', 'breakAll', P.breakSurplus().n ? '' : 'disabled']])}</div>`;
    drawList();
  },
  leave() { bag = null; },
};
/** Qui bat qui, en un coup d'œil. */
const wheel = () => `<div class="wheel6" role="img" aria-label="Feu bat Air, Air bat Terre, Terre bat Eau, Eau bat Feu. Ombre et Lumière se craignent.">${['feu', 'air', 'terre', 'eau', 'feu'].map((t) => `<span>${elIco(t)}<small>${TYPES[t].label}</small></span>`).join('<i>▸</i>')}</div><div class="wheel6">${`<span>${elIco('ombre')}<small>Ombre</small></span><i>◂▸</i><span>${elIco('lumiere')}<small>Lumière</small></span>`}</div>`;
/** L'atelier des synergies : ce qui est actif, puis ce qui est à portée et ce qu'il manque. */
function atelier() {
  const t = P.teamStats(), n = {}, ids = S.team.filter(Boolean); for (const id of ids) for (const k of new Set(byId(id).types)) n[k] = (n[k] || 0) + 1;
  const pct = (v) => `+${Math.round(v * 100)} %`, what = (c) => [['dps', 'attaque'], ['gold', 'or'], ['end', 'PV'], ['crit', 'critique']].filter(([k]) => c[k]).map(([k, x]) => `${pct(c[k])} ${x}`).join(', '), l = [];
  for (const k of TYPE_KEYS) { const c = n[k] || 0; [...F.TYPE_TIERS].reverse().forEach(([need, v], i, a) => { const next = a[i + 1]?.[0] || 9; if (c >= need ? c < next : c >= (i ? a[i - 1][0] : 1)) l.push({ on: c >= need, ico: elIco(k), name: TYPES[k].label, n: Math.min(c, need), need, txt: `${pct(v)} attaque ${TYPES[k].label}` }); }); }
  for (const c of COMBOS) { const have = c.types.filter((k) => n[k]).length; if (have) l.push({ on: have === c.types.length, ico: c.types.map((k) => `<span class="${n[k] ? '' : 'non'}">${elIco(k)}</span>`).join(''), name: c.label, n: have, need: c.types.length, txt: what(c) }); }
  const kinds = Object.keys(n).length; l.push({ on: ids.length === F.TEAM_SIZE && kinds >= PRISM.need, ico: '<img src="art/livre/elements.webp" alt="">', name: 'Prisme', n: Math.min(kinds, PRISM.need), need: PRISM.need, txt: `${pct(PRISM.dps)} attaque` });
  const line = (x) => `<li class="${x.on ? 'on' : ''}"><i>${x.ico}</i><b>${x.name}</b><em>${x.txt}</em><span class="num">${x.n}/${x.need}</span></li>`, on = l.filter((x) => x.on), off = l.filter((x) => !x.on).sort((a, b) => (a.need - a.n) - (b.need - b.n));
  const roles = Object.entries(ROLES).map(([k, r]) => [r.label, t.members.filter((m) => m.role === k).length]), sum = (k) => t.members.reduce((a, m) => a + m[k], 0);
  return `<h1>Synergies</h1><div class="bilan"><span><small>Force</small><b class="num">${F.fmt(t.power)}</b></span><span><small>Attaque</small><b class="num">${F.fmt(sum('atk'))}</b></span><span><small>PV</small><b class="num">${F.fmt(sum('hp'))}</b></span><span><small>Défense</small><b class="num">${F.fmt(sum('def'))}</b></span></div>
    <div class="roles-l">${roles.map(([r, c]) => `<span class="${c ? '' : 'non'}">${r} <b class="num">${c}</b></span>`).join('')}</div>
    ${on.length ? `<h2>Actives</h2><ul class="syns">${on.map(line).join('')}</ul>` : ''}<h2>À compléter</h2><ul class="syns">${off.map(line).join('')}</ul>
    <h2>Qui bat qui</h2>${wheel()}${P.resonanceLevel() > 1 ? more('reso', `<p>Résonance ${P.resonanceLevel()} : tes cinq plus hauts niveaux élèvent tous les autres, dans la limite de leur rang.</p>`, 'Résonance') : ''}`;
}
action('teamInfo', () => openDialog(atelier));
let only = ''; action('benchEl', ({ t }) => { only = t; const b = $('#banc'); if (b) b.scrollLeft = 0; if (root) render(root); });
action('teamSets', () => openDialog(() => `<h1>Équipes</h1>${presetBlock()}`));
action('listTools', () => openDialog(() => `<h1>Trier</h1><div class="tools">
      ${sel('sort', 'Ordre', [['power', 'Puissance'], ['rarity', 'Rareté'], ['level', 'Niveau'], ['rank', 'Rang'], ['copies', 'Doublons'], ['id', 'Élément']])}</div><button class="btn main full" data-act="close">Voir</button>`));
action('listFilter', () => openDialog(() => `<h1>Filtrer</h1><div class="tools">
      ${sel('type', 'Élément', [['', 'Tous'], ...TYPE_KEYS.map((k) => [k, TYPES[k].label])])}
      ${sel('rarity', 'Rareté', [['', 'Toutes'], ...RARITIES.map((k) => [k, RARITY[k].label])])}
      ${sel('form', 'Rôle', [['', 'Tous'], ...Object.entries(ROLES).map(([k, x]) => [k, x.label])])}</div><button class="btn main full" data-act="close">Voir</button>`));
function drawList() {
  const list = filtered();
  $('#list', bag).innerHTML = list.length
    ? `<div class="grid">${list.slice(0, shown).map((m) => m.locked ? lockedCard(byId(m.id)) : monCard(m, { tag: S.team.includes(m.id) ? 'Équipe' : m.fav ? 'Favori' : '' })).join('')}</div>${list.length > shown ? `<button class="btn full" style="margin-top:12px" data-act="more">Afficher la suite (${list.length - shown})</button>` : ''}`
    : `<div class="empty">${P.ownedList().length ? 'Rien ici.' : 'Personne pour l\'instant.'}<br><button class="btn main" data-act="go" data-to="spheres">Invoquer</button></div>`;
}
const lockedCard = (sp) => `<button class="card locked" data-rar="${sp.rarity}" data-act="unknown" data-id="${sp.id}" aria-label="${esc(sp.name)}, pas encore rencontré">${bust(sp)}${elIco(sp.types[0])}<b>${esc(sp.name)}</b><span class="lv">${RARITY[sp.rarity].label}</span></button>`;
export const leave = () => { root = null; };

/* ---------- Fiche ---------- */
import { artOf, fondOf } from './sprites.js';
import './portrait.js';
/** Le personnage au centre, quatre pièces de chaque côté, trois runes à ses pieds. Tout tient sur un écran. */
const cell = (m, i) => { const it = S.gear[m.gear[i]]; return it ? `<button class="cell" data-rar="${tplOf(it).rarity}" data-act="gearOf" data-id="${it.uid}" data-mon="${m.id}" aria-label="${SLOTS[i].label} : ${esc(tplOf(it).name)}, niveau ${it.lvl}"><span class="in">${itemImg(it)}</span><span class="lv">${it.lvl}</span></button>` : `<button class="cell" data-act="pickGear" data-slot="${i}" data-mon="${m.id}" aria-label="${SLOTS[i].label}, vide"><span class="in">${ghost(i)}</span></button>`; };
const sock = (m, i) => { const r = S.runes[m.runes[i]]; return r ? `<button data-act="rune" data-id="${r.uid}" aria-label="Rune ${FX[r.kind].label}, niveau ${r.lvl}">${runeImg(r.kind, r.rarity)}<small>${r.lvl}</small></button>` : `<button data-act="pickRune" data-slot="${i}" data-mon="${m.id}" aria-label="Emplacement de rune libre"><span class="void" style="display:grid;width:100%;height:100%"></span></button>`; };
/** Ordre de défilement : l'équipe d'abord, puis les plus forts. */
const order = () => { const t = S.team.filter(Boolean); return [...t, ...P.ownedList().map((m) => m.id).filter((id) => !t.includes(id)).sort((a, b) => S.mons[b].lvl - S.mons[a].lvl || RARITY[byId(b).rarity].rank - RARITY[byId(a).rarity].rank)]; };
function sheet() {
  const m = S.mons[openId], sp = byId(openId), role = ROLES[roleOf(sp)], cls = CLASSES[classOf(sp)], cap = F.levelCap(m.rank), fu = P.fuseCheck(m), real = P.levelOf(m), inTeam = S.team.includes(m.id), cost = F.levelCost(m.lvl, sp.rarity), full = m.lvl >= cap;
  return `<div class="hero-s" data-rar="${sp.rarity}"><div class="plate"><h1>${esc(sp.name)}</h1><em>${esc(sp.title)}</em><p>${rankTxt(m.rank)} ${sp.types.map(typeTag).join(' ')} <small>${cls ? cls.label : role.label}</small>${m.shiny ? '<span class="shiny-mark">✦</span>' : ''}</p></div>
    <div class="ring8"><div class="col">${[0, 1, 2, 3].map((i) => cell(m, i)).join('')}</div>
      <div class="mid ${fu.max ? 'max' : ''}"><span class="figure" style="position:absolute;top:2px;left:0;right:0;text-align:center;font-size:27px;color:#ffe2a0;text-shadow:0 2px 6px #000">${F.fmt(P.monPower(m))}</span>${artOf(sp) ? `<button class="pose" data-act="folio" data-id="${m.id}" aria-label="Voir la carte de ${esc(sp.name)}">${img(sp, m.shiny)}</button>` : img(sp, m.shiny, sp.name)}<button class="nudge l" data-act="monStep" data-d="-1" aria-label="Précédent">‹</button><button class="nudge r" data-act="monStep" data-d="1" aria-label="Suivant">›</button></div>
      <div class="col">${[4, 5, 6, 7].map((i) => cell(m, i)).join('')}</div></div>
    <div class="low-s" style="display:grid;gap:9px"><div class="sock">${[0, 1, 2].map((i) => sock(m, i)).join('')}</div>
      <div class="lvbar"><div class="lvl"><b>Niv. <span>${m.lvl}</span><small> / ${cap}${real > m.lvl ? ` (${real})` : ''}</small></b>${bar(m.lvl / cap)}</div>
        <button class="btn ${full ? '' : 'main'} hold" data-act="level" data-id="${m.id}" data-n="1" ${!full && P.canPay(cost) ? '' : 'disabled'}>${full ? 'Max' : 'Niveau'}${full ? '' : `<span class="cost2">${costTxt(cost)}</span>`}</button>
        <button class="btn ${fu.ok ? 'main' : ''} hold" data-act="fuseInfo">${fu.max ? 'Aube' : 'Fusion'}${fu.max ? '' : `<span class="c-i">${m.copies}/${fu.copies}</span>`}</button></div>
      <div class="orbs">${orb('auto', 'Équiper', 'autoAll', `data-id="${m.id}"`)}${orb('book', 'Sorts', 'monSkills')}${orb('stats', 'Stats', 'monStats')}${orb('heart', 'Favori', 'fav', `data-id="${m.id}" aria-pressed="${m.fav}"`, m.fav)}${orb(inTeam ? 'out' : 'plus', inTeam ? 'Retirer' : 'Équipe', 'toggleTeam', `data-id="${m.id}"`, inTeam)}</div></div></div>`;
}
const backBtn = () => '<button class="btn line grow" data-act="monBack">Retour</button>';
const skills = () => { const sp = byId(openId), role = ROLES[roleOf(sp)], cls = CLASSES[sp.cls], kit = kitOf(sp), alt = STATUS[kit.status]; return `<div class="scene arts"><div class="plate"><h1>${esc(sp.name)}</h1><em>${esc(sp.title)}</em></div><div class="idol" data-rar="${sp.rarity}">${img(sp, S.mons[openId].shiny)}</div>
  <div class="art"><i class="big">${elIco(sp.types[0])}</i><b>${esc(kit.ult)}</b><small>${role.ult.desc}. ${alt.label} : ${alt.desc}.</small></div><div class="art"><i>${ICO.auto}</i><b>${role.active.name}</b><small>${role.active.desc}.</small></div>
  <p class="lore">${esc(sp.lore)}</p>${memory(sp)}${backBtn()}</div>`; };
/** Le souvenir du personnage : un écran à lui une fois découvert, sinon la zone où le chercher. */
function memory(sp) {
  const k = Story.memoryOf(sp.key); if (!k) return '';
  return k.open ? `<button class="btn grow" data-act="memory" data-id="${sp.id}">Son souvenir</button>` : `<p class="small">Un souvenir t'attend : ${esc(k.zone)}</p>`;
}
/** Une fois la vérité connue, un mot échangé avec Sépharin, si l'on a les deux. */
function duoOf(sp) {
  if (!Story.memoryOf('sepharin').open || !Story.owned('sepharin')) return '';
  const k = sp.key === 'sepharin' ? Object.keys(DUOS).find((n) => Story.owned(n)) : Story.owned(sp.key) && sp.key;
  return Object.hasOwn(DUOS, k || '') ? `<div class="duo">${DUOS[k].map(([who, l]) => `<p><b>${esc(who)}</b> ${esc(l)}</p>`).join('')}</div>` : '';
}
const memoScene = (sp) => () => `<div class="scene memo"><div class="plate"><h1>${esc(sp.name)}</h1><em>${esc(sp.title)}</em></div><div class="idol" data-rar="${sp.rarity}">${img(sp)}</div><div><p class="tale-m">${esc(Story.memoryOf(sp.key).text)}</p>${duoOf(sp)}</div><button class="btn line grow" data-act="${S.mons[sp.id] ? 'monBack' : 'close'}">Retour</button></div>`;
action('memory', ({ id }) => openDialog(memoScene(byId(id))));
const stats = () => { const m = S.mons[openId], c = P.monStats(m), t = c.gear, up = F.powerOf(c.battle) / F.powerOf(P.monStats(m, []).battle) - 1; const sp = byId(openId); return `<div class="scene arts"><div class="plate"><h1>${esc(sp.name)}</h1><em>${F.fmt(P.monPower(m))}</em></div><div class="idol" data-rar="${sp.rarity}">${img(sp, m.shiny)}</div><div class="stats">${STATS.map((s) => `<div><span>${STAT_LABEL[s]}</span><b>${F.fmt(c.stats[s])}</b></div>`).join('')}<div><span>Critique</span><b>${F.pct(c.battle.crit)}</b></div><div><span>Dégâts crit.</span><b>+${F.pct(c.battle.cdmg)}</b></div>${c.battle.heal ? `<div><span>Soins</span><b>+${F.pct(c.battle.heal)}</b></div>` : ''}</div>
  ${up > 0.005 ? more('gtotal', `<ul class="subs">${Object.entries(t.stats).filter(([, v]) => Math.abs(v) > 1e-6).map(([k, v]) => `<li><span>${GSTATS[k].label}</span><b class="num ${v < 0 ? 'neg' : ''}">${statText(k, v)}</b></li>`).join('')}</ul>${t.sets.filter((s) => s.n >= 2).map((s) => `<p><b>${esc(GEAR_SETS[s.id].label)}</b> ${s.n}/5</p>`).join('')}`, `Équipement : +${Math.round(up * 100)} %`) : ''}
  ${more('iv', `<p>Caractère : ${NATURES[m.nat].label}. Potentiel : ${STATS.map((s) => `${STAT_LABEL[s]} ${m.iv[s]}`).join(', ')}.</p>`)}${backBtn()}</div>`; };
/** Fusion : la même personne, deux fois. À gauche aujourd'hui, à droite ce qu'elle devient. */
const fuseSheet = () => { const m = S.mons[openId], sp = byId(openId), fu = P.fuseCheck(m), frag = RARITY[sp.rarity].frags, melt = m.copies ? `<button class="btn" data-act="break" data-id="${m.id}">Briser ${resIco('frags', frag)}</button>` : '';
  if (fu.max) return `<div class="scene fuse"><div class="plate"><h1>Rang Aube</h1></div><div class="pair"><div class="idol dawned">${img(sp, m.shiny)}</div></div><p class="rank-line">${rankTxt(m.rank)}</p><div class="row">${melt}${backBtn()}</div></div>`;
  const need = (ok, ico, txt, label) => tok(ico, txt, label, ok ? 'ok' : 'no');
  return `<div class="scene fuse"><div class="plate"><h1>${F.RANKS[m.rank]} ▸ ${F.RANKS[m.rank + 1]}</h1></div>
    <div class="pair" data-rar="${sp.rarity}"><div class="idol now">${img(sp, m.shiny)}${rankTxt(m.rank)}</div><span class="to">▸</span><div class="idol next">${img(sp, m.shiny)}${rankTxt(m.rank + 1)}</div></div>
    <div class="gains"><b>×${(F.RANK_MULT[m.rank + 1] / F.RANK_MULT[m.rank]).toFixed(2).replace('.', ',')}<small>force</small></b><b>${F.levelCap(m.rank + 1)}<small>niveau max</small></b></div>
    <div class="toks">${need(fu.levelOk, '<em>Niv</em>', F.levelCap(m.rank), 'niveau requis')}${need(!fu.missing, bust(sp, m.shiny), `${m.copies}/${fu.copies}`, 'doublons')}${need(fu.have >= fu.essence, elIco(fu.type), `${fu.have}/${fu.essence}`, 'essences')}${fu.larmes ? need(S.res.larmes > 0, icon.larmes, `${S.res.larmes}/1`, 'larme d\'aube') : ''}${fu.missing ? need(S.res.frags >= fu.frags, icon.frags, fu.frags, 'fragments à la place des doublons') : ''}</div>
    <button class="btn main big" data-act="fuse" data-id="${m.id}" ${fu.ok ? '' : 'disabled'}>Fusionner</button><div class="row">${melt}${backBtn()}</div></div>`; };
action('monSkills', () => openDialog(skills)); action('monStats', () => openDialog(stats)); action('fuseInfo', () => openDialog(fuseSheet));
action('monBack', () => openMon(openId));
action('monStep', ({ d }) => { const l = order(), i = l.indexOf(openId); openMon(l[(i + Number(d) + l.length) % l.length]); });
export function openMon(id) { openId = Number(id); if (S.mons[openId]) openDialog(sheet, (artOf(byId(openId)) && fondOf(byId(openId))) || backdrop('tente')); }

/* ---------- Actions ---------- */
const done = (ok) => { if (ok) sfx.ok(); else sfx.no(); };
action('mon', ({ id }) => openMon(id));
/** Pas encore rencontré, mais son histoire est connue : elle se lit ici. */
action('unknown', ({ id }) => Story.memoryOf(byId(id).key)?.open ? action.run('memory', { id }) : openDialog(stranger(byId(id)), fondOf(byId(id)) || backdrop('tente')));
/** Un Écho pas encore appelé : ce que le jeu permet d'en voir, sans rien pouvoir lui équiper. */
const stranger = (sp) => () => { const role = ROLES[roleOf(sp)], cls = CLASSES[classOf(sp)], kit = kitOf(sp); return `<div class="scene arts"><div class="plate"><h1>${esc(sp.name)}</h1><em>${esc(sp.title)}</em><p>${sp.types.map(typeTag).join(' ')} <small>${cls ? cls.label : role.label}</small></p></div><div class="idol far" data-rar="${sp.rarity}">${img(sp)}</div><div class="art"><i class="big">${elIco(sp.types[0])}</i><b>${esc(kit.ult)}</b><small>${RARITY[sp.rarity].label}</small></div>${memory(sp)}<div class="row">${artOf(sp) ? `<button class="btn grow" data-act="folio" data-id="${sp.id}">Illustration</button>` : ''}<button class="btn main grow" data-act="go" data-to="spheres">Invoquer</button></div></div>`; };
action('scope', ({ v }) => { f.scope = v; shown = 60; if (bag) Echos.render(bag); });
action('filter', ({ k, value }) => { f[k] = value; shown = 60; if (bag) Echos.render(bag); refreshDialog(); });
action('more', () => { shown += 90; drawList(); });
action('autoTeam', () => { P.autoTeam(); autoTeamGear(); for (const id of S.team) if (id) autoEquip(id); sfx.ok(); });
action('toggleTeam', ({ id }) => { const r = P.toggleTeam(Number(id)); if (r === 'full') toast('Équipe complète : retire d\'abord quelqu\'un.'); if (r === 'last') toast('Garde au moins un personnage dans l\'équipe.'); });
action('fav', ({ id }) => P.toggleFav(id));
action('level', ({ id, n }) => done(P.levelUp(id, Number(n))));
action('fuse', ({ id }) => {
  const ok = P.fuse(id); done(ok);
  if (!ok) return;
  const m = S.mons[id]; sfx.reveal(m.rank >= F.MAX_RANK ? 4 : 3);
  toast(m.rank >= F.MAX_RANK ? `${byId(id).name} atteint le rang Aube` : `${byId(id).name} : rang ${F.RANKS[m.rank]}`, m.rank >= F.MAX_RANK ? 'mythique' : 'legendaire');
  openMon(id);
});
action('break', ({ id }) => {
  const m = S.mons[id], go = () => { const n = P.breakCopies(id, 1); done(n); if (n) toast(`+${n} fragments`); openDialog(fuseSheet); };
  // Un doublon rare et encore utile ne se brise pas d'un geste distrait.
  if (RARITY[byId(id).rarity].rank >= 2 && !P.spare(m)) return ask(`Briser un doublon de ${byId(id).name} ? Il servirait à une prochaine fusion.`, 'Briser', go);
  go();
});
action('breakAll', () => { const { n, frags } = P.breakSurplus(); ask(`Briser ${n} doublons contre ${F.fmt(frags)} fragments ? Ceux de ton équipe, tes favoris et tes épiques ou mieux encore utiles sont gardés.`, 'Briser', () => { P.breakSurplus(true); sfx.ok(); toast(`+${F.fmt(frags)} fragments`); }); });
action('autoAll', ({ id }) => { const n = autoGear(id) + autoEquip(id); toast(n ? `${n} changement${n > 1 ? 's' : ''}` : 'Rien de meilleur en réserve.'); done(n); });
action('presetSave', ({ i }) => { P.savePreset(i); toast(`Équipe enregistrée dans ${S.presets[i].name}.`); });
action('presetLoad', ({ i }) => { if (P.loadPreset(i)) toast(`Équipe ${S.presets[i].name} chargée.`); });
