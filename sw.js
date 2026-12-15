// tpiOS service worker: shows phone alerts sent through Firebase Cloud Messaging.
// It does not cache the app, so every open still loads the newest page.
// v2: tapping an alert when the app is already open tells the open page where to go
// (instead of navigating the window, which left a blank white screen on Android).
// v3: each kind of alert has its own picture (messages, H2Bro, truck inspections).
// Android and computers show the picture and a matching status-bar badge. iPhone always
// shows the tpiOS icon for web app alerts, so there the title starts with an emoji instead.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

const KINDS = {
  chat:       {icon: 'alerts/chat.png',       badge: 'alerts/badge-chat.png',       emoji: '💬'},
  h2bro:      {icon: 'alerts/h2bro.png',      badge: 'alerts/badge-h2bro.png',      emoji: '💧'},
  inspection: {icon: 'alerts/inspection.png', badge: 'alerts/badge-inspection.png', emoji: '🚚'},
  other:      {icon: 'icon-192.png',          badge: 'icon-192.png',                emoji: ''}
};
// Apple's browsers ignore the icon, so the title carries the emoji there.
const ua = (self.navigator && self.navigator.userAgent) || '';
const APPLE = /AppleWebKit/.test(ua) && !/Chrome|Chromium|CriOS|Edg|Android|Firefox|FxiOS|SamsungBrowser/.test(ua);

// The server can say which kind an alert is (d.kind). Older servers don't, so tell it from the alert itself.
function kindOf(d) {
  if (KINDS[d.kind]) return d.kind;
  const tag = String(d.tag || ''), title = String(d.title || '');
  if (/^insp-/.test(tag) || /^Truck inspection/.test(title)) return 'inspection';
  if (/^H2Bro\b/.test(title)) return 'h2bro';
  if (/^chat-/.test(tag)) return 'chat';
  return 'other';
}

function show(d) {
  const k = KINDS[kindOf(d)];
  let title = d.title || 'tpiOS';
  if (APPLE && k.emoji && title.indexOf(k.emoji) !== 0) title = k.emoji + ' ' + title;
  return self.registration.showNotification(title, {
    body: d.body || '',
    icon: k.icon,
    badge: k.badge,
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: {url: d.url || './'}
  });
}

self.addEventListener('push', e => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch (err) { p = {data: {body: e.data && e.data.text()}}; }
  e.waitUntil(show(Object.assign({}, p.notification || {}, p.data || {})));
});

// "Show sample alerts" in My account: one of each kind, through the same code as real alerts.
self.addEventListener('message', e => {
  if (!e.data || e.data.type !== 'tpi-samples') return;
  e.waitUntil(Promise.all([
    show({kind: 'chat', title: '#general · Sample', body: 'This is what a team message alert looks like.', url: './#chat', tag: 'sample-chat'}),
    show({kind: 'h2bro', title: 'H2Bro answered', body: 'This is what an H2Bro answer alert looks like.', url: './#chat/h2bro', tag: 'sample-h2bro'}),
    show({kind: 'inspection', title: 'Truck inspection: Sample', body: 'This is what a finished truck inspection alert looks like.', url: './#trucks/inspections', tag: 'sample-insp'})
  ]));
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
