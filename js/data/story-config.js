// L'histoire : gardiens, personnages et quêtes. Ajouter un chapitre = une ligne dans CHAPTERS, ses personnages et ses quêtes.
// Trame longue : neuf terres, neuf gardiens. Chaque terre donne une classe, à mi-chemin ; les neuf gardiens réunis ouvriront l'Aube première.
export const GUARDIANS_TOTAL = 9;
export const CHAPTERS = [
  // from : palier à atteindre avant le gardien. level : palier dont il a la force.
  { id: 1, name: 'La terre pâle', boss: 'Le Mangeur d\'aubes', art: 'mangeur', type: 'ombre', from: 61, level: 103, time: 120, reward: { crystals: 300, cles: 10, aube: 3, larmes: 1, frags: 120, dust: 400 },
    say: ['Rentre chez toi. Si je m\'arrête, la porte s\'ouvre.', 'Cent ans de matins... Je n\'en ai regardé aucun.'] },
];

// zone : -1 = la ville, sinon rang de la zone. dx, dy : en ville seulement, décalage depuis la Lanterne.
// idle : ce qu'il dit sans quête à donner. [avant, une fois ses quêtes finies, après le retour du matin]
// cls, el, look : portrait provisoire (tenue de classe, élément, apparence comme dans characters.js).
export const NPCS = {
  ysee:   { name: 'Ysée',     job: 'Allumeuse',             zone: -1, dx: -112, dy: 212, cls: 'lanternier', el: 'feu', look: 'f 3 carre roux bandeau',
    idle: ['La flamme tient. Tant qu\'elle tient, nous aussi. Tu as mangé, au moins ?', 'Basile faisait des brioches le dimanche. J\'allume son four quand même, ça réchauffe tout le monde.', 'Basile est rentré ! Il a oublié son nom, mais il a demandé où était la farine. Tu te rends compte ?'] },
  hugon:  { name: 'Hugon',    job: 'Sonneur du beffroi',    zone: -1, dx: 285, dy: -414, cls: 'ferrelune', el: 'air', look: 'm 5 court gris barbe',
    idle: ['HEIN ? Ah. Non, l\'horloge est pas cassée. Elle attend. C\'est pas pareil.', 'Je les compte tous les soirs, tes lanternes. TOUTES ALLUMÉES. J\'en dors presque.', 'TU L\'AS ENTENDUE ? J\'ai cassé la corde ! Soixante coups ! Ma plus belle corde !'] },
  tobin:  { name: 'Tobin',    job: 'Bûcheron sans forêt',   zone: 0, cls: 'ferrelune', el: 'terre', look: 'm 1 court brun barbe',
    idle: ['411. Il en manque toujours un. Me parle pas, je perds le fil.', '412. Je recompte quand même. Pour le plaisir.', 'J\'ai vu le matin. En entier. C\'est long. J\'ai bien aimé.'] },
  nerine: { name: 'Nérine',   job: 'Accordeuse de souches', zone: 1, cls: 'chanteracine', el: 'terre', look: 'f 2 vagues vert oreilles',
    idle: ['Chut. Celle-ci dort en ré mineur.', 'Elles chantent juste, maintenant. Même la vieille, là, qui fait semblant de dormir.', 'Le soleil a fait un bruit en se levant. Tout petit. Je cherche encore la note.'] },
  aldo:   { name: 'Aldo',     job: 'Passeur',               zone: 2, cls: 'corvarcher', el: 'eau', look: 'm 3 crane gris barbe chapeau',
    idle: ['Personne n\'a jamais touché le fond. Moi, j\'ai arrêté de chercher. On respire mieux.', 'Le petit bateau est reparti. Tout droit, pour une fois. Je l\'ai regardé longtemps.', 'Du soleil couché sur l\'eau. Mon grand-père m\'en parlait. Je croyais qu\'il exagérait.'] },
  corvane:{ name: 'Corvane',  job: 'Empileuse de pierres',  zone: 3, cls: 'ossuaire', el: 'terre', look: 'f 4 chignon gris',
    idle: ['Une pierre par nom. On peut se tromper de pierre. Pas de nom.', 'Trente-sept cairns. J\'aimerais que ce nombre ne bouge plus. Fais attention à toi.', 'À l\'aube, les cairns ont une ombre très longue. On dirait qu\'ils se lèvent.'] },
  jorn:   { name: 'Jorn',     job: 'Gardien de verger',     zone: 4, cls: 'scribevoile', el: 'feu', look: 'm 1 long blanc paille',
    idle: ['On me dit que rien ne pousse dans la cendre. On me dit beaucoup de choses.', 'La troisième graine ? Elle arrive. Si, si. Elle est timide, c\'est tout.', 'La troisième est sortie ! Je l\'avais dit, ou je ne l\'avais pas dit ? Je l\'avais dit !'] },
  eteint: { name: 'L\'Éteint', job: 'Ancien Appelé',        zone: 5, cls: 'passebrume', el: 'ombre', look: 'm 6 long gris capuche',
    idle: ['Un code à quatre chiffres. Le premier, c\'est un 4. Ou un 7. J\'y étais presque, là.', 'Je n\'ai pas couru. Tu as remarqué ? Cette fois, je n\'ai pas couru.', '4712. Je le dis tout haut, des fois. Juste pour l\'entendre.'] },
};

// kind : mons (posséder n personnages), stage (atteindre le palier n), pick (ramasser n ressources dans la contrée),
//        find (trouver les lieux de spots dans la zone), exped (réussir l'expédition de la zone), lamp (rallumer sa lanterne), boss (vaincre le gardien du chapitre n).
// at : clairières existantes où poser les lieux de spots, sans redessiner la carte. Sans at, la carte leur fait une place.
// own : [personnage, ses phrases], dites à la fin si le joueur l'a dans sa collection. memory : le souvenir qui s'ouvre dans la fiche (tales-config.js).
// {nom} devient le nom du héros. Une bulle : 110 caractères au plus (vérifié par les tests).
// Dans tous les cas on revient ensuite parler au personnage.
export const QUESTS = [
  /* ---------- Hautelampe, la ville du départ ---------- */
  { id: 'ville', npc: 'ysee', kind: 'find', goal: 4, title: 'Le tour de la ville', todo: 'Visite les 4 lieux de Hautelampe',
    ask: ['Te voilà ! Tu trembles. Moi, c\'est Ysée. Et ici, c\'est Hautelampe, la dernière ville encore éclairée.', 'Dehors, il y a la brume. Elle prend les gens. Ils oublient tout, même leur visage, et ils nous attaquent.', 'Fais le tour pendant que la soupe chauffe. Le four, les statues, le beffroi, le sanctuaire. Tu me raconteras ?'],
    spots: ['Le four de Basile. Il est chaud, et il est vide. Sur la porte, un mot : « Je reviens dimanche. »', 'L\'horloge s\'est arrêtée sur six heures. Dessous, quelqu\'un a gravé : « le dernier matin ».', 'Les cinq de la dernière nuit. À côté, un sixième socle, vide. Son nom a été gratté, avec soin.', 'Une coupole pleine d\'étoiles. Derrière la porte, quelqu\'un fredonne. Puis se tait.'],
    end: ['Alors, elle te plaît ? Avant, les jours de marché, on ne pouvait pas poser un panier par terre.', 'Un sixième socle ? Il a toujours été là. On pose les seaux dessus. Tu veux du pain avec ta soupe ?'], reward: { gold: 200 } },
  { id: 'compagnons', npc: 'ysee', kind: 'mons', goal: 5, title: 'La soupe pour cinq', todo: 'Appelle 5 compagnons au sanctuaire',
    ask: ['Ce fredonnement, derrière la porte, je l\'entends aussi. Ce sont les héros d\'autrefois. Ils dorment.', 'Et toi, tu peux les réveiller ! Appelles-en cinq au sanctuaire, tu veux bien ? Je mets la table.'],
    end: ['Cinq ? Mais asseyez-vous, voyons, vous êtes gelés ! La soupe est pour trois, on va s\'arranger.', 'Passe-moi les carottes. Et mange aussi, toi. On ne sauve personne le ventre vide.'], reward: { gold: 300 } },
  { id: 'lampes', npc: 'hugon', kind: 'find', goal: 3, verb: 'Rallumer', title: 'Trois dents qui manquent', todo: 'Rallume 3 lanternes dans les rues',
    ask: ['HEIN ? Ah, un Appelé. Parle fort. Trente ans de cloche, ça use l\'oreille.', 'Trois lanternes sont mortes, dans les rues. Vu d\'en haut, on dirait une bouche à qui il manque des dents.', 'Moi, j\'ai les genoux qui sonnent plus fort que la cloche. TU Y VAS ?'],
    spots: ['La mèche prend. Derrière un volet, quelqu\'un applaudit. Le volet se referme aussitôt.', 'Sur le verre, un prénom écrit au doigt : Basile. La suie l\'a gardé tout ce temps.', 'La flamme hésite, puis monte. Là-haut, au beffroi, la cloche répond. Une seule fois.'],
    end: ['Je les vois. Toutes les trois. Ma femme disait qu\'une ville, ça se compte en fenêtres.', 'Le jour où le matin revient, je sonne jusqu\'à casser la corde. Allez, file. Ysée te cherche.'], reward: { gold: 200, cles: 1 } },
  { id: 'sentier', npc: 'ysee', kind: 'stage', goal: 3, title: 'Le grand au tablier', todo: 'Gagne 2 combats sur le sentier',
    ask: ['Tu as vu la nuit finir d\'un coup ? Il n\'y a plus de matin. Le Mangeur d\'aubes les prend tous.', 'Il se cache loin, au bout de six zones de brume. Mais on peut commencer par le sentier, au nord.', 'Ceux qui t\'attaqueront, on les appelle les Égarés. Ce sont des gens d\'ici, tu sais.', 'S\'il y en a un grand, avec un tablier, vas-y doucement. C\'est Basile. C\'était notre boulanger.'],
    end: ['Tu ne l\'as pas vu ? Non. Ce n\'est pas grave. Je garde son four propre, de toute façon.', 'Va voir Tobin, dans la Lisière. Il grogne, mais il sait rallumer la première lanterne.'], reward: { cles: 1 } },

  /* ---------- 1. La Lisière pâle : Liorelle ---------- */
  { id: 'bois', npc: 'tobin', kind: 'pick', goal: 4, title: 'Six bûches', todo: 'Ramasse 4 ressources dans la Lisière',
    ask: ['Un Appelé. Bon. J\'avais demandé une scie.', 'Ramasse quatre trucs dans la Lisière. De l\'utile. Moi, je m\'occupe du feu.'],
    end: ['Pose ça là. Assieds-toi. Non, pas sur celle-là.', 'Six bûches autour du feu, oui. Et je vis seul. Mon père en mettait six. Son père aussi.', 'Je sais pas pourquoi. On met six bûches, c\'est tout.'], reward: { dust: 60 } },
  { id: 'brouillon', npc: 'tobin', kind: 'find', goal: 3, title: 'Presque trouvé', todo: 'Retrouve 3 feuilles dans la Lisière',
    ask: ['Ce papier ? Il était coincé dans un vieux tronc. Ça brûle mal. Y a que des chiffres dessus.', 'Pourquoi tu me regardes comme ça ? C\'était important ?', 'Le vent m\'en a pris trois feuilles. Cherche à la Porte de sève et dans les clairières. Et pas un mot à Ysée.'],
    at: ['mark-lisiere', 'lisiere-coffre-0', 'lisiere-coffre-1'],
    spots: ['« Si la porte a faim, on peut peut-être lui donner autre chose que nos matins. » C\'est souligné trois fois.', '« Vérifie ta troisième ligne. » Cette note-là, dans la marge, est d\'une autre main.', '« J\'ai presque trouvé. Ne rien dire aux autres, pas encore. » Le calcul s\'arrête au milieu.'],
    end: ['C\'est signé Liorelle. Celle de la dernière nuit ? Celle des chansons ?', 'Alors elle cherchait encore. Elle avait pas la réponse, et elle y est allée quand même.', 'Garde-les, ces feuilles. J\'ai du bois à fendre.'],
    own: ['liorelle', ['C\'est mon écriture ! Mais la note, dans la marge, non. Celle-là n\'est pas de moi.', 'Et elle a raison, en plus. Ma troisième ligne est fausse. Vite, un crayon !']], memory: 'liorelle', reward: { dust: 60 } },
  { id: 'ravine', npc: 'tobin', kind: 'exped', goal: 1, title: 'La mèche', todo: 'Va au bout de la Ravine aux racines',
    ask: ['Ma lanterne est morte. Mon cousin a vendu les morceaux. On n\'en reparlera pas.', 'La mèche est tombée dans la Ravine. En bas, pas de repos. Les blessures, tu les gardes.', 'Y a une voix, au fond. Elle demande ton prénom. Tu réponds pas.'],
    end: ['T\'as la mèche. Et tu sais encore comment tu t\'appelles. Bien.', 'Mon cousin, il a répondu, lui.', 'Enfin. Donne, que je la fasse sécher.'], reward: { cles: 1, dust: 60 } },
  { id: 'lisiere', npc: 'tobin', kind: 'lamp', goal: 4, title: 'Le compte est bon', todo: 'Réunis huile et verre, rallume la lanterne',
    ask: ['Il manque l\'huile et le verre. L\'huile, c\'est les rôdeurs. Leur camp est pas loin du sentier.', 'Le verre, c\'est Vieille-Écorce. Elle gardait la forêt, avant. C\'est elle qui m\'a appris à compter.', '412 arbres. Elle les connaissait tous. Moi j\'en trouve 411, et je recommence.', 'Son écorce craint le feu, le vent et les ultimes. Fais vite. S\'il te plaît.'],
    end: ['T\'entends ? Des feuilles. Ça faisait des années.', 'J\'ai recompté. 412. Y a une pousse, là où elle est tombée.', 'Bon. Va voir Nérine, plus haut. Elle parle aux souches. Chacun son truc.'], reward: { cles: 2 } },

  /* ---------- 2. Les Souches chantantes : Éolan ---------- */
  { id: 'fausses', npc: 'nerine', kind: 'find', goal: 3, title: 'Trois fausses notes', todo: 'Écoute 3 souches qui chantent faux',
    ask: ['Chut... Tu les entends ? Ici, les arbres coupés chantent ce qu\'ils ont entendu, il y a longtemps.', 'Trois d\'entre eux chantent un air que je ne connais pas. Va tout près. Écoute pour moi.'],
    spots: ['Deux notes sifflées, une haute, une basse. Comme pour dire : « Bravo, tu as visé juste. »', 'La sonnerie d\'un téléphone. C\'est la tienne. Il est pourtant resté chez toi.', 'Des gens chantent autour d\'une table. Cinq voix s\'arrêtent. Une sixième finit la chanson.'],
    end: ['Deux notes sifflées ? C\'est l\'air d\'Éolan, l\'archer. Il s\'asseyait tout en haut, là où l\'on entend loin.', 'Quelqu\'un lui avait appris à tirer, et sifflait quand il touchait. Un jour, plus personne n\'a sifflé.', 'Moi, je garde l\'air au chaud. On ne sait jamais qui viendra le chercher.'],
    own: ['eolan', ['Sérévan sifflait comme ça. Je l\'avais oublié. Presque.', 'Ma flèche vole encore, tu sais. Je la sens. Je ne sais plus pourquoi je l\'ai tirée.']], memory: 'eolan', reward: { cles: 1 } },
  { id: 'souches', npc: 'nerine', kind: 'stage', goal: 11, title: 'Le chœur entier', todo: 'Libère les Souches, jusqu\'au palier 10',
    ask: ['Il y a un chœur, plus loin. Il est beau, et il est vide. Ce sont des gens qui n\'ont plus de mots.', 'Fais-les taire doucement, jusqu\'au gué. Ensuite, j\'accorderai ce qui reste.'],
    end: ['Oh... Tu entends ? Elles respirent. Une par une.', 'Quand tout s\'est tu, quelqu\'un a repris la dernière note. Juste derrière moi. Il n\'y avait personne.', 'Va au gué. Aldo t\'attend. Enfin, Aldo attend toujours.'], reward: { cles: 2 } },

  /* ---------- 3. Le Gué sans fond : Ondeline ---------- */
  { id: 'barque', npc: 'aldo', kind: 'find', goal: 2, title: 'La barque et la rame', todo: 'Retrouve la barque et la rame d\'Aldo',
    ask: ['Prends ton temps. La rivière, elle, n\'a pas pris le sien : elle est partie avec ma barque.', 'Et avec ma rame. Pas au même endroit, ce serait trop gentil. Tu regarderais sur la rive ?'],
    spots: ['La barque, retournée. Dessous, un petit bateau en écorce, très vieux. Quelqu\'un l\'a gardé au sec.', 'La rame. Quarante traits gravés dans le bois, par plusieurs mains. Le dernier est le plus net.'],
    end: ['Quarante traits, un par Appelé. Cette rame passe de passeur en passeur depuis cent ans.', 'Moi, j\'en ai emmené cinq. J\'en ai ramené deux. Je ne compte pas ça comme une réussite.', 'Le petit bateau, laisse-le-moi. On le remet à l\'eau chaque année, pour le frère d\'Ondeline.'], reward: { cles: 1 } },
  { id: 'gue', npc: 'aldo', kind: 'stage', goal: 21, title: 'Attends-moi là', todo: 'Libère le Gué, jusqu\'au palier 20',
    ask: ['Il s\'appelait Sorel. Il avait des bottes trop grandes. Un jour de pluie, l\'eau s\'est mise à monter.', 'Ondeline lui a dit : « Attends-moi là, je reviens te chercher. » L\'eau est allée plus vite qu\'elle.', 'Après ça, elle a soigné tout le monde. Tout le monde, tu comprends ? Elle ne savait plus s\'arrêter.', 'Libère la rive jusqu\'au bout. Dame Vase est là-bas. Elle aussi, elle cherche quelqu\'un.'],
    end: ['L\'eau s\'est calmée. Viens voir. Penche-toi un peu.', 'Six ombres, au fond. Six. Et maintenant, cinq. Tu l\'as vu aussi, ou ce sont mes yeux ?', 'Allez. Un quarante et unième trait. Celui-là, je le grave pour toi et tous ceux qui sont venus avec toi.'],
    own: ['ondeline', ['Une tasse pour chacun. Un, deux, trois, quatre, cinq, six. Non. Cinq. On était cinq.', 'C\'est drôle. J\'ai gardé une place, et je ne sais plus pour qui.']], memory: 'ondeline', reward: { cles: 2 } },

  /* ---------- 4. Le Champ des cairns : Orsalde ---------- */
  { id: 'pierres', npc: 'corvane', kind: 'pick', goal: 8, title: 'Une pierre par nom', todo: 'Ramasse 8 ressources dans le Champ',
    ask: ['Quarante Appelés sont passés. Il y a trente-sept cairns ici. Un pour chaque personne jamais revenue.', 'Ici, c\'est Julien. Il avait gardé ses clés de maison. Là, c\'est Inès. Elle chantait faux, et fort.', 'Leurs affaires sont restées dans le champ. Rapporte-m\'en huit. Je saurai à qui les rendre.'],
    end: ['La montre est à Karim. Le gant, à Louise. Merci. Ils ont presque tout, maintenant.', 'Sous le plus vieux cairn, il y avait ce pavois. C\'est celui d\'Orsalde. Elle est tombée en le tenant.', 'Prends-le. Elle n\'aurait pas aimé qu\'il reste couché.'], reward: { dust: 150 } },
  { id: 'cairns', npc: 'corvane', kind: 'stage', goal: 36, title: 'Le nom gratté', todo: 'Libère le Champ, jusqu\'au palier 35',
    ask: ['La nuit, quelqu\'un défait mes cairns et recompte chaque pierre. Je l\'entends d\'ici.', 'Il tenait le registre du village. Un jour, il a oublié d\'y inscrire quelqu\'un. Il ne s\'en est pas remis.', 'Va jusqu\'au bout du champ. Il est fatigué. Il faut que quelqu\'un lui dise que c\'est fini.'],
    end: ['Cette nuit, rien n\'est tombé. Alors j\'ai nettoyé la pierre qui était sous le pavois.', 'Orsalde, Vaelric, Éolan, Ondeline, Liorelle. Et un sixième nom. Celui-là est gratté.', 'On ne gratte pas un nom par accident. C\'est long. Il faut le vouloir.', 'Plus au nord, c\'est chez Jorn. Dis-lui que j\'attends toujours mes pommes.'],
    own: ['orsalde', ['Je ne lâche jamais mon pavois. Pourtant, je me revois le poser. Quelqu\'un me l\'avait demandé.', 'Quelqu\'un à qui je ne savais pas dire non. Bon. Reste derrière moi.']], memory: 'orsalde', reward: { cles: 3 } },

  /* ---------- 5. Les Vergers de cendre : Vaelric ---------- */
  { id: 'graines', npc: 'jorn', kind: 'find', goal: 3, title: 'Trois graines', todo: 'Trouve 3 graines sous la cendre',
    ask: ['On t\'a dit qu\'il n\'y avait plus rien ici ? Eh bien si. Il y a trois graines. Je les ai enterrées.', 'Où ça ? Bonne question ! Six ans que je cherche. À deux, on ira plus vite. Allez, allez.'],
    spots: ['Une graine noire, dure comme un caillou. Elle est tiède.', 'Une graine, avec une racine fine comme un cheveu. À côté, un morceau de couronne fondue.', 'Pas de graine. Une lettre à moitié brûlée, sans adresse. « Je sais qu\'ils me le reprocheront. »'],
    end: ['Deux graines ? Non, trois. La troisième viendra. Elle est timide, c\'est tout.', 'La couronne, c\'est celle de Vaelric. Un roi qui a tout perdu, et qui parlait fort pour qu\'on l\'oublie.', 'La lettre, je l\'ai lue. J\'aurais préféré une graine.'],
    own: ['vaelric', ['Maëra me faisait des couronnes en pâte à pain. J\'en avais plein les cheveux. C\'était ma sœur.', 'Et cette lettre ! J\'ai envie de cogner celui qui l\'a écrite. Et de le serrer fort. C\'est absurde.']], memory: 'vaelric', reward: { frags: 25 } },
  { id: 'cendres', npc: 'jorn', kind: 'stage', goal: 51, title: 'Une lettre sans adresse', todo: 'Libère les Vergers, jusqu\'au palier 50',
    ask: ['Écoute ça. « La porte a faim. Si elle ne mange pas, elle s\'ouvre. Alors je lui donne les matins. »', '« Je décide seul. Les autres auraient dit non. » Et pas de nom ! Quelqu\'un a choisi pour nous tous !', 'Eh bien moi, je plante quand même. Dégage-moi ces rangées jusqu\'au bout. Ça va pousser, je te dis.'],
    end: ['Là ! C\'est vert ! C\'est minuscule, mais c\'est vert ! Qu\'est-ce que je disais ?', 'Dis à Corvane qu\'elle aura ses pommes. Dans dix ans. Dix ans, ce n\'est rien du tout.', 'Après chez moi, c\'est le Seuil. Celui qui y vit vient de ton monde. Parle-lui doucement.'], reward: { cles: 3 } },

  /* ---------- 6. Le Seuil blanc : Sépharin ---------- */
  { id: 'seuil', npc: 'eteint', kind: 'stage', goal: 61, title: 'Le quarantième', todo: 'Traverse le Seuil, jusqu\'au palier 60',
    ask: ['Tu viens d\'une ville ? Moi aussi. Il y avait un code, en bas de l\'immeuble. Je le cherche tout le temps.', 'J\'étais le quarantième. Je suis arrivé devant lui, et j\'ai couru. Ma flamme est restée là-haut.', 'Ouvre la voie jusqu\'au bout du Seuil. Je t\'attends ici. Je ne pars pas, cette fois.'],
    end: ['Je n\'ai pas bougé. Bon, j\'ai reculé un peu. Mais je suis revenu.'], reward: { cles: 3 } },
  { id: 'sieges', npc: 'eteint', kind: 'find', goal: 3, title: 'Six sièges', todo: 'Regarde la table, sous l\'Arche d\'aurore',
    ask: ['Avant d\'aller le voir, passe sous l\'Arche d\'aurore. Il y a une table, avec des sièges autour.', 'J\'ai mangé là, un soir, tout seul. J\'ai pleuré, et je n\'ai jamais compris pourquoi. Compte les sièges.'],
    at: ['mark-seuil', 'mark-seuil', 'mark-seuil'],
    spots: ['Six sièges. Sur la table, cinq tasses, un prénom sous chacune. Orsalde. Vaelric. Éolan. Ondeline. Liorelle.', 'La sixième tasse est ébréchée. Dessous, on a gravé : « Comme ça, on saura toujours laquelle est à toi. »', 'Une plume, et une page. Leurs six prénoms, côte à côte. Le dernier n\'est pas gratté : Sépharin.'],
    end: ['Il y a un texte au dos. « Ils sont partis se battre. Moi, je fermais la porte. Ils en sont morts. »', '« Derrière, il y a tous nos morts. Ils veulent rentrer. Chacun prendrait la place d\'un vivant. »', '« J\'ai mis mes amis dans des Sphères. Puis je me suis effacé de leur mémoire. Qu\'ils ne me cherchent pas. »', 'Le vieux Veilleur disait « Sépharin » en dormant. Il était aveugle. On n\'efface pas une voix.'],
    own: ['sepharin', ['C\'est bien mon écriture. Je ne me souviens pas d\'eux. C\'est donc que ça a marché.', 'Relis-moi les prénoms, s\'il te plaît. Lentement.']], memory: 'sepharin', reward: { cles: 2 } },
  { id: 'mangeur', npc: 'eteint', kind: 'boss', goal: 1, title: 'Le Mangeur d\'aubes', todo: 'Affronte le Mangeur, au bout du Seuil',
    ask: ['Il donne nos matins à la porte, pour qu\'elle reste fermée. S\'il tombe, elle tiendra moins bien.', 'Mais il reste huit gardiens pour la tenir. Et sans matin, les gens finissent tous dans la brume.', 'La dernière fois, quelqu\'un a choisi seul. Là, on est plusieurs. Vas-y. Je marche derrière toi.'],
    end: ['C\'est orange. J\'avais oublié que c\'était orange. Chez moi, ça tapait dans la vitre de la cuisine.', '4712. C\'est le code de l\'immeuble. 4712 ! Je me souviens de ma rue !', 'Attends. Derrière la porte, on a sifflé deux notes. Et maintenant, une voix dit : « {nom}. »', 'Pourquoi quelqu\'un de l\'autre côté connaît-il ton nom ?'], reward: { cles: 5, aube: 2 } },
];
