const CACHE_NAME = 'arafa-birthday-offline-v2';
const MUSIC_URL = './musique-arafa.mp3';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Le cache hors ligne est facultatif : une erreur de téléchargement
    // ne doit jamais empêcher le site et sa musique de fonctionner en ligne.
    try {
      const response = await fetch(MUSIC_URL, { cache: 'reload' });
      if (response.ok && response.status === 200) {
        await cache.put(MUSIC_URL, response);
      }
    } catch (error) {
      // La musique sera récupérée normalement lors de la lecture.
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(
      names.filter(name => name.startsWith('arafa-birthday-') && name !== CACHE_NAME)
        .map(name => caches.delete(name))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || !url.pathname.endsWith('/musique-arafa.mp3')) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const saved = await cache.match(MUSIC_URL);
    const range = event.request.headers.get('range');

    // Les lecteurs audio mobiles demandent souvent des morceaux du fichier
    // avec l'en-tête Range. Répondre 206 évite de leur renvoyer un faux 200.
    if (range && saved) {
      const blob = await saved.blob();
      const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
      if (!match) return new Response(null, { status: 416 });
      const size = blob.size;
      let start = match[1] ? Number(match[1]) : null;
      let end = match[2] ? Number(match[2]) : null;

      if (start === null) {
        const suffixLength = end;
        if (!suffixLength || suffixLength <= 0) return new Response(null, { status: 416 });
        start = Math.max(size - suffixLength, 0);
        end = size - 1;
      } else {
        if (end === null || end >= size) end = size - 1;
      }
      if (start < 0 || start >= size || end < start) {
        return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
      }

      const chunk = blob.slice(start, end + 1);
      return new Response(chunk, {
        status: 206,
        statusText: 'Partial Content',
        headers: {
          'Content-Type': saved.headers.get('Content-Type') || 'audio/mpeg',
          'Accept-Ranges': 'bytes',
          'Content-Length': String(chunk.size),
          'Content-Range': `bytes ${start}-${end}/${size}`
        }
      });
    }

    if (saved && !range) return saved;

    // Sans copie complète en cache, laisser le serveur gérer les requêtes Range.
    const response = await fetch(event.request);
    if (!range && response.ok && response.status === 200) {
      await cache.put(MUSIC_URL, response.clone());
    }
    return response;
  })());
});
