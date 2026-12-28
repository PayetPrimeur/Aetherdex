// Collection : équipe, presets, catalogue des 493 créatures, fiche détaillée.
import { S, changed } from '../core/state.js';
import { sfx } from '../core/audio.js';
import * as F from '../core/formulas.js';
import { TYPES, TYPE_KEYS, RARITY, RARITIES, STATS, STAT_LABEL, NATURES } from '../data/types.js';
import { CLASSES, classOf } from '../data/classes.js';
import { SETS } from '../data/runes-config.js';
import { all, byId, regionList } from '../data/catalog-provider.js';
import * as P from '../systems/progression.js';
import * as G from '../data/gear-config.js';
import { autoEquip } from '../systems/runes.js';
import { autoGear } from '../systems/gear.js';
import { gearRow, veinTag } from './gear-view.js';
import { ROLES, STATUS, TYPE_KIT, roleOf } from '../data/skills.js';
import { action, esc, img, monCard, typeTag, starTxt, costTxt, openDialog, $ } from './dom.js';
import { toast } from './toasts.js';

let root = null, shown = 60, openId = null;
const f = { sort: 'power', type: '', rarity: '', region: '', form: '', scope: 'owned' };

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
    : '<p class="small">Aucune synergie : place deux créatures du même type.</p>';
}
export const presetBlock = () => `<div class="stack" style="gap:6px">${S.presets.map((p, i) => `<div class="row"><b class="grow">${esc(p.name)}</b><button class="btn line" data-act="presetSave" data-i="${i}">Enregistrer</button><button class="btn" data-act="presetLoad" data-i="${i}" ${p.team ? '' : 'disabled'}>Charger</button></div>`).join('')}</div>`;

/* ---------- Formation : toucher deux places pour les échanger ---------- */
let picked = null;
function formation() {
  const cell = (i) => {
    const m = S.mons[S.team[i]], on = picked === i ? 'picked' : '';
    if (!m || !byId(m.id)) return `<button class="slot ${on}" data-act="place" data-i="${i}">Libre</button>`;
    return monCard(m, { act: 'place', extra: `data-i="${i}"`, tag: ROLES[roleOf(byId(m.id))].label }).replace('class="card', `class="card ${on}`);
  };
  return `<div class="formation"><p class="small">Ligne avant, protège l'arrière</p><div class="line">${[0, 1, 2].map(cell).join('')}</div><p class="small">Ligne arrière</p><div class="line">${[3, 4, 5].map(cell).join('')}</div>
    <p class="small">${picked == null ? 'Touche deux places pour les échanger.' : 'Touche une autre place, ou la même pour ouvrir la fiche.'}</p></div>`;
}
action('place', ({ i }) => {
  i = Number(i);
  if (picked == null) picked = i;
  else if (picked === i) { picked = null; if (S.team[i]) openMon(S.team[i]); }
  else { const a = S.team[picked]; S.team[picked] = S.team[i]; S.team[i] = a; picked = null; changed('team'); }
  render(root);
});

/* ---------- Liste ---------- */
function filtered() {
  const okSp = (s) => (!f.type || s.types.includes(f.type)) && (!f.rarity || s.rarity === f.rarity) && (!f.region || s.region === Number(f.region))
    && (!f.form || (f.form === 'monstre' ? !classOf(s) : f.form === 'humain' ? !!classOf(s) : classOf(s) === f.form));
  if (f.scope === 'all') return all().filter(okSp).map((s) => S.mons[s.id] || { id: s.id, locked: true });
  const list = P.ownedList().filter((m) => okSp(byId(m.id)));
  const pow = new Map(f.sort === 'power' ? list.map((m) => [m.id, P.monPower(m)]) : []);
  const by = {
    power: (a, b) => pow.get(b.id) - pow.get(a.id),
    rarity: (a, b) => RARITY[byId(b.id).rarity].rank - RARITY[byId(a.id).rarity].rank || b.stars - a.stars,
    level: (a, b) => b.lvl - a.lvl || b.stars - a.stars,
    echo: (a, b) => b.echo - a.echo,
    id: (a, b) => a.id - b.id,
  }[f.sort];
  return list.sort((a, b) => b.fav - a.fav || by(a, b));
}
const opts = (list, val) => list.map(([v, t]) => `<option value="${v}" ${String(v) === String(val) ? 'selected' : ''}>${esc(t)}</option>`).join('');
const sel = (k, label, list) => `<label class="field">${label}<select id="f-${k}" data-change="filter" data-k="${k}">${opts(list, f[k])}</select></label>`;

export function render(view) {
  root = view;
  const n = P.ownedList().length, t = P.teamStats(), wasOpen = view.querySelector('details')?.open;
  view.innerHTML = `<div class="stack">
    <div class="row between"><h1>Équipe</h1><span><b>${F.fmt(t.power)}</b> <small>puissance</small></span></div>
    ${formation()}
    <div class="row"><button class="btn main grow" data-act="autoTeam">Meilleure équipe</button></div>
    ${P.resonanceLevel() > 1 ? `<div class="note"><b>Résonance niveau ${P.resonanceLevel()}.</b> Tes six plus hauts niveaux élèvent toutes tes autres créatures, dans la limite de leurs étoiles.</div>` : ''}
    <details class="panel" ${wasOpen ? 'open' : ''}><summary><b>Synergies et presets</b></summary><div class="stack" style="margin-top:12px">${synBlock()}${presetBlock()}</div></details>
    <div class="row between"><h2>Collection</h2><small>${n} sur ${all().length} espèces</small></div>
    <div class="seg" style="justify-self:start"><button data-act="scope" data-v="owned" aria-pressed="${f.scope === 'owned'}">Possédées</button><button data-act="scope" data-v="all" aria-pressed="${f.scope === 'all'}">Toutes</button></div>
    <div class="tools">
      ${f.scope === 'owned' ? sel('sort', 'Trier par', [['power', 'Puissance'], ['rarity', 'Rareté'], ['level', 'Niveau'], ['echo', 'Échos'], ['id', 'Numéro']]) : ''}
      ${sel('type', 'Type', [['', 'Tous'], ...TYPE_KEYS.map((k) => [k, TYPES[k].label])])}
      ${sel('rarity', 'Rareté', [['', 'Toutes'], ...RARITIES.map((k) => [k, RARITY[k].label])])}
      ${sel('form', 'Forme', [['', 'Toutes'], ['monstre', 'Monstres'], ['humain', 'Humanoïdes'], ...Object.entries(CLASSES).map(([k, c]) => [k, c.label])])}
      ${sel('region', 'Région', [['', 'Toutes'], ...regionList().map((r) => [r.id, r.name])])}
    </div>
    <div id="list"></div></div>`;
  drawList();
}
function drawList() {
  const list = filtered();
  $('#list', root).innerHTML = list.length
    ? `<div class="grid">${list.slice(0, shown).map((m) => m.locked ? lockedCard(byId(m.id)) : monCard(m, { tag: S.team.includes(m.id) ? 'Équipe' : m.fav ? 'Favori' : '' })).join('')}</div>${list.length > shown ? `<button class="btn full" style="margin-top:12px" data-act="more">Afficher la suite (${list.length - shown})</button>` : ''}`
    : `<div class="empty">${P.ownedList().length ? 'Aucune créature ne correspond à ces filtres.' : 'Ta collection est vide.'}<br><button class="btn main" data-act="go" data-to="spheres">Invoquer des créatures</button></div>`;
}
const lockedCard = (sp) => `<button class="card locked" data-rar="${sp.rarity}" data-act="unknown" data-id="${sp.id}" aria-label="Espèce ${sp.id} non découverte">${img(sp)}<b>N° ${sp.id}</b><span class="lv">${RARITY[sp.rarity].label}</span></button>`;
export const leave = () => { root = null; picked = null; };

/* ---------- Fiche ---------- */
function sheet() {
  const m = S.mons[openId], sp = byId(openId), c = P.monStats(m), role = ROLES[roleOf(sp)], cls = CLASSES[classOf(sp)], kit = TYPE_KIT[sp.types[0]], alt = STATUS[kit.status], real = P.levelOf(m);
  const cap = F.levelCap(m.stars), star = P.starCheck(m), awk = P.awakenCheck(m), inTeam = S.team.includes(m.id);
  const lvlCost = F.levelCost(m.lvl, sp.rarity);
  return `<div class="mon-hero" data-rar="${sp.rarity}">${img(sp, m.shiny, sp.name)}<h1>${esc(sp.name)}</h1>
      <p><span class="rar">${RARITY[sp.rarity].label}</span> ${sp.types.map(typeTag).join(' ')} ${m.shiny ? '<span class="shiny-mark">✦ Chromatique</span>' : ''}</p>${starTxt(m.stars)}</div>
    <div class="row between"><div><span class="figure">${F.fmt(P.monPower(m))}</span> <small>puissance</small></div><div style="text-align:right"><b>${role.label}</b><br><small>${cls ? cls.label : 'Monstre'}, ligne ${role.row === 'front' ? 'avant' : 'arrière'}</small></div></div>
    ${cls ? `<p class="lore">${cls.desc}</p>` : ''}
    <div class="row"><button class="btn ${inTeam ? 'line' : 'main'} grow" data-act="toggleTeam" data-id="${m.id}">${inTeam ? 'Retirer de l\'équipe' : 'Ajouter à l\'équipe'}</button><button class="btn line" data-act="fav" data-id="${m.id}" aria-pressed="${m.fav}">${m.fav ? 'Favori ✓' : 'Favori'}</button></div>
    <div>
      <div class="act"><div><h3>Niveau ${m.lvl} sur ${cap}${real > m.lvl ? ` <small>(${real} par résonance)</small>` : ''}</h3><p class="cost">${m.lvl >= cap ? 'Niveau maximal pour ces étoiles' : costTxt({ gold: lvlCost })}</p></div>
        ${m.lvl >= cap ? '<button class="btn" disabled>Entraîner</button>' : `<div class="row"><button class="btn main" style="min-width:0" data-act="level" data-id="${m.id}" data-n="1" data-need="gold:${lvlCost}">+1</button><button class="btn" style="min-width:0" data-act="level" data-id="${m.id}" data-n="10" data-need="gold:${lvlCost}">+10</button></div>`}</div>
      <div class="act"><div><h3>${star.max ? '6 étoiles atteintes' : `Passer à ${m.stars + 1} étoiles`}</h3><p class="cost">${star.max ? 'Rang maximal' : `${star.levelOk ? '' : `<span class="no">Niveau ${cap} requis.</span> `}${costTxt(star.cost)}`}</p></div>
        ${star.max ? '' : `<button class="btn main" data-act="star" data-id="${m.id}" ${star.levelOk && S.res.frags >= star.cost.frags ? `data-need="gold:${star.cost.gold}"` : 'disabled'}>Monter</button>`}</div>
      <div class="act"><div><h3>Éveil ${m.awk} sur ${F.MAX_AWAKEN}</h3><p class="cost">${awk.max ? 'Éveil maximal' : `<span class="${awk.echo ? '' : 'no'}">1 écho (${awk.echo} en réserve)</span> et <span class="${awk.have >= awk.essence ? '' : 'no'}">${awk.essence} essences ${TYPES[awk.type].label} (${awk.have})</span>`}</p></div>
        ${awk.max ? '' : `<button class="btn main" data-act="awaken" data-id="${m.id}" ${awk.ok ? '' : 'disabled'}>Éveiller</button>`}</div>
      ${!awk.max && m.awk + m.echo < F.MAX_AWAKEN ? `<div class="act"><div><h3>Obtenir un écho</h3><p class="cost">${costTxt({ frags: awk.echoPrice })}</p></div><button class="btn" data-act="echo" data-id="${m.id}" data-need="frags:${awk.echoPrice}">Échanger</button></div>` : ''}
    </div>
    <div class="row between"><h2>Objets</h2><button class="btn" data-act="autoGear" data-id="${m.id}">Équiper les meilleurs</button></div>
    <div class="stack" style="gap:8px">${m.gear.map((u, i) => (S.gear[u] ? gearRow(S.gear[u], 'gear', '', ' ') : `<button class="btn line" data-act="pickGear" data-slot="${i}" data-mon="${m.id}">Choisir : ${G.SLOTS[i].label.toLowerCase()}</button>`)).join('')}</div>
    <p class="small">Frappe avec ${veinTag(c.battle.own)}${c.battle.weapon && c.battle.weapon !== c.battle.own ? ` et ${veinTag(c.battle.weapon)}` : ''}, multiplicateur ×${F.veinHit(c.battle).toFixed(2).replace('.', ',')}.${c.gear.mastery ? ` ${G.MASTERY.label} : +${G.MASTERY.points} de puissance.` : cls ? ` Arme de prédilection : ${G.FAMILIES[cls.gear].label.toLowerCase()}.` : ''}${c.gear.sets.map((s) => ` ${G.GEAR_SETS[s.id].label} : ${s.n} pièces.`).join('')}${G.VEIN_KEYS.filter((v) => c.battle.res[v]).map((v) => ` Résistance ${G.VEINS[v].label} ${G.statText('r', Math.min(G.RES_CAP, c.battle.res[v]))}.`).join('')}</p>
    <div class="row between"><h2>Runes</h2><button class="btn" data-act="autoRunes" data-id="${m.id}">Équiper les meilleures</button></div>
    <div class="wheel">${m.runes.map((u, i) => { const r = S.runes[u]; return r ? `<button class="rslot" data-rar="${r.rarity}" data-act="rune" data-id="${r.uid}">+${r.lvl}<small>${SETS[r.set].label.slice(0, 7)}</small></button>` : `<button class="rslot" data-act="pickRune" data-slot="${i + 1}" data-mon="${m.id}" aria-label="Emplacement ${i + 1} vide">${i + 1}</button>`; }).join('')}</div>
    ${c.bonus.sets.length ? `<p class="small">Sets actifs : ${c.bonus.sets.map((s) => `${SETS[s].label} (${SETS[s].desc})`).join(', ')}</p>` : ''}
    <div class="stack" style="gap:8px"><h2>Compétences</h2>
      <p><b>${kit.ult}</b> <small>(ultime)</small><br><small>${role.ult.desc}. ${alt.label} : ${alt.desc}.</small></p>
      <p><b>${role.active.name}</b><br><small>${role.active.desc}. Recharge ${role.active.cd} tours.</small></p>
      <p><small>Éveil 1 : +8 % d'attaque aux alliés ${sp.types.map((t) => TYPES[t].label).join(' et ')}. Éveil 3 : compétences +50 %. Éveil 5 : aura doublée.</small></p></div>
    <div class="stats">${STATS.map((s) => `<div><span>${STAT_LABEL[s]}</span><b>${F.fmt(c.stats[s])} <small>+${m.iv[s]} IV</small></b></div>`).join('')}
      <div><span>Critique</span><b>${F.pct(c.battle.crit)}</b></div><div><span>Dégâts crit.</span><b>+${F.pct(c.battle.cdmg)}</b></div>
      <div><span>Nature</span><b>${NATURES[m.nat].label}</b></div></div>`;
}
export function openMon(id) { openId = Number(id); if (S.mons[openId]) openDialog(sheet); }

/* ---------- Actions ---------- */
const done = (ok) => { if (ok) sfx.ok(); else sfx.no(); };
action('mon', ({ id }) => openMon(id));
action('unknown', ({ id }) => toast(`N° ${id} : à trouver en invocation${RARITY[byId(id).rarity].rank < 3 ? ' ou en combat' : ''}`, byId(id).rarity));
action('scope', ({ v }) => { f.scope = v; shown = 60; render(root); });
action('filter', ({ k, value }) => { f[k] = value; shown = 60; drawList(); });
action('more', () => { shown += 90; drawList(); });
action('autoTeam', () => { P.autoTeam(); sfx.ok(); });
action('toggleTeam', ({ id }) => { const r = P.toggleTeam(Number(id)); if (r === 'full') toast('Équipe complète : retire d\'abord une créature.'); if (r === 'last') toast('Garde au moins une créature dans l\'équipe.'); });
action('fav', ({ id }) => P.toggleFav(id));
action('level', ({ id, n }) => done(P.levelUp(id, Number(n))));
action('star', ({ id }) => { const ok = P.starUp(id); done(ok); if (ok) sfx.reveal(3); });
action('awaken', ({ id }) => { const ok = P.awaken(id); done(ok); if (ok) sfx.reveal(4); });
action('echo', ({ id }) => done(P.buyEcho(id)));
action('autoGear', ({ id }) => { const n = autoGear(id); toast(n ? 'Meilleurs objets équipés.' : 'Aucun meilleur objet libre.'); done(n); });
action('autoRunes', ({ id }) => { const n = autoEquip(id); toast(n ? 'Meilleures runes équipées.' : 'Aucune meilleure rune libre.'); done(n); });
action('presetSave', ({ i }) => { P.savePreset(i); toast(`Équipe enregistrée dans ${S.presets[i].name}.`); });
action('presetLoad', ({ i }) => { if (P.loadPreset(i)) toast(`Équipe ${S.presets[i].name} chargée.`); });
