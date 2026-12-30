// L'heure du monde (décision de Romain : un rythme jour et nuit). La même pour tous les joueurs, tirée de l'horloge : rien à sauvegarder.
// Elle suit l'histoire : tant que le Mangeur d'aubes est debout, la nuit s'arrête d'un coup, sans aube. Une fois vaincu, le matin se lève doucement.
export const DAY = 16 * 60;                                 // durée d'un tour, en secondes : onze minutes de jour, un court coucher de soleil, trois minutes de nuit
const DUSK = 0.7, NIGHT = 0.78, DAWN = 0.95, smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** sec : horloge en secondes. dawn : le matin existe-t-il de nouveau ? Renvoie { jour: 1 à 0, soir: 0 à 1 (lumière dorée) }. */
export function skyAt(sec, dawn) {
  const k = (sec % DAY) / DAY, down = smooth(DUSK, NIGHT, k), gold = Math.sin(Math.PI * Math.min(1, Math.max(0, (k - DUSK + 0.04) / (NIGHT - DUSK + 0.04))));
  if (!dawn) return { jour: k > 0.9992 ? 1 : 1 - down, soir: k < NIGHT ? Math.max(0, gold) : 0 };
  const up = smooth(DAWN, 1, k); return { jour: Math.max(1 - down, up), soir: Math.max(k < NIGHT ? Math.max(0, gold) : 0, Math.sin(Math.PI * up)) };
}
