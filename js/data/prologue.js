// Le prologue jouable. Les cinq héros se retrouvent ensuite dans les Sphères : ce sont leurs échos que l'on appelle.
/** Place dans l'équipe → identifiant (js/data/characters.js). 0 et 1 devant. */
export const LEGENDS = [501, 524, 518, 539, 553];        // Orsalde, Vaelric, Éolan, Ondeline, Liorelle
export const NIGHT = {
  // [phrase, image art/intro/scene-n]
  open: [['Il y a cent ans.', 1], ['Cinq légendes barrent la route au Mangeur d\'aubes.', 2]],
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
