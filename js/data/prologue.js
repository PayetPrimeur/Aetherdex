// Le prologue jouable. Les cinq héros se retrouvent ensuite dans les Sphères : ce sont leurs échos que l'on appelle.
/** Place dans l'équipe → identifiant (js/data/characters.js). 0 et 1 devant. */
export const LEGENDS = [501, 524, 518, 539, 553];        // Orsalde, Vaelric, Éolan, Ondeline, Liorelle
export const NIGHT = {
  // [phrase, image art/intro/scene-n]
  open: [['Un monstre, le Mangeur d\'aubes, est venu prendre tous les matins du monde.', 1], ['Cinq amis partent l\'arrêter. Cette nuit, c\'est toi qui les diriges.', 2]],
  // Le placement, joué pour de vrai
  place: 'Cinq héros se battent ensemble. À toi de les placer.',
  front: 'Devant, deux places. Les coups tombent ici : mets les plus solides.',
  pick: 'Orsalde protège tout le groupe. Fais-la glisser devant.',
  second: 'Vaelric encaisse et frappe fort. À côté d\'elle.',
  back: 'Derrière, à l\'abri : ceux qui tirent, soignent ou frappent vite. Fais glisser les trois autres.',
  element: 'L\'ombre craint la lumière : Liorelle fera très mal. Chaque élément en domine un autre.',
  go: 'Ton équipe est prête. Lance le combat !',
  auto: 'Ils se battent seuls. En vert, la vie. En jaune, l\'énergie.',
  ult: 'Son énergie est pleine. Touche son portrait pour lancer son ultime.',
  focus: 'Touche un ennemi : toute l\'équipe le vise.',
  all: 'Il faiblit. Tous ensemble !',
  press: 'Tout le monde est prêt. Lance les ultimes !',
  boss: 'Rentrez chez vous. Je n\'ai pas le droit de m\'arrêter.',
  devour: 'La dernière aube',
  last: 'Attendez ! J\'avais presque trouvé.',
  close: [['Ils sont tombés cette nuit-là. Depuis, le matin ne vient plus, et la brume avance.', 1], ['Quelqu\'un a gardé leur histoire dans des Sphères. Il faut juste savoir les ouvrir.', 3], 'Cent ans plus tard, dans ton monde à toi.'],
};
