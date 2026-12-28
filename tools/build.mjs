// node tools/build.mjs        → régénère sw.js (liste des fichiers hors connexion)
// node tools/build.mjs --www  → prépare aussi le dossier www/ pour l'app iOS
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const walkArt = (dir) => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkArt(`${dir}/${e.name}`) : [`${dir}/${e.name}`])).filter((f) => /\.(webp|png|avif)$/.test(f));
const walk = (dir) => readdirSync(join(root, dir), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]))
  .filter((f) => /\.(js|css|woff2|png|webp|bin)$/.test(f));
// Images déposées dans art/ : la liste est écrite ici, le jeu les utilise à la place des dessins par code.
const art = existsSync(join(root, 'art')) ? walkArt('art').sort() : [];
writeFileSync(join(root, 'js/data/art-list.js'), `// Généré par tools/build.mjs depuis le dossier art/ : ne pas modifier à la main.\nexport const ART = ${JSON.stringify(Object.fromEntries(art.map((f) => [f.slice(4).replace(/\.[a-z0-9]+$/, ''), f])), null, 1)};\n`);
const files = ['index.html', 'manifest.webmanifest', ...['art3d', 'css', 'fonts', 'icons', 'js'].flatMap(walk), ...art].sort();
const hash = createHash('sha1');
for (const f of files) hash.update(f).update(readFileSync(join(root, f)));

writeFileSync(join(root, 'sw.js'), `// Généré par tools/build.mjs : ne pas modifier à la main.
// Réseau d'abord, cache en secours : une mise à jour est visible tout de suite, et le jeu marche hors connexion.
const CACHE = 'aetherdex-${hash.digest('hex').slice(0, 10)}';
const FILES = ${JSON.stringify(['./', ...files], null, 1)};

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
`);
console.log(`sw.js : ${files.length} fichiers, dont ${art.length} images`);

if (process.argv.includes('--www')) {
  rmSync(join(root, 'www'), { recursive: true, force: true });
  for (const f of files) { mkdirSync(dirname(join(root, 'www', f)), { recursive: true }); cpSync(join(root, f), join(root, 'www', f)); }
  console.log('www/ prêt pour Capacitor');
}
