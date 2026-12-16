/*
 * Pexuno service worker: makes the app load offline after the first visit.
 *
 * - On install it downloads every file of the current build (listed in
 *   precache.json, written at build time) into a versioned cache.
 * - Pages: network first (so a new version is picked up), falling back to the
 *   cached copy when offline.
 * - Everything else from this site: cache first.
 * - It never touches requests to other origins, and never stores user images:
 *   those only ever exist as in-page blobs.
 *
 * A new version waits until every open Pexuno tab is closed before taking over,
 * so a page never mixes files from two different builds.
 */
const PREFIX = 'pexuno-';
const scopeUrl = (path) => new URL(path, self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const response = await fetch(scopeUrl('precache.json'), { cache: 'reload' });
      if (!response.ok) throw new Error('precache manifest unavailable');
      const { version, files } = await response.json();
      const cache = await caches.open(PREFIX + version);
      await cache.addAll(files.map((file) => new Request(scopeUrl(file), { cache: 'reload' })));
      await cache.put(scopeUrl('precache.json'), new Response(JSON.stringify({ version, files }), { headers: { 'content-type': 'application/json' } }));
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const current = await currentCacheName();
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== current).map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

/** The newest cache holding a precache manifest. */
async function currentCacheName() {
  const names = (await caches.keys()).filter((name) => name.startsWith(PREFIX));
  for (const name of names) {
    const cache = await caches.open(name);
    if (await cache.match(scopeUrl('precache.json'), { ignoreVary: true })) return name;
  }
  return names[0] ?? null;
}

async function fromCache(request) {
  for (const name of await caches.keys()) {
    if (!name.startsWith(PREFIX)) continue;
    const hit = await (await caches.open(name)).match(request, { ignoreVary: true });
    if (hit) return hit;
  }
  return undefined;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js') || url.pathname.endsWith('/precache.json')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => (await fromCache(scopeUrl('index.html'))) ?? (await fromCache(scopeUrl('./'))) ?? Response.error()),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cached = await fromCache(request);
      if (cached) return cached;
      return fetch(request);
    })(),
  );
});
