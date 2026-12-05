const CACHE_NAME = 'sudo-chess-v7';
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './styles.css',
    './manifest.json',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './vendor/chess.min.js',
    './vendor/pieces/wP.svg',
    './vendor/pieces/wN.svg',
    './vendor/pieces/wB.svg',
    './vendor/pieces/wR.svg',
    './vendor/pieces/wQ.svg',
    './vendor/pieces/wK.svg',
    './vendor/pieces/bP.svg',
    './vendor/pieces/bN.svg',
    './vendor/pieces/bB.svg',
    './vendor/pieces/bR.svg',
    './vendor/pieces/bQ.svg',
    './vendor/pieces/bK.svg',
    './js/statsStore.js?v=7',
    './js/generator.js?v=7',
    './js/engine.js?v=7',
    './js/matchState.js?v=7',
    './js/ui.js?v=7',
    './js/main.js?v=7'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
            )
        )
    );
    self.clients.claim();
});

self.addEventListener('fetch', (event) => {
    event.respondWith(
        caches.match(event.request).then((cachedResponse) => {
            if (cachedResponse) {
                return cachedResponse;
            }
            return fetch(event.request);
        })
    );
});
