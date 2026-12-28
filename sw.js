/* MIDMAR COACH ACADEMY — service worker.
   Cache-first for the app shell and the whole curriculum, so it opens offline
   after the first visit. A new build bumps CACHE and the old one is dropped. */
const CACHE = 'mca-v1.1.3';

const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'assets/app.css',
  'assets/md.js',
  'assets/store.js',
  'assets/app.js',
  'assets/views-curriculum.js',
  'assets/views-lesson.js',
  'assets/views-work.js',
  'data/meta.json',
  'data/curriculum.json',
  'data/lessons.json',
  'data/lesson-index.json',
  'data/competencies.json',
  'data/tasks.json',
  'data/measurements.json',
  'icons/icon-192.png',
  'icons/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(ASSETS.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((r) => {
        const copy = r.clone();
        caches.open(CACHE).then((c) => c.put('index.html', copy));
        return r;
      }).catch(() => caches.match('index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) {
        // refresh in the background, serve the cached copy immediately
        fetch(req).then((r) => {
          if (r && r.ok) caches.open(CACHE).then((c) => c.put(req, r.clone()));
        }).catch(() => {});
        return hit;
      }
      return fetch(req).then((r) => {
        if (r && r.ok) {
          const copy = r.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return r;
      }).catch(() => caches.match('index.html'));
    })
  );
});
