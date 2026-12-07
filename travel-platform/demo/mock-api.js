// Máy chủ giả lập chạy trong trình duyệt cho bản demo (artifact).
// Cùng các API, quy tắc và thông báo lỗi với server/routes/*.js, nhưng dữ liệu nằm trong bộ nhớ
// (lưu tạm vào localStorage của trình duyệt nếu được phép). Các hàm kiểm tra dữ liệu (str, int, date…)
// và dữ liệu mẫu PRODUCTS, LISTINGS được build.js chép nguyên văn từ server/http.js và server/seed.js.
// Lưu ý: bản demo giữ mật khẩu dạng thô trong trình duyệt; máy chủ thật băm bằng scrypt.

const CONFIG = { marketFeePercent: 5, autoReleaseDays: 3, sessionDays: 30, demoPayments: true };
const TYPES = ['hotel', 'homestay', 'tour', 'flight', 'service'];
const STAY_TYPES = ['hotel', 'homestay'];
const STOCK_TYPES = ['tour', 'flight', 'service'];
const PAY_METHODS = ['wallet', 'card', 'bank_transfer', 'pay_at_property'];
const CATEGORIES = ['flight', 'hotel', 'homestay', 'tour', 'event', 'service'];
const DB_KEY = 'hp_demo_db_v1';
const TABLES = ['users', 'sessions', 'products', 'bookings', 'booking_items', 'reviews', 'coupons', 'listings', 'offers', 'orders', 'order_reviews', 'messages', 'wallet_tx'];

let S;
const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const daysFromNow = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const ago = (iso, days) => Date.parse(iso.replace(' ', 'T') + 'Z') <= Date.now() - days * 86400000;
const insert = (table, row) => {
  S.seq[table] = (S.seq[table] || 0) + 1;
  const r = { id: S.seq[table], created_at: now(), ...row };
  S[table].push(r);
  return r;
};
const byId = (table, id) => S[table].find((r) => r.id === Number(id));
const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
const desc = (a, b) => b.id - a.id;
const like = (v, q) => String(v || '').toLowerCase().includes(String(q).toLowerCase());
const userName = (id) => (byId('users', id) || {}).name;

function save() { try { localStorage.setItem(DB_KEY, JSON.stringify(S)); } catch { /* bộ nhớ trình duyệt bị chặn: chỉ giữ trong phiên */ } }
function load() { try { const s = JSON.parse(localStorage.getItem(DB_KEY)); if (s && s.seq) return s; } catch { /* bỏ qua */ } return null; }

// ---------- dùng chung ----------
function walletChange(userId, amount, kind, ref = null, note = null) {
  const u = byId('users', userId);
  if (!u) throw bad('Người dùng không tồn tại');
  const after = u.wallet + amount;
  if (after < 0) throw bad(`Số dư ví không đủ (cần ${-amount}, hiện có ${u.wallet})`);
  u.wallet = after;
  insert('wallet_tx', { user_id: userId, amount, balance_after: after, kind, ref, note });
  return after;
}
const publicUser = (u) => u && { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, wallet: u.wallet, created_at: u.created_at };
const pub = (p) => p && clone(p);
function createSession(userId) {
  const token = 'demo-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  S.sessions.push({ token, user_id: userId, expires_at: Date.now() + CONFIG.sessionDays * 86400000 });
  return token;
}
function applyCoupon(code, total) {
  if (!code) return { discount: 0, coupon: null };
  const c = S.coupons.find((x) => x.code === String(code).trim().toUpperCase() && x.active);
  if (!c) throw bad('Mã giảm giá không tồn tại hoặc đã hết hạn');
  if (total < c.min_total) throw bad(`Mã ${c.code} áp dụng cho đơn từ ${c.min_total.toLocaleString('vi-VN')}đ`);
  let discount = Math.floor(total * c.percent / 100);
  if (c.max_discount > 0) discount = Math.min(discount, c.max_discount);
  return { discount, coupon: c.code };
}
function loadBooking(id) {
  const b = byId('bookings', id);
  if (!b) return null;
  return { ...clone(b), items: clone(S.booking_items.filter((i) => i.booking_id === b.id)) };
}
function cancelBooking(b) {
  if (b.status === 'paid' || (b.status === 'confirmed' && b.paid_at)) walletChange(b.user_id, b.total, 'refund', b.code, 'Hoàn tiền đơn huỷ');
  for (const it of S.booking_items.filter((i) => i.booking_id === b.id)) {
    if (STOCK_TYPES.includes(it.type)) byId('products', it.product_id).stock += it.qty;
  }
  b.status = 'cancelled';
}
function sellerStats(sellerId) {
  const rs = S.order_reviews.filter((r) => r.seller_id === sellerId);
  const u = byId('users', sellerId);
  const avg = rs.length ? rs.reduce((s, r) => s + r.rating, 0) / rs.length : null;
  return {
    ...(u ? { id: u.id, name: u.name, created_at: u.created_at } : {}),
    rating: avg ? Math.round(avg * 10) / 10 : null,
    reviews: rs.length,
    completed_sales: S.orders.filter((o) => o.seller_id === sellerId && o.status === 'completed').length,
  };
}
function loadOrder(id) {
  const o = byId('orders', id);
  if (!o) return null;
  const l = byId('listings', o.listing_id);
  const rv = S.order_reviews.find((r) => r.order_id === o.id);
  return {
    ...clone(o), title: l.title, category: l.category, use_date: l.use_date, location: l.location,
    buyer_name: userName(o.buyer_id), seller_name: userName(o.seller_id),
    review: rv ? { rating: rv.rating, comment: rv.comment, created_at: rv.created_at } : null,
  };
}
function orderFor(id, user) {
  const o = loadOrder(id);
  if (!o || (o.buyer_id !== user.id && o.seller_id !== user.id && user.role !== 'admin')) throw notFound('Đơn hàng không tồn tại');
  return o;
}
function releaseToSeller(oid, resolution = null) {
  const o = byId('orders', oid);
  walletChange(o.seller_id, o.amount - o.fee, 'sale_income', o.code, `Bán vé (đã trừ phí sàn ${o.fee.toLocaleString('vi-VN')}đ)`);
  Object.assign(o, { status: 'completed', completed_at: now(), resolution: resolution ?? o.resolution });
}
function refundBuyer(oid, status, resolution = null) {
  const o = byId('orders', oid);
  walletChange(o.buyer_id, o.amount, 'refund', o.code, 'Hoàn tiền đơn mua vé');
  const l = byId('listings', o.listing_id);
  l.quantity += o.qty;
  if (l.status === 'sold_out') l.status = 'active';
  Object.assign(o, { status, resolution: resolution ?? o.resolution });
}
function autoRelease() {
  for (const o of S.orders.filter((x) => x.status === 'delivered' && ago(x.delivered_at, CONFIG.autoReleaseDays))) {
    releaseToSeller(o.id, 'Tự động giải ngân do người mua không phản hồi');
  }
}
function createOrder(l, buyer, qty, unitPrice, offerId = null) {
  if (l.status !== 'active') throw bad('Tin đăng không còn mở bán');
  if (l.seller_id === buyer.id) throw bad('Bạn không thể mua tin đăng của chính mình');
  if (l.quantity < qty) throw bad(`Chỉ còn ${l.quantity} vé`);
  const amount = unitPrice * qty;
  const fee = Math.round(amount * CONFIG.marketFeePercent / 100);
  const code = genCode('OD');
  const o = insert('orders', { code, listing_id: l.id, buyer_id: buyer.id, seller_id: l.seller_id, qty, unit_price: unitPrice, amount, fee, offer_id: offerId,
    status: 'paid_escrow', delivery_info: null, dispute_reason: null, resolution: null, delivered_at: null, completed_at: null });
  walletChange(buyer.id, -amount, 'market_payment', code, `Mua vé: ${l.title} (ký quỹ)`);
  l.quantity -= qty;
  l.status = l.quantity === 0 ? 'sold_out' : 'active';
  return o.id;
}
const sortBy = (rows, key, dir = 1) => rows.sort((a, b) => (a[key] > b[key] ? dir : a[key] < b[key] ? -dir : 0));

// ---------- các API ----------
const r = new Router();

r.get('/api/health', () => ({ ok: true, version: 'demo', time: new Date().toISOString() }));

// Auth
r.post('/api/auth/register', ({ body }) => {
  const name = str(body.name, 'Họ tên', { min: 2, max: 100 });
  const email = str(body.email, 'Email', { max: 200 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw bad('Email không hợp lệ');
  const phone = str(body.phone, 'Số điện thoại', { required: false, max: 20 });
  const password = str(body.password, 'Mật khẩu', { min: 6, max: 200 });
  if (S.users.some((u) => u.email === email)) throw bad('Email đã được đăng ký');
  const user = insert('users', { name, email, phone, password, role: 'customer', wallet: 0 });
  return { status: 201, data: { token: createSession(user.id), user: publicUser(user) } };
});
r.post('/api/auth/login', ({ body }) => {
  const email = str(body.email, 'Email').toLowerCase();
  const password = str(body.password, 'Mật khẩu');
  const user = S.users.find((u) => u.email === email);
  if (!user || user.password !== password) throw bad('Email hoặc mật khẩu không đúng');
  return { token: createSession(user.id), user: publicUser(user) };
});
r.post('/api/auth/logout', ({ token }) => { S.sessions = S.sessions.filter((s) => s.token !== token); return { ok: true }; });
r.get('/api/me', ({ requireUser }) => publicUser(requireUser()));
r.patch('/api/me', ({ body, requireUser }) => {
  const u = requireUser();
  const name = str(body.name ?? u.name, 'Họ tên', { min: 2, max: 100 });
  const phone = str(body.phone ?? u.phone, 'Số điện thoại', { required: false, max: 20 });
  Object.assign(u, { name, phone });
  if (body.new_password) {
    if (String(body.old_password || '') !== u.password) throw bad('Mật khẩu cũ không đúng');
    u.password = str(body.new_password, 'Mật khẩu mới', { min: 6 });
  }
  return publicUser(u);
});

// Sản phẩm
r.get('/api/products', ({ query: q }) => {
  let rows = S.products.filter((p) => p.active);
  if (q.type) { oneOf(q.type, 'type', TYPES); rows = rows.filter((p) => p.type === q.type); }
  if (q.q) rows = rows.filter((p) => like(p.title, q.q) || like(p.location, q.q) || like(p.description, q.q));
  if (q.location) rows = rows.filter((p) => like(p.location, q.location));
  if (q.min) rows = rows.filter((p) => p.price >= (Number(q.min) || 0));
  if (q.max) rows = rows.filter((p) => p.price <= (Number(q.max) || 0));
  if (q.from) rows = rows.filter((p) => p.attrs.from === String(q.from).toUpperCase());
  if (q.to) rows = rows.filter((p) => p.attrs.to === String(q.to).toUpperCase());
  if (q.featured) rows = rows.filter((p) => p.featured);
  const sorts = {
    price_asc: (a, b) => a.price - b.price, price_desc: (a, b) => b.price - a.price,
    rating: (a, b) => b.rating - a.rating, newest: desc,
  };
  rows.sort(sorts[q.sort] || ((a, b) => (b.featured - a.featured) || (b.rating - a.rating)));
  return rows.slice(0, Math.min(Number(q.limit) || 60, 200)).map(pub);
});
r.get('/api/products/:id', ({ params }) => {
  const p = byId('products', params.id);
  if (!p || !p.active) throw notFound('Sản phẩm không tồn tại');
  const reviews = S.reviews.filter((x) => x.product_id === p.id).sort(desc).slice(0, 50)
    .map((x) => ({ rating: x.rating, comment: x.comment, created_at: x.created_at, name: userName(x.user_id) }));
  const related = S.products.filter((x) => x.active && x.id !== p.id && (x.type === p.type || x.location === p.location))
    .sort((a, b) => b.rating - a.rating).slice(0, 4).map(pub);
  return { ...pub(p), reviews, related };
});
r.get('/api/locations', () => [...new Set(S.products.filter((p) => p.active).map((p) => p.location))].sort());
r.get('/api/airports', () => [...new Set(S.products.filter((p) => p.type === 'flight').flatMap((p) => [p.attrs.from, p.attrs.to]))].filter(Boolean).sort());
r.post('/api/products/:id/reviews', ({ params, body, requireUser }) => {
  const u = requireUser();
  const pid = Number(params.id);
  const rating = int(body.rating, 'Số sao', { min: 1, max: 5 });
  const comment = str(body.comment, 'Nhận xét', { required: false, max: 1000 }) || '';
  const used = S.booking_items.some((i) => i.product_id === pid && (() => { const b = byId('bookings', i.booking_id); return b.user_id === u.id && ['paid', 'confirmed', 'completed'].includes(b.status); })());
  if (!used) throw forbidden('Bạn chỉ có thể đánh giá dịch vụ đã đặt và thanh toán');
  const ex = S.reviews.find((x) => x.product_id === pid && x.user_id === u.id);
  if (ex) Object.assign(ex, { rating, comment }); else insert('reviews', { product_id: pid, user_id: u.id, rating, comment });
  const rs = S.reviews.filter((x) => x.product_id === pid);
  const p = byId('products', pid);
  p.rating = Math.round(rs.reduce((s, x) => s + x.rating, 0) / rs.length * 10) / 10;
  p.reviews_count = rs.length;
  return { status: 201, data: { ok: true } };
});
r.post('/api/coupons/check', ({ body }) => applyCoupon(str(body.code, 'Mã'), int(body.total, 'Tổng tiền', { min: 0 })));

// Đặt chỗ
r.post('/api/bookings', ({ body, requireUser }) => {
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
  const lines = body.items.map((it) => {
    const p = byId('products', it.product_id);
    if (!p || !p.active) throw bad(`Dịch vụ #${it.product_id} không tồn tại`);
    const qty = int(it.qty ?? 1, 'Số lượng', { min: 1, max: 50 });
    let nights = 1; let start = null; let end = null;
    if (STAY_TYPES.includes(p.type)) {
      start = date(it.start_date, 'Nhận phòng');
      end = date(it.end_date, 'Trả phòng');
      if (start < today()) throw bad('Ngày nhận phòng không được ở quá khứ');
      nights = Math.round((Date.parse(end) - Date.parse(start)) / 86400000);
      if (nights < 1 || nights > 60) throw bad('Số đêm phải từ 1 đến 60');
    } else if (p.type === 'tour' || p.type === 'flight') {
      start = date(it.start_date, p.type === 'flight' ? 'Ngày bay' : 'Ngày khởi hành');
      if (start < today()) throw bad('Ngày khởi hành không được ở quá khứ');
    } else {
      start = date(it.start_date, 'Ngày sử dụng', { required: false });
    }
    if (STOCK_TYPES.includes(p.type)) {
      if (p.stock < qty) throw bad(`"${p.title}" chỉ còn ${p.stock} chỗ`);
      p.stock -= qty;
    }
    return { p, qty, nights, start, end, subtotal: p.price * qty * nights };
  });
  const total = lines.reduce((s, l) => s + l.subtotal, 0);
  const { discount, coupon } = applyCoupon(body.coupon, total);
  const payable = total - discount;
  const code = genCode('BK');
  const b = insert('bookings', { code, user_id: u.id, status: method === 'pay_at_property' ? 'confirmed' : 'pending', total: payable, discount, coupon,
    payment_method: method, contact: c, note, paid_at: null });
  for (const l of lines) {
    insert('booking_items', { booking_id: b.id, product_id: l.p.id, title: l.p.title, type: l.p.type, qty: l.qty, nights: l.nights,
      start_date: l.start, end_date: l.end, unit_price: l.p.price, subtotal: l.subtotal });
  }
  if (method === 'wallet') {
    walletChange(u.id, -payable, 'booking_payment', code, 'Thanh toán đơn đặt chỗ');
    Object.assign(b, { status: 'paid', paid_at: now() });
  }
  return { status: 201, data: loadBooking(b.id) };
});
r.get('/api/bookings', ({ requireUser }) => { const u = requireUser(); return S.bookings.filter((b) => b.user_id === u.id).sort(desc).map((b) => loadBooking(b.id)); });
r.get('/api/bookings/:id', ({ params, requireUser }) => {
  const u = requireUser();
  const b = loadBooking(params.id);
  if (!b || (b.user_id !== u.id && u.role !== 'admin')) throw notFound('Đơn không tồn tại');
  return b;
});
r.post('/api/bookings/:id/pay', ({ params, requireUser }) => {
  const u = requireUser();
  const b = byId('bookings', params.id);
  if (!b || b.user_id !== u.id) throw notFound('Đơn không tồn tại');
  if (b.status !== 'pending') throw bad('Đơn không ở trạng thái chờ thanh toán');
  if (b.payment_method === 'bank_transfer') throw bad('Đơn chuyển khoản sẽ được xác nhận bởi nhân viên khi nhận tiền');
  if (b.payment_method === 'wallet') walletChange(u.id, -b.total, 'booking_payment', b.code, 'Thanh toán đơn đặt chỗ');
  Object.assign(b, { status: 'paid', paid_at: now() });
  return loadBooking(b.id);
});
r.post('/api/bookings/:id/cancel', ({ params, requireUser }) => {
  const u = requireUser();
  const b = byId('bookings', params.id);
  if (!b || (b.user_id !== u.id && u.role !== 'admin')) throw notFound('Đơn không tồn tại');
  if (!['pending', 'paid', 'confirmed'].includes(b.status)) throw bad('Đơn này không thể huỷ');
  cancelBooking(b);
  return loadBooking(b.id);
});

// Ví
r.get('/api/wallet', ({ requireUser }) => {
  const u = requireUser();
  const held = S.orders.filter((o) => o.seller_id === u.id && ['paid_escrow', 'delivered', 'disputed'].includes(o.status)).reduce((s, o) => s + o.amount - o.fee, 0);
  return { balance: u.wallet, pending_release: held, transactions: clone(S.wallet_tx.filter((t) => t.user_id === u.id).sort(desc).slice(0, 100)) };
});
r.post('/api/wallet/topup', ({ body, requireUser }) => {
  const u = requireUser();
  const amount = int(body.amount, 'Số tiền', { min: 10000, max: 500000000 });
  return { balance: walletChange(u.id, amount, 'topup', genCode('TP'), 'Nạp tiền vào ví (demo)') };
});
r.post('/api/wallet/withdraw', ({ body, requireUser }) => {
  const u = requireUser();
  const amount = int(body.amount, 'Số tiền', { min: 50000, max: 500000000 });
  const bank = str(body.bank, 'Tài khoản nhận', { min: 5, max: 200 });
  return { balance: walletChange(u.id, -amount, 'withdraw', genCode('WD'), `Rút về: ${bank}`) };
});

// Sàn vé: tin đăng
r.get('/api/market/config', () => ({ fee_percent: CONFIG.marketFeePercent, auto_release_days: CONFIG.autoReleaseDays, categories: CATEGORIES }));
r.get('/api/market/listings', ({ query: q }) => {
  let rows = S.listings.filter((l) => l.status === 'active');
  if (q.category) { oneOf(q.category, 'category', CATEGORIES); rows = rows.filter((l) => l.category === q.category); }
  if (q.q) rows = rows.filter((l) => like(l.title, q.q) || like(l.location, q.q) || like(l.description, q.q));
  if (q.min) rows = rows.filter((l) => l.price >= (Number(q.min) || 0));
  if (q.max) rows = rows.filter((l) => l.price <= (Number(q.max) || 0));
  if (q.seller) rows = rows.filter((l) => l.seller_id === Number(q.seller));
  const ratio = (l) => (l.original_price ? l.price / l.original_price : Infinity);
  const sorts = { price_asc: (a, b) => a.price - b.price, price_desc: (a, b) => b.price - a.price,
    date: (a, b) => String(a.use_date).localeCompare(String(b.use_date)), discount: (a, b) => ratio(a) - ratio(b) };
  return rows.sort(sorts[q.sort] || desc).slice(0, 200).map((l) => ({ ...clone(l), seller_name: userName(l.seller_id) }));
});
r.get('/api/market/listings/:id', ({ params, user }) => {
  const l = byId('listings', params.id);
  if (!l) throw notFound('Tin đăng không tồn tại');
  const isOwner = user && (user.id === l.seller_id || user.role === 'admin');
  if (!['active', 'sold_out'].includes(l.status) && !isOwner) throw notFound('Tin đăng không tồn tại');
  if (!isOwner) l.views += 1;
  const reviews = S.order_reviews.filter((x) => x.seller_id === l.seller_id).sort(desc).slice(0, 10)
    .map((x) => ({ rating: x.rating, comment: x.comment, created_at: x.created_at, name: userName(byId('orders', x.order_id).buyer_id) }));
  return { ...clone(l), seller: sellerStats(l.seller_id), seller_reviews: reviews, is_owner: !!(user && user.id === l.seller_id) };
});
r.post('/api/market/listings', ({ body, requireUser }) => {
  const u = requireUser();
  const category = oneOf(body.category, 'Danh mục', CATEGORIES);
  const title = str(body.title, 'Tiêu đề', { min: 8, max: 150 });
  const description = str(body.description, 'Mô tả', { required: false, max: 3000 }) || '';
  const location = str(body.location, 'Địa điểm', { required: false, max: 150 }) || '';
  const useDate = date(body.use_date, 'Ngày sử dụng', { required: false });
  if (useDate && useDate < today()) throw bad('Ngày sử dụng đã qua');
  const original = int(body.original_price ?? 0, 'Giá gốc', { min: 0, max: 1e10 });
  const price = int(body.price, 'Giá bán', { min: 1000, max: 1e10 });
  const quantity = int(body.quantity ?? 1, 'Số lượng', { min: 1, max: 100 });
  const attrs = body.attrs && typeof body.attrs === 'object' ? body.attrs : {};
  const l = insert('listings', { seller_id: u.id, category, title, description, location, use_date: useDate, original_price: original, price, quantity,
    allow_offers: body.allow_offers !== false, status: original > 0 && price > original ? 'pending_review' : 'active', attrs, views: 0 });
  return { status: 201, data: clone(l) };
});
r.patch('/api/market/listings/:id', ({ params, body, requireUser }) => {
  const u = requireUser();
  const l = byId('listings', params.id);
  if (!l || l.seller_id !== u.id) throw notFound('Tin đăng không tồn tại');
  if (l.status === 'rejected') throw bad('Tin đăng đã bị từ chối, vui lòng tạo tin mới');
  const price = body.price !== undefined ? int(body.price, 'Giá bán', { min: 1000, max: 1e10 }) : l.price;
  const quantity = body.quantity !== undefined ? int(body.quantity, 'Số lượng', { min: 0, max: 100 }) : l.quantity;
  const description = body.description !== undefined ? (str(body.description, 'Mô tả', { required: false, max: 3000 }) || '') : l.description;
  let status = l.status;
  if (body.status !== undefined) status = oneOf(body.status, 'Trạng thái', ['active', 'closed']);
  if (status === 'active' && l.original_price > 0 && price > l.original_price) status = 'pending_review';
  if (status === 'active' && quantity === 0) status = 'sold_out';
  Object.assign(l, { price, quantity, description, status });
  return clone(l);
});
r.get('/api/market/my/listings', ({ requireUser }) => {
  const u = requireUser();
  return S.listings.filter((l) => l.seller_id === u.id).sort(desc)
    .map((l) => ({ ...clone(l), pending_offers: S.offers.filter((o) => o.listing_id === l.id && o.status === 'pending').length }));
});
r.get('/api/market/sellers/:id', ({ params }) => {
  const s = sellerStats(Number(params.id));
  if (!s.id) throw notFound('Người bán không tồn tại');
  return { ...s, listings: clone(S.listings.filter((l) => l.seller_id === s.id && l.status === 'active').sort(desc)) };
});
r.post('/api/market/listings/:id/buy', ({ params, body, requireUser }) => {
  const u = requireUser();
  const qty = int(body.qty ?? 1, 'Số lượng', { min: 1, max: 100 });
  const l = byId('listings', params.id);
  if (!l) throw notFound('Tin đăng không tồn tại');
  return { status: 201, data: loadOrder(createOrder(l, u, qty, l.price)) };
});

// Trả giá
r.post('/api/market/listings/:id/offers', ({ params, body, requireUser }) => {
  const u = requireUser();
  const l = byId('listings', params.id);
  if (!l || l.status !== 'active') throw bad('Tin đăng không còn mở bán');
  if (!l.allow_offers) throw bad('Người bán không nhận trả giá cho tin này');
  if (l.seller_id === u.id) throw bad('Bạn không thể trả giá tin của chính mình');
  const price = int(body.price, 'Giá đề nghị', { min: 1000, max: l.price - 1 });
  const qty = int(body.qty ?? 1, 'Số lượng', { min: 1, max: l.quantity });
  const message = str(body.message, 'Lời nhắn', { required: false, max: 500 }) || '';
  if (S.offers.some((o) => o.listing_id === l.id && o.buyer_id === u.id && o.status === 'pending')) throw bad('Bạn đã có một đề nghị đang chờ cho tin này');
  return { status: 201, data: clone(insert('offers', { listing_id: l.id, buyer_id: u.id, price, qty, message, status: 'pending' })) };
});
r.get('/api/market/offers', ({ requireUser }) => {
  const u = requireUser();
  const full = (o) => { const l = byId('listings', o.listing_id); return { ...clone(o), title: l.title, list_price: l.price, seller_id: l.seller_id, buyer_name: userName(o.buyer_id), seller_name: userName(l.seller_id) }; };
  const all = S.offers.slice().sort(desc).map(full);
  return { sent: all.filter((o) => o.buyer_id === u.id), received: all.filter((o) => o.seller_id === u.id) };
});
const offerAction = (action) => ({ params, requireUser }) => {
  const u = requireUser();
  const o = byId('offers', params.id);
  if (!o) throw notFound('Đề nghị không tồn tại');
  if (o.status !== 'pending') throw bad('Đề nghị đã được xử lý');
  if (action === 'withdraw') {
    if (o.buyer_id !== u.id) throw forbidden();
    o.status = 'withdrawn';
  } else {
    if (byId('listings', o.listing_id).seller_id !== u.id) throw forbidden();
    o.status = action === 'accept' ? 'accepted' : 'rejected';
  }
  return clone(o);
};
r.post('/api/market/offers/:id/accept', offerAction('accept'));
r.post('/api/market/offers/:id/reject', offerAction('reject'));
r.post('/api/market/offers/:id/withdraw', offerAction('withdraw'));
r.post('/api/market/offers/:id/checkout', ({ params, requireUser }) => {
  const u = requireUser();
  const o = byId('offers', params.id);
  if (!o || o.buyer_id !== u.id) throw notFound('Đề nghị không tồn tại');
  if (o.status !== 'accepted') throw bad('Đề nghị chưa được người bán chấp nhận');
  const id = createOrder(byId('listings', o.listing_id), u, o.qty, o.price, o.id);
  o.status = 'used';
  return { status: 201, data: loadOrder(id) };
});

// Đơn sàn
r.get('/api/market/orders', ({ query, requireUser }) => {
  const u = requireUser();
  const col = query.role === 'seller' ? 'seller_id' : 'buyer_id';
  return S.orders.filter((o) => o[col] === u.id).sort(desc).map((o) => loadOrder(o.id));
});
r.get('/api/market/orders/:id', ({ params, requireUser }) => {
  const u = requireUser();
  const o = orderFor(params.id, u);
  o.messages = S.messages.filter((m) => m.order_id === o.id).map((m) => ({ ...clone(m), sender_name: userName(m.sender_id) }));
  return o;
});
r.post('/api/market/orders/:id/deliver', ({ params, body, requireUser }) => {
  const u = requireUser();
  const o = orderFor(params.id, u);
  if (o.seller_id !== u.id) throw forbidden('Chỉ người bán mới được giao vé');
  if (o.status !== 'paid_escrow') throw bad('Đơn không ở trạng thái chờ giao');
  const info = str(body.delivery_info, 'Thông tin vé (mã vé/mã đặt chỗ/hướng dẫn nhận)', { min: 5, max: 3000 });
  Object.assign(byId('orders', o.id), { status: 'delivered', delivery_info: info, delivered_at: now() });
  return loadOrder(o.id);
});
r.post('/api/market/orders/:id/confirm', ({ params, requireUser }) => {
  const u = requireUser();
  const o = orderFor(params.id, u);
  if (o.buyer_id !== u.id) throw forbidden('Chỉ người mua mới được xác nhận');
  if (o.status !== 'delivered') throw bad('Người bán chưa giao vé');
  releaseToSeller(o.id);
  return loadOrder(o.id);
});
r.post('/api/market/orders/:id/dispute', ({ params, body, requireUser }) => {
  const u = requireUser();
  const o = orderFor(params.id, u);
  if (o.buyer_id !== u.id) throw forbidden('Chỉ người mua mới được khiếu nại');
  if (!['paid_escrow', 'delivered'].includes(o.status)) throw bad('Đơn không thể khiếu nại ở trạng thái này');
  const reason = str(body.reason, 'Lý do khiếu nại', { min: 10, max: 2000 });
  Object.assign(byId('orders', o.id), { status: 'disputed', dispute_reason: reason });
  return loadOrder(o.id);
});
r.post('/api/market/orders/:id/cancel', ({ params, requireUser }) => {
  const u = requireUser();
  const o = orderFor(params.id, u);
  if (o.seller_id !== u.id) throw forbidden('Chỉ người bán mới được huỷ đơn (người mua vui lòng gửi khiếu nại)');
  if (o.status !== 'paid_escrow') throw bad('Chỉ huỷ được đơn chưa giao vé');
  refundBuyer(o.id, 'cancelled', 'Người bán huỷ đơn');
  return loadOrder(o.id);
});
r.post('/api/market/orders/:id/messages', ({ params, body, requireUser }) => {
  const u = requireUser();
  const o = orderFor(params.id, u);
  insert('messages', { order_id: o.id, sender_id: u.id, body: str(body.body, 'Nội dung', { max: 2000 }) });
  return { status: 201, data: { ok: true } };
});
r.post('/api/market/orders/:id/review', ({ params, body, requireUser }) => {
  const u = requireUser();
  const o = orderFor(params.id, u);
  if (o.buyer_id !== u.id) throw forbidden();
  if (o.status !== 'completed') throw bad('Chỉ đánh giá được đơn đã hoàn tất');
  if (o.review) throw bad('Bạn đã đánh giá đơn này');
  const rating = int(body.rating, 'Số sao', { min: 1, max: 5 });
  const comment = str(body.comment, 'Nhận xét', { required: false, max: 1000 }) || '';
  insert('order_reviews', { order_id: o.id, seller_id: o.seller_id, rating, comment });
  return { status: 201, data: loadOrder(o.id) };
});

// Quản trị
const PAID = ['paid', 'confirmed', 'completed'];
r.get('/api/admin/stats', ({ requireAdmin }) => {
  requireAdmin();
  const paid = S.bookings.filter((b) => PAID.includes(b.status));
  const paidIds = new Set(paid.map((b) => b.id));
  const byType = {};
  for (const i of S.booking_items.filter((x) => paidIds.has(x.booking_id))) {
    byType[i.type] ??= { type: i.type, revenue: 0, items: 0 };
    byType[i.type].revenue += i.subtotal; byType[i.type].items += 1;
  }
  const since = daysFromNow(-30);
  const daily = {};
  for (const b of paid.filter((x) => x.created_at.slice(0, 10) >= since)) {
    const d = b.created_at.slice(0, 10);
    daily[d] ??= { d, revenue: 0, n: 0 };
    daily[d].revenue += b.total; daily[d].n += 1;
  }
  const done = S.orders.filter((o) => o.status === 'completed');
  return {
    users: S.users.length,
    products: S.products.filter((p) => p.active).length,
    bookings: S.bookings.length,
    pending_bookings: S.bookings.filter((b) => b.status === 'pending').length,
    revenue: paid.reduce((s, b) => s + b.total, 0),
    paid_bookings: paid.length,
    revenue_by_type: Object.values(byType),
    revenue_daily: Object.values(daily).sort((a, b) => a.d.localeCompare(b.d)),
    market: {
      active_listings: S.listings.filter((l) => l.status === 'active').length,
      pending_review: S.listings.filter((l) => l.status === 'pending_review').length,
      completed_orders: done.length,
      gmv: done.reduce((s, o) => s + o.amount, 0),
      fees: done.reduce((s, o) => s + o.fee, 0),
      escrow_balance: S.orders.filter((o) => ['paid_escrow', 'delivered', 'disputed'].includes(o.status)).reduce((s, o) => s + o.amount, 0),
      disputes: S.orders.filter((o) => o.status === 'disputed').length,
    },
  };
});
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
    active: !(v.active === false || v.active === 0),
    featured: v.featured === true || v.featured === 1,
    attrs: typeof v.attrs === 'string' ? JSON.parse(v.attrs || '{}') : (v.attrs || {}),
  };
}
r.get('/api/admin/products', ({ requireAdmin }) => { requireAdmin(); return S.products.slice().sort(desc).map(pub); });
r.post('/api/admin/products', ({ body, requireAdmin }) => {
  requireAdmin();
  return { status: 201, data: pub(insert('products', { ...productFields(body), rating: 0, reviews_count: 0 })) };
});
r.patch('/api/admin/products/:id', ({ params, body, requireAdmin }) => {
  requireAdmin();
  const cur = byId('products', params.id);
  if (!cur) throw notFound();
  Object.assign(cur, productFields(body, clone(cur)));
  return pub(cur);
});
r.delete('/api/admin/products/:id', ({ params, requireAdmin }) => { requireAdmin(); const p = byId('products', params.id); if (p) p.active = false; return { ok: true }; });
r.get('/api/admin/bookings', ({ query, requireAdmin }) => {
  requireAdmin();
  return S.bookings.filter((b) => !query.status || b.status === query.status).sort(desc).slice(0, 500)
    .map((b) => ({ ...loadBooking(b.id), user: publicUser(byId('users', b.user_id)) }));
});
r.patch('/api/admin/bookings/:id', ({ params, body, requireAdmin }) => {
  requireAdmin();
  const b = byId('bookings', params.id);
  if (!b) throw notFound();
  const status = oneOf(body.status, 'Trạng thái', ['paid', 'confirmed', 'completed', 'cancelled']);
  const allowed = { pending: ['paid', 'confirmed', 'cancelled'], paid: ['confirmed', 'completed', 'cancelled'], confirmed: ['paid', 'completed', 'cancelled'], completed: [], cancelled: [] };
  if (!allowed[b.status].includes(status)) throw bad(`Không thể chuyển từ "${b.status}" sang "${status}"`);
  if (status === 'cancelled') cancelBooking(b);
  else {
    const markPaid = status === 'paid' || (b.status === 'pending' && status !== 'confirmed');
    b.status = status;
    if (markPaid) b.paid_at ??= now();
  }
  return loadBooking(b.id);
});
r.get('/api/admin/listings', ({ query, requireAdmin }) => {
  requireAdmin();
  return S.listings.filter((l) => !query.status || l.status === query.status).sort(desc).slice(0, 500).map((l) => ({ ...clone(l), seller_name: userName(l.seller_id) }));
});
r.patch('/api/admin/listings/:id', ({ params, body, requireAdmin }) => {
  requireAdmin();
  const status = oneOf(body.status, 'Trạng thái', ['active', 'rejected', 'closed']);
  const l = byId('listings', params.id);
  if (!l) throw notFound();
  l.status = status === 'active' && l.quantity === 0 ? 'sold_out' : status;
  return clone(l);
});
r.get('/api/admin/orders', ({ query, requireAdmin }) => {
  requireAdmin();
  return S.orders.filter((o) => !query.status || o.status === query.status).sort(desc).slice(0, 500).map((o) => loadOrder(o.id));
});
r.post('/api/admin/orders/:id/resolve', ({ params, body, requireAdmin }) => {
  requireAdmin();
  const o = loadOrder(params.id);
  if (!o) throw notFound();
  if (o.status !== 'disputed') throw bad('Chỉ xử lý được đơn đang khiếu nại');
  const decision = oneOf(body.decision, 'Quyết định', ['refund', 'release']);
  const note = str(body.note, 'Ghi chú xử lý', { required: false, max: 1000 }) || '';
  if (decision === 'refund') refundBuyer(o.id, 'refunded', `Admin hoàn tiền người mua. ${note}`.trim());
  else releaseToSeller(o.id, `Admin giải ngân cho người bán. ${note}`.trim());
  return loadOrder(o.id);
});
r.get('/api/admin/users', ({ requireAdmin }) => { requireAdmin(); return S.users.slice().sort(desc).map(publicUser); });
r.post('/api/admin/users/:id/adjust-wallet', ({ params, body, requireAdmin }) => {
  requireAdmin();
  const amount = int(body.amount, 'Số tiền', { min: -1e10, max: 1e10 });
  const note = str(body.note, 'Lý do', { min: 3, max: 300 });
  return { balance: walletChange(Number(params.id), amount, 'admin_adjust', null, note) };
});

// ---------- xử lý một yêu cầu, giống server/index.js ----------
function handle(method, url, headers, bodyText) {
  const u = new URL(url, 'http://demo.local');
  const query = Object.fromEntries(u.searchParams);
  const m = r.match(method, u.pathname);
  if (!m) return { status: 404, data: { error: 'API không tồn tại' } };
  if (m.methodNotAllowed) return { status: 405, data: { error: 'Phương thức không được hỗ trợ' } };
  const auth = headers.Authorization || headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  const snapshot = method === 'GET' ? null : JSON.stringify(S);
  try {
    autoRelease();
    S.sessions = S.sessions.filter((s) => s.expires_at > Date.now());
    const sess = token && S.sessions.find((s) => s.token === token);
    const user = sess ? byId('users', sess.user_id) : null;
    const requireUser = () => { if (!user) throw new HttpError(401, 'Vui lòng đăng nhập'); return user; };
    const requireAdmin = () => { const x = requireUser(); if (x.role !== 'admin') throw forbidden(); return x; };
    let body = {};
    if (bodyText) { try { body = JSON.parse(bodyText); } catch { throw bad('JSON không hợp lệ'); } }
    const out = m.handler({ params: m.params, query, body, token, user, requireUser, requireAdmin });
    save();
    return out && out.status && out.data !== undefined ? out : { status: 200, data: out };
  } catch (e) {
    if (snapshot) S = JSON.parse(snapshot); // huỷ toàn bộ thay đổi, như ROLLBACK
    if (e instanceof HttpError) return { status: e.status, data: { error: e.message } };
    console.error(e);
    return { status: 500, data: { error: 'Lỗi máy chủ, vui lòng thử lại' } };
  }
}
const call = (method, path, body, token) => handle(method, '/api' + path, token ? { Authorization: 'Bearer ' + token } : {}, body ? JSON.stringify(body) : '');

// ---------- dữ liệu mẫu ----------
function seed() {
  const plain = window.HP_DEMO_PLAIN; // chỉ dữ liệu mẫu gốc, dùng khi chạy lại bộ test API trên máy chủ giả lập
  S = { seq: {} };
  for (const t of TABLES) S[t] = [];
  const admin = insert('users', { name: 'Quản trị viên', email: 'admin@hongphuc.vn', phone: '0900000000', password: 'admin123', role: 'admin', wallet: 0 });
  const buyer = insert('users', { name: 'Nguyễn Văn Khách', email: 'khach@hongphuc.vn', phone: '0911111111', password: 'khach123', role: 'customer', wallet: 20000000 });
  const seller = insert('users', { name: 'Trần Thị Bán', email: 'ban@hongphuc.vn', phone: '0922222222', password: 'ban123', role: 'customer', wallet: 0 });
  void admin;
  insert('wallet_tx', { user_id: buyer.id, amount: 20000000, balance_after: 20000000, kind: 'topup', ref: null, note: 'Số dư khởi tạo (demo)' });
  PRODUCTS.forEach((p, i) => insert('products', { ...p, featured: !!p.featured, active: true, reviews_count: 20 + ((i * 37) % 300) }));
  // Ngày dùng vé tính từ hôm nay để bản demo luôn còn hạn
  const offsets = [13, 114, 34, 17, 24, 69, 205, 144];
  LISTINGS.forEach(([category, title, location, , orig, price, qty, attrs, description], i) => insert('listings', {
    seller_id: seller.id, category, title, location, use_date: daysFromNow(offsets[i] ?? 30), original_price: orig, price, quantity: qty,
    allow_offers: true, status: 'active', attrs, description, views: 0 }));
  S.coupons.push({ code: 'CHAOMUNG10', percent: 10, max_discount: 500000, min_total: 1000000, active: true });
  S.coupons.push({ code: 'HE2027', percent: 15, max_discount: 1500000, min_total: 5000000, active: true });

  if (plain) { save(); return; }
  // Một ít hoạt động sẵn để các trang không trống, tạo qua chính các API ở trên
  const tk = (email, password) => call('POST', '/auth/login', { email, password }).data.token;
  const kt = tk('khach@hongphuc.vn', 'khach123');
  const bt = tk('ban@hongphuc.vn', 'ban123');
  const contact = { name: 'Nguyễn Văn Khách', phone: '0911111111' };
  call('POST', '/bookings', { items: [{ product_id: 7, qty: 1, start_date: daysFromNow(10), end_date: daysFromNow(12) }], payment_method: 'wallet', contact }, kt);
  call('POST', '/bookings', { items: [{ product_id: 12, qty: 2, start_date: daysFromNow(20) }], payment_method: 'bank_transfer', coupon: 'HE2027', contact }, kt);
  const ord = call('POST', '/market/listings/5/buy', { qty: 2 }, kt).data;
  call('POST', `/market/orders/${ord.id}/deliver`, { delivery_info: 'Mã vé: CD-A12, CD-A13. Đã chuyển nhượng qua app BTC tới email của bạn.' }, bt);
  call('POST', `/market/orders/${ord.id}/messages`, { body: 'Mình đã chuyển vé, bạn kiểm tra giúp nhé!' }, bt);
  const done = call('POST', '/market/listings/8/buy', { qty: 1 }, kt).data;
  call('POST', `/market/orders/${done.id}/deliver`, { delivery_info: 'Mã QR vé: VPNT-55821 (gửi kèm ảnh qua chat).' }, bt);
  call('POST', `/market/orders/${done.id}/confirm`, null, kt);
  call('POST', `/market/orders/${done.id}/review`, { rating: 5, comment: 'Giao vé nhanh, vé dùng tốt.' }, kt);
  call('POST', '/market/listings/2/offers', { price: 3600000, qty: 1, message: 'Bớt chút được không bạn?' }, kt);
  call('POST', '/market/listings', { category: 'flight', title: 'Vé HAN → DAD cuối tuần (bán cao hơn giá gốc)', location: 'Hà Nội → Đà Nẵng',
    use_date: daysFromNow(40), original_price: 900000, price: 1300000, quantity: 1, description: 'Tin mẫu chờ admin duyệt vì giá cao hơn giá gốc.' }, bt);
  for (const t of [kt, bt]) call('POST', '/auth/logout', null, t);
  save();
}

function resetDemo() { try { localStorage.removeItem(DB_KEY); } catch { /* bỏ qua */ } seed(); }

S = load();
if (!S) seed();

// Chặn fetch('/api/...') của app.js và trả lời bằng máy chủ giả lập
const realFetch = window.fetch.bind(window);
window.fetch = async (input, opts = {}) => {
  const url = typeof input === 'string' ? input : input.url;
  if (!url.startsWith('/api')) return realFetch(input, opts);
  await new Promise((res) => setTimeout(res, 60));
  const out = handle((opts.method || 'GET').toUpperCase(), url, opts.headers || {}, opts.body || '');
  return new Response(JSON.stringify(out.data), { status: out.status, headers: { 'Content-Type': 'application/json' } });
};
window.HP_DEMO = { handle, reset: resetDemo, login: (email, password) => call('POST', '/auth/login', { email, password }).data };
