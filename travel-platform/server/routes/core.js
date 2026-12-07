'use strict';
/**
 * V1 — Kinh doanh dịch vụ: tài khoản, sản phẩm (khách sạn, homestay, tour, vé máy bay, dịch vụ),
 * đặt chỗ, thanh toán, ví, đánh giá.
 */
const { tx } = require('../db');
const { hashPassword, verifyPassword, newToken } = require('../auth');
const { walletChange } = require('../wallet');
const { bad, notFound, forbidden, str, int, date, oneOf, genCode, today } = require('../http');

const TYPES = ['hotel', 'homestay', 'tour', 'flight', 'service'];
const STAY_TYPES = ['hotel', 'homestay'];
const STOCK_TYPES = ['tour', 'flight', 'service'];
const PAY_METHODS = ['wallet', 'card', 'bank_transfer', 'pay_at_property'];

function publicUser(u) {
  return u && { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, wallet: u.wallet, created_at: u.created_at };
}

function parseProduct(p) {
  return p && { ...p, attrs: JSON.parse(p.attrs || '{}'), active: !!p.active, featured: !!p.featured };
}

function createSession(db, config, userId) {
  const token = newToken();
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?,?,?)')
    .run(token, userId, Date.now() + config.sessionDays * 86400000);
  return token;
}

function nightsBetween(a, b) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

function applyCoupon(db, code, total) {
  if (!code) return { discount: 0, coupon: null };
  const c = db.prepare('SELECT * FROM coupons WHERE code = ? AND active = 1').get(String(code).trim().toUpperCase());
  if (!c) throw bad('Mã giảm giá không tồn tại hoặc đã hết hạn');
  if (total < c.min_total) throw bad(`Mã ${c.code} áp dụng cho đơn từ ${c.min_total.toLocaleString('vi-VN')}đ`);
  let discount = Math.floor(total * c.percent / 100);
  if (c.max_discount > 0) discount = Math.min(discount, c.max_discount);
  return { discount, coupon: c.code };
}

function loadBooking(db, id) {
  const b = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id);
  if (!b) return null;
  b.contact = JSON.parse(b.contact || '{}');
  b.items = db.prepare('SELECT * FROM booking_items WHERE booking_id = ?').all(id);
  return b;
}

function register(r) {
  // ---------------- Auth ----------------
  r.post('/api/auth/register', ({ db, config, body }) => {
    const name = str(body.name, 'Họ tên', { min: 2, max: 100 });
    const email = str(body.email, 'Email', { max: 200 }).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw bad('Email không hợp lệ');
    const phone = str(body.phone, 'Số điện thoại', { required: false, max: 20 });
    const password = str(body.password, 'Mật khẩu', { min: 6, max: 200 });
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) throw bad('Email đã được đăng ký');
    const res = db.prepare('INSERT INTO users (name, email, phone, password_hash) VALUES (?,?,?,?)')
      .run(name, email, phone, hashPassword(password));
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(res.lastInsertRowid);
    return { status: 201, data: { token: createSession(db, config, user.id), user: publicUser(user) } };
  });

  r.post('/api/auth/login', ({ db, config, body }) => {
    const email = str(body.email, 'Email').toLowerCase();
    const password = str(body.password, 'Mật khẩu');
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user || !verifyPassword(password, user.password_hash)) throw bad('Email hoặc mật khẩu không đúng');
    return { token: createSession(db, config, user.id), user: publicUser(user) };
  });

  r.post('/api/auth/logout', ({ db, token }) => {
    if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return { ok: true };
  });

  r.get('/api/me', ({ requireUser }) => publicUser(requireUser()));

  r.patch('/api/me', ({ db, body, requireUser }) => {
    const u = requireUser();
    const name = str(body.name ?? u.name, 'Họ tên', { min: 2, max: 100 });
    const phone = str(body.phone ?? u.phone, 'Số điện thoại', { required: false, max: 20 });
    db.prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?').run(name, phone, u.id);
    if (body.new_password) {
      if (!verifyPassword(String(body.old_password || ''), u.password_hash)) throw bad('Mật khẩu cũ không đúng');
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?')
        .run(hashPassword(str(body.new_password, 'Mật khẩu mới', { min: 6 })), u.id);
    }
    return publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(u.id));
  });

  // ---------------- Sản phẩm ----------------
  r.get('/api/products', ({ db, query }) => {
    const where = ['active = 1'];
    const args = [];
    if (query.type) { where.push('type = ?'); args.push(oneOf(query.type, 'type', TYPES)); }
    if (query.q) { where.push('(title LIKE ? OR location LIKE ? OR description LIKE ?)'); const q = `%${query.q}%`; args.push(q, q, q); }
    if (query.location) { where.push('location LIKE ?'); args.push(`%${query.location}%`); }
    if (query.min) { where.push('price >= ?'); args.push(Number(query.min) || 0); }
    if (query.max) { where.push('price <= ?'); args.push(Number(query.max) || 0); }
    if (query.from) { where.push("json_extract(attrs, '$.from') = ?"); args.push(String(query.from).toUpperCase()); }
    if (query.to) { where.push("json_extract(attrs, '$.to') = ?"); args.push(String(query.to).toUpperCase()); }
    if (query.featured) where.push('featured = 1');
    const sorts = { price_asc: 'price ASC', price_desc: 'price DESC', rating: 'rating DESC', newest: 'id DESC' };
    const order = sorts[query.sort] || 'featured DESC, rating DESC';
    const limit = Math.min(Number(query.limit) || 60, 200);
    const rows = db.prepare(`SELECT * FROM products WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ${limit}`).all(...args);
    return rows.map(parseProduct);
  });

  r.get('/api/products/:id', ({ db, params }) => {
    const p = db.prepare('SELECT * FROM products WHERE id = ? AND active = 1').get(params.id);
    if (!p) throw notFound('Sản phẩm không tồn tại');
    const reviews = db.prepare(`SELECT r.rating, r.comment, r.created_at, u.name FROM reviews r
      JOIN users u ON u.id = r.user_id WHERE product_id = ? ORDER BY r.id DESC LIMIT 50`).all(p.id);
    const related = db.prepare('SELECT * FROM products WHERE active = 1 AND id != ? AND (type = ? OR location = ?) ORDER BY rating DESC LIMIT 4')
      .all(p.id, p.type, p.location).map(parseProduct);
    return { ...parseProduct(p), reviews, related };
  });

  r.get('/api/locations', ({ db }) =>
    db.prepare("SELECT DISTINCT location FROM products WHERE active = 1 ORDER BY location").all().map((x) => x.location));

  r.get('/api/airports', ({ db }) => {
    const rows = db.prepare("SELECT DISTINCT json_extract(attrs,'$.from') a FROM products WHERE type='flight' UNION SELECT DISTINCT json_extract(attrs,'$.to') FROM products WHERE type='flight'").all();
    return rows.map((x) => x.a).filter(Boolean).sort();
  });

  r.post('/api/products/:id/reviews', ({ db, params, body, requireUser }) => {
    const u = requireUser();
    const rating = int(body.rating, 'Số sao', { min: 1, max: 5 });
    const comment = str(body.comment, 'Nhận xét', { required: false, max: 1000 }) || '';
    const used = db.prepare(`SELECT 1 FROM booking_items i JOIN bookings b ON b.id = i.booking_id
      WHERE b.user_id = ? AND i.product_id = ? AND b.status IN ('paid','confirmed','completed') LIMIT 1`).get(u.id, params.id);
    if (!used) throw forbidden('Bạn chỉ có thể đánh giá dịch vụ đã đặt và thanh toán');
    tx(db, () => {
      db.prepare(`INSERT INTO reviews (product_id, user_id, rating, comment) VALUES (?,?,?,?)
        ON CONFLICT(product_id, user_id) DO UPDATE SET rating = excluded.rating, comment = excluded.comment`).run(params.id, u.id, rating, comment);
      const agg = db.prepare('SELECT AVG(rating) a, COUNT(*) n FROM reviews WHERE product_id = ?').get(params.id);
      db.prepare('UPDATE products SET rating = ROUND(?, 1), reviews_count = ? WHERE id = ?').run(agg.a, agg.n, params.id);
    });
    return { status: 201, data: { ok: true } };
  });

  // ---------------- Mã giảm giá ----------------
  r.post('/api/coupons/check', ({ db, body }) => {
    const total = int(body.total, 'Tổng tiền', { min: 0 });
    return applyCoupon(db, str(body.code, 'Mã'), total);
  });

  // ---------------- Đặt chỗ ----------------
  r.post('/api/bookings', ({ db, body, requireUser }) => {
    const u = requireUser();
    if (!Array.isArray(body.items) || body.items.length === 0) throw bad('Giỏ hàng trống');
    if (body.items.length > 20) throw bad('Tối đa 20 dịch vụ mỗi đơn');
    const method = oneOf(body.payment_method, 'Phương thức thanh toán', PAY_METHODS);
    const contact = body.contact || {};
    const c = {
      name: str(contact.name, 'Tên người liên hệ', { min: 2, max: 100 }),
      phone: str(contact.phone, 'SĐT liên hệ', { min: 8, max: 20 }),
      email: str(contact.email, 'Email liên hệ', { required: false, max: 200 }),
    };
    const note = str(body.note, 'Ghi chú', { required: false, max: 1000 });

    return tx(db, () => {
      const lines = body.items.map((it) => {
        const p = db.prepare('SELECT * FROM products WHERE id = ? AND active = 1').get(it.product_id);
        if (!p) throw bad(`Dịch vụ #${it.product_id} không tồn tại`);
        const qty = int(it.qty ?? 1, 'Số lượng', { min: 1, max: 50 });
        let nights = 1;
        let start = null;
        let end = null;
        if (STAY_TYPES.includes(p.type)) {
          start = date(it.start_date, 'Nhận phòng');
          end = date(it.end_date, 'Trả phòng');
          if (start < today()) throw bad('Ngày nhận phòng không được ở quá khứ');
          nights = nightsBetween(start, end);
          if (nights < 1 || nights > 60) throw bad('Số đêm phải từ 1 đến 60');
        } else if (p.type === 'tour' || p.type === 'flight') {
          start = date(it.start_date, p.type === 'flight' ? 'Ngày bay' : 'Ngày khởi hành');
          if (start < today()) throw bad('Ngày khởi hành không được ở quá khứ');
        } else {
          start = date(it.start_date, 'Ngày sử dụng', { required: false });
        }
        if (STOCK_TYPES.includes(p.type)) {
          if (p.stock < qty) throw bad(`"${p.title}" chỉ còn ${p.stock} chỗ`);
          db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').run(qty, p.id);
        }
        return { p, qty, nights, start, end, subtotal: p.price * qty * nights };
      });
      const total = lines.reduce((s, l) => s + l.subtotal, 0);
      const { discount, coupon } = applyCoupon(db, body.coupon, total);
      const payable = total - discount;
      const code = genCode('BK');
      const status = method === 'pay_at_property' ? 'confirmed' : 'pending';
      const res = db.prepare(`INSERT INTO bookings (code, user_id, status, total, discount, coupon, payment_method, contact, note)
        VALUES (?,?,?,?,?,?,?,?,?)`).run(code, u.id, status, payable, discount, coupon, method, JSON.stringify(c), note);
      const bid = res.lastInsertRowid;
      const insItem = db.prepare(`INSERT INTO booking_items (booking_id, product_id, title, type, qty, nights, start_date, end_date, unit_price, subtotal)
        VALUES (?,?,?,?,?,?,?,?,?,?)`);
      for (const l of lines) insItem.run(bid, l.p.id, l.p.title, l.p.type, l.qty, l.nights, l.start, l.end, l.p.price, l.subtotal);
      if (method === 'wallet') {
        walletChange(db, u.id, -payable, 'booking_payment', code, 'Thanh toán đơn đặt chỗ');
        db.prepare("UPDATE bookings SET status = 'paid', paid_at = datetime('now') WHERE id = ?").run(bid);
      }
      return { status: 201, data: loadBooking(db, bid) };
    });
  });

  r.get('/api/bookings', ({ db, requireUser }) => {
    const u = requireUser();
    return db.prepare('SELECT id FROM bookings WHERE user_id = ? ORDER BY id DESC').all(u.id).map((b) => loadBooking(db, b.id));
  });

  r.get('/api/bookings/:id', ({ db, params, requireUser }) => {
    const u = requireUser();
    const b = loadBooking(db, params.id);
    if (!b || (b.user_id !== u.id && u.role !== 'admin')) throw notFound('Đơn không tồn tại');
    return b;
  });

  // Cổng thanh toán giả lập (thẻ / QR). Thay bằng VNPay/MoMo/Stripe khi triển khai thật.
  r.post('/api/bookings/:id/pay', ({ db, config, params, requireUser }) => {
    const u = requireUser();
    const b = db.prepare('SELECT * FROM bookings WHERE id = ? AND user_id = ?').get(params.id, u.id);
    if (!b) throw notFound('Đơn không tồn tại');
    if (b.status !== 'pending') throw bad('Đơn không ở trạng thái chờ thanh toán');
    if (b.payment_method === 'bank_transfer') throw bad('Đơn chuyển khoản sẽ được xác nhận bởi nhân viên khi nhận tiền');
    if (b.payment_method === 'card' && !config.demoPayments) throw bad('Cổng thanh toán thẻ chưa được cấu hình');
    tx(db, () => {
      if (b.payment_method === 'wallet') walletChange(db, u.id, -b.total, 'booking_payment', b.code, 'Thanh toán đơn đặt chỗ');
      db.prepare("UPDATE bookings SET status = 'paid', paid_at = datetime('now') WHERE id = ?").run(b.id);
    });
    return loadBooking(db, b.id);
  });

  r.post('/api/bookings/:id/cancel', ({ db, params, requireUser }) => {
    const u = requireUser();
    const b = db.prepare('SELECT * FROM bookings WHERE id = ?').get(params.id);
    if (!b || (b.user_id !== u.id && u.role !== 'admin')) throw notFound('Đơn không tồn tại');
    if (!['pending', 'paid', 'confirmed'].includes(b.status)) throw bad('Đơn này không thể huỷ');
    tx(db, () => {
      cancelBooking(db, b);
    });
    return loadBooking(db, b.id);
  });

  // ---------------- Ví ----------------
  r.get('/api/wallet', ({ db, requireUser }) => {
    const u = requireUser();
    const txs = db.prepare('SELECT * FROM wallet_tx WHERE user_id = ? ORDER BY id DESC LIMIT 100').all(u.id);
    const held = db.prepare("SELECT COALESCE(SUM(amount - fee),0) s FROM orders WHERE seller_id = ? AND status IN ('paid_escrow','delivered','disputed')").get(u.id).s;
    return { balance: u.wallet, pending_release: held, transactions: txs };
  });

  r.post('/api/wallet/topup', ({ db, config, body, requireUser }) => {
    const u = requireUser();
    if (!config.demoPayments) throw bad('Nạp tiền cần cổng thanh toán thật — chưa được cấu hình');
    const amount = int(body.amount, 'Số tiền', { min: 10000, max: 500000000 });
    const balance = tx(db, () => walletChange(db, u.id, amount, 'topup', genCode('TP'), 'Nạp tiền vào ví (demo)'));
    return { balance };
  });

  r.post('/api/wallet/withdraw', ({ db, body, requireUser }) => {
    const u = requireUser();
    const amount = int(body.amount, 'Số tiền', { min: 50000, max: 500000000 });
    const bank = str(body.bank, 'Tài khoản nhận', { min: 5, max: 200 });
    const balance = tx(db, () => walletChange(db, u.id, -amount, 'withdraw', genCode('WD'), `Rút về: ${bank}`));
    return { balance };
  });
}

/** Huỷ đơn: hoàn ví nếu đã trả, hoàn tồn kho. Gọi trong transaction. */
function cancelBooking(db, b) {
  if (b.status === 'paid' || (b.status === 'confirmed' && b.paid_at)) {
    walletChange(db, b.user_id, b.total, 'refund', b.code, 'Hoàn tiền đơn huỷ');
  }
  const items = db.prepare('SELECT * FROM booking_items WHERE booking_id = ?').all(b.id);
  for (const it of items) {
    if (STOCK_TYPES.includes(it.type)) db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').run(it.qty, it.product_id);
  }
  db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(b.id);
}

module.exports = { register, publicUser, parseProduct, loadBooking, cancelBooking, TYPES };
