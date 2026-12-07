// Dựng bản demo một file chạy hoàn toàn trong trình duyệt (dùng cho artifact / mở file trực tiếp).
// Giao diện lấy nguyên public/; API được trả lời bởi demo/mock-api.js thay cho máy chủ Node.js.
// Chạy: node demo/build.js  ->  demo/hong-phuc-booking-demo.html
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const between = (src, start, end) => {
  const a = src.indexOf(start); const b = src.indexOf(end, a);
  if (a < 0 || b < 0) throw new Error(`Không tìm thấy đoạn ${start} … ${end}`);
  return src.slice(a, b);
};
const replaceOnce = (src, a, b) => {
  if (src.split(a).length !== 2) throw new Error('Cần đúng một chỗ: ' + a);
  return src.replace(a, () => b);
};

// Dùng chung mã kiểm tra dữ liệu và dữ liệu mẫu với máy chủ thật
const helpers = between(read('server/http.js'), 'class HttpError', 'module.exports');
const sample = between(read('server/seed.js'), 'const P = ', 'function seed(');
const mock = read('demo/mock-api.js');
const icon = 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'public/icons/icon-192.png')).toString('base64');
const asData = (f, type) => `data:${type};base64,` + fs.readFileSync(path.join(root, f)).toString('base64');
const emblem = asData('public/brand/emblem.webp', 'image/webp');
const logo = asData('public/brand/logo.webp', 'image/webp');
const favicon = 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'public/icons/favicon-32.png')).toString('base64');

let app = read('public/app.js');
app = app.replaceAll('/icons/icon-192.png', icon);
app = app.replaceAll('src="/brand/logo.webp"', 'src="${HP_LOGO}"'); // logo lớn chỉ nhúng một lần
app = replaceOnce(app, "if ('serviceWorker' in navigator && window.isSecureContext) {", 'if (false) { // demo: khung artifact không cho service worker');

const storageShim = `
for (const name of ['localStorage', 'sessionStorage']) {
  try { const s = window[name]; s.setItem('__t', '1'); s.removeItem('__t'); }
  catch {
    const m = new Map();
    const mem = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() };
    try { Object.defineProperty(window, name, { value: mem, configurable: true }); } catch { /* bỏ qua */ }
  }
}`;

const bar = `
<div class="demo-bar" role="region" aria-label="Bản demo">
  <span><b>Bản demo</b> chạy ngay trong trình duyệt, dữ liệu chỉ lưu trên máy bạn.</span>
  <span class="demo-acts">Đăng nhập nhanh:
    <button type="button" data-demo="khach@hongphuc.vn|khach123|#/">Khách hàng</button>
    <button type="button" data-demo="ban@hongphuc.vn|ban123|#/market/me">Người bán</button>
    <button type="button" data-demo="admin@hongphuc.vn|admin123|#/admin">Quản trị</button>
    <button type="button" id="demoReset" class="ghost">Đặt lại dữ liệu</button>
  </span>
</div>`;

const barCss = `
.demo-bar{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;justify-content:center;padding:8px max(4vw,12px);background:#3d0f24;color:#fbe3ec;font-size:14px;line-height:1.4}
.demo-bar b{color:#f5d76e}
.demo-acts{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.demo-bar button{min-height:34px;padding:4px 12px;border-radius:99px;border:1px solid #d4a017;background:#d4a017;color:#3d2b00;font:600 13px inherit;font-family:inherit;cursor:pointer}
.demo-bar button.ghost{background:transparent;color:#f5d76e}
.demo-bar button:focus-visible{outline:2px solid #fff;outline-offset:2px}
#installBar{display:none!important}`;

const barJs = `
{
  for (const img of document.querySelectorAll('img[data-hp-logo]')) img.src = HP_LOGO;
  for (const b of document.querySelectorAll('[data-demo]')) {
    b.addEventListener('click', () => {
      const [email, pw, go] = b.dataset.demo.split('|');
      const r = HP_DEMO.login(email, pw);
      setSession(r.token, r.user);
      toast('Đã đăng nhập: ' + r.user.name);
      if (location.hash === go) route(); else location.hash = go;
    });
  }
  document.getElementById('demoReset').addEventListener('click', async () => {
    if (!(await ask('Xoá mọi thao tác đã làm và khôi phục dữ liệu mẫu ban đầu?', { okText: 'Đặt lại', danger: true }))) return;
    HP_DEMO.reset();
    state.cart = []; saveCart();
    setSession(null, null);
    toast('Đã khôi phục dữ liệu mẫu');
    if (location.hash === '#/' || !location.hash) route(); else location.hash = '#/';
  });
}`;

let html = read('public/index.html');
html = html.replace(/\s*<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g, '');
html = html.replaceAll('/brand/emblem.webp', emblem).replaceAll('src="/brand/logo.webp"', 'data-hp-logo');
html = replaceOnce(html, '<title>Hồng Phúc Booking – Khách sạn, Homestay, Tour, Vé máy bay & Sàn vé</title>', `<title>Hồng Phúc Booking – Bản demo</title>\n  <link rel="icon" href="${favicon}" type="image/png">`);
html = replaceOnce(html, ', viewport-fit=cover', ''); // trong khung artifact không cần tràn viền
html = replaceOnce(html, '<link rel="stylesheet" href="/styles.css">', `<style>\n${read('public/styles.css')}\n${barCss}\n</style>`);
html = replaceOnce(html, '<body>\n', `<body>\n${bar}\n`);
const scripts = [storageShim + `\nconst HP_LOGO = '${logo}';`, '{\n' + helpers + sample + mock + '\n}', app, barJs]
  .map((s) => `<script>\n${s.replaceAll('</script', '<\\/script')}\n</script>`).join('\n');
html = replaceOnce(html, '<script src="/app.js"></script>', scripts);

const out = path.join(__dirname, 'hong-phuc-booking-demo.html');
fs.writeFileSync(out, html);
console.log('Demo:', out, (fs.statSync(out).size / 1024).toFixed(0) + ' KB');
