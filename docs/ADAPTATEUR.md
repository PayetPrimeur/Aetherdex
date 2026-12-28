# Brancher un autre catalogue

Le jeu lit ses créatures via `js/data/catalog-provider.js`, et seulement là. Un adaptateur est un module qui renvoie d'autres données, sans toucher au moteur. Utilise-le avec tes propres créatures, ou avec des données et images dont tu as les droits.

## 1. Écrire le module

`js/data/mon-bridge.js` :

```js
export async function loadExternalCatalog(onProgress) {
  const res = await fetch('./data/creatures.json');
  if (!res.ok) throw new Error('catalogue introuvable');
  const list = await res.json();
  onProgress(1);                       // de 0 à 1
  return {
    regions: [{ id: 1, name: 'Ma région' }],   // facultatif
    creatures: list,
  };
}
```

## 2. L'activer

Dans `catalog-provider.js` : `export const ADAPTER_PATH = './mon-bridge.js';`

Autre possibilité, sans modifier ce fichier : appeler `registerCatalogAdapter(maFonction)` avant `loadCatalog()`.

## Format d'une créature

| Champ | Obligatoire | Valeur |
|---|---|---|
| `id` | oui | entier unique, **stable** : les sauvegardes s'en servent |
| `name` | oui | texte |
| `types` | oui | 1 ou 2 clés parmi les 18 de `types.js` |
| `base` | oui | `{hp, atk, def, spa, spd, spe}`, de 1 à 400 |
| `rarity` | non | sinon déduite du total des stats |
| `region` | non | 1 à 4 |
| `stage` | non | 0 à 2, règle la taille du dessin |
| `sprite`, `spriteShiny` | non | URL d'image ; sinon portrait généré |

Le module vérifie tout : une valeur inconnue est corrigée, une entrée sans `id` est ignorée. Avec moins de 30 créatures, une rareté vide ou une erreur réseau, le jeu revient au catalogue local.

Changer de catalogue en cours de partie associe les `id` déjà possédés aux nouvelles créatures : exporte ta sauvegarde avant.
