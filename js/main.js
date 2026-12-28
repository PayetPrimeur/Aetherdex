// Assemblage : charge le catalogue et la sauvegarde, branche les vues, démarre la boucle.
import { S, load, save, backup } from './core/state.js';
import { on, emit } from './core/events.js';
import { startLoop } from './core/loop.js';
import { fmt, duration, energyMax } from './core/formulas.js';
import { loadCatalog } from './data/catalog-provider.js';
import * as P from './systems/progression.js';
import * as K from './systems/combat.js';
import { initQuests, rollQuests, readyCount } from './systems/quests.js';
import { chest } from './systems/idle.js';
import { initPwa, restore } from './platform/platform.js';
import { initCloud } from './firebase/cloud-save.js';
import { $, action, bindActions, closeDialog, dialogOpen, icon, openDialog, refreshDialog, refreshNeeds } from './ui/dom.js';
import { initToasts, toast } from './ui/toasts.js';
import * as Arena from './ui/arena-view.js';
import * as Battle from './ui/battle-view.js';
import * as Gacha from './ui/gacha-view.js';
import * as Collection from './ui/collection-view.js';
import * as Runes from './ui/runes-view.js';
import * as Gear from './ui/gear-view.js';
import * as Dungeons from './ui/dungeons-view.js';
import * as Quests from './ui/quests-view.js';
import './ui/settings-view.js';

// Chaque vue expose render(conteneur) et leave(). « on » = sujets d'état qui la redessinent.
const VIEWS = {
  arene:      { label: 'Camp',       mod: Arena,      on: ['stage', 'team', 'mons', 'upgrades'] },
  spheres:    { label: 'Sphères',    mod: Gacha,      on: [] },
  collection: { label: 'Équipe',     mod: Collection, on: ['mons', 'team'] },
  runes:      { label: 'Arsenal',    mod: Runes,      on: ['runes'] },
  objets:     { label: 'Objets',     mod: Gear,       on: ['gear'], parent: 'runes' },
  donjons:    { label: 'Donjons',    mod: Dungeons,   on: ['dungeons', 'team', 'upgrades'] },
  quetes:     { label: 'Quêtes',     mod: Quests,     on: ['quests'] },
};
let current = null;
const dirtyViews = new Set();

function show(name) {
  if (!VIEWS[name]) name = 'arene';
  if (current === name) return;
  if (current) VIEWS[current].mod.leave();
  current = name;
  const v = $('#view');
  v.dataset.view = name;
  VIEWS[name].mod.render(v);
  scrollTo(0, 0);
  for (const b of $('#nav').children) { if (b.dataset.to === (VIEWS[name].parent || name)) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
  refreshNeeds();
}
const route = () => show(location.hash.slice(1));

function drawNav() {
  $('#nav').innerHTML = Object.entries(VIEWS).filter(([, v]) => !v.parent).map(([k, v]) => `<button data-act="go" data-to="${k}">${icon[k]}<span>${v.label}</span><span class="dot" hidden></span></button>`).join('');
}
function drawTop() {
  const r = S.res;
  const html = [['gold', fmt(r.gold)], ['crystals', fmt(r.crystals)], ['energy', `${Math.floor(r.energy)}/${energyMax(S.player.lvl)}`], ['frags', fmt(r.frags)]]
    .map(([k, v]) => `<span title="${{ gold: 'Or', crystals: 'Cristaux', energy: 'Énergie', frags: 'Fragments' }[k]}">${icon[k]}${v}</span>`).join('');
  if ($('#res').innerHTML !== html) $('#res').innerHTML = html;
}
function drawSide() {
  const side = $('#side');
  if (!side.offsetParent) return;                                // masqué sur mobile
  const t = P.teamStats();
  side.innerHTML = `<div class="stack"><div><span class="figure">${fmt(t.power)}</span> <small>puissance</small></div>${Collection.teamBlock()}
    <button class="btn" data-act="autoTeam">Meilleure équipe</button><h3>Synergies</h3>${Collection.synBlock()}<h3>Presets</h3>${Collection.presetBlock()}</div>`;
}
function drawDot() {
  const n = readyCount(), d = $('#nav [data-to="quetes"] .dot');
  d.hidden = !n; d.textContent = n;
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
  for (const k of ['runes', 'eveil', 'forge']) while (S.dungeons[k] > 1 && K.encounter(k, S.dungeons[k], k === 'eveil' ? 'feu' : k === 'forge' ? 'sang' : null).power > mine * 1.05) S.dungeons[k]--;
  delete S.migrated;
  save(true);
}

async function start() {
  await loadCatalog((ratio, text) => { $('#boot-bar').style.transform = `scaleX(${ratio})`; $('#boot-text').textContent = text; });
  const existing = load(await restore());
  if (S.migrated) settle();

  on('mons team runes gear upgrades', P.invalidateTeam);              // à brancher avant toute vue
  initQuests();
  K.rollSeasons();
  initToasts();
  bindActions();
  drawNav();
  Gacha.init();
  Battle.init();
  action('go', ({ to }) => { if (dialogOpen()) closeDialog(); if (location.hash.slice(1) === to) show(to); else location.hash = to; });
  action('close', closeDialog);
  const dlg = $('#dialog');
  dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDialog(); });
  dlg.addEventListener('close', () => { if (!dlg.open) dlg.innerHTML = ''; });

  // Redessin groupé : une vue n'est reconstruite qu'une fois par rafale de changements.
  on('mons team runes gear quests dungeons upgrades stage idle', (_, topic) => dirtyViews.add(topic));

  P.regenEnergy();
  addEventListener('hashchange', route);
  route();
  drawTop(); drawSide(); drawDot();
  $('#boot').remove();
  if (existing) greet();
  else openDialog(() => `<h1>Bienvenue dans AetherDex</h1><p>493 Aethermons vivent dans quatre régions. Forme une équipe de six, gagne des combats, et laisse-la récolter pour toi quand tu fermes le jeu. Tu as 900 cristaux pour commencer.</p><button class="btn main full" data-act="go" data-to="spheres">Faire ma première invocation</button>`);

  startLoop({
    tick: K.tick,
    render: () => Battle.frame(performance.now()),
    away: () => { P.regenEnergy(); greet(); },
  });

  // Rythmes lents
  setInterval(() => {
    if (document.hidden) return;
    drawTop(); refreshNeeds();
    if (!dirtyViews.size) return;
    const topics = [...dirtyViews]; dirtyViews.clear();
    if (topics.some((t) => ['mons', 'team', 'runes', 'gear', 'upgrades'].includes(t))) { drawSide(); if (!document.activeElement?.matches?.('dialog select, dialog textarea')) refreshDialog(); }
    if (topics.includes('quests') || topics.includes('mons')) drawDot();
    const editing = document.activeElement?.matches?.('#view select');
    if (!editing && VIEWS[current].on.some((t) => topics.includes(t))) VIEWS[current].mod.render($('#view'));
    refreshNeeds();
  }, 250);
  setInterval(() => { P.regenEnergy(); rollQuests(); K.rollSeasons(); }, 5000);

  // Sauvegarde locale : toutes les 5 s si quelque chose a changé, et dès qu'on quitte la page.
  let warned = false;
  setInterval(() => { if (!save() && !warned) { warned = true; toast('Ce navigateur bloque la sauvegarde. Exporte ta partie dans les réglages.'); } }, 5000);
  setInterval(backup, 180000);
  addEventListener('pagehide', () => save(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); });
  on('key', () => save());

  initCloud();
  initPwa();
  emit('ready');
}

start().catch((err) => {
  console.error(err);
  const t = $('#boot-text');
  if (t) t.textContent = 'Le jeu n\'a pas pu démarrer. Recharge la page ; si tu l\'as ouverte depuis un fichier, passe par un serveur web.';
});
