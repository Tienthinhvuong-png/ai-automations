'use strict';
/** Trang quản trị: thống kê, quản lý sản phẩm, đơn đặt chỗ, kiểm duyệt tin đăng, xử lý khiếu nại. */
const { tx } = require('../db');
const { walletChange } = require('../wallet');
const { bad, notFound, str, int, oneOf } = require('../http');
const { publicUser, parseProduct, loadBooking, cancelBooking, TYPES } = require('./core');
const { releaseToSeller, refundBuyer, loadOrder, parseListing } = require('./market');

function productFields(body, current = {}) {
  const v = { ...current, ...body };
  return {
    type: oneOf(v.type, 'Loại', TYPES),
    title: str(v.title, 'Tên', { min: 3, max: 200 }),
    location: str(v.location, 'Địa điểm', { max: 150 }),
    description: str(v.description, 'Mô tả', { required: false, max: 5000 }) || '',
    price: int(v.price, 'Giá', { min: 0, max: 1e10 }),
    unit: str(v.unit || 'đêm', 'Đơn vị', { max: 20 }),
    icon: str(v.icon || '🏨', 'Biểu tượng', { max: 8 }),
    stock: int(v.stock ?? 10, 'Tồn kho', { min: 0, max: 100000 }),
    active: v.active === false || v.active === 0 ? 0 : 1,
    featured: v.featured === true || v.featured === 1 ? 1 : 0,
    attrs: JSON.stringify(typeof v.attrs === 'string' ? JSON.parse(v.attrs || '{}') : (v.attrs || {})),
  };
}

function register(r) {
  r.get('/api/admin/stats', ({ db, requireAdmin }) => {
    requireAdmin();
    const one = (sql, ...a) => db.prepare(sql).get(...a);
    const revenue = one("SELECT COALESCE(SUM(total),0) s, COUNT(*) n FROM bookings WHERE status IN ('paid','confirmed','completed')");
    const byType = db.prepare(`SELECT i.type, COALESCE(SUM(i.subtotal),0) revenue, COUNT(*) items FROM booking_items i
      JOIN bookings b ON b.id = i.booking_id WHERE b.status IN ('paid','confirmed','completed') GROUP BY i.type`).all();
    const daily = db.prepare(`SELECT date(created_at) d, SUM(total) revenue, COUNT(*) n FROM bookings
      WHERE status IN ('paid','confirmed','completed') AND created_at >= date('now','-30 days') GROUP BY d ORDER BY d`).all();
    const gmv = one("SELECT COALESCE(SUM(amount),0) gmv, COALESCE(SUM(fee),0) fees, COUNT(*) n FROM orders WHERE status = 'completed'");
    const escrow = one("SELECT COALESCE(SUM(amount),0) s FROM orders WHERE status IN ('paid_escrow','delivered','disputed')").s;
    return {
      users: one('SELECT COUNT(*) n FROM users').n,
      products: one('SELECT COUNT(*) n FROM products WHERE active = 1').n,
      bookings: one('SELECT COUNT(*) n FROM bookings').n,
      pending_bookings: one("SELECT COUNT(*) n FROM bookings WHERE status = 'pending'").n,
      revenue: revenue.s,
      paid_bookings: revenue.n,
      revenue_by_type: byType,
      revenue_daily: daily,
      market: {
        active_listings: one("SELECT COUNT(*) n FROM listings WHERE status = 'active'").n,
        pending_review: one("SELECT COUNT(*) n FROM listings WHERE status = 'pending_review'").n,
        completed_orders: gmv.n,
        gmv: gmv.gmv,
        fees: gmv.fees,
        escrow_balance: escrow,
        disputes: one("SELECT COUNT(*) n FROM orders WHERE status = 'disputed'").n,
      },
    };
  });

  // ---- Sản phẩm ----
  r.get('/api/admin/products', ({ db, requireAdmin }) => {
    requireAdmin();
    return db.prepare('SELECT * FROM products ORDER BY id DESC').all().map(parseProduct);
  });
  r.post('/api/admin/products', ({ db, body, requireAdmin }) => {
    requireAdmin();
    const f = productFields(body);
    const res = db.prepare(`INSERT INTO products (type, title, location, description, price, unit, icon, stock, active, featured, attrs)
      VALUES (:type,:title,:location,:description,:price,:unit,:icon,:stock,:active,:featured,:attrs)`).run(f);
    return { status: 201, data: parseProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(res.lastInsertRowid)) };
  });
  r.patch('/api/admin/products/:id', ({ db, params, body, requireAdmin }) => {
    requireAdmin();
    const cur = parseProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(params.id));
    if (!cur) throw notFound();
    const f = productFields(body, cur);
    db.prepare(`UPDATE products SET type=:type, title=:title, location=:location, description=:description, price=:price,
      unit=:unit, icon=:icon, stock=:stock, active=:active, featured=:featured, attrs=:attrs WHERE id = :id`).run({ ...f, id: cur.id });
    return parseProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(cur.id));
  });
  r.delete('/api/admin/products/:id', ({ db, params, requireAdmin }) => {
    requireAdmin();
    db.prepare('UPDATE products SET active = 0 WHERE id = ?').run(params.id);
    return { ok: true };
  });

  // ---- Đơn đặt chỗ ----
  r.get('/api/admin/bookings', ({ db, query, requireAdmin }) => {
    requireAdmin();
    const rows = query.status
      ? db.prepare('SELECT b.id FROM bookings b WHERE status = ? ORDER BY id DESC LIMIT 500').all(query.status)
      : db.prepare('SELECT id FROM bookings ORDER BY id DESC LIMIT 500').all();
    return rows.map((b) => {
      const full = loadBooking(db, b.id);
      full.user = publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(full.user_id));
      return full;
    });
  });
  r.patch('/api/admin/bookings/:id', ({ db, params, body, requireAdmin }) => {
    requireAdmin();
    const b = db.prepare('SELECT * FROM bookings WHERE id = ?').get(params.id);
    if (!b) throw notFound();
    const status = oneOf(body.status, 'Trạng thái', ['paid', 'confirmed', 'completed', 'cancelled']);
    const allowed = {
      pending: ['paid', 'confirmed', 'cancelled'],
      paid: ['confirmed', 'completed', 'cancelled'],
      confirmed: ['paid', 'completed', 'cancelled'],
      completed: [],
      cancelled: [],
    };
    if (!allowed[b.status].includes(status)) throw bad(`Không thể chuyển từ "${b.status}" sang "${status}"`);
    tx(db, () => {
      if (status === 'cancelled') return cancelBooking(db, b);
      const markPaid = status === 'paid' || (b.status === 'pending' && status !== 'confirmed');
      db.prepare(`UPDATE bookings SET status = ?, paid_at = CASE WHEN ? THEN COALESCE(paid_at, datetime('now')) ELSE paid_at END WHERE id = ?`)
        .run(status, markPaid ? 1 : 0, b.id);
    });
    return loadBooking(db, b.id);
  });

  // ---- Sàn giao dịch ----
  r.get('/api/admin/listings', ({ db, query, requireAdmin }) => {
    requireAdmin();
    const where = query.status ? 'WHERE l.status = ?' : '';
    const args = query.status ? [query.status] : [];
    return db.prepare(`SELECT l.*, u.name seller_name FROM listings l JOIN users u ON u.id = l.seller_id ${where} ORDER BY l.id DESC LIMIT 500`)
      .all(...args).map(parseListing);
  });
  r.patch('/api/admin/listings/:id', ({ db, params, body, requireAdmin }) => {
    requireAdmin();
    const status = oneOf(body.status, 'Trạng thái', ['active', 'rejected', 'closed']);
    const l = db.prepare('SELECT * FROM listings WHERE id = ?').get(params.id);
    if (!l) throw notFound();
    db.prepare('UPDATE listings SET status = ? WHERE id = ?').run(status === 'active' && l.quantity === 0 ? 'sold_out' : status, l.id);
    return parseListing(db.prepare('SELECT * FROM listings WHERE id = ?').get(l.id));
  });
  r.get('/api/admin/orders', ({ db, query, requireAdmin }) => {
    requireAdmin();
    const rows = query.status
      ? db.prepare('SELECT id FROM orders WHERE status = ? ORDER BY id DESC LIMIT 500').all(query.status)
      : db.prepare('SELECT id FROM orders ORDER BY id DESC LIMIT 500').all();
    return rows.map((o) => loadOrder(db, o.id));
  });
  r.post('/api/admin/orders/:id/resolve', ({ db, params, body, requireAdmin }) => {
    requireAdmin();
    const o = loadOrder(db, params.id);
    if (!o) throw notFound();
    if (o.status !== 'disputed') throw bad('Chỉ xử lý được đơn đang khiếu nại');
    const decision = oneOf(body.decision, 'Quyết định', ['refund', 'release']);
    const note = str(body.note, 'Ghi chú xử lý', { required: false, max: 1000 }) || '';
    tx(db, () => {
      if (decision === 'refund') refundBuyer(db, o, 'refunded', `Admin hoàn tiền người mua. ${note}`.trim());
      else releaseToSeller(db, o, `Admin giải ngân cho người bán. ${note}`.trim());
    });
    return loadOrder(db, o.id);
  });

  // ---- Người dùng ----
  r.get('/api/admin/users', ({ db, requireAdmin }) => {
    requireAdmin();
    return db.prepare('SELECT * FROM users ORDER BY id DESC').all().map(publicUser);
  });
  r.post('/api/admin/users/:id/adjust-wallet', ({ db, params, body, requireAdmin }) => {
    requireAdmin();
    const amount = int(body.amount, 'Số tiền', { min: -1e10, max: 1e10 });
    const note = str(body.note, 'Lý do', { min: 3, max: 300 });
    const balance = tx(db, () => walletChange(db, Number(params.id), amount, 'admin_adjust', null, note));
    return { balance };
  });
}

module.exports = { register };
