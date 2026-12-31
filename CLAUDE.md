# AetherDex : règles de travail

Jeu en français, pensé pour devenir multijoueur, web app statique, sans étape de build. Une seule dépendance, copiée dans `js/vendor` : Three.js. Romain valide ; Claude code.

## Fonctionnement
- `main` est la version jouable en ligne. Ne jamais y pousser directement : une branche par version, puis une pull request ; depuis le 31 déc., Claude la fusionne lui-même après les contrôles (accord de Romain), sauf changement de concept ou effacement de parties.
- Avant chaque commit : `node tools/build.mjs` puis `node tests/smoke.mjs`.
- Si un chiffre d'équilibrage change : `node tests/sim.mjs 31 4`, avec plusieurs `GRAINE=n` car la chance pèse beaucoup, et donner l'avant/après.
- Si un bonus de classe du héros change : `node tests/heros.mjs`.
- Si le début change (paliers 1 à 50) : `node tests/debutant.mjs`.
- Contrôler l'écran à 340 et 390 px de large, puis sur ordinateur.

## Direction
- Ordre décidé par Romain : base et concept, puis classes et design, puis objets et équilibrage. Une seule chose à la fois.
- Le jeu doit se sentir comme un jeu, pas comme un site : monde plein écran, lieux à visiter, pas de page qui défile.
- **Caméra haute, en perspective** (décision de Romain : ni vue 2D à plat, ni caméra basse, pas d'horizon) : `js/ui/camera.js` (calculs), `js/ui/horizon.js` (sol, sentiers, brume). **Seul le héros se promène** : l'équipe n'apparaît que dans ses menus et ses combats. `js/ui3d/` dessine le monde en 3D avec la même caméra (Three.js) ; l'interface 2D se pose par-dessus. Sans WebGL, l'ancien rendu 2D prend le relais.
- **Couleurs chaudes** (Romain, 30 déc., d'après son image) : ombres bleu canard, verts francs, lumières jaune-vert, chemins crème, eau bleue, roche lavande à facettes, terre cuite. Tons dans `painter.js`, sol et eau dans `world3d.js`, arbres et rochers dans `bois.js`.
- **Style** : grandes masses douces, peu de détails, aucun contour sur le décor ; personnages nets, trait fin et coloré, ombres douces, grands yeux, silhouettes élancées et toutes différentes (tailles, carrures, peaux, âges). Rien de flou ni de recalculé à l'écran. S'inspirer, ne jamais copier.
- **Modèles** : seulement des licences libres définitives (CC0), gratuits et qui le restent, licences dans `art3d/`.
- **Le héros = celui de l'écran de chargement** (Romain, 31 déc. : « identique, mêmes couleurs, même tête ») : `wayfarer()` et `lantern()` dans `wardrobe.js` (capuche et pèlerine ardoise, cape sur l'épaule gauche seulement, sacoche dans le dos, manches retroussées, gants, pantalon bouffant, bottes, lanterne tenue dans la main droite), cheveux bruns courts. Grand, droit, large d'épaules : `DROIT` (`people.js`) redresse son dos, `folk()` (`world3d.js`) l'étire et le penche un peu car la caméra haute tasse les gens. Premier modèle de la nouvelle série.
- **La carte sert à explorer** : aucune attaque hors combat, armes rangées.
- **Sorts propres à chaque personnage, pas à l'élément** : un kit de 4 sorts, ultime compris, qui mêle rôle, chara-design et type, pour que chacun soit utile. Ultimes mis en scène, animations variées et immersives, cartes très stylées avec un fond travaillé selon l'élément.
- Déplacement simple (rond et toucher). Le héros ne combat pas : équipe de 5 personnages (2 devant, 3 derrière) placée avant chaque combat, puis combat automatique avec ultimes. Aucune capture : les personnages viennent des Sphères.
- Histoire : 9 terres, 9 gardiens, 1 classe par terre, obtenue à mi-chapitre, avec niveaux et talents. Bêta : première terre et 2 classes (`js/data/story-config.js`).
- Rangs : Braise, Flamme, Brasier, Fanal, Aube (jamais d'étoiles pour les personnages). Trois bannières : Personnages 80, Armes 80, Aube 40 (clé jamais achetable).
- L'équipement donne la force (8 pièces, jets aléatoires, forge), les runes donnent des effets (3 par personnage).
- **Interface = le livre** (image de Romain du 30 déc., `tools/sources/interface-romain.png`, à respecter ; elle remplace le verre de nuit et le violet) : parchemin, encre bleu nuit, ruban bleu, filets d'or, objets peints. `css/livre.css`, lu en dernier, décide. Pièces `art/ui/hud-*.webp` découpées par `tools/interface.py` : `--feuille` (panneaux, boutons), `--ruban` (titres, bouton principal), `--jeton` (boutons ronds). De cette image, Romain garde l'interface et la chaleur des couleurs, pas la caméra. Décors des menus = ses illustrations (`PAINTED`, `js/ui/stage-art.js`). Portraits, monstres et objets = photos des modèles 3D (`tools/rendus.py`, `art/rendus/`), jamais coupés par le bord.
- **Pages du livre** (maquettes de ChatGPT choisies par Romain, 31 déc.) : `css/pages.css`, lu en tout dernier, décide pour les menus. Pièces découpées par `tools/pages.py` dans `art/livre/`. Structure : `.tableau` > `.onglets` / `.vue` (décor) > `.feuillet` (page) > `.defile`, puis `lutrin()` (barre d'actions). Échos : **cinq cartes par ligne**. Toute image étirée en bordure a sa couleur peinte dessous, sinon des traits apparaissent (vus par Romain). Plus d'échange avec ChatGPT par le Drive : Romain et Claude continuent à deux.
- **Le cadre d'un Écho s'embellit avec son rang** (Romain, 31 déc.) : cinq cadres peints par `tools/cadres.py` (`cadre-1..5.webp`, `data-rank` sur `.card`), pierre au sommet, puis lauriers, reflet et rayons. **Équipe** : cinq grandes cartes sur la page, l'avant en haut comme en combat, jamais de modèles 3D posés dans un décor. Romain a demandé le 31 déc. que Claude mette en ligne lui-même, après les contrôles.
- **Interactions dans le monde** : toutes les bulles sont des **nuages** (idée de Romain, `--cloud`, image peinte par `tools/nuage.py` : volutes inégales, jamais de ronds réguliers ; dedans, un petit dessin à l'encre, réaliste, d'une seule couleur, sans pastille, `DO` dans `world-view.js`) : `#prompt`, `#speech` (`js/ui/talk-view.js`), guide. Les bulles ne vont jamais en bas de l'écran, réservé aux activités. Pas de récompense dans les dialogues : elle se lit dans les Quêtes. Un nom n'apparaît qu'en approchant.
- **Navigation** (document de Romain du 30 déc.) : en balade, six accès seulement. Portrait = Héros (classe, talents, nom) ; ruban = Journal (histoire, jour, semaine, succès) ; boussole = Carte ; en bas, le livre et **quatre** accès : Équipe, Combats, Invoquer, Menu (`DOCK` dans `world-view.js`). La lanterne du livre est un ornement. Les feuilles volantes (`TODAY`) n'arrivent que s'il y a quelque chose à prendre.
- **Le Hameau = le menu** (`js/ui/hameau-view.js`) : illustration de Romain (`tools/sources/hameau-romain.png`) découpée par `tools/hameau.py` en un fond sans texte et sept lieux ; noms, boutons et lueurs sont de vrais éléments. Échos, Équipement, Runes, Camp (améliorations), Récompenses (coffre et connexion), Boutique, Événements ; engrenage = Réglages. Futurs accès (amis, guilde) : dans l'en-tête, pas de case vide avant.
- **Les Combats sont un livre** (Romain, 31 déc.) : `js/ui/livre.js`, il s'ouvre en arrivant du monde et se referme en partant ; rien en passant d'un sous-écran à l'autre.
- **Rochers taillés par nous** (Romain, 31 déc. : « ce sont juste des formes géométriques ») : `js/ui3d/roc.js`, des plans de coupe puis des arêtes rabotées, plus claires. Quatre familles dans `bois.js` (bloc, éboulis, dalles, aiguille), et tous les blocs de `decor.js` (`rock()`).
- **Combats** : Donjons (équipement, runes, essences), Déferlante, Tour, Raid et Expédition au même niveau. Une seule vue par fonction, plusieurs chemins.
- **Retour** : `js/ui/nav.js` tient le chemin. La flèche, Échap et le retour du téléphone remontent d'un cran, fenêtres comprises. Ouvrir un écran : `action.run('go', { to })`, jamais `location.hash`. `closeDialog()` revient à la fenêtre d'avant, `closeDialogs()` ferme tout ; `brief()` marque une fenêtre qu'on ne retrouve pas.
- **Concept d'abord** (Romain, 30 déc.) : un document ou une image d'une autre IA ne change jamais les règles du jeu ni ses décisions ; en cas de conflit, le jeu gagne et on le lui dit.
- **Cible proche** (`choose()` dans `world-view.js`) : celle qu'on a touchée, sinon l'objectif, sinon la plus proche.
- **Icônes du menu** : dessins provisoires (`js/ui/menu-art.js`), remplacés par les images de Romain (`art/ui/menu-<nom>.webp`, textes dans `docs/MENU_IMAGES.md`).
- **Boutique et connexion** (`js/data/daily-config.js`, `js/systems/daily.js`) : ressources du jeu uniquement. Un système en argent réel est envisagé pour plus tard : ne rien préparer sans demande de Romain.
- **On se balade, on n'est jamais enfermé** (décision de Romain le 30 déc., référence : l'essai en 3D, `/artifact/cfd4dcba…`) : un chemin de terre fin, aux bords doux, au milieu d'une **grande prairie** plus large que l'écran (`ROAD`, `LANE`), la forêt seulement au-delà. Pas de monde ouvert : des chemins bien écartés (700 pas au moins). Dans la prairie, des arbres seuls ou par deux, jamais devant un chemin (`hides()` dans `terre.mjs`). Remplace la règle des 40 % de terre. Caméra : `lens`, 700 pas de large sur téléphone.
- **Arbres dessinés par nous** (Romain le 30 déc. : « mieux dessinés, pas plus réalistes ») : `js/ui3d/bois.js`, une silhouette par essence. Des bouquets pleins qui se recouvrent, sombres dans leurs creux, de vraies feuilles sur les bords, **trois tons nets et doux** (`inked()` dans `models.js`), planche `art3d/feuilles.webp` par `tools/feuilles.py`, version légère `l_` au fond des bois. Jamais de branche à travers le feuillage, ni d'écorce zébrée, ni de paquets déchiquetés. Un seul dessin par arbre, couleurs calculées aux sommets. Ponts : `bridge()` dans `decor.js`.
- **Monde immense** (27 200 pas, `WIDTH`, demande de Romain) : aucun chemin n'en croise ni n'en longe un autre. La carte est calculée à l'avance par `node tools/terre.mjs` (il doit finir sur « reste 0 ») dans `js/data/land.js` ; `terrain.js` ne fait que la lire. Après tout changement : `MAP_VERSION` + 1, puis `tools/carte.py ombres`, puis `tools/carte.py` (écran virtuel : `xvfb-run`).
- **Brume par zone** (demande de Romain) : une zone est couverte ou dégagée d'un seul tenant, dans le monde comme sur la carte (`mist()` dans `world3d.js`, `veilOf()` dans `world-view.js`). Ce qui est dessous n'est pas dessiné.
- **Jour et nuit** (idée de Romain, `js/ui/sky.js`) : 16 minutes, dont 11 de plein jour et 3 de nuit claire (jamais grise), la même heure pour tous. La nuit s'arrête d'un coup tant que le Mangeur d'aubes est debout ; après, l'aube revient. Aucun calcul en plus : `nuit()` dans `painter.js`. Un combat n'est jamais sombre.
- **Interface fine** (demande de Romain) : petits textes et petites icônes, à l'échelle de la caméra reculée. Tailles en fin de `css/atelier.css`.
- **Fluidité** : les feuillages sont la moitié du coût (`inked()` dans `models.js` : les couleurs se calculent aux sommets, presque rien par point). Décor en matière légère (Lambert), du plus proche au plus lointain, monde en pause sous un menu. Toujours regarder l'écran après une mesure : un nuanceur cassé paraît rapide.
- **Les combats au cœur du coffre** (demande de Romain le 30 déc.) : le dernier palier gagné fixe seul le débit du coffre (`idleRates`), montré en haut de l'écran et à chaque victoire. L'**expérience** (`exp`) ne vient que des combats et du coffre, et ne sert qu'aux niveaux des personnages. Boucle : gagner un palier, le coffre se remplit plus vite, monter l'équipe, gagner le suivant.
- **Coffre** : peinture de Romain découpée par `tools/coffre.py` ; ses pastilles et son bouton servent de référence de style. Il est dans Récompenses (`arena-view.js`) ; les améliorations sont au Camp (`camp-view.js`).
- **Mises à jour d'un bloc** (`sw.js` écrit par `tools/build.mjs`) : une version complète à la fois, puis la page repart seule quand rien n'est en cours. Ne jamais revenir au « réseau d'abord » : le téléphone mélangeait deux versions.
- **Mini-carte** en haut à droite (`miniMap`), dans la boussole : même brume que la carte, losange orange = objectif.
- **Activités débloquées une par une** (`js/data/access-config.js`) selon les combats gagnés ; chaque arrivée s'affiche en grand (`.arrival`). Toute nouvelle activité y reçoit son seuil.
- **Combats fluides** (Romain, 31 déc. : « la vue est trop proche, pas assez fluide ») : même recul et même lumière qu'en balade ; en 3D, `advance()` dans `duel.js` fait courir chacun pour de vrai (les combattants au contact restent près de leur cible), `stand3()` n'ajoute qu'un court élan. Pas d'arrêt sur image ni de secousse sur les coups simples. Fin de combat = cartes, pas de modèles.
- **Combat dans le monde, en 3D** : `js/ui/duel.js` (gestes, caméra, clairière choisie par `arena()`), corps dans `js/ui3d/wardrobe.js` (légendes, Égarés, titans, tenues de métier), effets peints dans `js/ui3d/spells.js` (**jamais de forme géométrique**, décision de Romain). Les règles restent dans `battle.js`.
- **Dessin projeté sur le modèle** (idée de Romain) : `painting()` dans `people.js` (`art3d/peinte-*.webp`), écorces et roches de ses décors dans `models.js`. Aucun contour : les gens sont peints comme la carte.
- **Menu du monde** : toutes les activités s'ouvrent de partout ; aucun bouton ne téléporte au camp (décision de Romain).
- **Safari** : pas d'`await` au niveau d'un module ; tout passe par `js/ui3d/load.js`. Contrôle avec le moteur de Safari (WebKitGTK).
- **Premier biome = monde normal** : essences naturelles et couleurs vraies (`GROVES`, `js/ui/flora.js`). Les arbres fantastiques attendent un autre biome.
- **Prologue jouable** (idée de Romain) : cinq légendes surpuissantes apprennent les bases au joueur, puis tombent face au Mangeur d'aubes ; ce sont leurs échos que l'on appelle dans les Sphères (`js/ui/prologue.js`, `js/data/prologue.js`).
- **Guide** : un conseil par découverte, une seule fois, une phrase courte (`js/data/tutorial.js`, `js/ui/coach.js`). Toute nouvelle activité ajoute sa ligne.
- **Le décor réagit** (`js/ui/alive.js`) : plantes qui s'écartent, arbres qu'on secoue, papillons, oiseaux, poissons, saut de pierre en pierre sur les gués. Peu de choses, bien faites.
- **À venir, décidé par Romain** : une grande carte par zone, avec des lieux éloignés les uns des autres.
- **Un décor par biome, tiré de son world boss** (`BIOMES` dans `js/data/world-config.js`) ; ses 6 zones le partagent (les bosquets y varient les essences), les traces du boss augmentent vers lui. Dire « biome » et « zone », jamais « contrée ».
- **Uniquement des personnages humanoïdes** (décision de Romain : rien qui rappelle Pokémon). 60 pour la bêta dans `js/data/characters.js`, un par élément et par classe, avec nom, titre et ultime à lui. Ennemis : Égarés sans visage ; boss : titans humanoïdes (`js/data/foes.js`). Dire « personnage », jamais « créature » ni « type ».
- **Six éléments** : Terre, Air, Feu, Eau, Ombre, Lumière. Feu > Air > Terre > Eau > Feu ; Ombre et Lumière se craignent.
- Biome = 6 zones. L'histoire n'a pas de limite de temps ; les donjons ont des essais par jour ; un mini-boss contrôle la puissance entre deux zones.
- Systèmes à venir : `docs/SYSTEMES.md`.
- **Peu de texte, mais du texte quand il est utile** (Romain, précisé le 31 déc. : ni jamais, ni à éviter à tout prix) : icônes, chiffres, mots courts d'abord ; une phrase courte quand elle est essentielle pour comprendre. Toute explication va dans `more()` (« Détails », fermé par défaut, `js/ui/dom.js`) ou dans la fiche d'un objet. Pas de phrase d'aide sous un titre, pas de toast explicatif.
- **La carte du monde est une page du livre** (Romain, 31 déc. : dézoomer, voir les zones à suivre, plus d'impression d'image) : `js/ui/atlas.js`, dessinée en lavis et à l'encre depuis la vraie carte, sans photo. Glisser, pincer, double toucher ; zones fermées sous les nuages avec leur nom et leur palier, la suivante en pointillé orange. `lieux/carte.webp` ne sert plus qu'à la mini-carte.
- **La carte s'explore** (décision de Romain) : grande, en largeur, sentiers qui bifurquent, boucles et raccourcis, forêt dense, clairières cachées, rivières, ponts, passerelles et gués (`RIVERS`), une merveille par zone (`WONDERS`). `js/systems/terrain.js` construit tout depuis le centre de chaque zone. Rien ne se voit d'un coup d'œil : un puzzle est de la vieille pierre moussue loin du sentier, ses repères ne s'éveillent qu'en approchant. Un monument trouvé sert de point de voyage. Carte redessinée = `MAP_VERSION` + 1.
- Chaque zone se complète à 100 % : 6 puzzles, 8 lucioles, coffres, récoltes, détours (`js/data/explore-config.js`). Le pourcentage vaut **pour moitié la carte parcourue, pour moitié tout ce qui s'y trouve** (Romain, 31 déc.) ; ce partage ne s'affiche jamais (`progress()`, `roamed()` dans `explore.js`).
- **Tout se prend d'un geste** (Romain, 31 déc.) : plantes, pièces, lucioles, coffres ont leur bulle (Cueillir, Ramasser, Attraper, Ouvrir). Rien ne se ramasse en marchant dessus. Le héros se penche (`stoop()` dans `world-view.js`).
- **Puzzles dans le monde uniquement** : le personnage pousse, porte, tourne, marche. Pas de mini-jeu en fenêtre (réservés à de futurs événements).
- **Menus de jeu, pas de site** : écran plein cadre avec décor et sujet central, styles de `css/atelier.css`, ressources en icônes (`resIco`).
- Images : une autre IA les fournit, dossier `art/`, règles dans `docs/ART.md`. `node tools/build.mjs` met la liste à jour.

- **Hameau** (décision de Romain) : lieu de vie naturel, pas un rond de bâtiments. Place sous l'arbre-lanterne, clairières au bout de sentiers (`GLADES`, `HAMLET` dans `world-config.js`), habitants qui se promènent (`js/ui/villagers.js`), maisons décoratives bienvenues.
- **Rien de plat dans le monde** : tout objet a son modèle dans `js/ui3d/decor.js` (une fabrique par clé). Matières peintes (`brush`, `bark`), jamais lisses.
- **Invocation** : on entre dans un sanctuaire immense (`js/ui/hall.js`). Légendaires et mythiques entrent un par un, en grand.
- **Animation d'invocation** (décision de Romain) : vraie 3D en mouvement continu, jamais un défilement d'images. Déroulé, références et règles dans `docs/INVOCATION.md`. Les modèles viennent de ChatGPT, Claude les intègre.
- **Finesse automatique** : cinq paliers dans `world3d.js`, qui descendent et remontent ; contrôle des écrans avec `hold(0)`.
- **Rendu en une seule passe** (`world3d.js`) : pas d'effet plein écran, tons dans `CustomToneMapping`, ombres du décor cuites dans `art3d/ombres.webp` (`python3 tools/carte.py ombres` si la carte ou les plantes changent). Finesse visée : 3 points par point d'écran, jamais sous 1,9 sur téléphone.
- **Placer = glisser-déposer** (décision de Romain, `js/ui/drag.js`) : jamais « toucher puis remplacer ».
- **Déferlante** (idée de Romain, clé `vague`, `js/data/dungeons.js`) : combats à la chaîne, ressources à chaque victoire, coffre avec une arme épique ou légendaire tous les 50. Aucun « Enchaîner » sur les combats de la carte.
- **Victoire** : l'équipe danse face caméra, armes rangées. Jamais de sauts sur place.
- **Histoire écrite** (Romain a confié toute l'écriture à Claude le 29 déc.) : la vérité du monde, les voix et les règles sont dans `docs/HISTOIRE.md`, à lire avant d'écrire une seule phrase. Quêtes et habitants dans `story-config.js`, histoires des légendaires, souvenirs et échanges dans `tales-config.js`, paroles de boss dans `zones-config.js` (`say`). Chaque personnage parle à sa façon. Aucun mot ne donne de genre au joueur.
- **Histoire en mots simples** : qui on est, qui est l'ennemi, quoi faire. Pas de phrase énigmatique au début.
- **Plein écran iPhone** : hauteurs avec `var(--H)` (`fullHeight()` dans `dom.js`), jamais `100vh` ni `100dvh`.
- **Remise à zéro générale** : seulement si Romain la demande, `SEASON` + 1 dans `state.js`.

## Architecture
- Un système (`js/systems`) n'importe jamais `js/ui`. `battle.js` reste pur.
- Les chiffres vivent dans `js/core/formulas.js` et `js/data/`.
- Nouveau champ sauvegardé : `fresh()` et `hydrate()` dans `state.js`, plus une migration si le sens change. Une partie existante ne doit jamais être perdue.
- Tout texte venu du catalogue ou d'une sauvegarde passe par `esc()`.

## Typographie (choix de Romain)
- `--titre` Cinzel Decorative : grands titres, bannières, gros boutons.
- `--display`, `--font` Crimson Text (licence OFL) : noms, titres d'écran, boutons, pour coller aux images de Romain.
- `--mono` Alegreya Sans (licence OFL, chiffres alignés) : chiffres et statistiques.

## Contenu
- Univers, noms, personnages, classes et visuels 100 % originaux : rien de repris d'un autre jeu.
- Fantasy peinte et lumineuse, brume sombre, traits doux (voir `docs/DIRECTION.md`). Interface élégante, phrases simples, pas d'étiquettes en capitales.
