// Carte d'un personnage en plein écran : décor, personnage et lumière sur des plans séparés.
import { S } from '../core/state.js';
import { TYPES } from '../data/types.js';
import { byId } from '../data/characters.js';
import { action, elIco, esc, img, openDialog, rankTxt } from './dom.js';
import { fondOf } from './sprites.js';
import { hasModel } from './model-view.js';

let id = 0;
const sparks = Array.from({ length: 14 }, (_, i) => `<i class="spark" style="--x:${(i * 37 + 9) % 100}%;--s:${3 + (i * 5) % 6}px;--t:${8 + (i * 3) % 8}s;--w:-${(i * 2.9) % 12}s"></i>`).join('');
const folio = () => { const sp = byId(id), m = S.mons[id], f = fondOf(sp);
  return `<div class="scene folio" data-rar="${sp.rarity}" style="--el:${TYPES[sp.types[0]].color}"><div class="back">${f ? `<img src="${esc(f)}" alt="">` : ''}</div><div class="glow"></div><div class="who">${img(sp, m?.shiny, sp.name)}</div>${sparks}<div class="foot"><h1>${esc(sp.name)}</h1><em>${esc(sp.title)}</em><p>${elIco(sp.types[0])}${m ? rankTxt(m.rank) : ''}</p></div><div class="edge"></div>${hasModel(id) ? `<button class="btn see3d" data-act="model3d" data-id="${id}">Voir en 3D</button>` : ''}</div>`; };
action('folio', (d) => { id = Number(d.id); openDialog(folio); });
// Le doigt ou la souris penche la carte.
addEventListener('pointermove', (e) => { const c = document.querySelector('#dialog .folio'); if (!c) return; c.style.setProperty('--px', (e.clientX / innerWidth * 2 - 1).toFixed(3)); c.style.setProperty('--py', (e.clientY / innerHeight * 2 - 1).toFixed(3)); }, { passive: true });
