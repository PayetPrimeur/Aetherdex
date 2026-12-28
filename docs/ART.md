# AetherDex : dossier pour l'IA d'images

Le jeu est déjà prêt à recevoir les images. Une image rangée sous le bon nom remplace le dessin provisoire. Le code, les règles et les menus ne bougent pas. Tant qu'une image manque, le dessin actuel reste.

## Ordre de travail

1. **La planche de style.** Une seule image : une femme, un homme, une arme et un arbre côte à côte. La refaire jusqu'à ce qu'elle plaise vraiment. Rien d'autre avant.
2. **Les fonds d'écran et le héros** (début du lot 1). C'est ce qui se voit le plus.
3. **Les 15 premières images validées servent à entraîner un modèle de style** dans l'outil. Toutes les suivantes sortent de ce modèle.
4. **Le Mangeur d'aubes**, puis le décor du premier biome.
5. **Équipement**, puis les 60 personnages de la bêta, du plus rare au plus commun.

Une image qui jure avec les autres se refait, même si elle est belle seule.

## Prompt maître

À coller au début de chaque demande, en anglais car les modèles d'images le suivent mieux. Joindre la planche de style comme référence.

```
Original dark-to-luminous fantasy mobile RPG, hand-painted digital art. Visible soft brush strokes,
smooth rounded volumes, NO black outlines, rich but controlled values. A single warm lantern-like light
comes from the upper left; cool blue-violet mist fills the shadows. Mood: hope inside a fog-covered world.
Palette: deep night blue #0c1220, mist violet #4d4a63, moss green #2f5546, lantern gold #ffd98a,
ember orange #ff9a3c, pale dawn pink #ff9fc0. Gold and red are reserved for characters and important items.
Characters are elegant stylized humans, about five heads tall, with expressive eyes, distinctive faces and hairstyles,
and readable materials (worn leather, brushed metal, fur, cloth). Never an animal, a mascot or a cute monster.
Clear silhouette that stays readable at 80 pixels tall. Fully original design: no resemblance to any existing
game, film or brand. No text, no letters, no logo, no signature, no watermark, no frame, no UI.
```

## Suite du prompt, selon le type d'image

**Personnage, Égaré ou titan** : 1024 × 1024, fond transparent
```
Full body, single character, three-quarter view FACING LEFT, neutral confident stance, feet flat on the ground at
92% of the image height, centered, filling about 85% of the height. Transparent background. No ground, no cast shadow.
Subject: [SUJET]
```
Chaque personnage doit se reconnaître à sa seule silhouette. Plus il est rare, plus son costume est riche. Son élément donne la couleur dominante : Terre ocre #c08a4e, Air vert d'eau #7fd6c2, Feu orange #ef6a3a, Eau bleu #4a93ea, Ombre violet #8d6bd0, Lumière or #f2cf6a.

**Égaré** (ennemi) : `faceless hooded human lost in fog, dark empty hood, two glowing eyes, washed-out grey clothes`. Une seule image par métier.

**Titan** (boss) : `towering corrupted humanoid lord, dark cracked skin, glowing core in the chest, crown made of [ÉLÉMENT]`.

**Héros vu en grand** : comme un personnage, `heroic, more detailed costume`.

**Objet d'équipement** : 512 × 512, fond transparent
```
Single game item icon, isolated, slight three-quarter angle, object tilted 45 degrees from bottom-left to top-right
for weapons, frontal for armor pieces, filling 80% of the image. Soft inner glow. Transparent background. No hand, no character.
Rarity accent color: [gris acier | bleu | violet | or | rose d'aube]. Subject: [SUJET]
```
Les cinq pièces d'une panoplie se demandent en une fois, avec la même matière et le même motif.

**Rune** : 512 × 512, fond transparent
```
Hexagonal carved stone rune with one simple invented glowing symbol suggesting: [EFFET]. Frontal, centered. Transparent background.
```

**Décor posé sur la carte** : 512 × 512 (monument : 1024 × 1024), fond transparent
```
Game world prop seen from slightly above (about 25 degrees), facing the camera like a standing cutout, base centered at the bottom of the image,
standing upright, no ground around it, very soft contact shadow only. Transparent background. Subject: [SUJET]
```

**Sol d'un biome** : 1024 × 1024, répétable
```
Seamless tileable ground texture, seen strictly from above, low contrast, no large landmark, no directional shadow,
so that characters stay readable on top of it. Subject: [SUJET]
```
Activer l'option de motif répétable de l'outil. Contrôler que le bord droit rejoint le bord gauche.

**Fond d'écran d'un lieu** : 1080 × 2160, vertical
```
Vertical mobile game background, empty stage, no character. The floor line sits at 65% of the height, with a clear lit
circular area at the bottom center where a character will stand. Top 10% and bottom 20% stay darker and calm for the interface.
Important details inside the central 60% of the width. Subject: [SUJET]
```

**Fond de combat** : 1920 × 1080
```
Side-view battle background, no character. Flat open ground in the lower 40%, scenery in the upper half, mist between layers. Subject: [SUJET]
```

## Un décor par biome, tiré de son world boss

Chaque biome est le territoire d'un world boss, et tout y vient de lui : couleurs, formes, matières, dégâts. On dessine donc **le world boss en premier**, puis son biome. Les six zones d'un biome partagent le même décor. Seules ses traces se multiplient quand on approche de lui.

### Biome 1 : La terre pâle, territoire du Mangeur d'aubes

- **Le boss** : un titan humanoïde, ancien et lent, à la peau de terre et de racines, dont la bouche avale la lumière. Un soleil mordu brille derrière sa tête, des morceaux d'aube luisent dans son torse. Élément Ombre.
- **Ce qu'il a fait au pays** : il a mangé les matins. Il reste une forêt pâle sous un crépuscule sans fin.
- **Couleurs** : vert de mousse éteint #3b5650, violet de brume, avec des restes d'aube rose #ff9fc0 et or #ffd98a.
- **Ses traces, à répéter partout** : de grandes morsures dans le sol, les arbres et la pierre, un liseré rose sur les bords ; des éclats de soleil en pierre dorée, à demi enterrés.
- **Monuments, un par zone** : La Porte de sève, La Souche-mère, La Cloche noyée, Le Doyen assis, Le Soleil mordu (un disque d'or dont un morceau a été arraché), L'Arche d'aurore (la dernière aube qu'il n'a pas mangée).

Phrase à ajouter au prompt pour toute image de ce biome :

```
Land drained of its dawns by a towering humanoid titan that eats light: endless pale twilight, muted moss green and violet mist,
rare leftovers of dawn pink and gold. Giant bite marks edged with faint pink glow in trees, stone and soil;
half-buried shards of a carved golden sun.
```

Fiche à remplir pour chaque biome suivant : le boss et son élément, ce qu'il a fait au pays, trois couleurs, deux traces répétées, six monuments, une phrase de prompt.

## Avant de livrer une image

- Le nom est exactement celui de `art/LISTE.md`, en `.webp`. Un `.png` fonctionne aussi.
- Poids : moins de 120 Ko pour un objet ou un décor, 250 Ko pour un personnage, 500 Ko pour un fond.
- Le personnage regarde vers la gauche, les pieds en bas. Le jeu le retourne lui-même.
- Aucun texte, aucune signature, aucun cadre : les cadres sont dans le jeu.
- L'image reste lisible réduite à 80 pixels.
- Elle ne rappelle aucun personnage connu.
- Noter l'outil et la formule d'abonnement utilisés, pour la licence.

## Ce que l'IA d'images ne touche pas

Le code, les menus, les noms, les statistiques, les règles, les tailles à l'écran. Claude branche les images, vérifie le poids et contrôle chaque écran.
