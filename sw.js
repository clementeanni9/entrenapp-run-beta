// EntrenApp Run - service worker
// Subí este número cada vez que cambies los íconos o el manifest.
const CACHE = 'entrenapp-run-beta-v10';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './favicon-32.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k.startsWith(CACHE.replace(/v\d+$/, 'v'))).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  // La app (HTML): primero la red, así los cambios que subas llegan enseguida;
  // sin conexión, la copia guardada.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Íconos y manifest: primero la copia guardada.
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});

// Avisos: mostrar la notificación que manda el servidor
self.addEventListener('push', e => {
  let m = { title: 'EntrenApp Run', body: 'Tienes novedades en tu plan.' };
  try { m = Object.assign(m, e.data ? e.data.json() : {}); } catch (err) {}
  // El chequeo usa el mismo servidor: aquí se le pone su propio texto
  if (/^Chequeo de/.test(m.body)) m = Object.assign(m, { title: /semana/.test(m.body) ? '¿Cómo fue tu semana?' : '¿Cómo llegas hoy?', body: 'Cuatro toques antes de entrenar. Tu plan lo tiene en cuenta.', tag: 'chequeo' });
  if (/^Registro: /.test(m.body)) m = Object.assign(m, { title: '¿Hiciste tu sesión de hoy?', body: m.body.replace(/Registro: /g, '') + '. Regístrala en 30 segundos para que tu plan se ajuste.', tag: 'reg' });
  e.waitUntil(self.registration.showNotification(m.title, {
    body: m.body, tag: m.tag || 'entrenapp', icon: './icon-192.png', badge: './icon-192.png', data: { url: m.url || './' }
  }));
});
// Al tocar el aviso, abrir (o enfocar) la app
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.startsWith(self.registration.scope) && 'focus' in c) return c.focus();
    return clients.openWindow(url);
  }));
});
