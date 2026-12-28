// Bus d'événements : les systèmes émettent, l'interface et les quêtes écoutent.
// Aucun système n'importe l'interface : c'est ce qui garde le moteur découplé.
//
// Événements principaux
//   res | mons | team | runes | upgrades | quests | settings   → une partie de l'état a changé
//   track        {type, n}          → compteur de quête / succès
//   hit          {dmg, crit, src}   → dégâts affichables
//   spawn | kill | stage | bossFail | runEnd | buff            → combat
//   loot         {kind, ...}        → journal de butin
//   toast        {text, rarity}     → notification non bloquante
//   key                              → moment clé : synchro cloud souhaitée

const handlers = new Map();

export function on(names, fn) {
  const list = names.split(' ');
  for (const n of list) {
    if (!handlers.has(n)) handlers.set(n, new Set());
    handlers.get(n).add(fn);
  }
  return () => list.forEach((n) => handlers.get(n)?.delete(fn));
}

export function emit(name, payload) {
  const set = handlers.get(name);
  if (!set) return;
  for (const fn of set) {
    // Une vue en erreur ne doit jamais bloquer le moteur.
    try { fn(payload, name); } catch (err) { console.error(`[events] ${name}`, err); }
  }
}
