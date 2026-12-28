// Collection : équipe, presets, catalogue des 493 créatures, fiche détaillée.
import { S, changed } from '../core/state.js';
import { sfx } from '../core/audio.js';
import * as F from '../core/formulas.js';
import { TYPES, TYPE_KEYS, RARITY, RARITIES, STATS, STAT_LABEL, NATURES } from '../data/types.js';
import { CLASSES, classOf } from '../data/classes.js';
import { FX, fxText, runeForce } from '../data/runes-config.js';
import { GEAR_SETS, SLOTS, STATS as GSTATS, statText, tplOf } from '../data/gear-config.js';
import { all, byId, regionList } from '../data/catalog-provider.js';
import * as P from '../systems/progression.js';
import { autoEquip } from '../systems/runes.js';
import { autoGear, autoTeamGear } from '../systems/gear.js';
import { ROLES, STATUS, TYPE_KIT, roleOf } from '../data/skills.js';
import { action, esc, img, monCard, typeTag, rankTxt, costTxt, icon, refreshNeeds, openDialog, ask, slotIcon, $ } from './dom.js';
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
  return `<div class="formation"><p class="small">Ligne avant, protège l'arrière</p><div class="line">${[0, 1].map(cell).join('')}</div><p class="small">Ligne arrière</p><div class="line back">${[2, 3, 4].map(cell).join('')}</div>
    <p class="small">${picked == null ? 'Touche deux places pour les échanger.' : 'Touche une autre place, ou la même pour ouvrir la fiche.'}</p></div>`;
}
action('place', ({ i }) => {
  i = Number(i);
  if (picked == null) picked = i;
  else if (picked === i) { picked = null; if (S.team[i]) openMon(S.team[i]); }
  else { P.swapSlots(picked, i); picked = null; }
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
    rarity: (a, b) => RARITY[byId(b.id).rarity].rank - RARITY[byId(a.id).rarity].rank || b.rank - a.rank,
    level: (a, b) => b.lvl - a.lvl || b.rank - a.rank,
    rank: (a, b) => b.rank - a.rank || b.lvl - a.lvl,
    copies: (a, b) => b.copies - a.copies,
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
    ${P.resonanceLevel() > 1 ? `<div class="note"><b>Résonance niveau ${P.resonanceLevel()}.</b> Tes cinq plus hauts niveaux élèvent toutes tes autres créatures, dans la limite de leur rang.</div>` : ''}
    <details class="panel" ${wasOpen ? 'open' : ''}><summary><b>Synergies et presets</b></summary><div class="stack" style="margin-top:12px">${synBlock()}${presetBlock()}</div></details>
    <div class="row between"><h2>Collection</h2><small>${n} sur ${all().length} espèces</small></div>
    ${P.breakSurplus().n ? `<button class="btn full" data-act="breakAll">Briser les doublons courants (${P.breakSurplus().n})</button>` : ''}
    <div class="seg" style="justify-self:start"><button data-act="scope" data-v="owned" aria-pressed="${f.scope === 'owned'}">Possédées</button><button data-act="scope" data-v="all" aria-pressed="${f.scope === 'all'}">Toutes</button></div>
    <div class="tools">
      ${f.scope === 'owned' ? sel('sort', 'Trier par', [['power', 'Puissance'], ['rarity', 'Rareté'], ['level', 'Niveau'], ['rank', 'Rang'], ['copies', 'Doublons'], ['id', 'Numéro']]) : ''}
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
/** Équipement et runes : huit pièces, trois effets, puis ce que tout cela apporte. */
function gearBlock(m, c) {
  const t = c.gear, naked = P.monStats(m, []).battle, up = F.powerOf(c.battle) / F.powerOf(naked) - 1;
  const sum = Object.entries(t.stats).filter(([, v]) => Math.abs(v) > 1e-6).map(([k, v]) => `<li><span>${GSTATS[k].label}</span><b class="num ${v < 0 ? 'neg' : ''}">${statText(k, v)}</b></li>`).join('');
  return `<div class="row between"><h2>Équipement</h2>${up > 0.005 ? `<small>puissance +${Math.round(up * 100)} %</small>` : ''}</div>
    <div class="worn">${m.gear.map((u, i) => { const it = S.gear[u]; return it ? `<button class="rslot" data-rar="${tplOf(it).rarity}" data-act="gearOf" data-id="${it.uid}" data-mon="${m.id}" aria-label="${SLOTS[i].label} : ${esc(tplOf(it).name)}, niveau ${it.lvl}">${slotIcon[i]}<small>niv. ${it.lvl}</small></button>` : `<button class="rslot empty-slot" data-act="pickGear" data-slot="${i}" data-mon="${m.id}" aria-label="${SLOTS[i].label}, vide">${slotIcon[i]}<small>${SLOTS[i].label}</small></button>`; }).join('')}</div>
    <div class="rune3">${m.runes.map((u, i) => { const r = S.runes[u]; return r ? `<button class="rune" data-rar="${r.rarity}" data-act="rune" data-id="${r.uid}"><span class="gem">${FX[r.kind].label[0]}</span><span><b>${FX[r.kind].label}</b><br><span class="meta">${fxText(r.kind, runeForce(r))}</span></span><span class="lvl">${r.lvl}</span></button>` : `<button class="rune" data-act="pickRune" data-slot="${i}" data-mon="${m.id}"><span class="gem void">+</span><span class="meta">Rune ${i + 1}, libre</span></button>`; }).join('')}</div>
    <button class="btn main full" data-act="autoAll" data-id="${m.id}">Équiper le meilleur</button>
    ${sum || t.sets.length ? `<details class="panel"><summary><b>Total de l'équipement</b></summary><ul class="subs" style="margin-top:8px">${sum}</ul><p class="small">Ces points s'ajoutent à la base de la créature, puis grandissent avec son niveau.</p>${t.sets.filter((s) => s.n >= 2).map((s) => `<p class="small"><b>${esc(GEAR_SETS[s.id].label)}</b>, ${s.n} pièces</p>`).join('')}</details>` : ''}`;
}
function sheet() {
  const m = S.mons[openId], sp = byId(openId), c = P.monStats(m), role = ROLES[roleOf(sp)], cls = CLASSES[classOf(sp)], kit = TYPE_KIT[sp.types[0]], alt = STATUS[kit.status], real = P.levelOf(m);
  const cap = F.levelCap(m.rank), fu = P.fuseCheck(m), inTeam = S.team.includes(m.id), frag = RARITY[sp.rarity].frags;
  const lvlCost = F.levelCost(m.lvl, sp.rarity), payLvl = P.canPay(lvlCost);
  return `<div class="mon-hero ${fu.max ? 'dawn' : ''}" data-rar="${sp.rarity}">${img(sp, m.shiny, sp.name)}<h1>${esc(sp.name)}</h1>
      <p><span class="rar">${RARITY[sp.rarity].label}</span> ${sp.types.map(typeTag).join(' ')} ${m.shiny ? '<span class="shiny-mark">✦ Chromatique</span>' : ''}</p><p class="rank-line">${rankTxt(m.rank)} <b>${F.RANKS[m.rank]}</b></p></div>
    <div class="row between"><div><span class="figure">${F.fmt(P.monPower(m))}</span> <small>puissance</small></div><div style="text-align:right"><b>${role.label}</b><br><small>${cls ? cls.label : 'Monstre'}, ligne ${role.row === 'front' ? 'avant' : 'arrière'}</small></div></div>
    ${cls ? `<p class="lore">${cls.desc}</p>` : ''}
    <div class="row"><button class="btn ${inTeam ? 'line' : 'main'} grow" data-act="toggleTeam" data-id="${m.id}">${inTeam ? 'Retirer de l\'équipe' : 'Ajouter à l\'équipe'}</button><button class="btn line" data-act="fav" data-id="${m.id}" aria-pressed="${m.fav}">${m.fav ? 'Favori ✓' : 'Favori'}</button></div>
    <div>
      <div class="act"><div><h3>Niveau ${m.lvl} sur ${cap}${real > m.lvl ? ` <small>(${real} par résonance)</small>` : ''}</h3><p class="cost">${m.lvl >= cap ? (fu.max ? 'Niveau maximal' : 'Fusionne pour aller plus haut') : costTxt(lvlCost)}</p></div>
        ${m.lvl >= cap ? '<button class="btn" disabled>Entraîner</button>' : `<div class="row"><button class="btn main" style="min-width:0" data-act="level" data-id="${m.id}" data-n="1" ${payLvl ? '' : 'disabled'}>+1</button><button class="btn" style="min-width:0" data-act="level" data-id="${m.id}" data-n="10" ${payLvl ? '' : 'disabled'}>+10</button></div>`}</div>
      ${fu.max ? '<div class="act"><div><h3>Rang Aube</h3><p class="cost">Le plus haut rang. Cette créature porte la lumière.</p></div></div>' : `<div class="act"><div><h3>Fusion : rang ${F.RANKS[m.rank + 1]}</h3>
        <p class="cost">${fu.levelOk ? '' : `<span class="no">Niveau ${cap} requis.</span> `}<span class="${fu.missing ? 'no' : ''}">${fu.copies} doublon${fu.copies > 1 ? 's' : ''} (${m.copies})</span>, <span class="${fu.have >= fu.essence ? '' : 'no'}">${fu.essence} essences ${TYPES[fu.type].label} (${fu.have})</span>${fu.larmes ? `, <span class="${S.res.larmes >= fu.larmes ? '' : 'no'}">1 larme d'aube (${S.res.larmes})</span>` : ''}</p>
        <p class="cost">${fu.missing ? `Doublons manquants remplacés par <span class="${S.res.frags >= fu.frags ? '' : 'no'}">${F.fmt(fu.frags)} fragments</span>. ` : ''}Gain : stats ×${(F.RANK_MULT[m.rank + 1] / F.RANK_MULT[m.rank]).toFixed(2).replace('.', ',')}, niveau max ${F.levelCap(m.rank + 1)}, ${F.RANK_PERK[m.rank + 1]}</p></div>
        <button class="btn main" data-act="fuse" data-id="${m.id}" ${fu.ok ? '' : 'disabled'}>Fusionner</button></div>`}
      ${m.copies ? `<div class="act"><div><h3>${m.copies} doublon${m.copies > 1 ? 's' : ''} en réserve</h3><p class="cost">${frag} fragments chacun, pour monter des niveaux</p></div><button class="btn" data-act="break" data-id="${m.id}">Briser 1</button></div>` : ''}
    </div>
    ${gearBlock(m, c)}
    <div class="stack" style="gap:8px"><h2>Compétences</h2>
      <p><b>${kit.ult}</b> <small>(ultime)</small><br><small>${role.ult.desc}. ${alt.label} : ${alt.desc}.</small></p>
      <p><b>${role.active.name}</b><br><small>${role.active.desc}. Recharge ${role.active.cd} tours.</small></p>
      <p><small>Rang Flamme : +8 % d'attaque aux alliés ${sp.types.map((t) => TYPES[t].label).join(' et ')}. Brasier : compétences +40 %. Aube : compétences +85 %, aura doublée.</small></p></div>
    <div class="stats">${STATS.map((s) => `<div><span>${STAT_LABEL[s]}</span><b>${F.fmt(c.stats[s])} <small>+${m.iv[s]} IV</small></b></div>`).join('')}
      <div><span>Critique</span><b>${F.pct(c.battle.crit)}</b></div><div><span>Dégâts crit.</span><b>+${F.pct(c.battle.cdmg)}</b></div>${c.battle.heal ? `<div><span>Soins</span><b>+${F.pct(c.battle.heal)}</b></div>` : ''}
      <div><span>Nature</span><b>${NATURES[m.nat].label}</b></div></div>`;
}
export function openMon(id) { openId = Number(id); if (S.mons[openId]) openDialog(sheet); }

/* ---------- Actions ---------- */
const done = (ok) => { if (ok) sfx.ok(); else sfx.no(); };
action('mon', ({ id }) => openMon(id));
action('unknown', ({ id }) => toast(`N° ${id} : à trouver en invocation`, byId(id).rarity));
action('scope', ({ v }) => { f.scope = v; shown = 60; render(root); });
action('filter', ({ k, value }) => { f[k] = value; shown = 60; drawList(); });
action('more', () => { shown += 90; drawList(); });
action('autoTeam', () => { P.autoTeam(); autoTeamGear(); for (const id of S.team) if (id) autoEquip(id); sfx.ok(); });
action('toggleTeam', ({ id }) => { const r = P.toggleTeam(Number(id)); if (r === 'full') toast('Équipe complète : retire d\'abord une créature.'); if (r === 'last') toast('Garde au moins une créature dans l\'équipe.'); });
action('fav', ({ id }) => P.toggleFav(id));
action('level', ({ id, n }) => done(P.levelUp(id, Number(n))));
action('fuse', ({ id }) => {
  const ok = P.fuse(id); done(ok);
  if (!ok) return;
  const m = S.mons[id]; sfx.reveal(m.rank >= F.MAX_RANK ? 4 : 3);
  toast(m.rank >= F.MAX_RANK ? `${byId(id).name} atteint le rang Aube` : `${byId(id).name} : rang ${F.RANKS[m.rank]}`, m.rank >= F.MAX_RANK ? 'mythique' : 'legendaire');
});
action('break', ({ id }) => {
  const m = S.mons[id], go = () => { const n = P.breakCopies(id, 1); done(n); if (n) toast(`+${n} fragments`); };
  // Un doublon rare et encore utile ne se brise pas d'un geste distrait.
  if (RARITY[byId(id).rarity].rank >= 2 && !P.spare(m)) return ask(`Briser un doublon de ${byId(id).name} ? Il servirait à une prochaine fusion.`, 'Briser', () => { go(); openMon(id); });
  go();
});
action('breakAll', () => { const { n, frags } = P.breakSurplus(); ask(`Briser ${n} doublons contre ${F.fmt(frags)} fragments ? Ceux de ton équipe, tes favoris et tes épiques ou mieux encore utiles sont gardés.`, 'Briser', () => { P.breakSurplus(true); sfx.ok(); toast(`+${F.fmt(frags)} fragments`); }); });
action('autoAll', ({ id }) => { const n = autoGear(id) + autoEquip(id); toast(n ? `${n} changement${n > 1 ? 's' : ''}` : 'Rien de meilleur en réserve.'); done(n); });
action('presetSave', ({ i }) => { P.savePreset(i); toast(`Équipe enregistrée dans ${S.presets[i].name}.`); });
action('presetLoad', ({ i }) => { if (P.loadPreset(i)) toast(`Équipe ${S.presets[i].name} chargée.`); });
