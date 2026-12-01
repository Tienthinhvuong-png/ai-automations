/* Service worker: lưu sẵn giao diện để mở nhanh và dùng được khi mạng yếu.
   Khi sửa giá/sản phẩm, tăng số phiên bản CACHE để khách nhận bản mới. */
const CACHE = "teaway-v1";
const CORE = ["./", "index.html", "css/style.css", "js/app.js", "js/config.js", "data/products.js",
  "assets/img/emblem.webp", "assets/img/emblem-sm.webp", "assets/img/hero-poster.jpg",
  "assets/img/tra-xanh.webp", "assets/img/tra-trang.webp", "assets/img/tra-o-long.webp", "assets/img/hong-tra.webp", "assets/img/hop-qua.webp"];

self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.endsWith(".mp4")) return;
  // Mạng trước, mất mạng thì dùng bản đã lưu (giá luôn mới khi có mạng)
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return r; })
    .catch(() => caches.match(e.request)));
});
