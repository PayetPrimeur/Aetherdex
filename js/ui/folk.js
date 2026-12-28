// À quoi ressemblent les gens en 3D : le héros, les personnages de l'histoire, les Égarés. Les listes de choix sont dans js/ui3d/people.js (LOOKS).
/** Le héros tel qu'on le voit dans les images de l'introduction. La personnalisation partira de lui. */
const base = { corps: 0, taille: 2, carrure: 0, coiffe: 5, barbe: 0, cheveux: 10, peau: 0, yeux: 5, habit: 3, tenue: 8, cape: 1 };
export const HERO = (() => { try { return { ...base, ...JSON.parse(localStorage.getItem('aetherdex-heros-4') || '{}') }; } catch { return base; } })();
export const FOLK = {
  ysee: { corps: 1, taille: 2, carrure: 0, coiffe: 1, barbe: 0, cheveux: 7, peau: 1, yeux: 2, habit: 0, tenue: 6, cape: 0 },
  tobin: { corps: 0, taille: 4, carrure: 2, coiffe: 3, barbe: 1, cheveux: 1, peau: 2, yeux: 0, habit: 2, tenue: 2, cape: 1 },
  nerine: { corps: 1, taille: 1, carrure: 0, coiffe: 2, barbe: 0, cheveux: 4, peau: 4, yeux: 2, habit: 2, tenue: 7, cape: 0 },
  aldo: { corps: 0, taille: 0, carrure: 3, coiffe: 4, barbe: 1, cheveux: 5, peau: 1, yeux: 1, habit: 2, tenue: 1, cape: 1 },
  corvane: { corps: 1, taille: 3, carrure: 1, coiffe: 2, barbe: 0, cheveux: 6, peau: 5, yeux: 3, habit: 0, tenue: 3, cape: 0 },
  jorn: { corps: 0, taille: 1, carrure: 0, coiffe: 0, barbe: 1, cheveux: 6, peau: 0, yeux: 5, habit: 2, tenue: 4, cape: 0 },
  eteint: { corps: 0, taille: 3, carrure: 0, coiffe: 4, barbe: 0, cheveux: 5, peau: 6, yeux: 5, habit: 1, tenue: 5, cape: 0 },
};
/** Un Égaré garde toujours la même allure : capuche, teint éteint, carrure tirée de son numéro. */
const seen = new Map();
export function foeLook(sp, boss) { const id = `${sp.id}${boss}`; if (!seen.has(id)) { const n = Number(sp.id) || 1; seen.set(id, { corps: n % 2, taille: boss ? 4 : [1, 2, 3, 0][n % 4], carrure: boss ? 2 : [0, 1, 2, 3, 1][n % 5], coiffe: 4, barbe: 0, cheveux: 5, peau: 6, yeux: 3, habit: 1, tenue: [5, 3, 0, 2][n % 4], cape: n % 3 ? 0 : 1 }); } return seen.get(id); }
/** Personnages d'invocation qui ont leur modèle 3D, d'après leur planche. */
export const MODELS = { 553: { corps: 1, taille: 3, carrure: 2, coiffe: 1, barbe: 0, cheveux: 11, peau: 7, yeux: 6, habit: 4, tenue: 0, cape: 1, costume: 'liorelle', arme: 1 } };
