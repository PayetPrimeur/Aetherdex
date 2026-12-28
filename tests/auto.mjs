// Joueur automatique : expéditions, détours et lanternes. Partagé par sim.mjs et debutant.mjs.
import { S } from '../js/core/state.js';
import * as P from '../js/systems/progression.js';
import * as Exp from '../js/systems/expedition.js';
import * as Zones from '../js/systems/zones.js';

/** Joue une expédition entière. Renvoie true si le boss tombe. fight(clé, étage, type) livre un combat. */
export function expedition(fight, zone, tier = 1) {
  if (!Exp.start(zone, tier)) return false;
  const goal = Exp.best(zone);
  while (Exp.run()) {
    if (Exp.run().phase === 'dons') { Exp.bless(Exp.offers()[0]); continue; }
    const hurt = S.team.filter(Boolean).reduce((n, id) => n + 1 - Exp.hpOf(id), 0) / 5, doors = Exp.doors();
    const at = (k) => doors.findIndex((d) => d.kind === k);
    let i = hurt > 0.35 && at('repos') >= 0 ? at('repos') : at('combat') >= 0 ? at('combat') : 0;
    const d = Exp.choose(i);
    if (!Exp.isFight(d)) continue;
    P.autoTeam((id) => Exp.hpOf(id) < 0.3 && P.ownedList().filter((m) => Exp.hpOf(m.id) >= 0.3).length >= 5 || Exp.isDown(id));
    if (!fight('exped', i, Exp.token())) break;
  }
  Exp.stop();
  return Exp.best(zone) > goal || tier <= goal;
}
/** Tout ce qui est faisable dans les zones ouvertes, hors sentier. */
export function explore(fight) {
  for (const zone of Zones.openExtras()) {
    for (const d of Zones.openDetours()) if (d.zone === zone) fight('detour', 0, d.id);
    if (!Exp.best(zone)) for (let i = 0; i < 2 && !expedition(fight, zone); i++);
    Zones.light(zone);
  }
}
