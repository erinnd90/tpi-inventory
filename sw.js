// TPI Inventory service worker: shows phone alerts sent through Firebase Cloud Messaging.
// It does not cache the app, so every open still loads the newest page.
// v2: tapping an alert when the app is already open tells the open page where to go
// (instead of navigating the window, which left a blank white screen on Android).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch (err) { p = {data: {body: e.data && e.data.text()}}; }
  const d = Object.assign({}, p.notification || {}, p.data || {});
  const title = d.title || 'TPI Inventory';
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || '',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: {url: d.url || './'}
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data && e.notification.data.url || './', self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    const w = wins.find(x => x.url.startsWith(self.registration.scope));
    if (w) {
      w.postMessage({type: 'tpi-open', url: url});
      try { await w.focus(); } catch (err) {}
      return;
    }
    await self.clients.openWindow(url);
  })());
});
