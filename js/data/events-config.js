// Événements rotatifs et clés de calendrier (toujours en heure locale du joueur).

/** Numéro du jour local (change à minuit, heure du joueur). */
export function dayIndex(now = Date.now()) {
  const d = new Date(now);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}
export const dayKey = (now) => 'd' + dayIndex(now);
export const weekKey = (now) => 'w' + Math.floor((dayIndex(now) + 3) / 7);        // lundi → dimanche
export const monthKey = (now = Date.now()) => { const d = new Date(now); return `m${d.getFullYear()}-${d.getMonth() + 1}`; };
export function secondsToMidnight(now = Date.now()) {
  const d = new Date(now);
  return (new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - now) / 1000;
}

// mult : multiplicateurs lus par les systèmes via eventMult('shiny' | 'runes' | 'essence' | 'gold' | 'xp').
const DEF = {
  chroma:  { label: 'Double Chromatique', desc: 'Chances de chromatique ×2', mult: { shiny: 2 } },
  runes:   { label: 'Boost Runes',        desc: 'Runes obtenues ×2 en donjon', mult: { runes: 2 } },
  essence: { label: 'Double Essences',    desc: 'Essences ×2 partout', mult: { essence: 2 } },
  gold:    { label: 'Ruée vers l\'or',    desc: 'Or ×1,5', mult: { gold: 1.5 } },
  xp:      { label: 'Terrain d\'étude',   desc: 'Expérience de compte ×2', mult: { xp: 2 } },
};

/** Rotation permanente : chaque événement dure SLOT_DAYS jours. */
export const SLOT_DAYS = 2;
export const ROTATION = ['runes', 'gold', 'chroma', 'essence', 'xp'];

/** Événements datés (s'ajoutent à la rotation). Format local AAAA-MM-JJ, bornes incluses. */
export const DATED = [
  { id: 'chroma', from: '2026-12-31', to: '2027-01-02' },
];

const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 86400000); };

export function activeEvents(now = Date.now()) {
  const day = dayIndex(now);
  const slot = Math.floor(day / SLOT_DAYS);
  const id = ROTATION[slot % ROTATION.length];
  const out = [{ id, ...DEF[id], daysLeft: (slot + 1) * SLOT_DAYS - day }];
  for (const e of DATED) {
    if (e.id !== id && day >= parse(e.from) && day <= parse(e.to)) out.push({ id: e.id, ...DEF[e.id], daysLeft: parse(e.to) - day + 1 });
  }
  return out;
}

export function eventMult(key, now = Date.now()) {
  return activeEvents(now).reduce((m, e) => m * (e.mult[key] || 1), 1);
}
