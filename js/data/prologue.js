// Le prologue jouable. Les cinq héros se retrouvent ensuite dans les Sphères : ce sont leurs échos que l'on appelle.
/** Place dans l'équipe → identifiant (js/data/characters.js). 0 et 1 devant. */
export const LEGENDS = [501, 524, 518, 539, 553];        // Orsalde, Vaelric, Éolan, Ondeline, Liorelle
export const NIGHT = {
  // [phrase, image art/intro/scene-n]
  open: [['Il y a cent ans.', 1], ['Cinq légendes barrent la route au Mangeur d\'aubes.', 2]],
  // Le placement, joué pour de vrai
  place: 'Cinq héros se battent ensemble. À toi de les placer.',
  front: 'Devant, deux places. Les coups tombent ici : mets les plus solides.',
  pick: 'Orsalde protège tout le groupe. Touche-la.', drop: 'Pose-la devant.',
  second: 'Vaelric encaisse et frappe fort. Devant aussi.', drop2: 'Ici, à côté d\'elle.',
  back: 'Derrière, à l\'abri : ceux qui tirent, soignent ou frappent vite. Place les trois autres.',
  element: 'L\'ombre craint la lumière : Liorelle fera très mal. Chaque élément en domine un autre.',
  go: 'Ton équipe est prête. Lance le combat !',
  auto: 'Ils se battent seuls. En vert, la vie. En jaune, l\'énergie.',
  line: 'Orsalde et moi devant. Personne ne passe.',
  ult: 'Son énergie est pleine. Touche son portrait pour lancer son ultime.',
  focus: 'Touche un ennemi : toute l\'équipe le vise.',
  all: 'Il faiblit. Tous ensemble !',
  press: 'Tout le monde est prêt. Lance les ultimes !',
  boss: 'Vous brillez si fort. J\'ai faim.',
  devour: 'La dernière aube',
  last: 'Quelqu\'un rallumera la lanterne. Il viendra de loin.',
  close: [['Le soleil ne s\'est pas levé.', 1], ['Leurs échos dorment dans les Sphères.', 3], 'Cent ans plus tard, très loin d\'ici.'],
};
