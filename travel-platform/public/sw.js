// Service worker Hồng Phúc Booking
// - Vỏ ứng dụng (HTML/CSS/JS/biểu tượng) được lưu sẵn để mở nhanh và mở được khi mất mạng.
// - API danh mục công khai: lấy mạng trước, mất mạng thì dùng bản đã lưu.
// - Không bao giờ lưu dữ liệu cá nhân (request có Authorization) hay request ghi (POST/PATCH).
const VERSION = 'hongphuc-v4';
const SHELL_CACHE = VERSION + '-shell';
const DATA_CACHE = VERSION + '-data';
const SHELL = [
  '/', '/index.html', '/styles.css', '/app.js', '/manifest.webmanifest', '/brand/emblem.webp', '/brand/logo.webp',
  '/icons/icon-192.png', '/icons/icon-512.png', '/icons/maskable-512.png', '/icons/apple-touch-icon.png', '/icons/favicon-32.png',
];
const PUBLIC_API = [/^\/api\/products(\/\d+)?$/, /^\/api\/locations$/, /^\/api\/airports$/, /^\/api\/market\/listings$/, /^\/api\/market\/config$/];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Trang gửi 'SKIP_WAITING' khi người dùng bấm "Cập nhật"
self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

async function networkFirst(request, cacheName, fallbackUrl) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch {
    const hit = await cache.match(request, { ignoreSearch: cacheName === SHELL_CACHE });
    if (hit) return hit;
    if (fallbackUrl) return (await caches.match(fallbackUrl)) || Response.error();
    return new Response(JSON.stringify({ error: 'Bạn đang ngoại tuyến. Vui lòng kết nối mạng và thử lại.' }),
      { status: 503, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;

  if (url.pathname.startsWith('/api/')) {
    if (req.headers.has('Authorization') || !PUBLIC_API.some((re) => re.test(url.pathname))) return; // để trình duyệt xử lý bình thường
    e.respondWith(networkFirst(req, DATA_CACHE));
    return;
  }
  if (req.mode === 'navigate') {
    e.respondWith(networkFirst(req, SHELL_CACHE, '/index.html'));
    return;
  }
  e.respondWith(networkFirst(req, SHELL_CACHE));
});
