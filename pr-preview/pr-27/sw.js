/*
 * Offline cache for the installed game.
 *
 * The whole game is one self-contained index.html, so the page itself is fetched
 * network-first and revalidated with the server every time: whenever the phone is online
 * it gets the latest deploy, and the cached copy is only used when the network fails.
 * Icons and the manifest are cache-first, and Google Fonts are served from cache while
 * being refreshed in the background.
 *
 * Cache names carry this worker's scope, because Cache Storage is shared by every page on
 * the origin: the main site and each PR preview keep and clean up only their own caches.
 * __BUILD_ID__ is replaced at build time (vite.config.js) with a hash of the built page,
 * so every deploy installs a fresh worker and drops the previous build's cache.
 */
const BUILD_ID = '37411397694e';
const SCOPE_URL = new URL(self.registration.scope);
const PREFIX = `byte-orange:${SCOPE_URL.pathname}:`;
const PAGE_CACHE = `${PREFIX}build-${BUILD_ID}`;
const FONT_CACHE = `${PREFIX}fonts`;
const PAGE_KEY = new URL('./', SCOPE_URL).href;
const PRECACHE = [
  './',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/icon.svg',
];
const FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PAGE_CACHE);
      // cache: 'reload' skips the HTTP cache so the new worker stores the new build
      await cache.addAll(
        PRECACHE.map((url) => new Request(new URL(url, SCOPE_URL), { cache: 'reload' })),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith(PREFIX) && name !== PAGE_CACHE && name !== FONT_CACHE)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (FONT_HOSTS.has(url.hostname)) {
    event.respondWith(staleWhileRevalidate(event, request, FONT_CACHE));
    return;
  }
  // Everything else off-site (the multiplayer handshake broker, for one) goes straight out
  if (url.origin !== SCOPE_URL.origin || !url.pathname.startsWith(SCOPE_URL.pathname)) return;
  const rel = url.pathname.slice(SCOPE_URL.pathname.length);
  // PR previews live below the main site and have their own workers
  if (rel.startsWith('pr-preview/') || rel === 'sw.js') return;

  if (request.mode === 'navigate' || rel === '' || rel === 'index.html') {
    event.respondWith(networkFirstPage(request));
    return;
  }
  event.respondWith(cacheFirst(request));
});

async function networkFirstPage(request) {
  const cache = await caches.open(PAGE_CACHE);
  try {
    // no-cache: always check with the server, so a deploy is picked up straight away
    const response = await fetch(request, { cache: 'no-cache' });
    if (response.ok && response.type === 'basic') {
      await cache.put(PAGE_KEY, response.clone());
    }
    return response;
  } catch (err) {
    const cached = await cache.match(PAGE_KEY);
    if (cached) return cached;
    throw err;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(PAGE_CACHE);
  const cached = await cache.match(request, { ignoreSearch: true });
  return cached || fetch(request);
}

async function staleWhileRevalidate(event, request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const refresh = fetch(request)
    .then(async (response) => {
      if (response.ok || response.type === 'opaque') await cache.put(request, response.clone());
      return response;
    })
    .catch(() => undefined);
  if (cached) {
    event.waitUntil(refresh);
    return cached;
  }
  return (await refresh) || Response.error();
}
