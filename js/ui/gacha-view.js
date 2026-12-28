// Invocations : bannières, taux réels, pity, révélation et passage instantané.
import { S, markDirty } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { pct } from '../core/formulas.js';
import { RARITY, RARITIES } from '../data/types.js';
import { BANNERS, PULL_COST, focusTypes, featured } from '../data/banners.js';
import { all, pool } from '../data/catalog-provider.js';
import { pull, currentRates, shinyRate, pityInfo } from '../systems/gacha.js';
import { $, action, esc, icon, img, typeTag, bar, refreshNeeds } from './dom.js';
import { sceneUrl } from './sprites.js';
import { duration } from '../core/formulas.js';
import { secondsToMidnight, dayIndex } from '../data/events-config.js';

let root = null, banner = 'standard';

function cast() {
  if (banner === 'event') { const f = featured(all()); return [f.legendaire, f.mythique].filter(Boolean); }
  const types = banner === 'focus' ? focusTypes() : null, day = dayIndex();
  const leg = pool('legendaire', types), ep = pool('epique', types);
  return [ep[day % ep.length], leg[day % leg.length], ep[(day + 5) % ep.length]];
}

export function render(view) {
  root = view;
  const b = BANNERS[banner], rates = currentRates(banner), p = pityInfo(banner);
  const chars = cast();
  const title = banner === 'event' ? chars.map((c) => esc(c.name)).join(' et ') : banner === 'focus' ? 'Focus éléments' : 'Invocation standard';
  const renew = banner === 'focus' ? `<p class="small">Nouveaux types dans ${duration(secondsToMidnight())}</p>` : '';
  view.innerHTML = `<div class="stack">
    <h1>Invocation</h1>
    <div class="banners">${Object.entries(BANNERS).map(([k, x]) => `<button data-act="banner" data-k="${k}" aria-pressed="${k === banner}">${x.label}</button>`).join('')}</div>
    <div class="poster" style='background-image:${sceneUrl({ standard: 2, focus: 4, event: 1 }[banner])}'>
      <div class="cast">${chars.map((c) => img(c, false, c.name)).join('')}</div>
      <div class="cap"><h2>${title}</h2><p class="small">${b.desc}</p>${banner === 'focus' ? `<p>${focusTypes().map(typeTag).join(' ')}</p>` : ''}${renew}</div>
    </div>
    <div class="pulls">
      ${[1, 10].map((n) => `<button class="btn ${n === 10 ? 'main' : ''}" data-act="pull" data-n="${n}" data-need="crystals:${PULL_COST[n]}">Invoquer ×${n}<span>${icon.crystals}${PULL_COST[n]}</span></button>`).join('')}
    </div>
    <p class="small">Un ×10 contient toujours au moins une créature épique.</p>
    <label class="check"><input type="checkbox" data-change="skipGacha" ${S.settings.skipGacha ? 'checked' : ''}> Passer l'animation à chaque fois</label>
    <section class="panel stack">
      <h2>Garanties</h2>
      ${['legendaire', 'mythique'].map((r) => `<div class="pity" data-rar="${r}">
        <div class="row between"><span><b class="rar">${RARITY[r].label}</b> garanti dans ${Math.max(1, p[r].hard - p[r].now)} tirages au plus</span><b>${p[r].now}/${p[r].hard}</b></div>
        <div class="bar"><i style="transform:scaleX(${p[r].now / p[r].hard})"></i><u style="left:${p[r].soft / p[r].hard * 100}%"></u></div>
        <small>${p[r].now >= p[r].soft ? 'La chance augmente à chaque tirage.' : `Chance croissante à partir de ${p[r].soft} (repère blanc).`}${banner === 'event' && p.owed[r] ? ' La vedette est garantie au prochain.' : ''}</small></div>`).join('')}
    </section>
    <section class="panel stack">
      <h2>Taux du prochain tirage</h2>
      <ul class="rates">${[...RARITIES].reverse().map((r) => `<li data-rar="${r}"><span class="rar">${RARITY[r].label}</span>${bar(rates[r])}<span>${pct(rates[r], 1)}</span></li>`).join('')}</ul>
      <p class="small">Variante chromatique : ${pct(shinyRate(banner), 1)} par tirage, quelle que soit la rareté. Elle double toutes les stats.</p>
      <p class="small">Doublon : +1 écho pour l'Éveil, meilleurs IV conservés. Une fois l'Éveil maximal couvert, il devient des fragments.</p>
    </section></div>`;
  refreshNeeds();
}
export const leave = () => { root = null; };

/* ---------- Révélation ---------- */
let timer = 0, results = null;
function showResults(n, instant) {
  clearTimeout(timer);
  const best = Math.max(...results.map((r) => RARITY[r.rarity].rank));
  sfx.reveal(best);
  const d = $('#summon');
  d.innerHTML = `<div class="summon"><div class="summon-stage"><div class="pulls-grid ${n === 1 ? 'one' : ''} ${instant ? 'instant' : ''}">${results.map((r, i) => `
    <div class="card ${r.shiny ? 'shiny' : ''}" data-rar="${r.rarity}" style="--i:${i}">${img(r.sp, r.shiny)}<b>${esc(r.sp.name)}</b><span class="rar small">${RARITY[r.rarity].label}</span>
      ${r.isNew ? '<span class="tag">Nouveau</span>' : ''}${r.shiny ? '<span class="shiny-mark small">✦ Chromatique</span>' : ''}${r.isNew ? '' : `<span class="lv">${r.echo ? '+1 écho' : `+${r.frags} fragments`}</span>`}</div>`).join('')}</div></div>
    <div class="row" style="width:min(100%,560px);margin:auto"><button class="btn line grow" data-act="summonClose">Fermer</button><button class="btn main grow" data-act="pull" data-n="${n}" data-need="crystals:${PULL_COST[n]}">Encore ×${n} ${icon.crystals}${PULL_COST[n]}</button></div></div>`;
  refreshNeeds();
}
function doPull(n) {
  results = pull(banner, n);
  if (!results) { sfx.no(); return; }
  const d = $('#summon');
  if (!d.open) d.showModal();
  if (S.settings.skipGacha || matchMedia('(prefers-reduced-motion: reduce)').matches) return showResults(n, true);
  const top = RARITY[RARITIES[Math.max(...results.map((r) => RARITY[r.rarity].rank))]].color;
  // La couleur du noyau annonce la meilleure rareté du tirage.
  d.innerHTML = `<div class="summon" data-act="reveal" data-n="${n}"><div class="summon-stage"><svg class="orbit" viewBox="0 0 220 220" aria-hidden="true">
      <g class="ring"><path d="M110 18A92 92 0 0 1 202 110" fill="none" stroke="${top}" stroke-width="6" stroke-linecap="round"/><circle cx="110" cy="18" r="8" fill="#f3e7c6"/><path d="M110 202A92 92 0 0 1 18 110" fill="none" stroke="${top}" stroke-opacity=".5" stroke-width="6" stroke-linecap="round"/></g>
      <g class="ring b"><ellipse cx="110" cy="110" rx="70" ry="26" fill="none" stroke="#f3e7c6" stroke-opacity=".7" stroke-width="4"/><circle cx="180" cy="110" r="6" fill="${top}"/></g>
      <g class="core"><path d="M110 66 148 88V132L110 154 72 132V88Z" fill="${top}"/><path d="M110 66 148 88 110 110 72 88Z" fill="#fff" fill-opacity=".55"/><path d="M110 110 148 88V132L110 154Z" fill="#000" fill-opacity=".18"/></g></svg></div>
    <button class="btn full" data-act="reveal" data-n="${n}">Passer</button></div>`;
  sfx.charge();
  timer = setTimeout(() => showResults(n, false), 1080);
}
action('banner', ({ k }) => { banner = k; render(root); });
action('pull', ({ n }) => doPull(Number(n)));
action('reveal', ({ n }) => showResults(Number(n), true));
action('summonClose', () => $('#summon').close());
action('skipGacha', ({ value }) => { S.settings.skipGacha = value; markDirty(); });
export function init() {
  const d = $('#summon');
  d.addEventListener('close', () => { clearTimeout(timer); d.innerHTML = ''; if (root) render(root); });
}
