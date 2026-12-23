// Offline support: try the network first so updates arrive, fall back to the cache when offline.
// 'no-cache' makes the browser check with the server each time, so an edited file is never served stale.
const CACHE = 'gluggablechad-v127';
const CORE = ['./', 'index.html', 'style.css', 'manifest.webmanifest',
  'src/main.js', 'src/game.js', 'src/ui.js', 'src/level.js', 'src/models.js', 'src/smash.js', 'src/fx.js', 'src/audio.js', 'src/save.js', 'src/data.js', 'src/testlog.js',
  'vendor/three.module.min.js', 'vendor/cannon-es.js', 'vendor/GLTFLoader.js', 'vendor/BufferGeometryUtils.js', 'vendor/SkeletonUtils.js', 'src/chad-model.js', 'models/chad.glb', 'assets/fonts/fredoka.woff2', 'assets/fonts/lilita.woff2',
  'assets/art/title_keyart.jpg', 'assets/art/title_wide.jpg', 'assets/art/title_tall.jpg', 'assets/art/wordmark.png', 'assets/art/comic_1.jpg', 'assets/art/comic_2.jpg', 'assets/art/comic_3.jpg', 'assets/art/comic_4.jpg',
  'assets/art/clanker-lineup.webp', 'assets/art/icon-192.png', 'assets/art/icon-512.png'];
// The extra modes. One of these failing to download must not stop the main game from being saved for offline play.
const EXTRA = ['party.css', 'ui2.css', 'src/party.js', 'src/city-game.js', 'src/hooks.js', 'src/roam.js', 'src/story-art.js', 'src/hub.js', 'src/garden.js', 'src/arcade.js', 'src/icons.js', 'src/world.js', 'models/chad-parts.png', 'src/city-level.js', 'src/city-models.js', 'src/things.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE).then(() => Promise.all(EXTRA.map((f) => c.add(f).catch(() => {}))))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
