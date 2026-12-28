// Généré par tools/build.mjs : ne pas modifier à la main.
// Réseau d'abord, cache en secours : une mise à jour est visible tout de suite, et le jeu marche hors connexion.
const CACHE = 'aetherdex-47ed164bf6';
const FILES = [
 "./",
 "art3d/gens.bin",
 "art3d/n_Bark_DeadTree.webp",
 "art3d/n_Bark_NormalTree.webp",
 "art3d/n_Bark_TwistedTree.webp",
 "art3d/n_Flowers.webp",
 "art3d/n_Leaf_Pine_C.webp",
 "art3d/n_Leaves.webp",
 "art3d/n_Leaves_NormalTree_C.webp",
 "art3d/n_Leaves_TwistedTree_C.webp",
 "art3d/n_Mushrooms.webp",
 "art3d/n_PathRocks_Diffuse.webp",
 "art3d/n_Rocks_Diffuse.webp",
 "art3d/nature.bin",
 "art3d/oeil.webp",
 "art3d/paysan.webp",
 "art3d/peau_f.webp",
 "art3d/peau_m.webp",
 "art3d/peau_tf.webp",
 "art3d/peau_tm.webp",
 "art3d/poil1.webp",
 "art3d/poil2.webp",
 "art3d/rodeur.webp",
 "css/animations.css",
 "css/atelier.css",
 "css/battle.css",
 "css/components.css",
 "css/game.css",
 "css/intro.css",
 "css/layout.css",
 "css/tokens.css",
 "css/type.css",
 "css/world.css",
 "fonts/chakra-petch-600.woff2",
 "fonts/chakra-petch-700.woff2",
 "fonts/plus-jakarta-sans.woff2",
 "fonts/share-tech-mono.woff2",
 "icons/icon-180.png",
 "icons/icon-192.png",
 "icons/icon-512.png",
 "icons/icon-maskable.png",
 "index.html",
 "js/core/audio.js",
 "js/core/events.js",
 "js/core/formulas.js",
 "js/core/loop.js",
 "js/core/rng.js",
 "js/core/state.js",
 "js/data/art-list.js",
 "js/data/banners.js",
 "js/data/characters.js",
 "js/data/classes.js",
 "js/data/dungeons.js",
 "js/data/events-config.js",
 "js/data/explore-config.js",
 "js/data/foes.js",
 "js/data/gear-config.js",
 "js/data/hero-config.js",
 "js/data/legacy.js",
 "js/data/lessons.js",
 "js/data/prologue.js",
 "js/data/runes-config.js",
 "js/data/skills.js",
 "js/data/story-config.js",
 "js/data/tutorial.js",
 "js/data/types.js",
 "js/data/world-config.js",
 "js/data/zones-config.js",
 "js/firebase/cloud-save.js",
 "js/firebase/firebase-config.js",
 "js/main.js",
 "js/platform/platform.js",
 "js/systems/battle.js",
 "js/systems/combat.js",
 "js/systems/expedition.js",
 "js/systems/explore.js",
 "js/systems/gacha.js",
 "js/systems/gear.js",
 "js/systems/idle.js",
 "js/systems/progression.js",
 "js/systems/quests.js",
 "js/systems/runes.js",
 "js/systems/story.js",
 "js/systems/terrain.js",
 "js/systems/world.js",
 "js/systems/zones.js",
 "js/ui/alive.js",
 "js/ui/arena-view.js",
 "js/ui/battle-view.js",
 "js/ui/camera.js",
 "js/ui/coach.js",
 "js/ui/collection-view.js",
 "js/ui/dom.js",
 "js/ui/duel.js",
 "js/ui/dungeons-view.js",
 "js/ui/expedition-view.js",
 "js/ui/explore-view.js",
 "js/ui/figures.js",
 "js/ui/flora.js",
 "js/ui/folk.js",
 "js/ui/gacha-view.js",
 "js/ui/gear-view.js",
 "js/ui/hero-view.js",
 "js/ui/horizon.js",
 "js/ui/intro-view.js",
 "js/ui/prologue.js",
 "js/ui/quests-view.js",
 "js/ui/runes-view.js",
 "js/ui/settings-view.js",
 "js/ui/sprites.js",
 "js/ui/stage-art.js",
 "js/ui/talk-view.js",
 "js/ui/tint.js",
 "js/ui/toasts.js",
 "js/ui/world-art.js",
 "js/ui/world-view.js",
 "js/ui3d/light.js",
 "js/ui3d/models.js",
 "js/ui3d/painter.js",
 "js/ui3d/people.js",
 "js/ui3d/world3d.js",
 "js/vendor/three.module.min.js",
 "manifest.webmanifest"
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('aetherdex-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;     // Firebase n'est jamais mis en cache
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request, { signal: AbortSignal.timeout(6000) });
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: true }))
        || (e.request.mode === 'navigate' ? cache.match('./index.html') : Response.error());
    }
  })());
});
