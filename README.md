# AetherDex

Web app : équipe de cinq à placer avant chaque combat, coffre qui se remplit en ton absence, gacha, runes et donjons. 493 créatures originales. Site statique, sans dépendance, installable et jouable hors connexion.

## Mettre en ligne sur GitHub Pages

1. Crée un dépôt et dépose-y le **contenu** de ce dossier (`index.html` à la racine).
2. Sur GitHub : **Settings > Pages > Deploy from a branch**, branche `main`, dossier `/ (root)`.
3. Le jeu est en ligne après une minute ou deux à `https://TON-COMPTE.github.io/TON-DEPOT/`.

## Tester sur ton ordinateur

Les modules JavaScript ne marchent pas en ouvrant le fichier directement : il faut un petit serveur.

```
python3 -m http.server 8080     puis http://localhost:8080
npm test                        tests du moteur (Node 20 ou plus)
npm run sim                     simulation d'équilibrage sur un mois
npm run build                   à lancer avant chaque mise en ligne (met à jour sw.js)
```

## Activer la sauvegarde en ligne (facultatif)

1. Console Firebase : crée un projet, puis une application Web.
2. **Authentication** : active le fournisseur Google, et ajoute `TON-COMPTE.github.io` aux domaines autorisés.
3. **Firestore** : crée la base, colle les règles de `js/firebase/firestore.rules.commented`, publie.
4. Copie la configuration dans `js/firebase/firebase-config.js`.

Sans configuration, rien n'est téléchargé et la partie reste sur l'appareil. Avec, le jeu écrit au plus une fois toutes les 90 s, uniquement sur un moment clé (invocation, fin de combat, coffre, étoile, rune, page masquée) ou à ta demande. Si une autre partie existe en ligne, il te demande laquelle garder.

## Installer sur le téléphone

Une fois en ligne : sur iPhone, Safari > Partager > Sur l'écran d'accueil. Sur Android, bouton « Installer » dans les réglages du jeu. Pour l'App Store, voir `docs/IOS.md`.

## Arborescence

```
index.html  manifest.webmanifest  sw.js  capacitor.config.json
css/        tokens  layout  components  battle  world  type  animations
fonts/      Chakra Petch, Plus Jakarta Sans, Share Tech Mono (licence OFL)
icons/
js/
  main.js                 assemblage et démarrage
  platform/ platform.js   web, web app ou iOS
  core/     state  formulas  events  loop  rng  audio
  data/     catalog-provider  fallback-catalog  types  skills  classes  banners
            runes-config  dungeons  events-config  world-config
  systems/  battle.js      moteur de bataille pur
            combat.js      campagne, donjons, récompenses, balayage
            idle.js        coffre de veille
            world.js       carte, brume, collisions, ressources
            gacha  runes  progression  quests
  ui/       world-view  world-art  arena-view (Lanterne)  battle-view  gacha-view  collection-view  runes-view
            dungeons-view  quests-view  settings-view  sprites  dom  toasts
  firebase/ firebase-config  cloud-save  firestore.rules.commented
tests/      smoke.mjs  sim.mjs
tools/      build.mjs
docs/       GDD  PLAN  IOS  ADAPTATEUR
```
