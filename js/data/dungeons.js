// Les modes du campement. tries : essais par jour ; une défaite n'en coûte pas, sauf au raid. Un nouveau donjon = une entrée ici + son cas dans rewards() (systems/combat.js).
export const DUNGEONS = {
  forge: {
    label: 'Équipement', desc: 'Pièces d\'équipement et éclats. Chaque pièce a ses propres jets.',
    tries: 2, floors: 10, sweep: true, unlock: 2, types: ['feu', 'eau', 'terre'], mult: (f) => 0.7 * 1.85 ** (f - 1),
  },
  runes: {
    label: 'Runes', desc: 'Runes à effet et poussière. Les étages hauts en donnent de plus rares.',
    tries: 2, floors: 10, sweep: true, unlock: 3, types: ['terre', 'ombre', 'lumiere'], mult: (f) => 0.75 * 1.85 ** (f - 1),
  },
  eveil: {
    label: 'Essences', desc: 'Essences de l\'élément choisi, pour les fusions.',
    tries: 2, floors: 10, sweep: true, unlock: 7, chooseType: true, mult: (f) => 0.65 * 1.85 ** (f - 1),
  },
  vague: {
    label: 'Déferlante', desc: 'Des combats qui s\'enchaînent, sans limite. Chaque victoire rapporte, un chef garde chaque dizaine, et le 50e combat ouvre un coffre avec une arme épique ou légendaire. Une défaite ne fait rien perdre.',
    unlock: 3,
  },
  tour: {
    label: 'Tour', desc: '100 paliers de plus en plus rudes. Remise à zéro chaque mois.',
    floors: 100, unlock: 15, mult: (f) => 1.1 * 1.075 ** (f - 1),
  },
  raid: {
    label: 'Raid', desc: 'Un colosse, 60 secondes, un record à battre. 3 essais par jour.',
    floors: 1, unlock: 20, tries: 3, time: 60, endless: true, mult: () => 2.2,
  },
};

/** Poids de rareté des runes selon l'étage. */
export const runeRarity = (floor) => ({
  commun: Math.max(5, 50 - floor * 5), rare: 32, epique: 10 + floor * 1.6, legendaire: 1.5 + floor * 0.7, mythique: floor >= 5 ? (floor - 4) * 0.25 : 0,
});
/** Essais en plus, une fois les gratuits utilisés : prix en cristaux du premier, puis du deuxième. */
export const EXTRA_TRIES = [40, 80];
export const essenceGain = (floor) => 50 + floor * 40;
export const RUNES_PER_RUN = 3;
export const GEAR_PER_RUN = 4;
export const eclatGain = (floor) => 32 + floor * 26;
export const towerReward = (floor) => ({
  crystals: floor % 5 === 0 ? 30 : 5,
  cles: floor % 5 === 0 ? 1 : 0,
  aube: floor % 25 === 0 ? 1 : 0,
  larmes: floor % 50 === 0 ? 1 : 0,
  frags: floor % 5 === 0 ? 5 + Math.floor(floor / 2) : 0,
});
/** Déferlante : un coffre rare tous les RUSH combats. La force suit l'histoire, un peu en dessous, et monte jusqu'au coffre. */
export const RUSH = 50;
export const RUSH_WEAPON = { epique: 75, legendaire: 25 };
export const rushLevel = (n, best) => Math.max(1, best - 7 + ((n - 1) % RUSH) / 10 - (n % 10 ? 0 : 2));
export const rushReward = (n) => (n % 10 ? { dust: 3, eclats: 3 } : { dust: 12, eclats: 12, frags: 2 });
/** Rang de raid : +1 à chaque doublement des dégâts. */
export const raidTier = (score) => Math.max(0, Math.floor(Math.log2(Math.max(1, score) / 2000)));
export const raidReward = (tier) => ({ crystals: 5 + tier * 2, frags: 2 + tier, dust: tier * 12 });
