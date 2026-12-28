// Boucle de jeu : logique à pas fixe (50 ms), rendu à chaque image.
import { emit } from './events.js';

export const STEP = 0.05;
/** Au-delà, le temps écoulé est une absence, pas du combat (onglet masqué, téléphone verrouillé). */
const MAX_CATCH_UP = 3;

/** Dernières erreurs rencontrées, sans doublon. */
export const faults = [];
export function fault(e, where = '') { const t = `${where}${where ? ' : ' : ''}${e?.message || e} ${String(e?.stack || '').split('\n').slice(0, 2).join(' ').replace(/https?:\/\/[^/]+/g, '')}`.slice(0, 260); if (faults.includes(t)) return; faults.push(t); if (faults.length > 5) faults.shift(); console.error(e); }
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

  // Une image ratée ne doit jamais figer la partie : on note l'erreur (Réglages, Affichage) et la suivante repart.
  (function frame() { requestAnimationFrame(frame); try { advance(); render(); } catch (e) { fault(e); } })();
  // En arrière-plan, rAF s'arrête : le combat est simplement en pause, le coffre continue de se remplir.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { advance(); emit('visible'); } });
}
