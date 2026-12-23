/* Thrive To Strive 95 — service worker: offline shell + installable app */
const CACHE = 'tts95-shell-v17';
const SHELL = [
  './',
  './index.html',
  './leaderboard.html',
  './shifts.html',
  './metrics.html',
  './review.html',
  './roster.html',
  './awards.html',
  './data.html',
  './guide.html',
  './submit.html',
  './manifest.webmanifest',
  './assets/css/fonts.css',
  './assets/css/styles.css',
  './assets/css/base.css',
  './assets/css/shell.css',
  './assets/css/overlays.css',
  './assets/css/command.css',
  './assets/css/boards.css',
  './assets/css/vault.css',
  './assets/css/ops.css',
  './assets/css/system.css',
  './assets/css/synth.css',
  './assets/css/responsive.css',
  './assets/css/intake.css',
  './assets/fonts/chakra-petch-500.woff2',
  './assets/fonts/chakra-petch-600.woff2',
  './assets/fonts/chakra-petch-700.woff2',
  './assets/fonts/manrope-600.woff2',
  './assets/fonts/orbitron-900.woff2',
  './assets/js/icons.js',
  './assets/js/store.js',
  './assets/js/config.js',
  './assets/js/cloud-sync.js',
  './assets/js/app.js',
  './assets/js/pages-core.js',
  './assets/js/pages-vault.js',
  './assets/js/pages-system.js',
  './assets/js/public-submit.js',
  './assets/img/mascot.webp',
  './assets/img/qr-submit.svg',
  './assets/img/qr-submit.png',
  './assets/img/mascot-badge.webp',
  './assets/img/icons/icon-192.png',
  './assets/img/icons/icon-512.png',
  './assets/img/icons/icon-maskable-512.png',
  './assets/img/icons/apple-touch-icon.png',
  './assets/img/icons/favicon-32.png',
  './assets/img/icons/favicon-16.png',
  './assets/img/icons/favicon.ico'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => Promise.all(SHELL.map(url => cache.add(url).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;
  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE);
        const hit = await cache.match(req, { ignoreSearch: true });
        if (hit) return hit;
        if (req.mode === 'navigate') {
          const fallback = await cache.match('./index.html');
          if (fallback) return fallback;
        }
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      })
  );
});
