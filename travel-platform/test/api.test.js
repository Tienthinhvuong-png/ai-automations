'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../server/index');

let server;
let base;
const tokens = {};

async function call(path, { method = 'GET', body, as } = {}) {
  const res = await fetch(base + '/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(as ? { Authorization: 'Bearer ' + tokens[as] } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
}
const ok = async (...a) => { const r = await call(...a); assert.ok(r.status < 300, `${a[0]} → ${r.status} ${JSON.stringify(r.data)}`); return r.data; };
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const wallet = async (as) => (await ok('/wallet', { as })).balance;

before(async () => {
  ({ server } = createApp({ dbPath: ':memory:' }));
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
  for (const [k, email, pw] of [['admin', 'admin@hongphuc.vn', 'admin123'], ['buyer', 'khach@hongphuc.vn', 'khach123'], ['seller', 'ban@hongphuc.vn', 'ban123']]) {
    tokens[k] = (await ok('/auth/login', { method: 'POST', body: { email, password: pw } })).token;
  }
});
after(() => server.close());

test('đăng ký, đăng nhập sai, /me', async () => {
  const r = await ok('/auth/register', { method: 'POST', body: { name: 'Người Mới', email: 'moi@x.vn', password: '123456' } });
  assert.equal(r.user.role, 'customer');
  const dup = await call('/auth/register', { method: 'POST', body: { name: 'Người Mới', email: 'moi@x.vn', password: '123456' } });
  assert.equal(dup.status, 400);
  const bad = await call('/auth/login', { method: 'POST', body: { email: 'moi@x.vn', password: 'sai' } });
  assert.equal(bad.status, 400);
  assert.equal((await call('/me')).status, 401);
});

test('tìm kiếm sản phẩm & chuyến bay', async () => {
  const hotels = await ok('/products?type=hotel');
  assert.ok(hotels.length > 0 && hotels.every((p) => p.type === 'hotel'));
  const flights = await ok('/products?type=flight&from=HAN&to=SGN');
  assert.equal(flights.length, 1);
  const cheap = await ok('/products?sort=price_asc');
  assert.ok(cheap[0].price <= cheap[1].price);
});

test('đặt khách sạn bằng ví + mã giảm giá, huỷ thì hoàn tiền', async () => {
  const before = await wallet('buyer');
  const b = await ok('/bookings', { method: 'POST', as: 'buyer', body: {
    items: [{ product_id: 1, qty: 1, start_date: day(5), end_date: day(7) }],
    contact: { name: 'Khách', phone: '0911111111' }, payment_method: 'wallet', coupon: 'chaomung10',
  } });
  assert.equal(b.status, 'paid');
  assert.equal(b.items[0].nights, 2);
  assert.equal(b.discount, Math.min(Math.floor(1450000 * 2 * 0.1), 500000));
  assert.equal(await wallet('buyer'), before - b.total);
  const c = await ok(`/bookings/${b.id}/cancel`, { method: 'POST', as: 'buyer' });
  assert.equal(c.status, 'cancelled');
  assert.equal(await wallet('buyer'), before);
});

test('đặt vé máy bay trừ tồn kho; ngày quá khứ bị từ chối', async () => {
  const [f] = await ok('/products?type=flight&from=HAN&to=DAD');
  const past = await call('/bookings', { method: 'POST', as: 'buyer', body: {
    items: [{ product_id: f.id, qty: 1, start_date: day(-2) }], contact: { name: 'K', phone: '09111111' }, payment_method: 'card' } });
  assert.equal(past.status, 400);
  const b = await ok('/bookings', { method: 'POST', as: 'buyer', body: {
    items: [{ product_id: f.id, qty: 2, start_date: day(3) }], contact: { name: 'Khách', phone: '0911111111' }, payment_method: 'card' } });
  assert.equal(b.status, 'pending');
  assert.equal((await ok('/products/' + f.id)).stock, f.stock - 2);
  const paid = await ok(`/bookings/${b.id}/pay`, { method: 'POST', as: 'buyer' });
  assert.equal(paid.status, 'paid');
  // Đánh giá sau khi đã thanh toán
  await ok(`/products/${f.id}/reviews`, { method: 'POST', as: 'buyer', body: { rating: 5, comment: 'Tốt' } });
  const notUsed = await call('/products/2/reviews', { method: 'POST', as: 'buyer', body: { rating: 1 } });
  assert.equal(notUsed.status, 403);
});

test('chuyển khoản: admin xác nhận đã nhận tiền', async () => {
  const b = await ok('/bookings', { method: 'POST', as: 'buyer', body: {
    items: [{ product_id: 7, qty: 1, start_date: day(10), end_date: day(11) }], contact: { name: 'Khách', phone: '0911111111' }, payment_method: 'bank_transfer' } });
  assert.equal((await call(`/bookings/${b.id}/pay`, { method: 'POST', as: 'buyer' })).status, 400);
  assert.equal((await call(`/admin/bookings/${b.id}`, { method: 'PATCH', as: 'buyer', body: { status: 'paid' } })).status, 403);
  const r = await ok(`/admin/bookings/${b.id}`, { method: 'PATCH', as: 'admin', body: { status: 'paid' } });
  assert.equal(r.status, 'paid');
  assert.ok(r.paid_at);
});

test('V2: mua vé ký quỹ → giao vé → xác nhận → người bán nhận tiền trừ phí', async () => {
  const sellerBefore = await wallet('seller');
  const buyerBefore = await wallet('buyer');
  const l = await ok('/market/listings', { method: 'POST', as: 'seller', body: {
    category: 'flight', title: 'Pass vé SGN → HAN tuần sau', original_price: 2000000, price: 1500000, quantity: 2 } });
  assert.equal(l.status, 'active');
  assert.equal((await call(`/market/listings/${l.id}/buy`, { method: 'POST', as: 'seller', body: {} })).status, 400);
  const o = await ok(`/market/listings/${l.id}/buy`, { method: 'POST', as: 'buyer', body: { qty: 2 } });
  assert.equal(o.status, 'paid_escrow');
  assert.equal(o.fee, 150000);
  assert.equal(await wallet('buyer'), buyerBefore - 3000000);
  assert.equal(await wallet('seller'), sellerBefore);
  assert.equal((await ok('/market/listings/' + l.id, { as: 'seller' })).status, 'sold_out');
  // Người mua không được xác nhận trước khi giao
  assert.equal((await call(`/market/orders/${o.id}/confirm`, { method: 'POST', as: 'buyer' })).status, 400);
  await ok(`/market/orders/${o.id}/deliver`, { method: 'POST', as: 'seller', body: { delivery_info: 'PNR ABC123' } });
  const done = await ok(`/market/orders/${o.id}/confirm`, { method: 'POST', as: 'buyer' });
  assert.equal(done.status, 'completed');
  assert.equal(await wallet('seller'), sellerBefore + 3000000 - 150000);
  await ok(`/market/orders/${o.id}/review`, { method: 'POST', as: 'buyer', body: { rating: 5, comment: 'Uy tín' } });
  const s = await ok('/market/sellers/' + o.seller_id);
  assert.equal(s.rating, 5);
});

test('V2: trả giá được chấp nhận → thanh toán theo giá thương lượng', async () => {
  const l = await ok('/market/listings', { method: 'POST', as: 'seller', body: {
    category: 'hotel', title: 'Voucher khách sạn 2 đêm Đà Nẵng', original_price: 3000000, price: 2500000 } });
  const of = await ok(`/market/listings/${l.id}/offers`, { method: 'POST', as: 'buyer', body: { price: 2200000 } });
  assert.equal((await call(`/market/offers/${of.id}/checkout`, { method: 'POST', as: 'buyer' })).status, 400);
  assert.equal((await call(`/market/offers/${of.id}/accept`, { method: 'POST', as: 'buyer' })).status, 403);
  await ok(`/market/offers/${of.id}/accept`, { method: 'POST', as: 'seller' });
  const o = await ok(`/market/offers/${of.id}/checkout`, { method: 'POST', as: 'buyer' });
  assert.equal(o.amount, 2200000);
  assert.equal(o.offer_id, of.id);
});

test('V2: khiếu nại → admin hoàn tiền người mua, trả lại số lượng vé', async () => {
  const buyerBefore = await wallet('buyer');
  const l = await ok('/market/listings', { method: 'POST', as: 'seller', body: {
    category: 'event', title: 'Vé concert hạng A cuối tuần', price: 800000, quantity: 1 } });
  const o = await ok(`/market/listings/${l.id}/buy`, { method: 'POST', as: 'buyer', body: {} });
  await ok(`/market/orders/${o.id}/deliver`, { method: 'POST', as: 'seller', body: { delivery_info: 'Mã vé giả 0000' } });
  const d = await ok(`/market/orders/${o.id}/dispute`, { method: 'POST', as: 'buyer', body: { reason: 'Mã vé không hợp lệ khi kiểm tra' } });
  assert.equal(d.status, 'disputed');
  const r = await ok(`/admin/orders/${o.id}/resolve`, { method: 'POST', as: 'admin', body: { decision: 'refund', note: 'Vé giả' } });
  assert.equal(r.status, 'refunded');
  assert.equal(await wallet('buyer'), buyerBefore);
  const after = await ok('/market/listings/' + l.id, { as: 'seller' });
  assert.equal(after.quantity, 1);
  assert.equal(after.status, 'active');
});

test('V2: bán cao hơn giá gốc phải chờ duyệt; admin duyệt', async () => {
  const l = await ok('/market/listings', { method: 'POST', as: 'seller', body: {
    category: 'event', title: 'Vé concert hot giá cao', original_price: 1000000, price: 1500000 } });
  assert.equal(l.status, 'pending_review');
  assert.equal((await call('/market/listings/' + l.id)).status, 404);
  assert.equal((await call(`/market/listings/${l.id}/buy`, { method: 'POST', as: 'buyer', body: {} })).status, 400);
  const a = await ok('/admin/listings/' + l.id, { method: 'PATCH', as: 'admin', body: { status: 'active' } });
  assert.equal(a.status, 'active');
});

test('V2: người bán huỷ trước khi giao → hoàn tiền; người lạ không xem được đơn', async () => {
  const buyerBefore = await wallet('buyer');
  const l = await ok('/market/listings', { method: 'POST', as: 'seller', body: { category: 'tour', title: 'Suất tour Sapa 3 ngày', price: 2000000 } });
  const o = await ok(`/market/listings/${l.id}/buy`, { method: 'POST', as: 'buyer', body: {} });
  const stranger = (await ok('/auth/register', { method: 'POST', body: { name: 'Người lạ', email: 'la@x.vn', password: '123456' } })).token;
  tokens.stranger = stranger;
  assert.equal((await call('/market/orders/' + o.id, { as: 'stranger' })).status, 404);
  await ok(`/market/orders/${o.id}/cancel`, { method: 'POST', as: 'seller' });
  assert.equal(await wallet('buyer'), buyerBefore);
});

test('không đủ số dư ví thì không tạo đơn', async () => {
  const l = await ok('/market/listings', { method: 'POST', as: 'buyer', body: { category: 'service', title: 'Voucher spa cao cấp', price: 5000000 } });
  const r = await call(`/market/listings/${l.id}/buy`, { method: 'POST', as: 'stranger', body: {} });
  assert.equal(r.status, 400);
  assert.match(r.data.error, /Số dư/);
  assert.equal((await ok('/market/listings/' + l.id)).quantity, 1);
});

test('admin stats', async () => {
  const s = await ok('/admin/stats', { as: 'admin' });
  assert.ok(s.revenue > 0);
  assert.ok(s.market.fees >= 150000);
  assert.equal((await call('/admin/stats', { as: 'buyer' })).status, 403);
});
