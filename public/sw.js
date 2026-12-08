/*
 * Service worker: makes tapwise open with no connection after one visit.
 *
 * It only reads this app's own files; it sends nothing anywhere and sees nothing the learner does.
 * The build id and the file list are filled in at build time (vite.config.ts). A new build changes
 * this file, so the browser installs a new worker that keeps every file of the new build first,
 * then drops the old ones, so a page never mixes two builds.
 */
const BUILD_ID = '__BUILD_ID__';
const PRECACHE = "__PRECACHE__";
const CACHE_PREFIX = 'tapwise-';
const CACHE = CACHE_PREFIX + BUILD_ID;
const SCOPE = self.registration.scope;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((file) => new URL(file, SCOPE).href)))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(SCOPE)) return;
  const isPage = request.mode === 'navigate';
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(isPage ? SCOPE : request, { ignoreSearch: isPage, ignoreVary: true });
      return cached ?? fetch(request);
    }),
  );
});
