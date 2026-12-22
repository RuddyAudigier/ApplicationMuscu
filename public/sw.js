const CACHE_NAME = 'mymuscle-v3';
const PRECACHE = ['/index.html', '/manifest.webmanifest'];
/** Au-delà, un réseau trop lent laisse la place à la version gardée sur l'appareil. */
const NAVIGATION_TIMEOUT_MS = 3000;
/** Les anciens fichiers des versions précédentes sont retirés au-delà de ce nombre. */
const MAX_ENTRIES = 80;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

const isHtml = (response) => (response.headers.get('content-type') || '').includes('text/html');

async function store(key, response) {
  const cache = await caches.open(CACHE_NAME);
  await cache.put(key, response);
  const assets = (await cache.keys()).filter((r) => new URL(r.url).pathname.startsWith('/assets/'));
  // Les plus anciens d'abord (ordre d'ajout).
  await Promise.all(assets.slice(0, Math.max(0, assets.length - MAX_ENTRIES)).map((r) => cache.delete(r)));
}

async function navigation(event) {
  const network = fetch(event.request);
  // Enregistré même si la version gardée a été servie entre-temps (réseau lent).
  event.waitUntil(network.then((response) => {
    if (response.ok && isHtml(response)) return store('/index.html', response.clone());
    return undefined;
  }).catch(() => undefined));
  const cached = await caches.match('/index.html');
  if (!cached) return network;
  const late = new Promise((resolve) => { setTimeout(() => resolve(cached), NAVIGATION_TIMEOUT_MS); });
  return Promise.race([network.catch(() => cached), late]);
}

async function asset(event) {
  const cached = await caches.match(event.request);
  if (cached) return cached;
  const response = await fetch(event.request);
  // Fichier disparu : l'hébergeur répond par la page d'accueil (HTML), à ne jamais garder comme script.
  if (response.ok && response.type === 'basic' && !isHtml(response)) event.waitUntil(store(event.request, response.clone()));
  return response;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Jamais de cache cross-origin (Supabase, etc.).
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') event.respondWith(navigation(event));
  else if (url.pathname.startsWith('/assets/')) event.respondWith(asset(event));
});
