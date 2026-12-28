// Point d'entrée UNIQUE du catalogue. Le reste du jeu ne connaît que ce module.
//
// Brancher une autre source de données (voir docs/ADAPTATEUR.md) :
//   1. créer un module qui exporte  async loadExternalCatalog(onProgress)
//   2. renseigner ADAPTER_PATH ci-dessous, ou appeler registerCatalogAdapter(fn) avant loadCatalog()
// En cas d'erreur, le jeu démarre quand même sur le catalogue local.
import { buildFallbackCatalog } from './fallback-catalog.js';
import { ROSTER } from './roster.js';
import { TYPES, RARITIES, STATS } from './types.js';

/** Chemin relatif à ce fichier, ex. './mon-bridge.js'. null = catalogue local. */
export const ADAPTER_PATH = null;
export const EXPECTED_SIZE = 493;

let adapter = null;
let creatures = [];                // celles en jeu : invocations, ennemis, collection
let everyone = [];                 // tout le catalogue, y compris les créatures gardées pour plus tard
let index = new Map();
let regions = [];
let source = 'local';

export const registerCatalogAdapter = (fn) => { adapter = fn; };

/**
 * Charge et valide le catalogue.
 * @param {(ratio:number, texte:string)=>void} onProgress
 */
export async function loadCatalog(onProgress = () => {}) {
  let raw = null;
  try {
    let load = adapter;
    if (!load && ADAPTER_PATH) load = (await import(ADAPTER_PATH)).loadExternalCatalog;
    if (load) {
      raw = await load((r) => onProgress(Math.min(1, Number(r) || 0), 'Chargement du catalogue externe'));
      source = 'externe';
    }
  } catch (err) {
    console.warn('[catalogue] adaptateur indisponible, retour au catalogue local', err);
    raw = null;
  }
  let clean = raw ? normalize(raw) : null;
  if (!clean || !playable(clean.creatures)) {
    if (raw) console.warn('[catalogue] données externes incomplètes, retour au catalogue local');
    source = 'local';
    clean = normalize(buildFallbackCatalog());
  }
  everyone = clean.creatures;
  creatures = source === 'local' ? everyone.filter((c) => ROSTER.has(c.id)) : everyone;
  regions = clean.regions;
  index = new Map(everyone.map((c) => [c.id, c]));
  if (everyone.length !== EXPECTED_SIZE) console.warn(`[catalogue] ${everyone.length} créatures au lieu de ${EXPECTED_SIZE}`);
  onProgress(1, 'Catalogue prêt');
  return creatures;
}

// Le gacha a besoin d'au moins une créature par rareté.
const playable = (list) => list.length >= 30 && RARITIES.every((r) => list.some((c) => c.rarity === r));

/** Convertit n'importe quelle source en un format sûr et homogène. */
function normalize(raw) {
  const input = Array.isArray(raw) ? { creatures: raw } : raw;
  const seen = new Set();
  const out = [];
  for (const c of input.creatures || []) {
    const id = Math.floor(Number(c?.id));
    if (!(id > 0) || seen.has(id)) continue;
    const types = (c.types || []).filter((t) => Object.hasOwn(TYPES, t)).slice(0, 2);
    const base = {};
    for (const k of STATS) base[k] = Math.min(400, Math.max(1, Number(c.base?.[k]) || 50));
    seen.add(id);
    out.push({
      id, base,
      name: String(c.name || `Spécimen ${id}`).slice(0, 40),
      types: types.length ? types : ['normal'],
      rarity: RARITIES.includes(c.rarity) ? c.rarity : guessRarity(base),
      region: Math.min(4, Math.max(1, Number(c.region) || 1)),
      stage: Math.min(2, Math.max(0, Number(c.stage) || 0)),
      look: Number(c.look) || id * 7919,
      line: Number.isFinite(c.line) ? c.line : id,
      sprite: typeof c.sprite === 'string' ? c.sprite : null,             // URL optionnelle
      spriteShiny: typeof c.spriteShiny === 'string' ? c.spriteShiny : null,
    });
  }
  const names = input.regions || [];
  return {
    creatures: out,
    regions: [1, 2, 3, 4].map((id) => ({ id, name: String(names.find((r) => r.id === id)?.name || `Région ${id}`) })),
  };
}

function guessRarity(base) {
  const total = STATS.reduce((s, k) => s + base[k], 0);
  return total >= 640 ? 'mythique' : total >= 560 ? 'legendaire' : total >= 480 ? 'epique' : total >= 380 ? 'rare' : 'commun';
}

export const all = () => creatures;
/** Catalogue complet : portraits des personnages, anciennes parties. Jamais pour un tirage ni une rencontre. */
export const complete = () => everyone;
export const byId = (id) => index.get(Number(id)) || null;
export const catalogSource = () => source;
export const regionList = () => regions;
export const regionName = (id) => regions[id - 1]?.name || `Région ${id}`;

/** Créatures filtrées par rareté et, en option, par types. */
export function pool(rarity, types = null) {
  const list = creatures.filter((c) => c.rarity === rarity);
  if (!types) return list;
  const sub = list.filter((c) => c.types.some((t) => types.includes(t)));
  return sub.length ? sub : list;
}
