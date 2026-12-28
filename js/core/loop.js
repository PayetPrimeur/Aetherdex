// Boucle de jeu : logique à pas fixe (50 ms), rendu à chaque image.
import { emit } from './events.js';

export const STEP = 0.05;
/** Au-delà, le temps écoulé est une absence, pas du combat (onglet masqué, téléphone verrouillé). */
const MAX_CATCH_UP = 3;

export function startLoop({ tick, render, away }) {
  let last = Date.now();
  let acc = 0;

  function advance() {
    const now = Date.now();
    const elapsed = (now - last) / 1000;
    last = now;
    if (elapsed <= 0) return;                                  // horloge reculée : on ignore
    if (elapsed > MAX_CATCH_UP) { acc = 0; away(elapsed); return; }
    acc += elapsed;
    while (acc >= STEP) { tick(STEP); acc -= STEP; }
  }

  (function frame() { advance(); render(); requestAnimationFrame(frame); })();
  // En arrière-plan, rAF s'arrête : le combat est simplement en pause, le coffre continue de se remplir.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { advance(); emit('visible'); } });
}
