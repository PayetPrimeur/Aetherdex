// L'histoire : gardiens, personnages et quêtes. Ajouter un chapitre = une ligne dans CHAPTERS, ses personnages et ses quêtes.
// Trame longue : neuf terres, neuf gardiens. Chaque terre donne une classe, à mi-chemin ; les neuf gardiens réunis ouvriront l'Aube première.
export const GUARDIANS_TOTAL = 9;
export const CHAPTERS = [
  // from : palier à atteindre avant le gardien. level : palier dont il a la force.
  { id: 1, name: 'La terre pâle', boss: 'Le Mangeur d\'aubes', art: 'mangeur', type: 'ombre', from: 61, level: 103, time: 120, reward: { crystals: 300, cles: 10, aube: 3, larmes: 1, frags: 120, dust: 400 } },
];

// zone : -1 = campement, sinon rang de la zone. dx, dy : décalage depuis la Lanterne ou depuis l'entrée de la zone.
// cls, el, look : portrait provisoire (tenue de classe, élément, apparence comme dans characters.js).
export const NPCS = {
  ysee:   { name: 'Ysée',     job: 'Allumeuse',             zone: -1, dx: -112, dy: 212, cls: 'lanternier', el: 'feu', look: 'f 3 carre roux bandeau', idle: 'La flamme tient. Tant qu\'elle tient, nous aussi.' },
  tobin:  { name: 'Tobin',    job: 'Bûcheron sans forêt',   zone: 0, dx: 118, dy: 150, cls: 'ferrelune', el: 'terre', look: 'm 1 court brun barbe', idle: 'J\'ai compté les arbres ce matin. Il en manque encore un.' },
  nerine: { name: 'Nérine',   job: 'Accordeuse de souches', zone: 1, dx: -120, dy: 150, cls: 'chanteracine', el: 'terre', look: 'f 2 vagues vert oreilles', idle: 'Chut. Celle-ci dort en ré mineur.' },
  aldo:   { name: 'Aldo',     job: 'Passeur',               zone: 2, dx: 120, dy: 150, cls: 'corvarcher', el: 'eau', look: 'm 3 crane gris barbe chapeau', idle: 'Personne n\'a jamais touché le fond. Moi, j\'ai arrêté de chercher.' },
  corvane:{ name: 'Corvane',  job: 'Empileuse de pierres',  zone: 3, dx: -120, dy: 150, cls: 'ossuaire', el: 'terre', look: 'f 4 chignon gris', idle: 'Une pierre par nom. Il me reste beaucoup de noms.' },
  jorn:   { name: 'Jorn',     job: 'Gardien de verger',     zone: 4, dx: 120, dy: 150, cls: 'scribevoile', el: 'feu', look: 'm 1 long blanc paille', idle: 'La cendre, c\'est de la terre qui a oublié.' },
  eteint: { name: 'L\'Éteint', job: 'Ancien Appelé',        zone: 5, dx: -120, dy: 150, cls: 'passebrume', el: 'ombre', look: 'm 6 long gris capuche', idle: 'Je viens d\'une rue, moi aussi. Je ne sais plus laquelle.' },
};

// kind : mons (posséder n personnages), stage (atteindre le palier n), pick (ramasser n ressources dans la contrée),
//        find (trouver les lieux de spots dans la zone), exped (réussir l'expédition de la zone), lamp (rallumer sa lanterne), boss (vaincre le gardien du chapitre n).
// Dans tous les cas on revient ensuite parler au personnage.
export const QUESTS = [
  { id: 'compagnons', npc: 'ysee', kind: 'mons', goal: 5, title: 'Pas tout seul', todo: 'Appelle 5 compagnons au Cercle',
    ask: ['Tu tiens debout. C\'est déjà mieux que le précédent.', 'Tu ne te battras pas toi-même : ici, on appelle. Va au Cercle, à l\'ouest, et reviens avec cinq compagnons.'],
    end: ['Cinq, et aucun ne t\'a mordu. Le vieux Veilleur ne s\'était pas trompé.'], reward: { gold: 300 } },
  { id: 'sentier', npc: 'ysee', kind: 'stage', goal: 3, title: 'Le premier pas', todo: 'Gagne les 2 premiers combats du sentier',
    ask: ['Au nord, un sentier. La brume y a laissé des Égarés. Ils barrent le passage, et ils ne savent plus pourquoi.', 'Place les plus solides devant. Gagne deux combats, puis reviens me voir.'],
    end: ['Tu as vu ? La brume a reculé d\'un pas.', 'Neuf gardiens la soufflent, un par biome. Le nôtre s\'appelle le Mangeur d\'aubes. Commence par trouver Tobin, à la Lisière.'], reward: { cles: 1 } },

  { id: 'bois', npc: 'tobin', kind: 'pick', goal: 4, title: 'De quoi tenir la nuit', todo: 'Ramasse 4 ressources dans la Lisière pâle',
    ask: ['Un Appelé. Bon. Tu as des mains, au moins ?', 'Ramasse ce qui traîne dans la Lisière. Quatre trouvailles, et on fera un vrai feu.'],
    end: ['Ça brûlera jusqu\'au matin. S\'il y a un matin.'], reward: { dust: 60 } },
  { id: 'ravine', npc: 'tobin', kind: 'exped', goal: 1, title: 'La mèche', todo: 'Va au bout de la Ravine aux racines',
    ask: ['Chaque zone avait sa lanterne. La nôtre est éteinte, et on l\'a démontée pour la vendre.', 'La mèche est tombée dans la Ravine, à l\'ouest du sentier. En bas, on ne se repose pas : les tiens garderont leurs blessures.', 'Choisis bien ton chemin. Tu peux y retourner autant de fois qu\'il faut.'],
    end: ['Tu l\'as. Et tu as encore tous tes doigts.'], reward: { cles: 1, dust: 60 } },
  { id: 'lisiere', npc: 'tobin', kind: 'lamp', goal: 4, title: 'Une lumière de plus', todo: 'Réunis l\'huile et le verre, puis rallume la lanterne',
    ask: ['Il manque l\'huile, et le verre. L\'huile, ce sont les rôdeurs qui l\'ont, dans leur camp.', 'Le verre, c\'est Vieille-Écorce. Elle dort au bout du sentier, et rien n\'entame sa peau. Sauf le feu, le vent... et un bon ultime.', 'Si elle te résiste, passe par l\'Arche des profonds, au campement. On y revient plus fort.'],
    end: ['Écoute. Des feuilles. Ça faisait des années.', 'Plus haut, les souches chantent. Nérine te dira pourquoi c\'est mauvais signe.'], reward: { cles: 2 } },

  { id: 'fausses', npc: 'nerine', kind: 'find', goal: 3, title: 'Trois fausses notes', todo: 'Trouve les 3 souches qui chantent faux',
    ask: ['Tu entends ? Trois d\'entre elles chantent faux. La brume est dedans.', 'Approche-les et écoute. Tu sauras.'],
    spots: ['La souche répète ton nom, un ton trop bas.', 'Celle-ci fredonne la sonnerie d\'un téléphone. Le tien.', 'Un silence, puis une voix : « Il a faim de lumière. »'],
    end: ['Elle a dit ça ? Alors il se réveille.'], reward: { cles: 1 } },
  { id: 'souches', npc: 'nerine', kind: 'stage', goal: 11, title: 'Le chœur entier', todo: 'Libère les Souches chantantes, palier 10',
    ask: ['Tant que les Égarés piétinent mes racines, je ne peux pas les accorder.', 'Ouvre le chemin jusqu\'au gué. Je m\'occupe de la musique.'],
    end: ['Voilà. Un accord juste, de la première à la dernière.', 'Va voir Aldo, au gué. Et ne regarde pas l\'eau trop longtemps.'], reward: { cles: 2 } },

  { id: 'barque', npc: 'aldo', kind: 'find', goal: 2, title: 'La barque et la rame', todo: 'Retrouve la barque et la rame d\'Aldo',
    ask: ['Un passeur sans barque, c\'est juste un homme mouillé.', 'Elle a dérivé quelque part sur la rive. La rame aussi, mais pas au même endroit, évidemment.'],
    spots: ['La barque, retournée. Dessous, un réverbère miniature, encore tiède.', 'La rame. Quelqu\'un y a gravé des traits, un par traversée.'],
    end: ['Quarante traits. Quarante Appelés avant toi. J\'en ai ramené deux.'], reward: { cles: 1 } },
  { id: 'gue', npc: 'aldo', kind: 'stage', goal: 21, title: 'De l\'autre côté', todo: 'Libère le Gué sans fond, palier 20',
    ask: ['Je te fais passer, mais pas avec ces choses sur la berge.', 'Nettoie la rive jusqu\'au bout. Le voyage est offert.'],
    end: ['Quarante et un. Celui-là, je le grave en grand.'], reward: { cles: 2 } },

  { id: 'pierres', npc: 'corvane', kind: 'pick', goal: 8, title: 'Une pierre par nom', todo: 'Ramasse 8 ressources dans le Champ des cairns',
    ask: ['Chaque cairn est un Appelé. Je les empile pour que la brume ne les avale pas deux fois.', 'Aide-moi. Ramène huit choses de ce champ, peu importe lesquelles : tout ici leur appartenait.'],
    end: ['Merci. Je n\'empilerai pas le tien. Pas avant longtemps.', 'Sous le plus vieux, il y avait ceci. Un pavois. Elle disait qu\'il choisirait quelqu\'un.', 'Porte-le autant que tu veux. Ta première flamme ne s\'éteindra pas pour autant.'], reward: { dust: 150 } },
  { id: 'cairns', npc: 'corvane', kind: 'stage', goal: 36, title: 'Le repos des cairns', todo: 'Libère le Champ des cairns, palier 35',
    ask: ['La nuit, quelque chose renverse mes pierres.', 'Trouve ce que c\'est, jusqu\'au bout du champ. Et finis-en.'],
    end: ['Cette nuit, rien n\'est tombé.', 'Plus au nord, tout a brûlé. Il reste un gardien. Il est têtu, tu vas l\'aimer.'], reward: { cles: 3 } },

  { id: 'graines', npc: 'jorn', kind: 'find', goal: 3, title: 'Trois graines', todo: 'Trouve 3 graines sous la cendre',
    ask: ['On me dit : pars, il n\'y a plus rien. Je réponds : il y a trois graines.', 'Je les ai enterrées avant l\'incendie. Je ne sais plus où. Tu cherches avec moi ?'],
    spots: ['Une graine noire, dure comme un caillou. Elle est tiède.', 'Celle-ci a déjà une racine, fine comme un cheveu.', 'La dernière brille un peu. Quelqu\'un l\'a gardée au chaud.'],
    end: ['Trois. Je le savais. Dans dix ans, tu mangeras une pomme.'], reward: { frags: 25 } },
  { id: 'cendres', npc: 'jorn', kind: 'stage', goal: 51, title: 'Un verger, un jour', todo: 'Libère les Vergers de cendre, palier 50',
    ask: ['Pour que ça pousse, il faut que plus rien ne marche dessus.', 'Dégage-moi ce verger, rangée par rangée.'],
    end: ['Regarde, là. C\'est vert. C\'est petit, mais c\'est vert.', 'Après moi, c\'est le Seuil. Celui qui y vit était comme toi. Sois gentil avec lui.'], reward: { cles: 3 } },

  { id: 'seuil', npc: 'eteint', kind: 'stage', goal: 61, title: 'Le Seuil blanc', todo: 'Traverse le Seuil blanc, palier 60',
    ask: ['Encore un. J\'étais le quarantième.', 'Je suis arrivé jusqu\'à lui, et j\'ai eu peur. Ma flamme est restée là-haut.', 'Ouvre la voie jusqu\'au bout du Seuil. Je te dirai ce que je sais.'],
    end: ['Tu es allé plus loin que moi.'], reward: { cles: 3 } },
  { id: 'mangeur', npc: 'eteint', kind: 'boss', goal: 1, title: 'Le Mangeur d\'aubes', todo: 'Affronte le Mangeur d\'aubes, au bout du Seuil',
    ask: ['Il ne garde pas la nuit. Il mange les matins, un par un, depuis toujours.', 'Il est fait de terre et de regrets. L\'eau et les plantes l\'useront.', 'Va. Et si tu trouves ma flamme, garde-la.'],
    end: ['Le soleil. Je l\'avais oublié, lui aussi.', 'Il en reste huit, dans huit autres biomes. On dit que les neuf tenaient une porte fermée, tout en haut.', 'Mais ça, c\'est pour plus tard. Ce matin est à toi.'], reward: { cles: 5, aube: 2 } },
];
