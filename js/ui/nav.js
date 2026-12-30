// Le chemin du joueur : quels écrans sont ouverts, et où mène « Retour ». La flèche, Échap et le retour du téléphone passent tous par back().
// Un écran (view) couvre le monde ; une fenêtre (dialog) se pose par-dessus. En ouvrir un autre garde le précédent dessous, avec ses fenêtres.
import { closeDialog, closeDialogs, dialogOpen, restoreDialogs, takeDialogs } from './dom.js';

let show = () => {}, current = null;
const trail = [];                                         // { name, dialogs, then } : ce que l'on retrouve en revenant
export const initNav = (fn) => { show = fn; };
export const here = () => current;
export const depth = () => trail.length;

/** Ouvre un écran. Déjà ouvert plus bas, on y redescend au lieu d'en empiler un second. then : à faire au retour (rouvrir un défi, par exemple). */
export function go(to, then = null) {
  const at = trail.findIndex((t) => t.name === to), dialogs = takeDialogs();
  if (at >= 0) trail.length = at;
  else if (to !== current && (current || dialogs.length || then)) trail.push({ name: current, dialogs, then });
  current = to; show(to); arm();
}
export function back() {
  if (dialogOpen()) return closeDialog();
  if (!current) return;
  const t = trail.pop(); current = t?.name || null; show(current, true);
  if (t?.dialogs.length) restoreDialogs(t.dialogs);
  t?.then?.();
}
/** Retour direct au monde. */
export function leaveAll() { trail.length = 0; current = null; closeDialogs(); show(null, true); }

/* Le retour du téléphone : une étape d'avance dans l'historique, remise tant qu'un écran est ouvert. */
const armed = () => history.state?.jeu === 1;
export function arm() { if (!armed()) history.pushState({ jeu: 1 }, ''); }
const PRESS = [['#summon[open]', '[data-act="summonClose"], [data-act="reveal"]'], ['#battle[open]', '.prep [data-act="leave"], .bt-end [data-act="leave"]']];
addEventListener('popstate', () => {
  if (armed()) return;
  const top = PRESS.find(([q]) => document.querySelector(q));
  if (top) { arm(); return document.querySelector(top[0]).querySelector(top[1])?.click(); }
  if (!dialogOpen() && !current) return;                  // dans le monde : le prochain retour quitte le jeu
  back(); if (current || dialogOpen()) arm();
});
