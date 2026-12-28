// Classes des personnages : univers propre à AetherDex.
// Deux par rôle : elles fixent la silhouette, la tenue, l'arme et le profil de statistiques.

export const CLASSES = {
  portecime:   { label: 'Portecime',   role: 'gardien',   gear: 'pavois',   desc: 'Porte sur le bras un pan de la montagne où il est né.' },
  ossuaire:    { label: 'Veilleur d\'os', role: 'gardien', gear: 'masse',   desc: 'Garde les tombes oubliées et en porte les reliques.' },
  ferrelune:   { label: 'Ferrelune',   role: 'lame',      gear: 'croissant', desc: 'Forge sa lame courbe les nuits sans étoile.' },
  rougeserment:{ label: 'Rougeserment',role: 'lame',      gear: 'espadon',  desc: 'A juré sur une épée trop lourde pour un seul homme.' },
  tissebraise: { label: 'Tissebraise', role: 'arcaniste', gear: 'orbe',     desc: 'File la chaleur des ruines entre ses doigts.' },
  scribevoile: { label: 'Scribe du voile', role: 'arcaniste', gear: 'livre', desc: 'Écrit ce que les morts n\'ont pas eu le temps de dire.' },
  passebrume:  { label: 'Passebrume',  role: 'traqueur',  gear: 'dagues',   desc: 'Traverse les lignes avant que la brume ne retombe.' },
  corvarcher:  { label: 'Corvarcher',  role: 'traqueur',  gear: 'arc',      desc: 'Ses flèches sont empennées par ses propres corbeaux.' },
  chanteracine:{ label: 'Chanteracine',role: 'soutien',   gear: 'baton',    desc: 'Réveille les vieilles racines pour refermer les plaies.' },
  lanternier:  { label: 'Lanternier',  role: 'soutien',   gear: 'lanterne', desc: 'Éclaire le chemin de ceux qui allaient renoncer.' },
};

/** Classe d'un personnage. */
export const classOf = (sp) => sp.cls || null;
