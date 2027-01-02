// À quoi ressemblent les gens en 3D : le héros, les personnages de l'histoire, les Égarés. Les listes de choix sont dans js/ui3d/people.js (LOOKS).
/** Le héros tel qu'on le voit dans les images de l'introduction. La personnalisation partira de lui. */
const base = { corps: 0, taille: 2, carrure: 0, coiffe: 5, barbe: 0, cheveux: 1, peau: 0, yeux: 5, habit: 3, tenue: 15, cape: 1, costume: 'heros' };
export const HERO = (() => { try { return { ...base, ...JSON.parse(localStorage.getItem('aetherdex-heros-5') || '{}') }; } catch { return base; } })();
export const FOLK = {
  ysee: { corps: 1, taille: 2, carrure: 0, coiffe: 1, barbe: 0, cheveux: 7, peau: 1, yeux: 2, habit: 0, tenue: 6, cape: 0 },
  hugon: { corps: 0, taille: 1, carrure: 2, coiffe: 4, barbe: 1, cheveux: 6, peau: 1, yeux: 1, habit: 2, tenue: 5, cape: 1 },
  tobin: { corps: 0, taille: 4, carrure: 2, coiffe: 3, barbe: 1, cheveux: 1, peau: 2, yeux: 0, habit: 2, tenue: 2, cape: 1 },
  nerine: { corps: 1, taille: 1, carrure: 0, coiffe: 2, barbe: 0, cheveux: 4, peau: 4, yeux: 2, habit: 2, tenue: 7, cape: 0 },
  aldo: { corps: 0, taille: 0, carrure: 3, coiffe: 4, barbe: 1, cheveux: 5, peau: 1, yeux: 1, habit: 2, tenue: 1, cape: 1 },
  corvane: { corps: 1, taille: 3, carrure: 1, coiffe: 2, barbe: 0, cheveux: 6, peau: 5, yeux: 3, habit: 0, tenue: 3, cape: 0 },
  jorn: { corps: 0, taille: 1, carrure: 0, coiffe: 0, barbe: 1, cheveux: 6, peau: 0, yeux: 5, habit: 2, tenue: 4, cape: 0 },
  eteint: { corps: 0, taille: 3, carrure: 0, coiffe: 4, barbe: 0, cheveux: 5, peau: 6, yeux: 5, habit: 1, tenue: 5, cape: 0 },
};
/** Un Égaré garde toujours la même allure : capuche, teint éteint, carrure tirée de son numéro. */
const seen = new Map();
export function foeLook(sp, boss) { const id = `${sp.id}${boss}`; if (!seen.has(id)) { const n = Number(sp.id) || 1; seen.set(id, { costume: boss ? 'titan' : 'egare', el: sp.types[0], seed: n % 50 + 1, rank: ['commun', 'rare', 'epique', 'legendaire', 'mythique'].indexOf(sp.rarity), sun: !!sp.sun, corps: n % 2, taille: boss ? 4 : [1, 2, 3, 0][n % 4], carrure: boss ? 2 : [0, 1, 2, 3, 1][n % 5], coiffe: 4, barbe: 0, cheveux: 5, peau: 6, yeux: 3, habit: 0, tenue: [5, 3, 0, 2][n % 4], cape: 1 }); } return seen.get(id); }
/** Personnages d'invocation qui ont leur modèle 3D, d'après leur planche. */
export const MODELS = { 553: { corps: 1, taille: 3, carrure: 2, coiffe: 1, barbe: 0, cheveux: 11, peau: 7, yeux: 6, habit: 4, tenue: 0, cape: 1, costume: 'liorelle', arme: 1 },
  501: { corps: 1, taille: 4, carrure: 1, coiffe: 1, barbe: 0, cheveux: 6, peau: 3, yeux: 3, habit: 0, tenue: 2, cape: 1, costume: 'orsalde' },
  524: { corps: 0, taille: 4, carrure: 2, coiffe: 1, barbe: 1, cheveux: 7, peau: 1, yeux: 3, habit: 0, tenue: 0, cape: 1, costume: 'vaelric' },
  518: { corps: 0, taille: 3, carrure: 0, coiffe: 1, barbe: 0, cheveux: 6, peau: 0, yeux: 2, habit: 0, tenue: 7, cape: 1, costume: 'eolan' },
  539: { corps: 1, taille: 3, carrure: 0, coiffe: 1, barbe: 0, cheveux: 13, peau: 0, yeux: 1, habit: 4, tenue: 1, cape: 1, costume: 'ondeline' },
  546: { corps: 0, taille: 3, carrure: 0, coiffe: 1, barbe: 0, cheveux: 6, peau: 0, yeux: 4, habit: 0, tenue: 5, cape: 1, costume: 'sepharin' } };
/* ---------- Combattants : une allure tirée de la fiche, en attendant leur modèle ---------- */
const HAIR = { tresses: 1, long: 1, vagues: 1, queue: 1, boucles: 1, carre: 0, chignon: 2, couettes: 2, court: 5, meches: 5, pics: 5, crane: 4 }, TINT = { argent: 6, gris: 5, brun: 1, noir: 0, blanc: 6, roux: 7, vert: 12, blond: 4, bleu: 13, violet: 8 }, SKIN = [0, 1, 2, 3, 5, 4, 6], CLOTH = { terre: 9, air: 10, feu: 11, eau: 12, ombre: 13, lumiere: 14 };
const BUILD = { portecime: [4, 2, 0, 0], ossuaire: [3, 2, 0, 1], ferrelune: [2, 0, 0, 1], rougeserment: [3, 1, 0, 0], tissebraise: [2, 0, 2, 1], scribevoile: [3, 0, 3, 1], passebrume: [1, 0, 1, 1], corvarcher: [2, 0, 0, 1], chanteracine: [2, 1, 2, 0], lanternier: [1, 3, 3, 1] };
const ARMS = { portecime: [['1H_Sword', 'r'], ['Badge_Shield', 'l']], ossuaire: [['2H_Axe', 'r']], ferrelune: [['2H_Axe', 'r']], rougeserment: [['2H_Sword', 'r']], tissebraise: [['2H_Staff', 'r']], scribevoile: [['1H_Wand', 'r']], passebrume: [['Knife', 'r'], ['Knife', 'l']], corvarcher: ['arc'], chanteracine: [['2H_Staff', 'r']], lanternier: [['1H_Wand', 'r']] };
const known = new Map();
export function fighter(u) {
  const sp = u.sp, id = `${sp.id}${!!u.boss}`; if (known.has(id)) return known.get(id);
  let look = MODELS[sp.id]; const arme = look ? [] : ARMS[sp.cls] || [];
  if (!look && (sp.lost || u.boss)) look = foeLook(sp, u.boss);
  if (!look) { const l = sp.look, b = BUILD[sp.cls], m = l.marks || [], old = m.includes('barbe'); look = { corps: l.sex === 'f' ? 1 : 0, taille: b[0], carrure: (b[1] + (sp.id % 5 === 0 ? 1 : 0)) % 4, coiffe: l.sex === 'f' && HAIR[l.hair] === 5 ? 0 : HAIR[l.hair] ?? 5, barbe: old ? 1 : 0, cheveux: TINT[l.tint] ?? 1, peau: SKIN[l.skin] ?? 1, yeux: sp.id % 6, habit: m.includes('capuche') ? 1 : b[2], tenue: CLOTH[sp.types[0]], cape: 1, costume: 'metier', el: sp.types[0], cls: sp.cls, seed: sp.id }; if (look.habit !== 1) look.habit = 0; }
  const out = { look, arme }; known.set(id, out); return out;
}
/** Geste de chaque métier : [coup simple, compétence, ultime]. */
export const MOVES = { portecime: ['Sword_Attack', 'Idle_Shield_Loop', 'Sword_Heavy_Combo'], ossuaire: ['TreeChopping_Loop', 'Sword_Heavy_Combo', 'Sword_Heavy_Combo'], ferrelune: ['Sword_Regular_A', 'Sword_Regular_B', 'Sword_Heavy_Combo'], rougeserment: ['Sword_Regular_B', 'Sword_Regular_A', 'Sword_Heavy_Combo'], tissebraise: ['Spell_Simple_Shoot', 'OverhandThrow', 'Spell_Simple_Shoot'], scribevoile: ['Spell_Simple_Shoot', 'Spell_Simple_Shoot', 'OverhandThrow'], passebrume: ['Melee_Hook', 'Sword_Regular_A', 'Sword_Heavy_Combo'], corvarcher: ['Pistol_Shoot', 'Pistol_Shoot', 'Pistol_Shoot'], chanteracine: ['Spell_Simple_Shoot', 'Yes', 'Spell_Simple_Shoot'], lanternier: ['OverhandThrow', 'Spell_Simple_Shoot', 'OverhandThrow'] };
