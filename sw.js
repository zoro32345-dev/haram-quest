// 하람 퀘스트 알림 받기 (서비스 워커)
// 앱이 꺼져 있어도 가족방 메시지가 오면 휴대폰 알림을 띄우고, 누르면 채팅방을 연다.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || '하람 퀘스트 가족방', {
    body: d.body || '새 메시지가 왔어요',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: d.tag || 'hq-chat',
    renotify: true,
    vibrate: [150, 80, 150],
    data: { url: './#chat' },
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if (c.url.includes('/haram-quest/') || c.url.includes('localhost') || c.url.includes('127.0.0.1')) {
        await c.focus(); c.postMessage('open-chat'); return;
      }
    }
    await self.clients.openWindow(e.notification.data && e.notification.data.url || './#chat');
  })());
});
