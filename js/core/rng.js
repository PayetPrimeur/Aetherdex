// Aléatoire centralisé : on peut injecter une graine (tests, simulations) sans toucher aux systèmes.

/** Générateur pseudo-aléatoire déterministe (mulberry32). */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let source = Math.random;
export const setRandomSource = (fn) => { source = fn || Math.random; };

export const rand = () => source();
export const chance = (p) => source() < p;
export const randInt = (min, max) => min + Math.floor(source() * (max - min + 1));
export const pick = (list, rng = source) => list[Math.floor(rng() * list.length)];

/** Tirage pondéré : weights = { cle: poids }. */
export function weighted(weights, rng = source) {
  const entries = Object.entries(weights);
  let total = 0;
  for (const [, w] of entries) total += w;
  let r = rng() * total;
  for (const [k, w] of entries) { r -= w; if (r < 0) return k; }
  return entries[entries.length - 1][0];
}

let counter = 0;
export const uid = () => Date.now().toString(36) + (counter++).toString(36) + Math.floor(Math.random() * 1296).toString(36);
