// Le prologue jouable. Les cinq héros se retrouvent ensuite dans les Sphères : ce sont leurs échos que l'on appelle.
/** Place dans l'équipe → identifiant (js/data/characters.js). 0 et 1 devant. */
export const LEGENDS = [501, 524, 518, 539, 553];        // Orsalde, Vaelric, Éolan, Ondeline, Liorelle
export const NIGHT = {
  // [phrase, image art/intro/scene-n]
  open: [['Le Mangeur d\'aubes dévore la lumière du monde. Là où elle s\'éteint, la brume avance.', 1], ['Cinq héros vont tenter de l\'arrêter. Ce soir, tu les diriges.', 2]],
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
  boss: 'Vous brillez si fort. J\'ai faim.',
  devour: 'La dernière aube',
  last: 'On a perdu. Mais un jour, quelqu\'un nous rappellera.',
  close: [['Les cinq héros sont tombés. Le monstre a éteint toutes les lanternes.', 1], ['Mais leur force n\'est pas morte. Elle dort dans des Sphères, et attend qu\'on la réveille.', 3], 'Cent ans plus tard, dans ton monde à toi.'],
};
