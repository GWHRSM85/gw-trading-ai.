const CACHE = 'gw-trading-ai-v4';
const CORE_FILES = [
  './',
  './index.html',
  './manifest.webmanifest'
];
const OPTIONAL_FILES = [
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Los archivos esenciales deben existir; los iconos son opcionales para no bloquear la instalación.
    await cache.addAll(CORE_FILES);
    await Promise.all(OPTIONAL_FILES.map(async file => {
      try { await cache.add(file); } catch (error) { /* icono ausente: continuar */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith('gw-trading-ai-') && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;

    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    } catch (error) {
      // Solo devolver la página principal cuando realmente se solicita navegación.
      if (request.mode === 'navigate') {
        return (await cache.match('./index.html')) || Response.error();
      }
      return Response.error();
    }
  })());
});
