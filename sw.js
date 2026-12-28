/*
  スマホへの通知を受けて出すだけ（2026-12-28）。**fetch は横取りしない・何も覚えない**
  （覚えると古い画面が出るので、キャッシュは置かないと決めてある）。
  中身は 馬術部API/worker/push.mjs が送る { 題, 本文, url, 札, 合計 }。
*/
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let x = {};
  try { x = e.data.json(); } catch (err) { /* 読めなくても、何か出さないとブラウザに止められる */ }
  const 出す = [self.registration.showNotification(x.題 || '北大馬術部', {
    body: x.本文 || '', tag: x.札 || 'bajutsubu', renotify: true, lang: 'ja',
    icon: 'icon-192.png', data: { url: x.url || './' },
  })];
  if (typeof x.合計 === 'number' && self.navigator.setAppBadge) 出す.push(self.navigator.setAppBadge(x.合計).catch(() => {}));
  e.waitUntil(Promise.all(出す));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const 先 = new URL((e.notification.data || {}).url || './', self.registration.scope);
  if (先.origin !== self.location.origin) return;
  e.waitUntil((async () => {
    // マイページが開いていればそこで開く。ほかの画面（書きかけかもしれない）は動かさない
    const 家 = new URL(self.registration.scope).pathname;
    const たち = await self.clients.matchAll({ type: 'window' });
    const c = たち.filter((w) => { const p = new URL(w.url).pathname; return p === 家 || p === 家 + 'index.html'; })[0];
    if (c) { try { await c.focus(); await c.navigate(先.href); return; } catch (err) { /* 下で新しく開く */ } }
    await self.clients.openWindow(先.href);
  })());
});
