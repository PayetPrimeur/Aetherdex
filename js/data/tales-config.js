// Les histoires des personnages. Chaque légendaire a la sienne, en deux trouvailles cachées sur la carte ; elle ouvre son souvenir dans sa fiche.
// Règle : elles se vivent sans posséder le personnage. S'il est dans la collection, son écho ajoute un mot (own).
// after : quête à finir avant que la première trouvaille existe. at : clairières existantes, la carte n'est donc jamais redessinée.
// Une bulle : 110 caractères au plus. Un souvenir : 300 au plus (vérifié par les tests).
export const TALE_REWARD = { cles: 1, frags: 15 };
export const TALES = [
  /* 1. La Lisière pâle */
  { who: 'varoc', zone: 0, after: 'brouillon', title: 'La vaisselle du village', at: ['lisiere-coffre-0', 'mark-lisiere'], steps: [
    ['Une étagère, au milieu des bois. Chaque assiette est attachée avec de la ficelle.', 'Un mot est épinglé : « Varoc s\'entraîne le mardi. Rentrez les verres. »'],
    ['Une longue fente dans la terre. Elle s\'arrête net devant une porte.', 'Sur la porte, un enfant a gravé : « Il a dit pardon. Il a réparé la marche. »']],
    own: ['Je tape fort, c\'est tout ce que je sais faire. Alors j\'ai appris à m\'arrêter.'] },
  { who: 'ambrun', zone: 0, after: 'ravine', title: 'Pour l\'hiver de quelqu\'un', at: ['lisiere-coffre-1', 'lisiere-offrande'], steps: [
    ['Un pot de miel caché sous une racine. L\'étiquette dit : « Pour l\'hiver de quelqu\'un. »', 'Il est vide. Quelqu\'un en avait besoin.'],
    ['Vingt pots, vides et bien lavés. Dans chacun, on a laissé un petit mot.', 'Le dernier dit : « Ma fille a ri. Elle croyait manger du soleil. »']],
    own: ['Il m\'en reste un peu. Tends la main. Non, l\'autre. Celle qui est froide.'] },
  /* 2. Les Souches chantantes */
  { who: 'aldebrand', zone: 1, after: 'fausses', title: 'La route de l\'école', at: ['souches-coffre-0', 'mark-souches'], steps: [
    ['Un manteau immense, cloué à un arbre. Dans la doublure, des dizaines de prénoms d\'enfants.', 'En dessous : « Ici, on marchait derrière Aldebrand pour aller à l\'école. »'],
    ['Deux traces de bottes, enfoncées très profond. Il est resté là longtemps, sans bouger.', 'Devant, tout est arraché. Derrière, il y a encore un nid.']],
    own: ['Le vent finit par se lasser. Il suffit d\'avoir moins de choses à faire que lui.'] },
  { who: 'ivanelle', zone: 1, after: 'fausses', title: 'Déjà repartie', at: ['souches-coffre-1', 'souches-offrande'], steps: [
    ['Une chaise. Une tasse encore chaude. Personne.', 'Un mot, écrit très vite : « Désolée, je n\'ai pas pu rester. I. »'],
    ['Une boîte pleine de mots pareils. Des anniversaires, des mariages, des adieux.', 'Le dernier n\'a jamais été envoyé : « La prochaine fois, je m\'assois. »']],
    own: ['Hier, je suis restée assise trois minutes. C\'est mon record. Ne le répète pas.'] },
  /* 3. Le Gué sans fond */
  { who: 'nereval', zone: 2, after: 'barque', title: 'Les bottes au sec', at: ['gue-coffre-0', 'mark-gue'], steps: [
    ['Une cloche de bateau, sans bateau. Elle sonne une fois, toute seule.', 'Dans la vase, des traces de pas. Beaucoup. Elles sortent toutes de l\'eau.'],
    ['Des dizaines de bottes, propres, alignées au sec. Sur chaque paire, un prénom.', 'La plus petite étiquette est sur la plus grande paire : « Sorel ».']],
    own: ['On dit qu\'ils me suivent. Non. Je les raccompagne. Ce n\'est pas pareil.'] },
  { who: 'naelle', zone: 2, after: 'barque', title: 'Deux heures', at: ['gue-coffre-1', 'gue-offrande'], steps: [
    ['Une ardoise, coincée sous un rocher. « Une heure cinquante-neuf. » C\'est barré, avec rage.', 'En dessous, une autre écriture : « Respire, idiote. »'],
    ['Une deuxième ardoise. « DEUX HEURES ! » Et juste en dessous : « Et tu as raté le poisson. »', 'Quelqu\'un a dessiné le poisson. Il a l\'air très content.']],
    own: ['Le record, je m\'en moque. Sous l\'eau, c\'est le seul endroit où tout se tait.'] },
  /* 4. Le Champ des cairns */
  { who: 'celestin', zone: 3, after: 'pierres', title: 'Les petits défauts', at: ['cairns-coffre-0', 'mark-cairns'], steps: [
    ['Une boîte en or. L\'étiquette dit : « Saint Orfroy. Ronflait. »', 'Une autre, juste à côté : « Sainte Blandule. Trichait aux cartes. Très bien, d\'ailleurs. »'],
    ['Une boîte en bois, toute simple, posée plus haut que les autres. « Mon frère. Pas un saint. »', '« Avait peur de l\'orage. Est sorti quand même chercher le chien. »']],
    own: ['On écoute mieux un saint quand on sait qu\'il perdait ses clés, lui aussi.'] },
  { who: 'ombeline', zone: 3, after: 'pierres', title: 'La chanson à l\'envers', at: ['cairns-coffre-1', 'cairns-offrande'], steps: [
    ['Un berceau vide. Un fil noir y est accroché. Il bouge, comme si on tirait dessus, très loin.', 'Quelqu\'un chante tout bas. La chanson commence par la fin.'],
    ['Une pelote de fil noir, pleine de nœuds. « Peur de l\'eau. » « Peur du noir. » « Peur d\'être seul. »', 'Au bout, un nœud tout neuf. Il porte ton nom : {nom}. Il est déjà défait.']],
    own: ['Je ne donne pas les cauchemars. Je les retire. Il faut bien que je les garde quelque part.'] },
  /* 5. Les Vergers de cendre */
  { who: 'ardane', zone: 4, after: 'graines', title: 'Un, deux', at: ['cendres-coffre-0', 'mark-cendres'], steps: [
    ['Des pieds nus, imprimés dans la pierre fondue. Un pas. Deux pas.', 'À la place du troisième, un rond de cendre, large comme une maison.'],
    ['Une vieille affiche : « Ardane danse ce soir. » Une seule place était encore libre.', 'Au dos, à la main : « Viens, maman. Je ne ferai que deux pas, promis. »']],
    own: ['Tu veux voir le troisième ? Recule. Encore. Encore un peu. Non. Finalement, non.'] },
  { who: 'kessia', zone: 4, after: 'graines', title: 'La main noire', at: ['cendres-coffre-1', 'cendres-offrande'], steps: [
    ['Une maison de poupée, à moitié brûlée. Quelqu\'un l\'a sortie du feu, puis l\'a essuyée.', 'Sur le toit, il reste une trace de main, noire de suie.'],
    ['La même main noire sur une cage d\'oiseau, un violon, un portrait de mariage.', 'Au dos du portrait : « On a cru que c\'était vous, l\'incendie. Pardon. »']],
    own: ['Tout le monde m\'a vue sortir des flammes. Personne n\'a demandé pourquoi j\'y entrais.'] },
  /* 6. Le Seuil blanc */
  { who: 'theodora', zone: 5, after: 'seuil', title: 'Une étoile de plus', at: ['seuil-coffre-0', 'mark-seuil'], steps: [
    ['Une carte du ciel. On y a ajouté une étoile à l\'encre, un peu de travers.', 'À côté : « Pour Honorin. Il a eu une dure journée. »'],
    ['Une autre carte. Cinq étoiles reliées en forme de maison. Une sixième, toute seule, à l\'écart.', '« Je l\'efface, elle revient. Je crois qu\'elle voudrait rentrer. »']],
    own: ['Dis-moi une chose qui t\'a fait plaisir aujourd\'hui. Vite, il me reste un coin de ciel.'] },
  { who: 'belladone', zone: 5, after: 'seuil', title: 'L\'autre menthe', at: ['seuil-coffre-1', 'seuil-offrande'], steps: [
    ['Un jardin minuscule, très bien tenu. Trois panneaux : « Poison. » « Poison. » « Menthe. »', 'Et sous le dernier : « Non, pas celle-là. L\'autre menthe. »'],
    ['Un carnet. À gauche, ce que chaque plante abîme. À droite, ce que la même plante répare.', 'Dernière page : « Pour le chagrin, je cherche encore. »']],
    own: ['Goûte. Mais non, c\'est du sucre. Ah, si tu voyais ta tête.'] },
];

/** Souvenirs, lus dans la fiche. Les six amis s'ouvrent par l'histoire principale (memory dans story-config.js), les autres par leur histoire ci-dessus. */
export const MEMORIES = {
  liorelle: 'Elle répétait « j\'ai presque trouvé » à tout le monde, pour que personne n\'ait peur. Le dernier soir, elle l\'a dit encore, en marchant vers le monstre, un crayon derrière l\'oreille. Elle n\'avait rien trouvé. Elle était la seule à le savoir.',
  eolan: 'Sérévan corrigeait ses doigts sur la corde, sans un mot, puis sifflait deux notes quand la flèche touchait. Après sa mort, Éolan a visé un endroit d\'où personne ne revient. Il voulait savoir si, là-bas, quelqu\'un sifflerait.',
  ondeline: 'Son petit frère Sorel faisait flotter des bateaux en écorce dans les flaques. Le jour de la crue, elle lui a dit de l\'attendre. Depuis, elle soigne tout le monde, même ceux qui n\'ont rien demandé. Et elle ne dit plus jamais « attends-moi ».',
  orsalde: 'Elle avait peur de mourir. Elle ne l\'a dit qu\'à une seule personne, et elle a oublié qui. Cette personne avait répondu : « Alors pose ce bouclier cinq minutes. Je regarde la porte. » Elle avait dormi, pour une fois.',
  vaelric: 'Quand il était petit, sa sœur Maëra lui posait sur la tête une couronne en pâte à pain. La vraie, il l\'a fait fondre sans hésiter. Quand il passe la main dans ses cheveux, c\'est la farine qu\'il cherche.',
  sepharin: 'Il a écrit cinq amis pour qu\'on ne les oublie pas, et lui-même pour qu\'on l\'oublie. Il aurait dû brûler la page où leurs six prénoms se suivent. Il l\'a laissée sur la table, à sa place, à côté d\'une tasse ébréchée.',
  varoc: 'Un jour, sa lame a ouvert la terre jusqu\'à une maison où dormait une famille. La fente s\'est arrêtée à un pas de la porte. Depuis, avant chaque combat, il pose la même question, et il attend la réponse : « Il y a quelqu\'un derrière ? »',
  ambrun: 'Sous la montagne, il a trouvé un été entier, pris dans le miel. Un roi lui en a offert un palais. Il en met une cuillère dans sa lanterne, et le reste dans des pots, qu\'il cache là où les gens ont froid. Il ne signe jamais.',
  aldebrand: 'Chaque hiver, le vent fermait la route de l\'école. Aldebrand s\'est mis au milieu, dos à la tempête, et les enfants ont marché derrière lui. Ça devait durer une semaine. Il l\'a fait onze ans. Il connaît encore toutes ses tables.',
  ivanelle: 'Elle arrivait avant tout le monde et repartait avant les au revoir, parce qu\'elle ne savait pas les dire. Quand sa mère est tombée malade, elle a couru trois jours. Elle est arrivée à temps. Elle s\'est assise, et elle est restée.',
  nereval: 'La mer rend rarement les gens. Il descendait les chercher un par un, pour que les familles sachent. On lui disait que ça ne servait à rien, puisqu\'ils étaient morts. Il répondait : « Justement. Ils ont assez attendu. »',
  naelle: 'Sa sœur tenait le sablier et se moquait d\'elle. Deux heures sous l\'eau, une seule flèche, et un poisson qui court encore. Aujourd\'hui, Naëlle compte seule. Elle triche un peu, exprès. Elle attend que quelqu\'un râle.',
  celestin: 'On lui a confié mille saints, et une seule règle : n\'en parler qu\'avec respect. Alors il raconte tout, leurs colères, leurs ronflements, leurs blagues ratées. « Si on en fait des statues, dit-il, plus personne n\'osera leur ressembler. »',
  ombeline: 'Les enfants du village dormaient bien, et personne ne savait pourquoi. La nuit, elle attrapait leur cauchemar par un bout et l\'enroulait autour de ses doigts. Elle n\'a pas fermé l\'œil depuis des années. Elle dit qu\'elle n\'a pas sommeil.',
  ardane: 'Le feu la suivait comme un chien, et les salles étaient pleines. Un soir, emportée par les bravos, elle a fait le troisième pas. Tout le monde a pu sortir. Il n\'est rien resté du théâtre. Depuis, elle danse seule, dehors, et elle compte tout bas.',
  kessia: 'À chaque incendie, on la voyait partir dans la fumée. On a fini par l\'accuser. Elle n\'a jamais corrigé personne : le temps d\'expliquer, une autre maison brûlait. Elle a encore, dans sa poche, une liste de gens à aller voir.',
  theodora: 'Elle inventait des constellations pour un boulanger, une veuve, un enfant qui avait perdu une dent. Les savants riaient. Puis les étoiles ont bougé, un tout petit peu, pour suivre ses traits. Elle ne leur avait rien demandé.',
  belladone: 'On venait la voir en cachette, pour se venger de quelqu\'un. Elle écoutait, elle hochait la tête, elle donnait une fiole. C\'était toujours la même : une tisane pour dormir dix heures. Le lendemain, presque personne ne revenait.',
};

/** Sépharin et ses amis, une fois la vérité connue, si l'on possède les deux. Ils ne se reconnaissent pas. */
export const DUOS = {
  orsalde: [['Orsalde', 'Tu écris toujours, quand tu ne sais pas quoi dire ?'], ['Sépharin', 'Et toi, tu gardes toujours ce bouclier, même assise ?']],
  vaelric: [['Vaelric', 'Ta façon de parler m\'agace. J\'ai déjà dit ça à quelqu\'un.'], ['Sépharin', 'J\'espère qu\'il a continué.']],
  eolan: [['Éolan', 'Tu connais le bruit d\'une corde d\'arc. Ça se voit.'], ['Sépharin', 'Et toi, celui d\'une plume. On a dû s\'ennuyer au même endroit.']],
  ondeline: [['Ondeline', 'Tu as mauvaise mine. Je te fais du thé.'], ['Sépharin', 'Il sera affreux. Je ne sais pas comment je le sais. Merci.']],
  liorelle: [['Liorelle', 'J\'ai corrigé ma troisième ligne. Je voulais te la montrer. Pourquoi à toi ?'], ['Sépharin', 'Je ne sais pas. Mais montre.']],
};
