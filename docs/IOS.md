# Passer d'AetherDex web à une app Apple

Le jeu est écrit une seule fois. L'app iOS embarque les mêmes fichiers grâce à Capacitor ; seul `js/platform/platform.js` sait sur quelle plateforme il tourne (vibrations, copie native de la sauvegarde, installation).

## Déjà prêt
- `capacitor.config.json`, l'icône 1024 px (`tools/icon-1024.png`) et la commande `npm run ios`.
- Marges pour l'encoche et la barre d'accueil, police et images embarquées : aucun fichier distant requis.
- Taux du gacha affichés avant chaque invocation.

La génération du projet Xcode a été essayée avec succès. Le jeu n'a **pas** encore tourné sur un vrai iPhone ni dans le simulateur : il faut un Mac pour ça.

## Il te faudra
- Un Mac avec Xcode, et Node 24 ou plus.
- Un compte Apple Developer payant pour TestFlight et l'App Store.

## Étapes
1. Dans `capacitor.config.json`, remplace `com.example.aetherdex` par ton identifiant définitif. Il ne se change plus après publication.
2. `npm i @capacitor/core @capacitor/cli @capacitor/ios @capacitor/haptics @capacitor/preferences`
3. `node tools/build.mjs --www`, puis `npx cap add ios` (une seule fois).
4. `npm run ios` après chaque changement, puis `npx cap open ios`.
5. Dans Xcode : choisis ton équipe de signature, ajoute l'icône, lance sur ton iPhone.

## À régler avant l'App Store
| Sujet | Règle Apple | À faire |
|---|---|---|
| Achats de cristaux | 3.1.1 | Passer par l'achat intégré d'Apple. Le jeu n'a aucun achat aujourd'hui. |
| Taux du gacha | 3.1.1 | Déjà affichés ; les garder visibles avant tout achat. |
| Connexion Google | 4.8 | Proposer aussi un service équivalent respectueux de la vie privée, par exemple « Se connecter avec Apple ». |
| App trop proche d'un site | 4.2 | Ajouter du natif utile : notification « coffre plein », Game Center. |

La fenêtre de connexion Google utilisée sur le web ne convient pas à une app embarquée : il faudra un module natif, isolé dans `cloud-save.js`.

Vérifie les règles au moment de publier, elles évoluent : https://developer.apple.com/app-store/review/guidelines/
