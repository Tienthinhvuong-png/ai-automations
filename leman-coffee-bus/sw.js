/* Service worker: lưu sẵn giao diện để app mở nhanh và vẫn xem được menu khi mạng yếu.
   Mỗi lần sửa menu/giao diện, tăng số phiên bản VERSION để khách nhận bản mới. */
const VERSION = 'leman-v2';
const ASSETS = ['./', 'index.html', 'css/style.css', 'config.js', 'data/menu.js', 'js/app.js', 'js/vietqr.js', 'js/vendor/qrcode.js', 'manifest.webmanifest', 'icons/logo-256.webp', 'icons/favicon-32.png', 'icons/icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Ưu tiên mạng (để giá/menu luôn mới), mất mạng thì dùng bản đã lưu. Không đụng tới yêu cầu gửi đơn (POST).
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(r, copy)); return res; }).catch(() => caches.match(r).then(m => m || caches.match('index.html'))));
});
