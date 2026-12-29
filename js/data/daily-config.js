// Ce qui revient chaque jour : la connexion et l'étal de la boutique. Tout se paie en ressources du jeu. La clé d'aube ne se vend jamais.
import { idleRates } from '../core/formulas.js';

/** Sept cadeaux, un par jour de jeu. Un jour manqué ne fait rien perdre : on reprend où on en était, et le cycle recommence. */
export const LOGIN = [{ cles: 1 }, { dust: 60 }, { armes: 1 }, { frags: 10 }, { cles: 2 }, { eclats: 60 }, { crystals: 150, cles: 2 }];

/** L'étal : give = contenu, cost = prix, max = achats par jour. gold : heures d'or du palier atteint, le prix suit donc la partie. */
export const OFFERS = [
  { id: 'cadeau', give: { dust: 20, eclats: 10 }, cost: null, max: 1 },
  { id: 'cle', give: { cles: 1 }, cost: { crystals: 70 }, max: 2 },
  { id: 'forge', give: { armes: 1 }, cost: { crystals: 70 }, max: 2 },
  { id: 'poussiere', give: { dust: 50 }, gold: 0.75, max: 3 },
  { id: 'eclats', give: { eclats: 50 }, gold: 0.75, max: 3 },
  { id: 'fragments', give: { frags: 8 }, gold: 1.5, max: 2 },
];
export const costOf = (o, stage) => o.gold ? { gold: Math.max(50, Math.round(idleRates(stage).gold * o.gold / 10) * 10) } : o.cost;
