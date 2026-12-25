const CACHE_NAME = 'ezelar-pwa-v47';

const PRECACHE_URLS = [
  './',
  './index.html',
  './styles.css',
  './script.js',
  './manifest.webmanifest',
  './pozos.json',
  './resultados.json',
  './feriados.json',
  './horoscopo.json',
  './estadisticas.json',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png',
  './assets/splash-ezelar.png',
  './assets/logo.jpg',
  './assets/logo-ezelar-circular.png',
  './assets/logo-loteria-provincia.png',
  './assets/bg-quini6.jpg',
  './assets/bg-lotoplus.jpg',
  './assets/bg-hero.jpg',
  './assets/horoscopo-bg.jpg',
  './assets/btn-quini6.png',
  './assets/btn-lotoplus.png',
];

const NETWORK_FIRST_FILES = [
  '/',
  '/index.html',
  '/styles.css',
  '/script.js',
  '/pozos.json',
  '/resultados.json',
  '/favoritos.json',
  '/feriados.json',
  '/horoscopo.json',
  '/estadisticas.json',
  '/push-config.json',
  '/manifest.webmanifest',
  '/assets/favoritos-hoy.jpg',
  '/assets/horoscopo-bg.jpg',
];

function isNetworkFirstPath(pathname) {
  return NETWORK_FIRST_FILES.some((suffix) => pathname === suffix || pathname.endsWith(suffix));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((url) =>
            fetch(url, { cache: 'no-cache' })
              .then((res) => (res.ok ? cache.put(url, res) : null))
              .catch(() => null)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

function getCleanCacheKey(request) {
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  return url.toString();
}

async function networkFirst(request, isNavigate) {
  const cache = await caches.open(CACHE_NAME);
  const cacheKey = getCleanCacheKey(request);
  try {
    const response = await fetch(request.url, { cache: 'no-cache' });
    if (response && response.ok && response.type === 'basic') {
      cache.put(cacheKey, response.clone()).catch(() => {});
    }
    return response;
  } catch {
    const exactMatch =
      (await cache.match(cacheKey)) || (await cache.match(request, { ignoreSearch: true }));
    if (exactMatch) return exactMatch;

    if (isNavigate) {
      const indexFallback =
        (await cache.match('./index.html')) || (await cache.match('./'));
      if (indexFallback) return indexFallback;
    }

    throw new Error('Sin conexión y recurso no disponible en caché.');
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request, { ignoreSearch: true });

  const networkUpdate = fetch(request)
    .then((response) => {
      if (response && response.ok && response.type === 'basic') {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }

  const fresh = await networkUpdate;
  if (fresh) return fresh;

  throw new Error('Sin conexión y recurso no disponible en caché.');
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/OneSignalSDKWorker.js')) return;

  const isNavigate = request.mode === 'navigate';
  if (isNavigate || isNetworkFirstPath(url.pathname)) {
    event.respondWith(networkFirst(request, isNavigate));
    return;
  }

  event.respondWith(staleWhileRevalidate(request));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification && event.notification.data && event.notification.data.url) ||
    'https://wa.me/5491139551160?text=Hola%2C%20quiero%20hacer%20mi%20jugada%20para%20el%20sorteo%20de%20hoy';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url === targetUrl && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return null;
    })
  );
});
