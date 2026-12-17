// Offline cache: app shell + models. Bump VERSION when files change.
const VERSION = 'anatomy-v2';
const SHELL = ['./', 'index.html', 'styles.css', 'icon.svg', 'manifest.webmanifest',
  'js/app.js', 'js/course.js', 'js/diagrams.js', 'js/viewer.js',
  'vendor/three/build/three.module.js', 'vendor/three/build/three.core.js',
  'vendor/three/jsm/controls/OrbitControls.js', 'vendor/three/jsm/loaders/GLTFLoader.js',
  'vendor/three/jsm/utils/BufferGeometryUtils.js', 'vendor/three/jsm/utils/SkeletonUtils.js',
  'vendor/three/jsm/libs/meshopt_decoder.module.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// network first (so updates show), cache fallback (offline); models cached as fetched
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const c = r.clone(); caches.open(VERSION).then(ca => ca.put(e.request, c)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
