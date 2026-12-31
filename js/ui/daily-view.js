// La boutique (écran), la connexion quotidienne et les événements (fenêtres ouvertes par les icônes du haut).
import { S } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { fmt } from '../core/formulas.js';
import { activeEvents } from '../data/events-config.js';
import { LOGIN, OFFERS } from '../data/daily-config.js';
import * as Daily from '../systems/daily.js';
import { action, esc, openDialog, refreshDialog, refreshNeeds, resIco, tokens } from './dom.js';
import { menuArt } from './menu-art.js';
import { backdrop } from './stage-art.js';
import { redraw, spoils } from './arena-view.js';

let root = null;
export function render(view) {
  root = view; Daily.rollShop();
  view.innerHTML = `<div class="tableau"><div class="vue lieu-v" style="background-image:url(art/hameau/boutique.webp)"></div><div class="feuillet"><div class="defile"><div class="shelf">${OFFERS.map((o) => { const left = Daily.leftOf(o), c = Daily.priceOf(o), [k, n] = c ? Object.entries(c)[0] : []; return `<button class="ware ${left > 0 ? '' : 'gone'}" data-act="buy" data-id="${o.id}" ${left > 0 ? '' : 'disabled'} ${c ? `data-need="${k}:${n}"` : ''}><span class="toks">${tokens(o.give)}</span><span class="pips">${Array.from({ length: o.max }, (_, i) => `<i class="${i < left ? 'on' : ''}"></i>`).join('')}</span><span class="tag-p">${left <= 0 ? 'Demain' : c ? resIco(k, n) : 'Offert'}</span></button>`; }).join('')}</div></div></div></div>`;
  refreshNeeds();
}
export const leave = () => { root = null; };
action('buy', ({ id }) => { const g = Daily.buy(id); if (g) sfx.ok(); else sfx.no(); if (root) render(root); });

const week = () => { const l = Daily.login(); return `<h1>Connexion</h1><div class="week">${LOGIN.map((r, i) => `<div class="day ${i < l.i || (i === l.i && !l.ready) ? 'past' : i === l.i ? 'now' : ''} ${i === 6 ? 'big' : ''}"><small>${i + 1}</small><span class="toks">${tokens(r)}</span></div>`).join('')}</div><button class="btn main full" data-act="loginTake" ${l.ready ? '' : 'disabled'}>${l.ready ? 'Prendre' : 'À demain'}</button>`; };
action('login', () => openDialog(week, backdrop('mur')));
action('loginTake', () => { const r = Daily.claimLogin(); if (!r) return; sfx.reveal(2); refreshDialog(); redraw(); spoils('Cadeau du jour', { ...r }); });

/** Où mène chaque événement. */
const WHERE = { chroma: ['go', 'spheres', 'Invoquer'], runes: ['go', 'caves', 'Donjons'], essence: ['go', 'caves', 'Donjons'], gold: ['go', 'arene', 'Récompenses'], xp: ['go', 'donjons', 'Combats'] };
const fete = () => `<h1>Événements</h1>${activeEvents().length ? '' : '<div class="empty">Aucun événement en ce moment.</div>'}${activeEvents().map((e) => `<div class="fete"><span class="obj-f">${menuArt('evenement')}</span><h2>${esc(e.label)}</h2><p>${esc(e.desc)}</p><b class="num">${e.daysLeft} jour${e.daysLeft > 1 ? 's' : ''}</b><button class="btn" data-act="${WHERE[e.id]?.[0] || 'go'}" data-to="${WHERE[e.id]?.[1] || 'donjons'}">${WHERE[e.id]?.[2] || 'Combats'}</button></div>`).join('')}`;
action('events', () => openDialog(fete, backdrop('forge')));
