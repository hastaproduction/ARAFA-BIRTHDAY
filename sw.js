const CACHE_NAME = 'arafa-birthday-offline-v1';
const MUSIC_URL = './musique-arafa.mp3';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.add(MUSIC_URL);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('arafa-birthday-') && name !== CACHE_NAME).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.origin === self.location.origin && url.pathname.endsWith('/musique-arafa.mp3')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const saved = await cache.match(MUSIC_URL);
      if (saved) return saved;
      const response = await fetch(event.request);
      if (response.ok) await cache.put(MUSIC_URL, response.clone());
      return response;
    })());
  }
});