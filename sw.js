// Copia local para usarla sin conexión. Al cambiar cualquier archivo, sube el número de versión.
const VERSION = 'dos-ondas-2';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'fuentes/familjen.woff2', 'js/app.js', 'js/catalog.js', 'js/engine.js', 'js/loop.js', 'js/models.js', 'js/pieces.js', 'js/plan.js', 'js/rings.js', 'js/studio.js', 'js/synth.js', 'js/timing.js', 'js/venice.js', 'js/wav.js', 'js/worker.js', 'iconos/app-180.png', 'iconos/app-192.png', 'iconos/app-512.png'];
addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('dos-ondas-') && n !== VERSION).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r ?? fetch(e.request))); });
