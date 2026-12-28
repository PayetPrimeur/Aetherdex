// Les modes solo. Un nouveau donjon = une entrée ici + son cas dans rewards() (systems/combat.js).
export const DUNGEONS = {
  runes: {
    label: 'Donjon de Runes', desc: 'Runes et poussière. Les étages hauts donnent de meilleurs grades.',
    energy: 5, floors: 10, sweep: true, unlock: 5, types: ['roche', 'acier', 'dragon'], mult: (f) => 0.75 * 1.85 ** (f - 1),
  },
  eveil: {
    label: 'Donjon d\'Éveil', desc: 'Essences du type choisi, pour éveiller les créatures.',
    energy: 4, floors: 10, sweep: true, unlock: 10, chooseType: true, mult: (f) => 0.65 * 1.85 ** (f - 1),
  },
  forge: {
    label: 'Forge engloutie', desc: 'Armes, parures et reliques de la Veine choisie. Ses gardiens résistent à cette Veine.',
    energy: 5, floors: 10, sweep: true, unlock: 12, chooseVein: true, mult: (f) => 0.8 * 1.85 ** (f - 1),
  },
  tour: {
    label: 'Tour de Combat', desc: '100 paliers de plus en plus rudes. Remise à zéro chaque mois.',
    energy: 0, floors: 100, unlock: 15, mult: (f) => 1.1 * 1.075 ** (f - 1),
  },
  raid: {
    label: 'Boss de Raid', desc: 'Un colosse, 60 secondes, un record à battre. 3 essais par jour.',
    energy: 0, floors: 1, unlock: 20, tries: 3, time: 60, endless: true, mult: () => 2.2,
  },
};

/** Grade (étoiles) des runes selon l'étage : [min, max]. */
export const runeGrades = (floor) => [Math.max(1, Math.floor(floor / 2)), Math.min(6, 1 + Math.ceil(floor / 2))];
/** Poids de rareté des runes selon l'étage. */
export const runeRarity = (floor) => ({
  commun: Math.max(5, 50 - floor * 5), rare: 32, epique: 10 + floor * 1.6, legendaire: 1.5 + floor * 0.7, mythique: floor >= 5 ? (floor - 4) * 0.25 : 0,
});
export const essenceGain = (floor) => 4 + floor * 3;
export const towerReward = (floor) => ({
  crystals: floor % 10 === 0 ? 150 : floor % 5 === 0 ? 60 : 10,
  frags: floor % 5 === 0 ? 5 + Math.floor(floor / 2) : 0,
});
/** Rang de raid : +1 à chaque doublement des dégâts. */
export const raidTier = (score) => Math.max(0, Math.floor(Math.log2(Math.max(1, score) / 2000)));
export const raidReward = (tier) => ({ crystals: 10 + tier * 5, frags: 2 + tier, dust: tier * 12 });
