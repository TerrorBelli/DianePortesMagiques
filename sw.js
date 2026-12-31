// Service worker de « Diane et les Portes Magiques »
// - la page est toujours rechargée depuis le réseau quand il y en a un (les mises à jour arrivent tout de suite)
// - sinon, le jeu démarre depuis le cache (jouable hors connexion)
const VERSION = 'pm-v5';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/favicon-32.png',
  './js/GLTFLoader.js',
  './js/world.js',
  './models/fairy_npc.glb',
  './models/unicorn.glb',
  './models/mermaid.glb',
  './models/princess.glb',
  './models/fairy.glb',
  './models/rabbit.glb',
  './models/cat.glb',
  './models/dragon.glb',
  './models/astro.glb',
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(VERSION).then(cache =>
      Promise.all(CORE.map(url => cache.add(url).catch(() => {})))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // Page : réseau d'abord, cache en secours
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(VERSION).then(c => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Le reste (Three.js, modèles 3D, polices, icônes) : cache d'abord, mis à jour en arrière-plan
  event.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req)
        .then(res => {
          if (res && (res.ok || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(VERSION).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => hit);
      return hit || net;
    })
  );
});
