'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const config = require('./config');
const { open } = require('./db');
const { seed } = require('./seed');
const { Router, HttpError, forbidden } = require('./http');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
};

function createApp(opts = {}) {
  const cfg = { ...config, ...opts };
  const db = open(cfg.dbPath);
  seed(db);

  const router = new Router();
  require('./routes/core').register(router);
  require('./routes/market').register(router);
  require('./routes/admin').register(router);

  function send(res, status, payload) {
    const body = JSON.stringify(payload);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(body);
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on('data', (c) => {
        size += c.length;
        if (size > 1e6) { reject(new HttpError(413, 'Dữ liệu gửi lên quá lớn')); req.destroy(); return; }
        chunks.push(c);
      });
      req.on('end', () => {
        if (!chunks.length) return resolve({});
        try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new HttpError(400, 'JSON không hợp lệ')); }
      });
      req.on('error', reject);
    });
  }

  function currentUser(token) {
    if (!token) return null;
    const row = db.prepare('SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?').get(token);
    if (!row) return null;
    if (row.expires_at < Date.now()) { db.prepare('DELETE FROM sessions WHERE token = ?').run(token); return null; }
    return row;
  }

  function serveStatic(req, res, pathname) {
    let file = path.normalize(path.join(PUBLIC_DIR, pathname));
    if (!file.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end(); }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(PUBLIC_DIR, 'index.html'); // SPA fallback
    const ext = path.extname(file);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' || file.endsWith('sw.js') ? 'no-cache' : 'public, max-age=3600',
    });
    fs.createReadStream(file).pipe(res);
  }

  async function handler(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    const url = new URL(req.url, 'http://localhost');
    if (!url.pathname.startsWith('/api/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
      return serveStatic(req, res, url.pathname);
    }
    if (url.pathname === '/api/health') {
      return send(res, 200, { ok: true, version: require('../package.json').version, time: new Date().toISOString() });
    }
    try {
      const m = router.match(req.method, url.pathname);
      if (!m) throw new HttpError(404, 'API không tồn tại');
      if (m.methodNotAllowed) throw new HttpError(405, 'Phương thức không được hỗ trợ');
      const auth = req.headers.authorization || '';
      const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
      const user = currentUser(token);
      const body = ['POST', 'PATCH', 'PUT'].includes(req.method) ? await readBody(req) : {};
      const ctx = {
        db, config: cfg, req, params: m.params, query: Object.fromEntries(url.searchParams), body: body || {}, user, token,
        requireUser() { if (!user) throw new HttpError(401, 'Vui lòng đăng nhập'); return user; },
        requireAdmin() { if (!user) throw new HttpError(401, 'Vui lòng đăng nhập'); if (user.role !== 'admin') throw forbidden(); return user; },
      };
      const out = await m.handler(ctx);
      if (out && typeof out === 'object' && 'status' in out && 'data' in out && Object.keys(out).length === 2) {
        return send(res, out.status, out.data);
      }
      return send(res, 200, out);
    } catch (e) {
      if (e instanceof HttpError) return send(res, e.status, { error: e.message });
      if (e && /constraint/i.test(String(e.message))) return send(res, 400, { error: 'Dữ liệu không hợp lệ' });
      console.error(e);
      return send(res, 500, { error: 'Lỗi máy chủ, vui lòng thử lại' });
    }
  }

  const server = http.createServer(handler);
  const { autoRelease } = require('./routes/market');
  const timer = setInterval(() => { try { autoRelease(db, cfg.autoReleaseDays); } catch (e) { console.error(e); } }, 3600 * 1000);
  timer.unref();
  autoRelease(db, cfg.autoReleaseDays);
  server.on('close', () => { clearInterval(timer); db.close(); });
  return { server, db };
}

module.exports = { createApp };

if (require.main === module) {
  const { server } = createApp();
  const shutdown = (sig) => {
    console.log(`Nhận ${sig}, đang dừng máy chủ…`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  server.listen(config.port, () => {
    console.log(`Hồng Phúc Booking đang chạy tại http://localhost:${config.port}`);
    console.log('Tài khoản demo: admin@hongphuc.vn/admin123 · khach@hongphuc.vn/khach123 · ban@hongphuc.vn/ban123');
  });
}
