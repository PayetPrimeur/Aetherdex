# Plan d'itération

La 0.2 apporte les combats d'équipe, le coffre de veille, la résonance, le balayage, la web app installable et la base iOS. Suite conseillée :

## 0.3 : direction artistique (en cours)
- Fait : fantasy sombre aux traits doux, humanoïdes, 10 classes originales, nouveaux monstres et décors.
- Reste :
- Animations d'attaque propres à chaque silhouette, pose d'ultime, décors par région.
- Tout passe par `js/ui/sprites.js` et `js/ui/battle-view.js` : le moteur ne change pas.

## 0.4 : objets
- Fait : Veines, 60 objets, 12 familles d'armes, 12 panoplies, accordage, Forge engloutie.

## 0.5 : pouvoirs uniques de classe
- Un pouvoir par classe, appuyé sur les Veines et les armes.

## Plus tard : fusions
- `js/data/fusions.js` : recettes `{ result, needs: [{ id, stars }], gold }`.
- `js/systems/fusion.js` : `canFuse(recette)` et `fuse(recette)`. Consommer des échos plutôt que la créature évite de perdre une équipe.
- `js/ui/fusion-view.js`, ouverte depuis l'écran Équipe.
- Test : une fusion refusée ne consomme rien.

## 0.5 : événements calendaires
- `DATED` dans `events-config.js` accepte déjà des dates : ajoute une ligne `{ id, from, to }`.
- Ajouter `quests: [...]` et `shop: [...]` à un événement pour des missions et une boutique temporaires.
- Afficher les 7 prochains jours sur l'écran Quêtes.

## 0.6 : profondeur des donjons
- Boss avec mécanique : bouclier à briser par altération, phase de résistance, enrage. Ajouter `traits: []` dans `dungeons.js`, lus par `strike()` dans `battle.js`.
- Boutique de raid avec sa propre monnaie.
- Verrouillage automatique des runes selon un filtre.

## 0.7 : catalogue externe
- Suivre `ADAPTATEUR.md`.
- Mettre le résultat en cache dans IndexedDB pour un démarrage immédiat.

## 1.0 : app iOS
- Suivre `IOS.md`.

## Règles pour garder le code propre
1. Un système n'importe jamais un fichier de `js/ui/`.
2. Un chiffre d'équilibrage va dans `formulas.js` ou `js/data/`, jamais dans une vue.
3. Nouveau champ sauvegardé : l'ajouter dans `fresh()` **et** `hydrate()` de `state.js`.
4. Avant de publier : `npm run build` (liste hors connexion), `npm test`, puis `npm run sim` si l'équilibrage a bougé.
