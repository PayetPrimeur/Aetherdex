// Classes des humanoïdes : univers propre à AetherDex.
// Elles habillent les 5 rôles (silhouette, tenue, histoire) sans changer les règles de combat.
import { seeded } from '../core/rng.js';
import { roleOf } from './skills.js';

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

/** Part de lignées humanoïdes dans le catalogue. */
const HUMAN_SHARE = 0.42;
const cache = new WeakMap();
/** Classe d'une créature, ou null pour un monstre. Stable : une lignée est entièrement humanoïde ou entièrement monstrueuse. */
export function classOf(sp) {
  if (cache.has(sp)) return cache.get(sp);
  const rng = seeded((sp.look ^ 0x5f3a) >>> 0);
  let out = null;
  if (!sp.sprite && rng() < HUMAN_SHARE) {
    const role = roleOf(sp), list = Object.keys(CLASSES).filter((k) => CLASSES[k].role === role);
    out = list[Math.floor(rng() * list.length)];
  }
  cache.set(sp, out);
  return out;
}
