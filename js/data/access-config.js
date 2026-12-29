// Les activités arrivent une par une (demande de Romain : trop de choses d'un coup au début).
// Chiffre : nombre de combats gagnés sur le sentier. Équipe, Invoquer, Quêtes, Carte et Réglages sont là dès le départ.
export const ACCESS = { arene: 1, connexion: 1, equipement: 2, donjons: 3, boutique: 4, jour: 5, vague: 7, evenement: 9 };
/** best : prochain combat à gagner. */
export const isAvailable = (k, best) => best > (ACCESS[k] || 0);
export const newOnes = (from, to) => Object.keys(ACCESS).filter((k) => !isAvailable(k, from) && isAvailable(k, to));
