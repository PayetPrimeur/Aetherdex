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
import { motes, unveil, resLabel, $, action, bindActions, closeDialog, dialogOpen, icon, openDialog, refreshDialog, refreshNeeds } from './ui/dom.js';
import { backdrop } from './ui/stage-art.js';
import { initToasts, toast } from './ui/toasts.js';
import * as World from './ui/world-view.js';
import { PLACES } from './data/world-config.js';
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
import * as Dungeons from './ui/dungeons-view.js';
import * as Intro from './ui/intro-view.js';
import { announce } from './ui/hero-view.js';
import * as Shop from './ui/daily-view.js';
import * as Quests from './ui/quests-view.js';
import './ui/expedition-view.js';
import './ui/settings-view.js';

// Chaque vue expose render(conteneur) et leave(). « on » = sujets d'état qui la redessinent.
const VIEWS = {
  arene:      { label: 'Camp',       mod: Arena,      on: ['stage', 'team', 'mons', 'upgrades'] },
  spheres:    { label: 'Sphères',    mod: Gacha,      on: [] },
  collection: { label: 'Équipe',     mod: Collection, on: ['mons', 'team'] },
  runes:      { label: 'Forge',      mod: Runes,      on: ['runes'] },
  equipement: { label: 'Équipement', mod: Gear,       on: ['gear'] },
  donjons:    { label: 'Donjons',    mod: Dungeons,   on: ['dungeons', 'team', 'upgrades'] },
  boutique:   { label: 'Boutique',   mod: Shop,       on: ['stage'] },
  quetes:     { label: 'Quêtes',     mod: Quests,     on: ['quests', 'story'] },
};
const SCENE = { arene: 'lanterne', spheres: 'cercle', collection: 'tente', runes: 'rune', equipement: 'forge', donjons: 'arche', quetes: 'mur', boutique: 'tente' };
const FIX = new Set(['spheres', 'collection', 'runes', 'equipement', 'donjons', 'quetes', 'arene', 'boutique']);          // écrans qui tiennent sans défiler
const PURSE = { arene: ['gold', 'exp'], spheres: ['cles', 'armes', 'aube', 'crystals'], collection: ['gold', 'exp', 'frags'], runes: ['dust'], equipement: ['gold', 'eclats'], donjons: ['crystals'], quetes: ['crystals', 'cles'], boutique: ['gold', 'crystals'] };
let current = null;
const dirtyViews = new Set();

/** Ouvre l'écran d'un lieu par-dessus le monde, ou revient au monde si le nom est vide. */
function show(name) {
  if (!VIEWS[name]) name = null;
  if (current === name && name) return;
  if (current) VIEWS[current].mod.leave();
  current = name;
  document.body.classList.toggle('panel', !!name);
  const v = $('#view');
  if (!name) { v.innerHTML = ''; return; }
  $('#panel').style.backgroundImage = `url("${backdrop(SCENE[name])}")`;
  v.classList.toggle('fix', FIX.has(name));
  $('#panel-name').textContent = PLACES.find((p) => p.view === name)?.name || VIEWS[name].label;
  v.dataset.view = name;
  VIEWS[name].mod.render(v);
  v.scrollTop = 0;
  drawTop(); refreshNeeds();
  unveil($('#panel'), v);
}
const route = () => show(location.hash.slice(1));
const leavePanel = () => { history.replaceState(null, '', location.pathname + location.search); show(null); };

function drawTop() {
  const r = S.res;
  const html = [['gold', fmt(r.gold)], ['crystals', fmt(r.crystals)], ['cles', fmt(r.cles)], ['frags', fmt(r.frags)]]
    .map(([k, v]) => `<span title="${{ gold: 'Or', crystals: 'Cristaux', cles: 'Clés pâles', frags: 'Fragments' }[k]}">${icon[k]}${v}</span>`).join('');
  if ($('#res').innerHTML !== html) $('#res').innerHTML = html;
  const mine = current ? PURSE[current].map((k) => `<span role="img" aria-label="${resLabel(k, 2)} : ${fmt(r[k])}">${icon[k]}${fmt(r[k])}</span>`).join('') : '';
  if ($('#panel-res').innerHTML !== mine) $('#panel-res').innerHTML = mine;
}
/** Au retour : propose le coffre s'il a eu le temps de se remplir. */
function greet() {
  const c = chest();
  if (c.sec < 1800 || document.querySelector('dialog[open]')) return;
  openDialog(() => `<h1>Bon retour</h1><p>Ton équipe a veillé ${duration(c.sec)}${c.full ? ', le coffre est plein' : ''}. Environ ${fmt(c.gold)} or t'attendent.</p><button class="btn main full" data-act="chest">Ouvrir le coffre</button>`);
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
  if (!Prologue.playing()) Coach.watch(dt, { view: current, near: World.nearId(), dialog: !!document.querySelector('dialog[open]'), busy: document.hidden || !!document.querySelector('.curtain, #intro[open], #summon[open], body.talking') });
}
/** Premiers pas : le guide (coach.js) explique la suite, chose par chose. */
function arrive() {
  World.banner('Le Campement', '');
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
  action('go', ({ to }) => { if (dialogOpen()) closeDialog(); if (location.hash.slice(1) === to) show(to); else location.hash = to; });
  action('close', closeDialog);
  action('leavePanel', leavePanel);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && current && !document.querySelector('dialog[open]')) leavePanel(); });
  const dlg = $('#dialog');
  dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDialog(); });
  dlg.addEventListener('close', () => { if (!dlg.open) dlg.innerHTML = ''; });

  // Redessin groupé : une vue n'est reconstruite qu'une fois par rafale de changements.
  on('mons team runes gear quests dungeons upgrades stage idle hero story zone exped', (_, topic) => dirtyViews.add(topic));

  World.init();
  $('#panel').insertAdjacentHTML('afterbegin', motes());
  on('battleStart', () => { if (current) leavePanel(); });
  addEventListener('hashchange', route);
  route();
  drawTop();
  // L'écran de chargement attend le monde en 3D (au plus 25 s), puis s'efface en fondu
  let bootK = 0.25; const bootT = setInterval(() => { bootK += (0.94 - bootK) * 0.06; $('#boot-bar').style.transform = `scaleX(${bootK})`; }, 120);
  await Promise.race([World.ready(), new Promise((r) => setTimeout(r, 25000))]); clearInterval(bootT); $('#boot-bar').style.transform = 'scaleX(1)';
  { const b = $('#boot'); b.classList.add('off'); setTimeout(() => b.remove(), 900); }
  if (S.hero.cls) greet();
  else Prologue.play(() => Intro.openIntro({ onDone: () => (existing ? World.banner(S.hero.name, 'La Lanterne te reconnaît') : arrive()) }));
  action('prologueAgain', () => { closeDialog(); Prologue.play(); });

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
