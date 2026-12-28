// Colle ici la configuration de ton projet (console Firebase > Paramètres > Tes applications).
// Ces valeurs ne sont pas des secrets : la sécurité vient des règles Firestore.
// Tant que apiKey est vide, le SDK n'est même pas téléchargé et le jeu reste 100 % local.
export const firebaseConfig = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  appId: '',
};

/** Version du SDK chargée depuis le CDN officiel de Google. */
export const SDK = 'https://www.gstatic.com/firebasejs/10.12.2';

// Garde-fous anti-quota
export const SYNC = {
  debounceMs: 20_000,      // regroupe les événements clés rapprochés
  minIntervalMs: 90_000,   // jamais plus d'une écriture automatique toutes les 90 s
  dailyWrites: 250,        // plafond quotidien par appareil (l'offre gratuite autorise 20 000/jour par projet)
};
