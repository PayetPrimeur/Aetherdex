# Plan d'itération

Une étape à la fois, validée par Romain avant de passer à la suivante.

1. **Base du jeu** (en cours) : monde, campement, carte, ressources, combat automatique 5 contre 5 avec préparation, arrivée dans le monde, classes du héros, chapitre 1 (personnages, quêtes, gardien en solo). zone 1 complète (expédition, détours, lanterne), mini-boss. Reste : zones 2 à 6, systèmes de `SYSTEMES.md`, multijoueur en différé (gardien commun, classements), puis rythme de progression du chapitre 1.
2. **Classes** : pouvoirs uniques, puis leur design.
3. **Objets et équilibrage** : un premier système (Veines, 60 objets) attend sur la branche `version-0.4`.

## Idées notées pour plus tard

## 0.3 : direction artistique (en cours)
- Fait : fantasy sombre aux traits doux, humanoïdes, 10 classes originales, nouveaux monstres et décors.
- Reste :
- Animations d'attaque propres à chaque silhouette, pose d'ultime, décors par région.
- Tout passe par `js/ui/sprites.js` et `js/ui/battle-view.js` : le moteur ne change pas.

## 0.4 : fusions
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
