# AetherDex : document de conception condensé

Web app : RPG d'équipe, pensé pour devenir multijoueur (4 ou 5 joueurs au début), récolte passive et gacha. Univers, noms, personnages et décors originaux.

## Concept : la Dernière Lanterne

La brume a tout avalé, sauf une lumière. Le joueur vient de notre monde. Un soir de panne, il suit la seule lumière de sa rue et se réveille au pied de la Lanterne. Le dernier Veilleur l'a appelé, puis s'est éteint. Les autres joueurs sont les autres Appelés. Neuf gardiens soufflent la brume, un par terre. Celui de la première terre est le Mangeur d'aubes.

Le joueur se déplace dans une grande forêt vue de haut, appelle des compagnons et repousse la brume zone après zone.

- **Un lieu, pas des pages** : le monde occupe tout l'écran. Chaque fonction est un endroit du campement.
- **Déplacement simple** : un rond pour marcher, ou toucher une destination. Des petites interactions à toucher sur la carte. Pas d'action en temps réel dans le monde.
- **Carte à explorer** : les zones entourent le campement, avec un sentier principal sinueux, des petits chemins, des boucles, des raccourcis et des clairières cachées. Elle se dessine en marchant ; un monument trouvé permet d'y voyager. Seul le héros s'y promène.
- **Paliers** : 6 zones qui partagent le décor du biome, tiré de son world boss ; chacune a son monument repère, ouvertes aux paliers 1, 6, 11, 21, 36 et 51. Le prochain combat attend sur le sentier et recule à chaque victoire.
- **Peu de texte** : icônes et chiffres. Les explications sont derrière « Détails ».
- **Ressources** : or, poussière, essences et fragments repoussent après 6 à 12 h ; les coffres sont uniques.
- **Combat** : automatique, sur un écran à part.

| Lieu | Fonction |
|---|---|
| La Dernière Lanterne | Coffre de veille, améliorations |
| Le Cercle d'appel | Invocations |
| La Grande Tente | Équipe et collection |
| La Forge | Équipement, forge |
| Le Graveur de runes | Runes |
| L'Arche des profonds | Donjons, tour, raid |
| Le Mur des promesses | Quêtes |

## Exploration (`js/data/explore-config.js`, `js/systems/explore.js`)

Chaque zone a son pourcentage de complétion : 6 lieux à résoudre, 8 lucioles perdues, 2 coffres cachés, plus les détours, l'expédition et la lanterne quand elle en a.

Tout se joue sur la carte avec le personnage, sans fenêtre :

| Lieu | À faire |
|---|---|
| Statues | Pousser les statues endormies sur les socles |
| Porteurs de lumière | Tourner les statues pour guider un rayon jusqu'au cristal |
| Autel | Porter le bon objet, trouvé autour, jusqu'à l'autel |
| Dallage | Marcher une seule fois sur chaque dalle |
| Pierres d'écho | Marcher sur les pierres dans l'ordre entendu |
| Feux follets | Rattraper tous les feux avant la fin du temps |

Résoudre fait apparaître un coffre sur la carte. La difficulté monte de zone en zone. Récompenses à 35 %, 70 % et 100 % d'une zone, puis une dernière quand toute la carte est complète. Aucune limite d'essais ni de temps, rien n'est raté définitivement.

## Trame longue (décidée par Romain)

- Neuf terres, une par biome. Chacune est un chapitre et se termine par son gardien, un boss mondial.
- Chaque terre donne une classe à mi-chemin, pour en profiter avant son gardien : 9 classes, plus celle de départ.
- Chaque gardien vaincu relève de 5 le niveau maximum des classes.
- Les neuf gardiens réunis ouvriront une dimension divine, l'Aube première (nom provisoire). C'est pour bien plus tard.
- **Bêta** : la première terre seulement, donc 2 classes.

## Chapitre 1 : la terre pâle (`js/data/story-config.js`)

7 personnages, un au campement et un par zone, et 14 quêtes qui s'enchaînent : parler, faire, revenir. La boussole montre toujours l'étape suivante. L'histoire ne bloque jamais la campagne ; seul le gardien demande d'avoir suivi les quêtes et franchi le palier 60.

Le Mangeur d'aubes se bat aujourd'hui en solo. Le combat commun à tous les joueurs viendra avec le multijoueur.

## Contenu d'une zone (`js/data/zones-config.js`)

Un biome compte 6 zones. La première, la Lisière pâle, sert de modèle ; les autres suivront après l'avis de Romain.

- **Expédition** : 8 étapes, portes au choix (combat, ennemi redoutable, repos, trésor), blessures gardées, une bénédiction après chaque victoire, boss au bout. Sans limite d'essais, avec des profondeurs de plus en plus dures.
- **Détours** : 4 combats à l'écart, dont 2 cachés.
- **Lanterne** : trois pièces à réunir pour faire reculer la brume et ouvrir la zone suivante.
- **Mini-boss** (les 5 premières zones) : il mesure la puissance avant la zone suivante. Carapace (seuls certains éléments et les ultimes la fendent) ou meute (il se soigne tant qu'un allié est debout).

## Classes du héros (`js/data/hero-config.js`)

Le héros ne combat pas : sa classe donne un bonus à son équipe. On commence guerrier et on change librement, même juste avant un combat.

| Classe | S'éveille | Bonus |
|---|---|---|
| Guerrier (Rougeserment) | Départ | Personnages de force : +10 % attaque |
| Défenseur (Portecime) | Chapitre 1, quête de Corvane (palier 21) | Ligne avant : +15 % PV et défense |
| Mage (Tissebraise) | Chapitre 2, caché | Personnages de magie : +14 % puissance magique |
| Éclaireur (Passebrume) | Chapitre 3, caché | Toute l'équipe : +7 % vitesse |
| Guérisseur (Chanteracine) | Chapitre 4, caché | À chaque ultime, l'équipe récupère 7 % de ses PV |

**Niveaux** : la classe portée gagne de l'expérience à chaque victoire (10, 25 pour un boss, 100 pour un gardien). Son bonus grandit de 5 % de sa valeur par niveau. Maximum : 10, puis 15 après le premier gardien. Une classe en retard apprend deux fois plus vite.

**Talents** : aux niveaux 5 et 10, un choix parmi deux, modifiable à tout moment.

`node tests/heros.mjs` fait s'affronter les classes à équipes identiques : chacune doit gagner entre 46 et 54 % de ses combats au niveau 1, et entre 44 et 56 % au niveau 10 pour chaque combinaison de talents.

## Début de partie

Les 14 premiers paliers ont des ennemis plus endurants mais moins dangereux, la force monte doucement jusqu'au palier 27 et rejoint la courbe normale au palier 50. Une mécanique est expliquée à la fois, à la préparation (`js/data/lessons.js`). `node tests/debutant.mjs` simule 60 débutants : 88 % gagnent le palier 15 du premier coup, et le premier vrai mur arrive vers le palier 25.

## Boucle de jeu

1. **En ton absence** : l'équipe remplit le coffre de veille (12 h au départ).
2. **Au retour** : ouvrir le coffre, monter l'équipe, pousser la campagne jusqu'au mur.
3. **Au mur** : balayer des donjons, améliorer des runes, changer de formation, invoquer.
4. **Chaque jour** : quêtes, veille accélérée gratuite, 3 raids. **Chaque mois** : nouvelle tour.

Le meilleur des deux genres : le confort de la récolte passive et du balayage, la profondeur des runes, de la vitesse et des altérations.

## Combat (`js/systems/battle.js`)

- Le héros ne combat pas : il compose une équipe de 5 personnages, obtenus uniquement avec les Sphères. Aucune capture.
- 5 contre 5, 2 devant et 3 derrière. La ligne avant protège l'arrière des attaques de mêlée.
- **Préparation** avant chaque combat : l'équipe adverse est visible, on place ses personnages en conséquence.
- Le combat se joue seul et tous les personnages agissent en même temps. Un ultime suspend l'action le temps de son effet.
- La **vitesse** remplit une jauge d'action : un personnage rapide agit plus souvent.
- L'**énergie** monte en attaquant et en encaissant. À 100, l'ultime part seul ou quand tu touches le portrait.
- Toucher un ennemi en fait la cible prioritaire.
- Limite 90 s ; au-delà de 45 s la fatigue augmente les dégâts. Une défaite ne coûte rien.

| Rôle | Ligne | Action | Ultime |
|---|---|---|---|
| Gardien | Avant | Bouclier d'équipe et provocation | Frappe la ligne avant, se protège |
| Lame | Avant | Deux coups | Coup dévastateur, se soigne |
| Arcaniste | Arrière | Touche une ligne | Touche tout le monde |
| Traqueur | Arrière | Critique assuré derrière | Quatre frappes sur les plus faibles |
| Soutien | Arrière | Soigne le plus blessé | Soigne tous, retire les altérations |

Le rôle vient de la classe ; l'altération vient de l'élément et du rôle (brûlure, poison, ralenti, étourdi, armure brisée, affaibli, élan, régénération, ferveur).

## Univers et classes (`js/data/classes.js`)

Fantasy sombre aux traits doux : crépuscule, brume, couleurs assourdies, aucune ligne dure. Tous les êtres sont humanoïdes. Les classes sont une création d'AetherDex ; elles habillent les rôles sans changer les règles.

| Rôle | Classes |
|---|---|
| Gardien | Portecime, Veilleur d'os |
| Lame | Ferrelune, Rougeserment |
| Arcaniste | Tissebraise, Scribe du voile |
| Traqueur | Passebrume, Corvarcher |
| Soutien | Chanteracine, Lanternier |

## Monnaies

| Ressource | Vient de | Sert à |
|---|---|---|
| Or | Coffre, campagne | Niveaux, améliorations |
| Cristaux | Premiers passages, quêtes, tour, raid, coffre | Invocations, veille accélérée |
| Fragments | Doublons brisés, tour, raid, Donjon d'Éveil | Niveaux après le 20, doublons manquants |
| Éclats | Fonderie noyée, pièces brisées, boss, coffre | Niveaux des pièces, poinçons |
| Poinçons | Pièces brisées, 80 éclats l'unité | Forge |
| Poussière | Donjon de Runes, recyclage, coffre | Amélioration des runes |
| Essences | Donjon d'Éveil, coffre (éléments de l'équipe) | Fusion |

## Formules (`js/core/formulas.js`)

```
Stat        = (base + potentiel + équipement) × caractère × niveau × rareté × rang × doré
  niveau      1,05^(niv-1), maximum = 10 + rang × 10
  rareté      1 / 1,3 / 1,75 / 2,4 / 3,1      rang 1 / 1,4 / 2 / 2,9 / 4,2      doré ×2
Attaque     = max(Atk, AtkSpé) + 0,35 × min(Atk, AtkSpé)
Dégâts      = Attaque × puissance × Attaque / (Attaque + 1,5 × Défense) × affinité × critique
Affinité    = ×1,35 / ×1 / ×0,75
Puissance   = 3 × √(attaque utile × résistance)
Ennemis     = 0,9 × 1,068^(palier-1) ; boss : PV ×4, attaque ×1,25
Coffre      = 450 or/h × 1,065^(palier-1), plus poussière, cristaux, essences, runes
Résonance   = le 5e plus haut niveau s'applique à toute la collection, limité par le rang
```

La vitesse ne suit ni le niveau ni le rang : seul l'équipement la fait monter, ce qui la rend précieuse.

## Invocation (`js/data/banners.js`)

| Bannière | Clé | Garantie | Taux de base |
|---|---|---|---|
| Personnages | Clé pâle, complétée en cristaux (90 chacune) | Vedette légendaire au 80ᵉ | 1,2 % légendaire, 0,2 % mythique, 11 % épique |
| Aube | Clé d'aube, jamais achetable | Vedette mythique au 40ᵉ | 2 % mythique, 10 % légendaire, 36 % épique |
| Armes | Clé de forge, complétée en cristaux (90 chacune) | Arme vedette légendaire au 80ᵉ | Comme Personnages |

- La chance monte à partir du 60ᵉ (Personnages) et du 30ᵉ (Aube) ; dès là, la rareté visée est toujours la vedette.
- ×10 : au moins une épique. L'écran affiche les taux réels du prochain tirage. Le compteur ne se perd jamais.
- Rythme mesuré : 220 à 250 tirages Personnages au moment du world boss, puis une cinquantaine par semaine.

## Rangs et doublons

Cinq rangs remplacent les étoiles et l'éveil : **Braise, Flamme, Brasier, Fanal, Aube**. Niveau maximum : 20, 30, 40, 50, 60.

| Fusion vers | Doublons | Essences du type | En plus |
|---|---|---|---|
| Flamme | 1 | 15 | |
| Brasier | 1 | 60 | |
| Fanal | 4 | 220 | |
| Aube | 7 | 700 | 1 larme d'aube |

- Un doublon se fusionne, ou se **brise** en fragments. Les fragments servent aux niveaux (à partir du 20) et remplacent un doublon manquant, à un prix élevé.
- Le rang Aube donne un cadre animé, visible sur les cartes, la fiche et en combat.
- Contenu de fin de jeu : en simulation, aucun légendaire n'atteint Aube en 45 jours.

## Équipement (`js/data/gear-config.js`)

L'équipement donne la **force**. Huit pièces par personnage : arme, casque, cape, plastron, ceinture, bottes, amulette, anneau. Tout le monde peut tout porter.

- **Statistiques** : Force, Magie, Vitalité, Armure, Vitesse, Critique, Dégâts critiques, Soins, Butin, puis une Puissance et une Résistance par élément.
- **Jets** : chaque ligne tombe au hasard entre la moitié et la totalité de sa valeur. Deux exemplaires ne se ressemblent donc jamais, et le minimum est garanti.
- **Panoplies** : 8, de cinq pièces, avec un bonus à 2, 3 et 5 pièces.
- **Armes** : les légendaires et mythiques portent aussi un effet de combat, le même que certaines runes.
- **Niveau** : or et éclats, maximum 20 à 60 selon le rang. Une nouvelle pièce reprend le niveau de celle qu'elle remplace : changer ne coûte rien.
- **Rangs** : les cinq rangs des personnages, par fusion d'exemplaires identiques (1, 1, 3, 5), plus une larme d'aube pour le dernier.
- **Briser** : rend tous les éclats investis, un bonus, et des poinçons des statistiques de la pièce.

### Forge

Aucun métier à monter. Un poinçon pousse une ligne choisie, avec trois issues affichées avant de frapper :

| Issue | Effet |
|---|---|
| Net | La ligne monte, rien d'autre ne bouge |
| Échange | La ligne monte, la réserve de la pièce paie, sinon une autre ligne baisse |
| Raté | Une autre ligne baisse, et 60 % de la perte rejoint la réserve |

Plus la ligne est haute, plus c'est risqué. On peut dépasser le jet parfait de 20 %, à 5 % de coups nets. Une seule ligne étrangère par pièce, à 6 %. Une ligne ne descend jamais sous son minimum. Un poinçon au choix coûte 80 éclats.

## Runes (`js/data/runes-config.js`)

Les runes donnent un **effet**, jamais une statistique. Trois par personnage, toutes différentes, parmi douze : bouclier de départ, énergie de départ, soin quand elle abat un ennemi, renvoi de dégâts, première action renforcée, second souffle, etc. Niveau 10 maximum, chaque amélioration réussit. Les anciennes runes sont converties et leur poussière est rendue.

## Personnages de la bêta

60, tous humanoïdes : 6 éléments × 10 classes, un seul par case. Par élément : 2 communs, 3 rares, 2 épiques, 2 légendaires, 1 mythique. Chacun a un nom, un titre, un ultime et une phrase (`js/data/characters.js`). Les adversaires ne s'invoquent pas : Égarés sans visage et titans (`js/data/foes.js`).

Les parties d'avant (493 créatures, 18 types) sont converties : même rareté, élément le plus proche, niveau, rang, runes et pièces gardés (`js/data/legacy.js`).

## Équipe

- 2 / 3 / 5 du même type : +10 / +22 / +55 % d'attaque pour ce type.
- Feu > Air > Terre > Eau > Feu. Ombre et Lumière se craignent.
- 5 accords de deux éléments (Vent brûlant, Orage, Terreau fertile, Forge, Éclipse).
- Prisme : +10 % avec cinq éléments différents.
- « Meilleure équipe » cherche la puissance, les synergies, un gardien et un soutien, puis place chacun sur sa ligne.

## Modes

| Mode | Ouverture | Coût | Récompense |
|---|---|---|---|
| Fonderie noyée (10 étages) | Palier 2 | 2 essais par jour, puis 2 à acheter | Pièces, éclats, clés de forge |
| Donjon de Runes (10 étages) | Palier 3 | 2 essais par jour, puis 2 à acheter | Runes, poussière |
| Donjon d'Éveil (10 étages) | Palier 7 | 2 essais par jour, puis 2 à acheter | Essence au choix, fragments |
| Tour (100 paliers, mensuelle) | Palier 15 | Gratuit | Cristaux, fragments |
| Raid (60 s, record) | Palier 20 | 3 essais par jour | Selon les dégâts |

Un étage de donjon gagné se **balaie**, avec arrêt sur rune légendaire, sac plein ou essais épuisés. Une défaite ne coûte pas d'essai, sauf au raid.

## Rythme mesuré

`npm run sim` fait jouer un joueur très assidu : 4 connexions par jour, tout dépensé au mieux. `GRAINE=3 node tests/sim.mjs 14 4` change la chance du joueur. Sur 8 parties, le world boss du premier biome tombe entre le jour 5 et le jour 8, le plus souvent au jour 7, après environ 4 h 45 de jeu actif. Avec moins de créatures, les doublons viennent plus vite : c'était le jour 9 avec les 493. Un joueur normal ira moins vite. Ce sont des chiffres simulés, à ajuster après de vraies parties.
