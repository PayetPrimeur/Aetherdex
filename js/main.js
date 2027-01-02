// Assemblage : charge le catalogue et la sauvegarde, branche les vues, démarre la boucle.
import { S, load, save, backup, newSeason } from './core/state.js';
import { on, emit } from './core/events.js';
import { startLoop } from './core/loop.js';
import { fmt, duration } from './core/formulas.js';
import * as P from './systems/progression.js';
import * as K from './systems/combat.js';
import { initQuests, rollQuests } from './systems/quests.js';
import { chest } from './systems/idle.js';
import { initPwa, restore } from './platform/platform.js';
import { initCloud } from './firebase/cloud-save.js';
import { motes, unveil, resLabel, $, action, bindActions, brief, closeDialog, closeDialogs, icon, openDialog, refreshDialog, refreshNeeds } from './ui/dom.js';
import { backdrop } from './ui/stage-art.js';
import { initToasts, toast } from './ui/toasts.js';
import * as World from './ui/world-view.js';
import { inShade } from './ui/explore-view.js';
import { turn } from './ui/livre.js';
import * as Nav from './ui/nav.js';
import * as Hameau from './ui/hameau-view.js';
import * as Arena from './ui/arena-view.js';
import * as Battle from './ui/battle-view.js';
import * as Duel from './ui/duel.js';
import * as Prologue from './ui/prologue.js';
import * as Coach from './ui/coach.js';
import * as Gacha from './ui/gacha-view.js';
import * as Collection from './ui/collection-view.js';
import * as Runes from './ui/runes-view.js';
import * as Gear from './ui/gear-view.js';
import { outfit } from './systems/gear.js';
import * as Camp from './ui/camp-view.js';
import * as Dungeons from './ui/dungeons-view.js';
import * as Intro from './ui/intro-view.js';
import { announce } from './ui/hero-view.js';
import * as Shop from './ui/daily-view.js';
import * as Quests from './ui/quests-view.js';
import './ui/expedition-view.js';
import './ui/settings-view.js';

// Chaque vue expose render(conteneur) et leave(). « on » = sujets d'état qui la redessinent.
const VIEWS = {
  hameau:     { label: 'Menu',  mod: Hameau,     on: ['stage', 'quests'] },
  collection: { label: 'Équipe',     mod: Collection, on: ['mons', 'team'] },
  echos:      { label: 'Échos',      mod: Collection.Echos, on: ['mons', 'team'] },
  spheres:    { label: 'Invoquer',   mod: Gacha,      on: [] },
  arene:      { label: 'Récompenses', mod: Arena,     on: ['stage', 'team', 'mons', 'upgrades'] },
  camp:       { label: 'Camp',       mod: Camp,       on: ['stage', 'upgrades'] },
  runes:      { label: 'Runes',      mod: Runes,      on: ['runes'] },
  equipement: { label: 'Équipement', mod: Gear,       on: ['gear'] },
  donjons:    { label: 'Combats',    mod: Dungeons,   on: ['dungeons', 'team', 'upgrades', 'exped', 'zone'] },
  caves:      { label: 'Donjons',    mod: Dungeons.Caves, on: ['dungeons', 'team', 'upgrades'] },
  boutique:   { label: 'Boutique',   mod: Shop,       on: ['stage'] },
  quetes:     { label: 'Journal',    mod: Quests,     on: ['quests', 'story'] },
};
const SCENE = { hameau: 'foret', echos: 'tente', camp: 'lanterne', caves: 'arche', arene: 'lanterne', spheres: 'cercle', collection: 'tente', runes: 'rune', equipement: 'forge', donjons: 'arche', quetes: 'mur', boutique: 'tente' };
const FIX = new Set(['hameau', 'echos', 'camp', 'caves', 'spheres', 'collection', 'runes', 'equipement', 'donjons', 'quetes', 'arene', 'boutique']);          // écrans qui tiennent sans défiler
const PURSE = { hameau: [], echos: ['frags'], camp: ['gold'], caves: ['crystals'], arene: ['gold', 'exp'], spheres: ['cles', 'armes', 'aube', 'crystals'], collection: ['gold', 'exp'], runes: ['dust'], equipement: ['gold', 'eclats'], donjons: ['crystals'], quetes: ['crystals', 'cles'], boutique: ['gold', 'crystals'] };
let current = null;
const dirtyViews = new Set();

/** Ouvre l'écran d'un lieu par-dessus le monde, ou revient au monde si le nom est vide. Le chemin des retours est tenu par ui/nav.js. */
function show(name, returning = false) {
  if (!VIEWS[name]) name = null;
  if (current === name && name) return;
  if (current) VIEWS[current].mod.leave();
  const was = current; current = name;
  const v = $('#view'), p = $('#panel');
  // Le Hameau se referme en un bref fondu ; pendant ce temps il garde les appuis pour lui
  if (!name) { const end = () => { if (current) return; p.classList.remove('part', 'ferme'); document.body.classList.remove('panel'); v.innerHTML = ''; }; if (was === 'donjons' && returning) { p.classList.add('ferme'); turn(v.querySelector('.camp-note'), true).then(end); } else if (was === 'hameau' && returning) { p.classList.add('part'); setTimeout(end, 180); } else end(); return; }
  p.classList.remove('part', 'ferme'); document.body.classList.add('panel');
  $('#panel').style.backgroundImage = `url("${backdrop(SCENE[name])}")`;
  v.classList.toggle('fix', FIX.has(name));
  $('#panel-name').textContent = VIEWS[name].label; $('#panel').dataset.view = name;
  v.dataset.view = name;
  VIEWS[name].mod.render(v);
  v.scrollTop = 0;
  drawTop(); refreshNeeds();
  if (name === 'hameau') Hameau.lift(returning); else unveil($('#panel'), v);
  // Les Combats sont un livre : il s'ouvre en arrivant du monde, se referme en y retournant
  if (name === 'donjons' && !was && !returning) turn(v.querySelector('.camp-note'));
}
const leavePanel = () => { if (current) Nav.leaveAll(); };

function drawTop() {
  const r = S.res;
  const mine = current === 'collection' ? `<span role="img" aria-label="Force de l'équipe : ${fmt(P.teamStats().power)}"><img src="art/livre/epees.webp" alt="">${fmt(P.teamStats().power)}</span>` : current ? PURSE[current].map((k) => `<span role="img" aria-label="${resLabel(k, 2)} : ${fmt(r[k])}">${icon[k]}${fmt(r[k])}</span>`).join('') : '';
  if ($('#panel-res').innerHTML !== mine) $('#panel-res').innerHTML = mine;
}
/** Au retour : propose le coffre s'il a eu le temps de se remplir. */
function greet() {
  const c = chest();
  if (c.sec < 1800 || document.querySelector('dialog[open]')) return;
  openDialog(brief(() => `<h1>Bon retour</h1><p>Ton équipe a veillé ${duration(c.sec)}${c.full ? ', le coffre est plein' : ''}. Environ ${fmt(c.gold)} or t'attendent.</p><button class="btn main full" data-act="chest">Ouvrir le coffre</button>`));
}

/** Ancienne partie (version clicker) : la campagne est recalée sur un palier à la portée de l'équipe. */
function settle() {
  const mine = P.teamStats().power;
  while (S.campaign.best > 1 && K.encounter('campaign', S.campaign.best).power > mine * 1.05) S.campaign.best--;
  for (const k of ['forge', 'runes', 'eveil']) while (S.dungeons[k] > 1 && K.encounter(k, S.dungeons[k], k === 'eveil' ? 'feu' : null).power > mine * 1.05) S.dungeons[k]--;
  delete S.migrated;
  save(true);
}

/** Prologue et conseils : avancés à chaque image, jamais les deux à la fois. */
let last = 0;
function guide() {
  const t = performance.now(), dt = Math.min(0.1, (t - last) / 1000); last = t;
  Prologue.frame(dt); Coach.frame();
  if (!Prologue.playing()) Coach.watch(dt, { view: current, near: World.nearId(), shade: inShade(), dialog: !!document.querySelector('dialog[open]'), busy: document.hidden || !!document.querySelector('.curtain, #intro[open], #summon[open], body.talking') });
}
/** Premiers pas : le guide (coach.js) explique la suite, chose par chose. */
function arrive() {
  World.banner('Hautelampe', '');
}

async function start() {
  $('#boot-bar').style.transform = 'scaleX(.25)';
  const reset = newSeason(), kept = await restore(), existing = load(reset ? '' : kept);
  if (S.migrated) settle();

  on('mons team runes gear upgrades hero', P.invalidateTeam);              // à brancher avant toute vue
  if (S.outfit) { delete S.outfit; outfit(); save(true); setTimeout(() => toast('L\'équipement remplace les anciennes runes : ton équipe a reçu un jeu complet.'), 2500); }
  initQuests();
  K.rollSeasons();
  initToasts();
  bindActions();
  Gacha.init();
  Battle.init();
  Intro.init();
  Nav.initNav(show);
  action('go', ({ to, then }) => { if (VIEWS[to]) Nav.go(to, then); });
  action('back', Nav.back);
  action('close', closeDialog);
  action('leavePanel', leavePanel);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && current && !document.querySelector('dialog[open]')) Nav.back(); });
  const dlg = $('#dialog');
  dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDialog(); });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeDialog(); });
  new MutationObserver(() => { if (dlg.open) Nav.arm(); }).observe(dlg, { attributes: true, attributeFilter: ['open'] });
  dlg.addEventListener('close', () => { if (!dlg.open) dlg.innerHTML = ''; });

  // Redessin groupé : une vue n'est reconstruite qu'une fois par rafale de changements.
  on('mons team runes gear quests dungeons upgrades stage idle hero story zone exped', (_, topic) => dirtyViews.add(topic));

  World.init();
  $('#panel').insertAdjacentHTML('afterbegin', motes());
  on('battleStart', () => { if (current) leavePanel(); });
  if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
  drawTop();
  // L'écran de chargement attend le monde en 3D (au plus 25 s), puis s'efface en fondu
  let bootK = 0.25; const bootT = setInterval(() => { bootK += (0.94 - bootK) * 0.06; $('#boot-bar').style.transform = `scaleX(${bootK})`; }, 120);
  await Promise.race([World.ready(), new Promise((r) => setTimeout(r, 25000))]); clearInterval(bootT); $('#boot-bar').style.transform = 'scaleX(1)';
  { const b = $('#boot'); b.classList.add('off'); setTimeout(() => b.remove(), 900); }
  if (S.hero.cls) greet();
  else Prologue.play(() => Intro.openIntro({ onDone: () => (existing ? World.banner(S.hero.name, 'La Lanterne te reconnaît') : arrive()) }));
  action('prologueAgain', () => { closeDialogs(); Prologue.play(); });

  startLoop({
    tick: (dt) => K.tick(dt * Duel.pace()),
    render: () => { World.frame(performance.now()); Battle.frame(performance.now()); guide(); },
    away: () => { greet(); },
  });

  // Rythmes lents
  setInterval(() => {
    if (document.hidden) return;
    drawTop(); refreshNeeds(); announce();
    if (!dirtyViews.size) return;
    const topics = [...dirtyViews]; dirtyViews.clear();
    if (topics.some((t) => ['mons', 'team', 'runes', 'gear', 'upgrades', 'hero'].includes(t))) { if (!document.activeElement?.matches?.('dialog select, dialog textarea')) refreshDialog(); }
    const editing = document.activeElement?.matches?.('#view select');
    if (current && !editing && VIEWS[current].on.some((t) => topics.includes(t))) VIEWS[current].mod.render($('#view'));
    refreshNeeds();
  }, 250);
  setInterval(() => { rollQuests(); K.rollSeasons(); }, 5000);

  // Sauvegarde locale : toutes les 5 s si quelque chose a changé, et dès qu'on quitte la page.
  let warned = false;
  setInterval(() => { if (!save() && !warned) { warned = true; toast('Ce navigateur bloque la sauvegarde. Exporte ta partie dans les réglages.'); } }, 5000);
  setInterval(backup, 180000);
  addEventListener('pagehide', () => save(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); });
  on('key', () => save());

  initCloud();
  // Nouvelle version prête : on repart avec elle dès que rien n'est en cours (jamais au milieu d'un combat, d'un dialogue ou d'une invocation)
  initPwa(null, () => { const go = () => { if (Prologue.playing() || document.querySelector('dialog[open], .arrival') || document.body.matches('.fight, .talking')) return setTimeout(go, 1500); save(true); location.reload(); }; go(); });
  emit('ready');
  setTimeout(() => World.checkGpu(), 6000);
}

start().catch((err) => {
  console.error(err);
  const t = $('#boot-text');
  if (t) t.textContent = 'Le jeu n\'a pas pu démarrer. Recharge la page ; si tu l\'as ouverte depuis un fichier, passe par un serveur web.';
});
