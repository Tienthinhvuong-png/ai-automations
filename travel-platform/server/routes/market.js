'use strict';
/**
 * V2 — Sàn giao dịch mua bán vé / voucher giữa người dùng (C2C) có ký quỹ (escrow).
 *
 * Luồng đơn hàng:
 *   Người mua trả tiền từ ví  -> paid_escrow (sàn giữ tiền)
 *   Người bán giao vé          -> delivered
 *   Người mua xác nhận         -> completed  (giải ngân cho người bán, trừ phí sàn)
 *   Hoặc khiếu nại             -> disputed   (admin xử lý: refunded / completed)
 *   Người bán huỷ trước khi giao -> cancelled (hoàn tiền người mua)
 *   Quá AUTO_RELEASE_DAYS sau khi giao mà không khiếu nại -> tự động completed
 */
const { tx } = require('../db');
const { walletChange } = require('../wallet');
const { bad, notFound, forbidden, str, int, date, oneOf, genCode } = require('../http');

const CATEGORIES = ['flight', 'hotel', 'homestay', 'tour', 'event', 'service'];

function parseListing(l) {
  return l && { ...l, attrs: JSON.parse(l.attrs || '{}'), allow_offers: !!l.allow_offers };
}

function sellerStats(db, sellerId) {
  const s = db.prepare('SELECT AVG(rating) avg, COUNT(*) n FROM order_reviews WHERE seller_id = ?').get(sellerId);
  const sold = db.prepare("SELECT COUNT(*) n FROM orders WHERE seller_id = ? AND status = 'completed'").get(sellerId).n;
  const u = db.prepare('SELECT id, name, created_at FROM users WHERE id = ?').get(sellerId);
  return { ...u, rating: s.avg ? Math.round(s.avg * 10) / 10 : null, reviews: s.n, completed_sales: sold };
}

function loadOrder(db, id) {
  const o = db.prepare(`SELECT o.*, l.title, l.category, l.use_date, l.location,
      b.name buyer_name, s.name seller_name
    FROM orders o JOIN listings l ON l.id = o.listing_id
    JOIN users b ON b.id = o.buyer_id JOIN users s ON s.id = o.seller_id WHERE o.id = ?`).get(id);
  if (!o) return null;
  o.review = db.prepare('SELECT rating, comment, created_at FROM order_reviews WHERE order_id = ?').get(id) || null;
  return o;
}

function orderFor(db, id, user) {
  const o = loadOrder(db, id);
  if (!o || (o.buyer_id !== user.id && o.seller_id !== user.id && user.role !== 'admin')) throw notFound('Đơn hàng không tồn tại');
  return o;
}

/** Giải ngân cho người bán (trừ phí sàn). Gọi trong transaction. */
function releaseToSeller(db, o, resolution = null) {
  walletChange(db, o.seller_id, o.amount - o.fee, 'sale_income', o.code, `Bán vé (đã trừ phí sàn ${o.fee.toLocaleString('vi-VN')}đ)`);
  db.prepare("UPDATE orders SET status = 'completed', completed_at = datetime('now'), resolution = COALESCE(?, resolution) WHERE id = ?")
    .run(resolution, o.id);
}

/** Hoàn tiền người mua và trả lại số lượng cho tin đăng. Gọi trong transaction. */
function refundBuyer(db, o, status, resolution = null) {
  walletChange(db, o.buyer_id, o.amount, 'refund', o.code, 'Hoàn tiền đơn mua vé');
  db.prepare("UPDATE listings SET quantity = quantity + ?, status = CASE WHEN status = 'sold_out' THEN 'active' ELSE status END WHERE id = ?")
    .run(o.qty, o.listing_id);
  db.prepare('UPDATE orders SET status = ?, resolution = COALESCE(?, resolution) WHERE id = ?').run(status, resolution, o.id);
}

function autoRelease(db, days) {
  const due = db.prepare(`SELECT * FROM orders WHERE status = 'delivered'
    AND delivered_at <= datetime('now', ?)`).all(`-${days} days`);
  for (const o of due) tx(db, () => releaseToSeller(db, o, 'Tự động giải ngân do người mua không phản hồi'));
  return due.length;
}

/** Tạo đơn mua + trừ tiền người mua vào ký quỹ. Gọi trong transaction. */
function createOrder(db, config, listing, buyer, qty, unitPrice, offerId = null) {
  if (listing.status !== 'active') throw bad('Tin đăng không còn mở bán');
  if (listing.seller_id === buyer.id) throw bad('Bạn không thể mua tin đăng của chính mình');
  if (listing.quantity < qty) throw bad(`Chỉ còn ${listing.quantity} vé`);
  const amount = unitPrice * qty;
  const fee = Math.round(amount * config.marketFeePercent / 100);
  const code = genCode('OD');
  const res = db.prepare(`INSERT INTO orders (code, listing_id, buyer_id, seller_id, qty, unit_price, amount, fee, offer_id)
    VALUES (?,?,?,?,?,?,?,?,?)`).run(code, listing.id, buyer.id, listing.seller_id, qty, unitPrice, amount, fee, offerId);
  walletChange(db, buyer.id, -amount, 'market_payment', code, `Mua vé: ${listing.title} (ký quỹ)`);
  const left = listing.quantity - qty;
  db.prepare('UPDATE listings SET quantity = ?, status = ? WHERE id = ?').run(left, left === 0 ? 'sold_out' : 'active', listing.id);
  return res.lastInsertRowid;
}

function register(r) {
  r.get('/api/market/config', ({ config }) => ({ fee_percent: config.marketFeePercent, auto_release_days: config.autoReleaseDays, categories: CATEGORIES }));

  // ---------------- Tin đăng ----------------
  r.get('/api/market/listings', ({ db, query }) => {
    const where = ["l.status = 'active'"];
    const args = [];
    if (query.category) { where.push('l.category = ?'); args.push(oneOf(query.category, 'category', CATEGORIES)); }
    if (query.q) { where.push('(l.title LIKE ? OR l.location LIKE ? OR l.description LIKE ?)'); const q = `%${query.q}%`; args.push(q, q, q); }
    if (query.min) { where.push('l.price >= ?'); args.push(Number(query.min) || 0); }
    if (query.max) { where.push('l.price <= ?'); args.push(Number(query.max) || 0); }
    if (query.seller) { where.push('l.seller_id = ?'); args.push(Number(query.seller)); }
    const sorts = { price_asc: 'l.price ASC', price_desc: 'l.price DESC', date: 'l.use_date ASC', discount: '(1.0 * l.price / NULLIF(l.original_price,0)) ASC' };
    const order = sorts[query.sort] || 'l.id DESC';
    return db.prepare(`SELECT l.*, u.name seller_name FROM listings l JOIN users u ON u.id = l.seller_id
      WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 200`).all(...args).map(parseListing);
  });

  r.get('/api/market/listings/:id', ({ db, params, user }) => {
    const l = db.prepare('SELECT * FROM listings WHERE id = ?').get(params.id);
    if (!l) throw notFound('Tin đăng không tồn tại');
    const isOwner = user && (user.id === l.seller_id || user.role === 'admin');
    if (!['active', 'sold_out'].includes(l.status) && !isOwner) throw notFound('Tin đăng không tồn tại');
    if (!isOwner) db.prepare('UPDATE listings SET views = views + 1 WHERE id = ?').run(l.id);
    const seller = sellerStats(db, l.seller_id);
    const reviews = db.prepare(`SELECT r.rating, r.comment, r.created_at, u.name FROM order_reviews r
      JOIN orders o ON o.id = r.order_id JOIN users u ON u.id = o.buyer_id WHERE r.seller_id = ? ORDER BY r.created_at DESC LIMIT 10`).all(l.seller_id);
    return { ...parseListing(l), seller, seller_reviews: reviews, is_owner: !!(user && user.id === l.seller_id) };
  });

  r.post('/api/market/listings', ({ db, body, requireUser }) => {
    const u = requireUser();
    const category = oneOf(body.category, 'Danh mục', CATEGORIES);
    const title = str(body.title, 'Tiêu đề', { min: 8, max: 150 });
    const description = str(body.description, 'Mô tả', { required: false, max: 3000 }) || '';
    const location = str(body.location, 'Địa điểm', { required: false, max: 150 }) || '';
    const useDate = date(body.use_date, 'Ngày sử dụng', { required: false });
    if (useDate && useDate < new Date().toISOString().slice(0, 10)) throw bad('Ngày sử dụng đã qua');
    const original = int(body.original_price ?? 0, 'Giá gốc', { min: 0, max: 1e10 });
    const price = int(body.price, 'Giá bán', { min: 1000, max: 1e10 });
    const quantity = int(body.quantity ?? 1, 'Số lượng', { min: 1, max: 100 });
    const attrs = body.attrs && typeof body.attrs === 'object' ? body.attrs : {};
    // Chống đầu cơ: bán cao hơn giá gốc phải qua kiểm duyệt
    const status = original > 0 && price > original ? 'pending_review' : 'active';
    const res = db.prepare(`INSERT INTO listings (seller_id, category, title, description, location, use_date, original_price, price, quantity, allow_offers, status, attrs)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(u.id, category, title, description, location, useDate, original, price, quantity,
      body.allow_offers === false ? 0 : 1, status, JSON.stringify(attrs).slice(0, 4000));
    return { status: 201, data: parseListing(db.prepare('SELECT * FROM listings WHERE id = ?').get(res.lastInsertRowid)) };
  });

  r.patch('/api/market/listings/:id', ({ db, params, body, requireUser }) => {
    const u = requireUser();
    const l = db.prepare('SELECT * FROM listings WHERE id = ?').get(params.id);
    if (!l || l.seller_id !== u.id) throw notFound('Tin đăng không tồn tại');
    if (l.status === 'rejected') throw bad('Tin đăng đã bị từ chối, vui lòng tạo tin mới');
    const price = body.price !== undefined ? int(body.price, 'Giá bán', { min: 1000, max: 1e10 }) : l.price;
    const quantity = body.quantity !== undefined ? int(body.quantity, 'Số lượng', { min: 0, max: 100 }) : l.quantity;
    const description = body.description !== undefined ? (str(body.description, 'Mô tả', { required: false, max: 3000 }) || '') : l.description;
    let status = l.status;
    if (body.status !== undefined) status = oneOf(body.status, 'Trạng thái', ['active', 'closed']);
    if (status === 'active' && l.original_price > 0 && price > l.original_price) status = 'pending_review';
    if (status === 'active' && quantity === 0) status = 'sold_out';
    db.prepare('UPDATE listings SET price = ?, quantity = ?, description = ?, status = ? WHERE id = ?')
      .run(price, quantity, description, status, l.id);
    return parseListing(db.prepare('SELECT * FROM listings WHERE id = ?').get(l.id));
  });

  r.get('/api/market/my/listings', ({ db, requireUser }) => {
    const u = requireUser();
    return db.prepare(`SELECT l.*, (SELECT COUNT(*) FROM offers o WHERE o.listing_id = l.id AND o.status = 'pending') pending_offers
      FROM listings l WHERE seller_id = ? ORDER BY id DESC`).all(u.id).map(parseListing);
  });

  r.get('/api/market/sellers/:id', ({ db, params }) => {
    const s = sellerStats(db, Number(params.id));
    if (!s.id) throw notFound('Người bán không tồn tại');
    const listings = db.prepare("SELECT * FROM listings WHERE seller_id = ? AND status = 'active' ORDER BY id DESC").all(s.id).map(parseListing);
    return { ...s, listings };
  });

  // ---------------- Mua ngay ----------------
  r.post('/api/market/listings/:id/buy', ({ db, config, params, body, requireUser }) => {
    const u = requireUser();
    const qty = int(body.qty ?? 1, 'Số lượng', { min: 1, max: 100 });
    const id = tx(db, () => {
      const l = db.prepare('SELECT * FROM listings WHERE id = ?').get(params.id);
      if (!l) throw notFound('Tin đăng không tồn tại');
      return createOrder(db, config, l, u, qty, l.price);
    });
    return { status: 201, data: loadOrder(db, id) };
  });

  // ---------------- Trả giá ----------------
  r.post('/api/market/listings/:id/offers', ({ db, params, body, requireUser }) => {
    const u = requireUser();
    const l = db.prepare('SELECT * FROM listings WHERE id = ?').get(params.id);
    if (!l || l.status !== 'active') throw bad('Tin đăng không còn mở bán');
    if (!l.allow_offers) throw bad('Người bán không nhận trả giá cho tin này');
    if (l.seller_id === u.id) throw bad('Bạn không thể trả giá tin của chính mình');
    const price = int(body.price, 'Giá đề nghị', { min: 1000, max: l.price - 1 });
    const qty = int(body.qty ?? 1, 'Số lượng', { min: 1, max: l.quantity });
    const message = str(body.message, 'Lời nhắn', { required: false, max: 500 }) || '';
    if (db.prepare("SELECT 1 FROM offers WHERE listing_id = ? AND buyer_id = ? AND status = 'pending'").get(l.id, u.id)) {
      throw bad('Bạn đã có một đề nghị đang chờ cho tin này');
    }
    const res = db.prepare('INSERT INTO offers (listing_id, buyer_id, price, qty, message) VALUES (?,?,?,?,?)').run(l.id, u.id, price, qty, message);
    return { status: 201, data: db.prepare('SELECT * FROM offers WHERE id = ?').get(res.lastInsertRowid) };
  });

  r.get('/api/market/offers', ({ db, requireUser }) => {
    const u = requireUser();
    const base = `SELECT o.*, l.title, l.price list_price, l.seller_id, b.name buyer_name, s.name seller_name
      FROM offers o JOIN listings l ON l.id = o.listing_id JOIN users b ON b.id = o.buyer_id JOIN users s ON s.id = l.seller_id`;
    return {
      sent: db.prepare(`${base} WHERE o.buyer_id = ? ORDER BY o.id DESC`).all(u.id),
      received: db.prepare(`${base} WHERE l.seller_id = ? ORDER BY o.id DESC`).all(u.id),
    };
  });

  const offerAction = (action) => ({ db, params, requireUser }) => {
    const u = requireUser();
    const o = db.prepare('SELECT o.*, l.seller_id FROM offers o JOIN listings l ON l.id = o.listing_id WHERE o.id = ?').get(params.id);
    if (!o) throw notFound('Đề nghị không tồn tại');
    if (o.status !== 'pending') throw bad('Đề nghị đã được xử lý');
    if (action === 'withdraw') {
      if (o.buyer_id !== u.id) throw forbidden();
      db.prepare("UPDATE offers SET status = 'withdrawn' WHERE id = ?").run(o.id);
    } else {
      if (o.seller_id !== u.id) throw forbidden();
      db.prepare('UPDATE offers SET status = ? WHERE id = ?').run(action === 'accept' ? 'accepted' : 'rejected', o.id);
    }
    return db.prepare('SELECT * FROM offers WHERE id = ?').get(o.id);
  };
  r.post('/api/market/offers/:id/accept', offerAction('accept'));
  r.post('/api/market/offers/:id/reject', offerAction('reject'));
  r.post('/api/market/offers/:id/withdraw', offerAction('withdraw'));

  // Người mua thanh toán đề nghị đã được chấp nhận
  r.post('/api/market/offers/:id/checkout', ({ db, config, params, requireUser }) => {
    const u = requireUser();
    const id = tx(db, () => {
      const o = db.prepare('SELECT * FROM offers WHERE id = ?').get(params.id);
      if (!o || o.buyer_id !== u.id) throw notFound('Đề nghị không tồn tại');
      if (o.status !== 'accepted') throw bad('Đề nghị chưa được người bán chấp nhận');
      const l = db.prepare('SELECT * FROM listings WHERE id = ?').get(o.listing_id);
      const orderId = createOrder(db, config, l, u, o.qty, o.price, o.id);
      db.prepare("UPDATE offers SET status = 'used' WHERE id = ?").run(o.id);
      return orderId;
    });
    return { status: 201, data: loadOrder(db, id) };
  });

  // ---------------- Đơn hàng ----------------
  r.get('/api/market/orders', ({ db, query, requireUser }) => {
    const u = requireUser();
    const col = query.role === 'seller' ? 'seller_id' : 'buyer_id';
    return db.prepare(`SELECT id FROM orders WHERE ${col} = ? ORDER BY id DESC`).all(u.id).map((o) => loadOrder(db, o.id));
  });

  r.get('/api/market/orders/:id', ({ db, params, requireUser }) => {
    const u = requireUser();
    const o = orderFor(db, params.id, u);
    const canSeeTicket = u.id === o.buyer_id || u.id === o.seller_id || u.role === 'admin';
    o.messages = db.prepare(`SELECT m.*, u.name sender_name FROM messages m JOIN users u ON u.id = m.sender_id
      WHERE order_id = ? ORDER BY m.id`).all(o.id);
    if (!canSeeTicket) o.delivery_info = null;
    return o;
  });

  r.post('/api/market/orders/:id/deliver', ({ db, params, body, requireUser }) => {
    const u = requireUser();
    const o = orderFor(db, params.id, u);
    if (o.seller_id !== u.id) throw forbidden('Chỉ người bán mới được giao vé');
    if (o.status !== 'paid_escrow') throw bad('Đơn không ở trạng thái chờ giao');
    const info = str(body.delivery_info, 'Thông tin vé (mã vé/mã đặt chỗ/hướng dẫn nhận)', { min: 5, max: 3000 });
    db.prepare("UPDATE orders SET status = 'delivered', delivery_info = ?, delivered_at = datetime('now') WHERE id = ?").run(info, o.id);
    return loadOrder(db, o.id);
  });

  r.post('/api/market/orders/:id/confirm', ({ db, params, requireUser }) => {
    const u = requireUser();
    const o = orderFor(db, params.id, u);
    if (o.buyer_id !== u.id) throw forbidden('Chỉ người mua mới được xác nhận');
    if (o.status !== 'delivered') throw bad('Người bán chưa giao vé');
    tx(db, () => releaseToSeller(db, o));
    return loadOrder(db, o.id);
  });

  r.post('/api/market/orders/:id/dispute', ({ db, params, body, requireUser }) => {
    const u = requireUser();
    const o = orderFor(db, params.id, u);
    if (o.buyer_id !== u.id) throw forbidden('Chỉ người mua mới được khiếu nại');
    if (!['paid_escrow', 'delivered'].includes(o.status)) throw bad('Đơn không thể khiếu nại ở trạng thái này');
    const reason = str(body.reason, 'Lý do khiếu nại', { min: 10, max: 2000 });
    db.prepare("UPDATE orders SET status = 'disputed', dispute_reason = ? WHERE id = ?").run(reason, o.id);
    return loadOrder(db, o.id);
  });

  r.post('/api/market/orders/:id/cancel', ({ db, params, requireUser }) => {
    const u = requireUser();
    const o = orderFor(db, params.id, u);
    if (o.seller_id !== u.id) throw forbidden('Chỉ người bán mới được huỷ đơn (người mua vui lòng gửi khiếu nại)');
    if (o.status !== 'paid_escrow') throw bad('Chỉ huỷ được đơn chưa giao vé');
    tx(db, () => refundBuyer(db, o, 'cancelled', 'Người bán huỷ đơn'));
    return loadOrder(db, o.id);
  });

  r.post('/api/market/orders/:id/messages', ({ db, params, body, requireUser }) => {
    const u = requireUser();
    const o = orderFor(db, params.id, u);
    const text = str(body.body, 'Nội dung', { max: 2000 });
    db.prepare('INSERT INTO messages (order_id, sender_id, body) VALUES (?,?,?)').run(o.id, u.id, text);
    return { status: 201, data: { ok: true } };
  });

  r.post('/api/market/orders/:id/review', ({ db, params, body, requireUser }) => {
    const u = requireUser();
    const o = orderFor(db, params.id, u);
    if (o.buyer_id !== u.id) throw forbidden();
    if (o.status !== 'completed') throw bad('Chỉ đánh giá được đơn đã hoàn tất');
    if (o.review) throw bad('Bạn đã đánh giá đơn này');
    const rating = int(body.rating, 'Số sao', { min: 1, max: 5 });
    const comment = str(body.comment, 'Nhận xét', { required: false, max: 1000 }) || '';
    db.prepare('INSERT INTO order_reviews (order_id, seller_id, rating, comment) VALUES (?,?,?,?)').run(o.id, o.seller_id, rating, comment);
    return { status: 201, data: loadOrder(db, o.id) };
  });
}

module.exports = { register, autoRelease, releaseToSeller, refundBuyer, loadOrder, parseListing, CATEGORIES };
