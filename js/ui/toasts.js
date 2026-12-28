// Notifications non bloquantes. Au plus 3 à l'écran ; un doublon ne s'empile pas.
import { on } from '../core/events.js';
import { $ } from './dom.js';

export function toast(text, rarity = '') {
  const box = $('#toasts');
  if ([...box.children].some((t) => t.textContent === text)) return;
  while (box.children.length >= 3) box.firstChild.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  if (rarity) el.dataset.rar = rarity;
  el.textContent = text;
  box.append(el);
  // Rouvrir le popover le replace au-dessus d'une éventuelle fenêtre modale.
  if (box.showPopover) { if (box.matches(':popover-open')) box.hidePopover(); box.showPopover(); }
  setTimeout(() => el.classList.add('bye'), 2600);
  setTimeout(() => el.remove(), 2950);
}
export const initToasts = () => on('toast', ({ text, rarity }) => toast(text, rarity));
