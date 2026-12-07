/* Hồng Phúc Booking — SPA (website + PWA app). Không phụ thuộc thư viện ngoài. */
'use strict';

// ================= Tiện ích =================
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => (Number(n) || 0).toLocaleString('vi-VN') + 'đ';
const fmtDate = (d) => (d ? new Date(d.length === 10 ? d + 'T00:00:00' : d.replace(' ', 'T') + 'Z').toLocaleDateString('vi-VN') : '');
const fmtDT = (d) => (d ? new Date(d.replace(' ', 'T') + 'Z').toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '');
const isoDay = (offset = 0) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const nights = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const stars = (r) => '★'.repeat(Math.round(r || 0)) + '☆'.repeat(5 - Math.round(r || 0));

const TYPE = { hotel: 'Khách sạn', homestay: 'Homestay', tour: 'Tour du lịch', flight: 'Vé máy bay', service: 'Dịch vụ' };
const TYPE_ICON = { hotel: '🏨', homestay: '🏡', tour: '🧳', flight: '✈️', service: '🛎️' };
const CAT = { flight: 'Vé máy bay', hotel: 'Voucher khách sạn', homestay: 'Phòng homestay', tour: 'Suất tour', event: 'Vé sự kiện', service: 'Voucher dịch vụ' };
const CAT_ICON = { flight: '✈️', hotel: '🏨', homestay: '🏡', tour: '🧳', event: '🎫', service: '🎟️' };
const PAY = { wallet: 'Ví Hồng Phúc Booking', card: 'Thẻ / QR (cổng thanh toán)', bank_transfer: 'Chuyển khoản ngân hàng', pay_at_property: 'Thanh toán tại nơi lưu trú' };
const BSTATUS = {
  pending: ['Chờ thanh toán', 's-warn'], paid: ['Đã thanh toán', 's-info'], confirmed: ['Đã xác nhận', 's-ok'],
  completed: ['Hoàn thành', 's-ok'], cancelled: ['Đã huỷ', 's-mute'],
};
const OSTATUS = {
  paid_escrow: ['Đã ký quỹ – chờ giao vé', 's-warn'], delivered: ['Đã giao vé – chờ xác nhận', 's-info'],
  completed: ['Hoàn tất', 's-ok'], disputed: ['Đang khiếu nại', 's-err'], refunded: ['Đã hoàn tiền', 's-mute'], cancelled: ['Đã huỷ', 's-mute'],
};
const LSTATUS = {
  active: ['Đang bán', 's-ok'], pending_review: ['Chờ duyệt', 's-warn'], sold_out: ['Hết vé', 's-mute'], closed: ['Đã đóng', 's-mute'], rejected: ['Bị từ chối', 's-err'],
};
const OFSTATUS = { pending: ['Chờ phản hồi', 's-warn'], accepted: ['Được chấp nhận', 's-ok'], rejected: ['Bị từ chối', 's-err'], withdrawn: ['Đã rút', 's-mute'], used: ['Đã mua', 's-info'] };
const pill = (map, k) => `<span class="pill ${(map[k] || ['', 's-mute'])[1]}">${esc((map[k] || [k])[0])}</span>`;

// ================= Trạng thái =================
const state = {
  token: localStorage.getItem('vt_token'),
  user: null,
  cart: JSON.parse(localStorage.getItem('vt_cart') || '[]'),
  marketCfg: null,
};
function saveCart() { localStorage.setItem('vt_cart', JSON.stringify(state.cart)); renderCartCount(); }
function renderCartCount() {
  const el = $('#cartCount');
  el.textContent = state.cart.length;
  el.classList.toggle('hide', state.cart.length === 0);
}

// Danh mục công khai: gửi không kèm token để service worker được phép lưu lại xem khi mất mạng
const PUBLIC_GET = /^\/(products(\/\d+)?|locations|airports|market\/listings|market\/config)(\?|$)/;
async function api(path, { method = 'GET', body } = {}) {
  const auth = state.token && !(method === 'GET' && PUBLIC_GET.test(path));
  let res;
  try {
    res = await fetch('/api' + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: 'Bearer ' + state.token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(navigator.onLine === false ? 'Bạn đang ngoại tuyến. Vui lòng kết nối mạng và thử lại.' : 'Không kết nối được máy chủ. Vui lòng thử lại.');
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && state.token) { setSession(null, null); }
  if (!res.ok) throw new Error(data.error || 'Có lỗi xảy ra');
  return data;
}

function setSession(token, user) {
  state.token = token;
  state.user = user;
  if (token) localStorage.setItem('vt_token', token); else localStorage.removeItem('vt_token');
  renderUserBox();
}

async function refreshMe() {
  if (!state.token) return;
  try { state.user = await api('/me'); } catch { setSession(null, null); }
  renderUserBox();
}

function renderUserBox() {
  const u = state.user;
  $('#userBox').innerHTML = u
    ? `${u.role === 'admin' ? '<a class="btn sm" href="#/admin">⚙️ Quản trị</a> ' : ''}<a class="btn sm uname" href="#/profile">👤 <span>${esc(u.name)}</span><em> · ${money(u.wallet)}</em></a>`
    : '<a class="btn sm pri" href="#/login">Đăng nhập</a>';
}

function toast(msg, err = false) {
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : '');
  t.textContent = msg;
  $('#toast').appendChild(t);
  setTimeout(() => t.remove(), 3200);
}

function modal(html, onMount) {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal">${html}</div>`;
  bg.addEventListener('click', (e) => { if (e.target === bg || e.target.closest('[data-close]')) bg.remove(); });
  document.body.appendChild(bg);
  if (onMount) onMount(bg.firstElementChild, () => bg.remove());
  return bg;
}

/** Bọc thao tác async có toast lỗi + khóa nút */
async function act(btn, fn) {
  if (btn) btn.disabled = true;
  try { await fn(); } catch (e) { toast(e.message, true); } finally { if (btn && btn.isConnected) btn.disabled = false; }
}

/** Hộp thoại xác nhận / nhập liệu trong trang (thay confirm/prompt, vốn bị chặn trong khung nhúng). */
function ask(message, { input = false, okText = 'Đồng ý', danger = false } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const bg = modal(`<p style="margin-top:0">${esc(message)}</p>
      ${input ? '<div class="field"><textarea id="askIn" placeholder="Nhập ghi chú (không bắt buộc)"></textarea></div>' : ''}
      <div class="row"><button class="btn ${danger ? 'danger' : 'pri'} grow" id="askOk">${esc(okText)}</button><button class="btn" id="askNo">Huỷ</button></div>`, (m, close) => {
      $('#askOk', m).onclick = () => { done = true; const v = input ? $('#askIn', m).value : true; close(); resolve(v); };
      $('#askNo', m).onclick = () => { done = true; close(); resolve(null); };
    });
    new MutationObserver((_, obs) => { if (!bg.isConnected) { obs.disconnect(); if (!done) resolve(null); } }).observe(document.body, { childList: true });
  });
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function needLogin() {
  if (state.user) return false;
  sessionStorage.setItem('vt_after_login', location.hash);
  location.hash = '#/login';
  return true;
}

const app = () => $('#app');
const view = (html) => { app().innerHTML = html; window.scrollTo(0, 0); };
const empty = (icon, text, extra = '') => `<div class="empty"><span>${icon}</span>${esc(text)}${extra ? '<div style="margin-top:12px">' + extra + '</div>' : ''}</div>`;

// ================= Thành phần =================
function productCard(p) {
  const a = p.attrs || {};
  let sub = esc(p.location);
  if (p.type === 'flight') sub = `${esc(a.airline)} · ${esc(a.depart)} → ${esc(a.arrive)}`;
  if (p.type === 'tour') sub = `${a.days} ngày · Khởi hành ${esc(a.departure)}`;
  if (p.type === 'hotel') sub = `${'⭐'.repeat(a.stars || 0)} · ${esc(p.location)}`;
  return `<a class="pcard" href="#/p/${p.id}">
    <div class="thumb t-${p.type}"><span class="tag">${TYPE[p.type]}</span>${esc(p.icon)}</div>
    <div class="body">
      <div class="title">${esc(p.title)}</div>
      <div class="small mute">${sub}</div>
      <div class="stars">${stars(p.rating)} <span class="mute">${p.rating} (${p.reviews_count})</span></div>
      <div class="grow"></div>
      <div class="price">${money(p.price)} <small>/ ${esc(p.unit)}</small></div>
    </div></a>`;
}

function listingCard(l) {
  const off = l.original_price > l.price ? Math.round((1 - l.price / l.original_price) * 100) : 0;
  const t = l.category === 'event' || l.category === 'service' ? 'event' : l.category;
  return `<a class="pcard" href="#/market/l/${l.id}">
    <div class="thumb t-${t}"><span class="tag">${CAT[l.category]}</span>${off ? `<span class="off">-${off}%</span>` : ''}${CAT_ICON[l.category]}</div>
    <div class="body">
      <div class="title">${esc(l.title)}</div>
      <div class="small mute">📍 ${esc(l.location || '—')}${l.use_date ? ' · 📅 ' + fmtDate(l.use_date) : ''}</div>
      <div class="small mute">Người bán: ${esc(l.seller_name || '')} · Còn ${l.quantity}</div>
      <div class="grow"></div>
      <div>${l.original_price > l.price ? `<span class="strike">${money(l.original_price)}</span> ` : ''}<span class="price">${money(l.price)}</span></div>
    </div></a>`;
}

// ================= Trang chủ =================
async function pageHome() {
  view(`
  <section class="hero"><div class="wrap hero-in">
    <div class="hero-text"><h1>Đi muôn nơi, đặt một chạm 🌏</h1>
    <p>Khách sạn · Homestay · Tour · Vé máy bay · Dịch vụ du lịch — và sàn mua bán vé an toàn có ký quỹ.</p></div>
    <img class="hero-logo" src="/brand/logo.webp" alt="Hồng Phúc Booking" width="300" height="252">
  </div></section>
  <div class="wrap">
    <div class="search-box">
      <div class="stabs" id="stabs">
        ${Object.keys(TYPE).map((k, i) => `<button data-t="${k}" class="${i === 0 ? 'on' : ''}">${TYPE_ICON[k]} ${TYPE[k]}</button>`).join('')}
      </div>
      <form class="sform" id="sform"></form>
    </div>

    <div class="section">
      <div class="cats">
        ${Object.keys(TYPE).map((k) => `<a class="cat" href="#/search?type=${k}"><span>${TYPE_ICON[k]}</span>${TYPE[k]}</a>`).join('')}
        <a class="cat" href="#/market" style="color:var(--pri-d)"><span>🔁</span>Sàn vé pass</a>
      </div>
    </div>

    <div class="section"><div class="section-h"><h2>🔥 Nổi bật</h2><a href="#/search">Xem tất cả →</a></div>
      <div class="cards" id="featured"><div class="loading">Đang tải…</div></div></div>

    <div class="section banner-v2">
      <div class="grow"><h2>🔁 Sàn giao dịch vé – Phiên bản 2</h2>
        <div>Pass lại vé máy bay, voucher khách sạn, suất tour, vé sự kiện. Tiền được sàn giữ ký quỹ đến khi bạn nhận vé.</div></div>
      <a class="btn" href="#/market">Vào sàn</a><a class="btn" href="#/market/sell">Đăng bán vé</a>
    </div>

    <div class="section"><div class="section-h"><h2>🎫 Vé đang được pass trên sàn</h2><a href="#/market">Xem sàn →</a></div>
      <div class="cards" id="mk"></div></div>

    <div class="section grid3">
      <div class="card"><h3>💳 Thanh toán linh hoạt</h3><div class="mute small">Ví Hồng Phúc Booking, thẻ/QR, chuyển khoản, hoặc trả tại nơi lưu trú.</div></div>
      <div class="card"><h3>🛡️ Giao dịch an toàn</h3><div class="mute small">Sàn giữ tiền ký quỹ, chỉ giải ngân khi người mua xác nhận đã nhận vé.</div></div>
      <div class="card"><h3>📱 Cài như ứng dụng</h3><div class="mute small">Thêm Hồng Phúc Booking vào màn hình chính điện thoại để dùng như app.</div></div>
    </div>
  </div>`);

  const forms = {
    hotel: `<div><label>Điểm đến</label><input name="location" placeholder="Đà Nẵng, Nha Trang…" list="locs"></div>
      <div><label>Nhận phòng</label><input type="date" name="start" value="${isoDay(7)}"></div>
      <div><label>Trả phòng</label><input type="date" name="end" value="${isoDay(9)}"></div>`,
    tour: `<div><label>Bạn muốn đi đâu?</label><input name="q" placeholder="Hạ Long, Nhật Bản…"></div>
      <div><label>Khởi hành</label><input type="date" name="start" value="${isoDay(14)}"></div>`,
    flight: `<div><label>Điểm đi</label><select name="from" id="apFrom"><option value="">Bất kỳ</option></select></div>
      <div><label>Điểm đến</label><select name="to" id="apTo"><option value="">Bất kỳ</option></select></div>
      <div><label>Ngày bay</label><input type="date" name="start" value="${isoDay(10)}"></div>`,
    service: `<div><label>Dịch vụ</label><input name="q" placeholder="Thuê xe, visa, bảo hiểm, SIM…"></div>`,
  };
  forms.homestay = forms.hotel;
  let cur = 'hotel';
  const renderForm = () => {
    $('#sform').innerHTML = forms[cur] + '<datalist id="locs"></datalist><button class="btn acc">🔍 Tìm kiếm</button>';
    api('/locations').then((ls) => { const d = $('#locs'); if (d) d.innerHTML = ls.map((l) => `<option value="${esc(l)}">`).join(''); });
    if (cur === 'flight') api('/airports').then((aps) => {
      const opts = aps.map((a) => `<option>${esc(a)}</option>`).join('');
      $('#apFrom').insertAdjacentHTML('beforeend', opts); $('#apTo').insertAdjacentHTML('beforeend', opts);
    });
  };
  renderForm();
  $('#stabs').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    cur = b.dataset.t; $$('#stabs button').forEach((x) => x.classList.toggle('on', x === b)); renderForm();
  });
  $('#sform').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = formData(e.target);
    const qs = new URLSearchParams({ type: cur });
    for (const [k, v] of Object.entries(f)) if (v) qs.set(k, v);
    location.hash = '#/search?' + qs;
  });

  const [feat, lst] = await Promise.all([api('/products?featured=1&limit=8'), api('/market/listings?limit=4')]);
  $('#featured').innerHTML = feat.map(productCard).join('');
  $('#mk').innerHTML = lst.slice(0, 4).map(listingCard).join('') || empty('🎫', 'Chưa có vé nào');
}

// ================= Tìm kiếm =================
async function pageSearch(q) {
  const type = q.get('type') || '';
  view(`<div class="wrap page"><div class="layout">
    <aside><form class="card sticky" id="filter">
      <h3>Bộ lọc</h3>
      <div class="field"><label>Loại dịch vụ</label><select name="type"><option value="">Tất cả</option>
        ${Object.keys(TYPE).map((k) => `<option value="${k}" ${k === type ? 'selected' : ''}>${TYPE[k]}</option>`).join('')}</select></div>
      <div class="field"><label>Từ khoá</label><input name="q" value="${esc(q.get('q') || '')}" placeholder="Tên, mô tả…"></div>
      <div class="field"><label>Địa điểm</label><input name="location" value="${esc(q.get('location') || '')}"></div>
      ${type === 'flight' ? `<div class="grid2 field"><div><label>Điểm đi</label><input name="from" value="${esc(q.get('from') || '')}" placeholder="HAN"></div>
        <div><label>Điểm đến</label><input name="to" value="${esc(q.get('to') || '')}" placeholder="SGN"></div></div>` : ''}
      <div class="grid2 field"><div><label>Giá từ</label><input type="number" name="min" value="${esc(q.get('min') || '')}"></div>
        <div><label>Đến</label><input type="number" name="max" value="${esc(q.get('max') || '')}"></div></div>
      <div class="field"><label>Sắp xếp</label><select name="sort">
        ${[['', 'Phù hợp nhất'], ['price_asc', 'Giá thấp → cao'], ['price_desc', 'Giá cao → thấp'], ['rating', 'Đánh giá cao']].map(([v, t]) =>
          `<option value="${v}" ${q.get('sort') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      ${q.get('start') ? `<input type="hidden" name="start" value="${esc(q.get('start'))}">` : ''}
      ${q.get('end') ? `<input type="hidden" name="end" value="${esc(q.get('end'))}">` : ''}
      <button class="btn pri block">Áp dụng</button>
    </form></aside>
    <section><h1>${type ? TYPE_ICON[type] + ' ' + TYPE[type] : 'Tất cả dịch vụ'}</h1><div class="mute small" id="count"></div><br>
      <div class="cards" id="results"><div class="loading">Đang tìm…</div></div></section>
  </div></div>`);
  $('#filter').addEventListener('submit', (e) => {
    e.preventDefault();
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(formData(e.target))) if (v) qs.set(k, v);
    location.hash = '#/search?' + qs;
  });
  const params = new URLSearchParams();
  for (const k of ['type', 'q', 'location', 'min', 'max', 'sort', 'from', 'to']) if (q.get(k)) params.set(k, q.get(k));
  const list = await api('/products?' + params);
  $('#count').textContent = `${list.length} kết quả`;
  // Lưu ngày đã chọn để điền sẵn ở trang chi tiết
  if (q.get('start')) sessionStorage.setItem('vt_dates', JSON.stringify({ start: q.get('start'), end: q.get('end') }));
  $('#results').innerHTML = list.map(productCard).join('') || empty('🔍', 'Không tìm thấy dịch vụ phù hợp');
}

// ================= Chi tiết sản phẩm =================
async function pageProduct(id) {
  const p = await api('/products/' + id);
  const a = p.attrs || {};
  const stay = p.type === 'hotel' || p.type === 'homestay';
  const saved = JSON.parse(sessionStorage.getItem('vt_dates') || '{}');
  const start = saved.start && saved.start >= isoDay(0) ? saved.start : isoDay(7);
  const end = saved.end && saved.end > start ? saved.end : isoDay(stay ? 9 : 8);
  const info = [];
  if (p.type === 'hotel') info.push(['Hạng', '⭐'.repeat(a.stars || 0)], ['Loại phòng', a.room]);
  if (p.type === 'homestay') info.push(['Chủ nhà', a.host], ['Sức chứa', `${a.guests} khách`]);
  if (p.type === 'tour') info.push(['Thời gian', `${a.days} ngày`], ['Khởi hành từ', a.departure], ['Lịch khởi hành', a.schedule]);
  if (p.type === 'flight') info.push(['Hãng', a.airline], ['Số hiệu', a.flight_no], ['Giờ bay', `${a.depart} → ${a.arrive}`], ['Hạng vé', a.class], ['Hành lý', a.baggage]);
  if (p.type === 'service') info.push(['Loại', a.kind], ['Chi tiết', a.detail]);
  const tags = a.amenities || a.includes || [];
  const qtyLabel = { hotel: 'Số phòng', homestay: 'Số căn', tour: 'Số khách', flight: 'Số hành khách', service: 'Số lượng' }[p.type];

  view(`<div class="wrap page"><div class="layout detail">
    <section class="stack">
      <div class="thumb hero-thumb t-${p.type}">${esc(p.icon)}</div>
      <div><span class="chip">${TYPE[p.type]}</span><span class="chip">📍 ${esc(p.location)}</span></div>
      <h1>${esc(p.title)}</h1>
      <div class="stars">${stars(p.rating)} <span class="mute">${p.rating} · ${p.reviews_count} đánh giá</span></div>
      <p>${esc(p.description)}</p>
      <div class="card"><dl class="kv">${info.filter((x) => x[1]).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
        ${tags.length ? `<div style="margin-top:12px">${tags.map((t) => `<span class="chip">✓ ${esc(t)}</span>`).join('')}</div>` : ''}</div>
      <div class="card"><h3>Đánh giá của khách</h3>
        ${p.reviews.length ? p.reviews.map((r) => `<div class="list-item"><div class="grow"><strong>${esc(r.name)}</strong> <span class="stars">${stars(r.rating)}</span>
          <div class="small">${esc(r.comment)}</div><div class="small mute">${fmtDate(r.created_at)}</div></div></div>`).join('') : '<div class="mute small">Chưa có đánh giá.</div>'}
        <div id="reviewBox"></div>
      </div>
      ${p.related.length ? `<h2>Có thể bạn thích</h2><div class="cards">${p.related.map(productCard).join('')}</div>` : ''}
    </section>
    <aside><form class="card sticky" id="bookForm">
      <div class="price" style="font-size:1.5rem">${money(p.price)} <small>/ ${esc(p.unit)}</small></div>
      ${['tour', 'flight', 'service'].includes(p.type) ? `<div class="small mute">Còn ${p.stock} chỗ</div>` : ''}<br>
      ${stay ? `<div class="grid2 field"><div><label>Nhận phòng</label><input type="date" name="start_date" value="${start}" min="${isoDay(0)}" required></div>
        <div><label>Trả phòng</label><input type="date" name="end_date" value="${end}" min="${isoDay(1)}" required></div></div>`
      : `<div class="field"><label>${p.type === 'flight' ? 'Ngày bay' : p.type === 'tour' ? 'Ngày khởi hành' : 'Ngày sử dụng'}</label>
        <input type="date" name="start_date" value="${start}" min="${isoDay(0)}" ${p.type === 'service' ? '' : 'required'}></div>`}
      <div class="field"><label>${qtyLabel}</label><input type="number" name="qty" value="1" min="1" max="50" required></div>
      <div class="row between"><span class="mute" id="calcLabel"></span><strong class="price" id="calc"></strong></div><br>
      <button class="btn acc block" name="now">Đặt ngay</button>
      <button type="button" class="btn block" id="addCart" style="margin-top:8px">🛒 Thêm vào giỏ</button>
      <div class="small mute" style="margin-top:10px">✓ Xác nhận tức thì · ✓ Hỗ trợ 24/7</div>
    </form></aside>
  </div></div>`);

  const form = $('#bookForm');
  const line = () => {
    const f = formData(form);
    const qty = Math.max(1, Number(f.qty) || 1);
    const n = stay ? nights(f.start_date, f.end_date) : 1;
    return { product_id: p.id, title: p.title, type: p.type, icon: p.icon, unit: p.unit, price: p.price, qty, nights: n,
      start_date: f.start_date || null, end_date: stay ? f.end_date : null, subtotal: p.price * qty * Math.max(n, 0) };
  };
  const recalc = () => {
    const l = line();
    $('#calcLabel').textContent = stay ? `${l.qty} × ${l.nights} đêm` : `${l.qty} × ${money(p.price)}`;
    $('#calc').textContent = l.nights > 0 ? money(l.subtotal) : '—';
  };
  form.addEventListener('input', recalc); recalc();
  const valid = (l) => {
    if (stay && l.nights < 1) { toast('Ngày trả phòng phải sau ngày nhận phòng', true); return false; }
    return form.reportValidity();
  };
  $('#addCart').onclick = () => { const l = line(); if (!valid(l)) return; state.cart.push(l); saveCart(); toast('Đã thêm vào giỏ hàng'); };
  form.addEventListener('submit', (e) => {
    e.preventDefault(); const l = line(); if (!valid(l)) return;
    state.cart.push(l); saveCart(); location.hash = '#/checkout';
  });

  if (state.user) {
    $('#reviewBox').innerHTML = `<details style="margin-top:12px"><summary class="small" style="cursor:pointer">✍️ Viết đánh giá (dành cho khách đã sử dụng)</summary>
      <form id="rv" style="margin-top:8px"><div class="field"><select name="rating">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${'★'.repeat(n)}</option>`).join('')}</select></div>
      <div class="field"><textarea name="comment" placeholder="Chia sẻ trải nghiệm của bạn"></textarea></div><button class="btn sm pri">Gửi đánh giá</button></form></details>`;
    $('#rv').addEventListener('submit', (e) => {
      e.preventDefault(); const f = formData(e.target);
      act(e.submitter, async () => { await api(`/products/${p.id}/reviews`, { method: 'POST', body: { rating: Number(f.rating), comment: f.comment } }); toast('Cảm ơn bạn đã đánh giá!'); route(); });
    });
  }
}

// ================= Giỏ hàng & thanh toán =================
function cartLines(editable) {
  return state.cart.map((l, i) => `<div class="list-item">
    <div class="ico t-${l.type}">${esc(l.icon)}</div>
    <div class="grow"><strong>${esc(l.title)}</strong>
      <div class="small mute">${TYPE[l.type]} · ${l.end_date ? `${fmtDate(l.start_date)} → ${fmtDate(l.end_date)} (${l.nights} đêm)` : l.start_date ? fmtDate(l.start_date) : ''} · SL ${l.qty}</div></div>
    <strong>${money(l.subtotal)}</strong>
    ${editable ? `<button class="btn sm ghost danger" data-rm="${i}" title="Xoá">✕</button>` : ''}</div>`).join('');
}
const cartTotal = () => state.cart.reduce((s, l) => s + l.subtotal, 0);

function pageCart() {
  if (!state.cart.length) return view(`<div class="wrap page">${empty('🛒', 'Giỏ hàng đang trống', '<a class="btn pri" href="#/search">Khám phá dịch vụ</a>')}</div>`);
  view(`<div class="wrap page"><h1>🛒 Giỏ hàng</h1><div class="layout detail">
    <div class="card" id="lines">${cartLines(true)}</div>
    <aside class="card"><div class="row between"><span>Tạm tính</span><strong class="price">${money(cartTotal())}</strong></div><br>
      <a class="btn acc block" href="#/checkout">Tiến hành thanh toán</a></aside></div></div>`);
  $('#lines').addEventListener('click', (e) => {
    const b = e.target.closest('[data-rm]'); if (!b) return;
    state.cart.splice(Number(b.dataset.rm), 1); saveCart(); pageCart();
  });
}

function pageCheckout() {
  if (needLogin()) return;
  if (!state.cart.length) return pageCart();
  const u = state.user;
  let discount = 0;
  let coupon = '';
  view(`<div class="wrap page"><h1>Thanh toán</h1><form class="layout detail" id="co">
    <section class="stack">
      <div class="card"><h3>Thông tin liên hệ</h3><div class="grid3">
        <div><label>Họ tên</label><input name="name" value="${esc(u.name)}" required></div>
        <div><label>Điện thoại</label><input name="phone" value="${esc(u.phone || '')}" required minlength="8"></div>
        <div><label>Email</label><input name="email" type="email" value="${esc(u.email)}"></div></div>
        <div class="field" style="margin-top:12px"><label>Yêu cầu đặc biệt</label><textarea name="note" placeholder="VD: phòng tầng cao, ăn chay, đón sân bay…"></textarea></div></div>
      <div class="card"><h3>Phương thức thanh toán</h3>
        ${Object.entries(PAY).map(([k, v], i) => `<label class="list-item" style="cursor:pointer;color:var(--ink);font-weight:500">
          <input type="radio" name="payment_method" value="${k}" ${i === 0 ? 'checked' : ''} style="width:auto">
          <span class="grow">${v}${k === 'wallet' ? ` <span class="mute small">(số dư ${money(u.wallet)})</span>` : ''}
          ${k === 'pay_at_property' ? '<span class="mute small"> – giữ chỗ, trả khi nhận dịch vụ</span>' : ''}</span></label>`).join('')}</div>
      <div class="card"><h3>Dịch vụ đã chọn</h3>${cartLines(false)}</div>
    </section>
    <aside class="card sticky stack">
      <div class="row"><input name="coupon" placeholder="Mã giảm giá (VD: CHAOMUNG10)" class="grow" style="width:auto"><button type="button" class="btn" id="applyC">Áp dụng</button></div>
      <div class="row between"><span>Tạm tính</span><span>${money(cartTotal())}</span></div>
      <div class="row between"><span>Giảm giá</span><span id="disc">0đ</span></div>
      <div class="row between"><strong>Tổng thanh toán</strong><strong class="price" id="tot">${money(cartTotal())}</strong></div>
      <button class="btn acc block">Xác nhận đặt chỗ</button>
      <div class="small mute">Bằng việc đặt chỗ, bạn đồng ý với điều khoản & chính sách huỷ của Hồng Phúc Booking.</div>
    </aside></form></div>`);

  $('#applyC').onclick = (e) => act(e.target, async () => {
    const code = $('[name=coupon]').value.trim();
    const r = await api('/coupons/check', { method: 'POST', body: { code, total: cartTotal() } });
    discount = r.discount; coupon = r.coupon;
    $('#disc').textContent = '-' + money(discount); $('#tot').textContent = money(cartTotal() - discount);
    toast(`Áp dụng mã ${coupon} thành công`);
  });
  $('#co').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = formData(e.target);
    act(e.submitter, async () => {
      const b = await api('/bookings', { method: 'POST', body: {
        items: state.cart.map(({ product_id, qty, start_date, end_date }) => ({ product_id, qty, start_date, end_date })),
        contact: { name: f.name, phone: f.phone, email: f.email }, note: f.note, payment_method: f.payment_method, coupon: coupon || f.coupon || undefined,
      } });
      state.cart = []; saveCart(); await refreshMe();
      toast('Đặt chỗ thành công! Mã đơn ' + b.code);
      location.hash = '#/booking/' + b.id;
    });
  });
}

async function pageBooking(id) {
  if (needLogin()) return;
  const b = await api('/bookings/' + id);
  const bank = b.payment_method === 'bank_transfer' && b.status === 'pending';
  view(`<div class="wrap page"><div class="card stack" style="max-width:760px;margin:0 auto">
    <div class="row between"><h1 style="margin:0">Đơn ${esc(b.code)}</h1>${pill(BSTATUS, b.status)}</div>
    <div class="mute small">Đặt lúc ${fmtDT(b.created_at)} · ${PAY[b.payment_method]}</div>
    ${bank ? `<div class="notice">🏦 Vui lòng chuyển khoản <strong>${money(b.total)}</strong> tới STK <strong>0123456789 – Ngân hàng VCB – CTY HONG PHUC BOOKING</strong>, nội dung <strong>${esc(b.code)}</strong>. Đơn sẽ được xác nhận khi nhận được tiền.</div>` : ''}
    <div>${b.items.map((i) => `<div class="list-item"><div class="ico t-${i.type}">${TYPE_ICON[i.type]}</div><div class="grow"><strong>${esc(i.title)}</strong>
      <div class="small mute">${i.end_date ? `${fmtDate(i.start_date)} → ${fmtDate(i.end_date)} · ${i.nights} đêm` : fmtDate(i.start_date)} · SL ${i.qty} × ${money(i.unit_price)}</div></div>
      <strong>${money(i.subtotal)}</strong></div>`).join('')}</div>
    ${b.discount ? `<div class="row between"><span>Giảm giá (${esc(b.coupon)})</span><span>-${money(b.discount)}</span></div>` : ''}
    <div class="row between"><strong>Tổng</strong><strong class="price">${money(b.total)}</strong></div>
    <dl class="kv"><dt>Liên hệ</dt><dd>${esc(b.contact.name)} · ${esc(b.contact.phone)} ${esc(b.contact.email || '')}</dd>${b.note ? `<dt>Ghi chú</dt><dd>${esc(b.note)}</dd>` : ''}</dl>
    <div class="row">
      ${b.status === 'pending' && b.payment_method === 'card' ? '<button class="btn acc" id="pay">💳 Thanh toán ngay</button>' : ''}
      ${b.status === 'pending' && b.payment_method === 'wallet' ? '<button class="btn acc" id="pay">👛 Thanh toán bằng ví</button>' : ''}
      ${['pending', 'paid', 'confirmed'].includes(b.status) ? '<button class="btn danger" id="cancel">Huỷ đơn</button>' : ''}
      <a class="btn" href="#/account">← Đơn của tôi</a>
    </div></div></div>`);
  const pay = $('#pay');
  if (pay) pay.onclick = () => {
    if (b.payment_method === 'card') {
      modal(`<h2>💳 Cổng thanh toán (demo)</h2><p class="mute small">Bản demo mô phỏng cổng thanh toán. Khi triển khai thật sẽ chuyển sang VNPay / MoMo / Stripe.</p>
        <div class="field"><label>Số thẻ</label><input value="4111 1111 1111 1111"></div><div class="grid2 field"><input value="12/29"><input value="123"></div>
        <button class="btn acc block" id="doPay">Thanh toán ${money(b.total)}</button>`, (m, close) => {
        $('#doPay', m).onclick = (e) => act(e.target, async () => { await api(`/bookings/${b.id}/pay`, { method: 'POST' }); close(); toast('Thanh toán thành công'); route(); });
      });
    } else act(pay, async () => { await api(`/bookings/${b.id}/pay`, { method: 'POST' }); await refreshMe(); toast('Thanh toán thành công'); route(); });
  };
  const c = $('#cancel');
  if (c) c.onclick = async () => { if (await ask('Bạn chắc chắn muốn huỷ đơn? Tiền đã thanh toán sẽ được hoàn vào ví.', { okText: 'Huỷ đơn', danger: true })) act(c, async () => { await api(`/bookings/${b.id}/cancel`, { method: 'POST' }); await refreshMe(); toast('Đã huỷ đơn'); route(); }); };
}

// ================= Tài khoản: đơn & ví =================
async function pageAccount(q) {
  if (needLogin()) return;
  const tab = q.get('tab') || 'bookings';
  view(`<div class="wrap page"><h1>Đơn của tôi</h1>
    <div class="tabs">${[['bookings', '🧾 Đặt chỗ'], ['wallet', '👛 Ví'], ['market', '🔁 Giao dịch sàn vé']].map(([k, t]) =>
      `<a href="${k === 'market' ? '#/market/me' : '#/account?tab=' + k}" class="${tab === k ? 'on' : ''}">${t}</a>`).join('')}</div>
    <div id="pane"><div class="loading">Đang tải…</div></div></div>`);
  if (tab === 'wallet') return walletPane();
  const list = await api('/bookings');
  $('#pane').innerHTML = list.length ? `<div class="card">${list.map((b) => `<a class="list-item" href="#/booking/${b.id}" style="color:inherit">
    <div class="ico t-${b.items[0]?.type}">${TYPE_ICON[b.items[0]?.type] || '🧾'}</div>
    <div class="grow"><strong>${esc(b.items.map((i) => i.title).join(', '))}</strong><div class="small mute">${esc(b.code)} · ${fmtDT(b.created_at)}</div></div>
    <div style="text-align:right">${pill(BSTATUS, b.status)}<div class="price" style="font-size:1rem">${money(b.total)}</div></div></a>`).join('')}</div>`
    : empty('🧾', 'Bạn chưa có đơn đặt chỗ nào', '<a class="btn pri" href="#/search">Đặt dịch vụ ngay</a>');
}

const TXKIND = { topup: 'Nạp tiền', withdraw: 'Rút tiền', booking_payment: 'Thanh toán đặt chỗ', refund: 'Hoàn tiền', market_payment: 'Mua vé (ký quỹ)', sale_income: 'Tiền bán vé', admin_adjust: 'Điều chỉnh' };
async function walletPane() {
  const w = await api('/wallet');
  $('#pane').innerHTML = `<div class="stats">
      <div class="stat"><div class="l">Số dư khả dụng</div><div class="v">${money(w.balance)}</div></div>
      <div class="stat"><div class="l">Tiền bán vé chờ giải ngân</div><div class="v">${money(w.pending_release)}</div></div></div><br>
    <div class="row"><button class="btn pri" id="topup">+ Nạp tiền</button><button class="btn" id="withdraw">Rút tiền</button></div><br>
    <div class="card table-wrap"><table><thead><tr><th>Thời gian</th><th>Loại</th><th>Nội dung</th><th>Số tiền</th><th>Số dư</th></tr></thead><tbody>
      ${w.transactions.map((t) => `<tr><td>${fmtDT(t.created_at)}</td><td>${TXKIND[t.kind] || esc(t.kind)}</td><td class="small">${esc(t.note || '')} <span class="mute">${esc(t.ref || '')}</span></td>
        <td style="color:${t.amount > 0 ? 'var(--ok)' : 'var(--err)'};font-weight:700">${t.amount > 0 ? '+' : ''}${money(t.amount)}</td><td>${money(t.balance_after)}</td></tr>`).join('') || '<tr><td colspan="5" class="mute">Chưa có giao dịch</td></tr>'}
    </tbody></table></div>`;
  $('#topup').onclick = () => modal(`<h2>Nạp tiền vào ví</h2><p class="small mute">Bản demo: tiền được cộng ngay. Bản thật kết nối VNPay/MoMo.</p>
    <form id="f"><div class="field"><input type="number" name="amount" value="2000000" min="10000" step="10000" required></div><button class="btn pri block">Nạp</button></form>`, (m, close) => {
    $('#f', m).onsubmit = (e) => { e.preventDefault(); act(e.submitter, async () => { await api('/wallet/topup', { method: 'POST', body: { amount: Number(formData(e.target).amount) } }); close(); await refreshMe(); toast('Nạp tiền thành công'); walletPane(); }); };
  });
  $('#withdraw').onclick = () => modal(`<h2>Rút tiền về ngân hàng</h2>
    <form id="f"><div class="field"><label>Số tiền</label><input type="number" name="amount" min="50000" step="10000" required></div>
    <div class="field"><label>Tài khoản nhận</label><input name="bank" placeholder="VCB - 0123456789 - NGUYEN VAN A" required></div><button class="btn pri block">Rút tiền</button></form>`, (m, close) => {
    $('#f', m).onsubmit = (e) => { e.preventDefault(); const f = formData(e.target); act(e.submitter, async () => { await api('/wallet/withdraw', { method: 'POST', body: { amount: Number(f.amount), bank: f.bank } }); close(); await refreshMe(); toast('Đã gửi yêu cầu rút tiền'); walletPane(); }); };
  });
}

// ================= Đăng nhập / Tài khoản =================
function pageLogin(mode = 'login') {
  if (state.user) { location.hash = '#/profile'; return; }
  const reg = mode === 'register';
  view(`<div class="wrap page"><form class="card" id="auth" style="max-width:420px;margin:0 auto">
    <img class="auth-logo" src="/brand/logo.webp" alt="Hồng Phúc Booking" width="220" height="185">
    <h1>${reg ? 'Tạo tài khoản' : 'Đăng nhập'}</h1>
    ${reg ? '<div class="field"><label>Họ tên</label><input name="name" required minlength="2"></div><div class="field"><label>Điện thoại</label><input name="phone"></div>' : ''}
    <div class="field"><label>Email</label><input type="email" name="email" required value="${reg ? '' : 'khach@hongphuc.vn'}"></div>
    <div class="field"><label>Mật khẩu</label><input type="password" name="password" required minlength="6" value="${reg ? '' : 'khach123'}"></div>
    <button class="btn pri block">${reg ? 'Đăng ký' : 'Đăng nhập'}</button>
    <p class="small" style="text-align:center">${reg ? 'Đã có tài khoản? <a href="#/login">Đăng nhập</a>' : 'Chưa có tài khoản? <a href="#/register">Đăng ký</a>'}</p>
    ${reg ? '' : `<div class="notice info small"><strong>Tài khoản demo</strong><br>Khách: khach@hongphuc.vn / khach123<br>Người bán: ban@hongphuc.vn / ban123<br>Quản trị: admin@hongphuc.vn / admin123</div>`}
  </form></div>`);
  $('#auth').addEventListener('submit', (e) => {
    e.preventDefault();
    act(e.submitter, async () => {
      const r = await api(reg ? '/auth/register' : '/auth/login', { method: 'POST', body: formData(e.target) });
      setSession(r.token, r.user);
      toast('Xin chào ' + r.user.name);
      const back = sessionStorage.getItem('vt_after_login'); sessionStorage.removeItem('vt_after_login');
      location.hash = back || (r.user.role === 'admin' ? '#/admin' : '#/');
    });
  });
}

function pageProfile() {
  if (needLogin()) return;
  const u = state.user;
  view(`<div class="wrap page"><div class="layout detail">
    <form class="card" id="pf"><h1>👤 Tài khoản</h1>
      <div class="grid2"><div class="field"><label>Họ tên</label><input name="name" value="${esc(u.name)}"></div>
        <div class="field"><label>Điện thoại</label><input name="phone" value="${esc(u.phone || '')}"></div></div>
      <div class="field"><label>Email</label><input value="${esc(u.email)}" disabled></div>
      <h3>Đổi mật khẩu</h3><div class="grid2"><div class="field"><input type="password" name="old_password" placeholder="Mật khẩu cũ"></div>
        <div class="field"><input type="password" name="new_password" placeholder="Mật khẩu mới"></div></div>
      <button class="btn pri">Lưu thay đổi</button></form>
    <aside class="stack">
      <div class="stat"><div class="l">Số dư ví</div><div class="v">${money(u.wallet)}</div></div>
      <a class="btn block" href="#/account">🧾 Đơn đặt chỗ</a><a class="btn block" href="#/account?tab=wallet">👛 Ví Hồng Phúc Booking</a>
      <a class="btn block" href="#/market/me">🔁 Giao dịch sàn vé</a>
      ${u.role === 'admin' ? '<a class="btn block" href="#/admin">⚙️ Trang quản trị</a>' : ''}
      <button class="btn block danger" id="logout">Đăng xuất</button>
      <button class="btn block ghost hide" id="install">📲 Cài ứng dụng</button>
    </aside></div></div>`);
  $('#pf').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = formData(e.target); if (!f.new_password) { delete f.new_password; delete f.old_password; }
    act(e.submitter, async () => { state.user = await api('/me', { method: 'PATCH', body: f }); renderUserBox(); toast('Đã lưu'); });
  });
  $('#logout').onclick = async () => { await api('/auth/logout', { method: 'POST' }).catch(() => {}); setSession(null, null); location.hash = '#/'; };
  if (!isStandalone()) { const b = $('#install'); b.classList.remove('hide'); b.onclick = () => { location.hash = '#/install'; }; }
}

// ================= V2: SÀN GIAO DỊCH VÉ =================
async function pageMarket(q) {
  const cat = q.get('category') || '';
  view(`<div class="wrap page">
    <div class="banner-v2"><div class="grow"><h2>🔁 Sàn giao dịch vé</h2><div>Mua bán, chuyển nhượng vé máy bay, voucher khách sạn, suất tour, vé sự kiện — tiền được giữ ký quỹ an toàn.</div></div>
      <a class="btn" href="#/market/sell">+ Đăng bán vé</a><a class="btn" href="#/market/me">Quản lý giao dịch</a></div><br>
    <div class="layout"><aside><form class="card sticky" id="mf"><h3>Lọc vé</h3>
      <div class="field"><label>Danh mục</label><select name="category"><option value="">Tất cả</option>
        ${Object.keys(CAT).map((k) => `<option value="${k}" ${k === cat ? 'selected' : ''}>${CAT_ICON[k]} ${CAT[k]}</option>`).join('')}</select></div>
      <div class="field"><label>Từ khoá</label><input name="q" value="${esc(q.get('q') || '')}"></div>
      <div class="grid2 field"><div><label>Giá từ</label><input type="number" name="min" value="${esc(q.get('min') || '')}"></div><div><label>Đến</label><input type="number" name="max" value="${esc(q.get('max') || '')}"></div></div>
      <div class="field"><label>Sắp xếp</label><select name="sort">${[['', 'Mới nhất'], ['discount', 'Giảm sâu nhất'], ['price_asc', 'Giá thấp → cao'], ['date', 'Ngày sử dụng gần nhất']].map(([v, t]) =>
        `<option value="${v}" ${q.get('sort') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <button class="btn pri block">Lọc</button>
      <div class="small mute" style="margin-top:12px">🛡️ <strong>Cam kết an toàn:</strong> người bán chỉ nhận tiền sau khi bạn xác nhận đã nhận vé hợp lệ.</div>
    </form></aside>
    <section><div class="cards" id="ml"><div class="loading">Đang tải…</div></div></section></div></div>`);
  $('#mf').addEventListener('submit', (e) => {
    e.preventDefault(); const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(formData(e.target))) if (v) qs.set(k, v);
    location.hash = '#/market?' + qs;
  });
  const params = new URLSearchParams();
  for (const k of ['category', 'q', 'min', 'max', 'sort']) if (q.get(k)) params.set(k, q.get(k));
  const list = await api('/market/listings?' + params);
  $('#ml').innerHTML = list.map(listingCard).join('') || empty('🎫', 'Chưa có vé phù hợp', '<a class="btn acc" href="#/market/sell">Đăng bán vé đầu tiên</a>');
}

async function getMarketCfg() { if (!state.marketCfg) state.marketCfg = await api('/market/config'); return state.marketCfg; }

async function pageListing(id) {
  const [l, cfg] = await Promise.all([api('/market/listings/' + id), getMarketCfg()]);
  const a = l.attrs || {};
  const off = l.original_price > l.price ? Math.round((1 - l.price / l.original_price) * 100) : 0;
  const s = l.seller;
  const t = l.category === 'event' || l.category === 'service' ? 'event' : l.category;
  const attrLabels = { from: 'Điểm đi', to: 'Điểm đến', airline: 'Hãng bay', nights: 'Số đêm', room: 'Loại phòng', people: 'Số người', guests: 'Số khách', zone: 'Khu vực', seat: 'Ghế', kind: 'Loại', round_trip: 'Khứ hồi', can_change_name: 'Đổi tên được', breakfast: 'Gồm bữa sáng' };
  view(`<div class="wrap page"><div class="layout detail">
    <section class="stack">
      <div class="thumb hero-thumb t-${t}">${off ? `<span class="off">-${off}%</span>` : ''}${CAT_ICON[l.category]}</div>
      <div><span class="chip">${CAT[l.category]}</span>${l.location ? `<span class="chip">📍 ${esc(l.location)}</span>` : ''}${l.use_date ? `<span class="chip">📅 ${fmtDate(l.use_date)}</span>` : ''} ${pill(LSTATUS, l.status)}</div>
      <h1>${esc(l.title)}</h1>
      <p style="white-space:pre-wrap">${esc(l.description)}</p>
      ${Object.keys(a).length ? `<div class="card"><dl class="kv">${Object.entries(a).map(([k, v]) => `<dt>${esc(attrLabels[k] || k)}</dt><dd>${esc(v === true ? 'Có' : v === false ? 'Không' : v)}</dd>`).join('')}</dl></div>` : ''}
      <div class="card"><h3>Người bán</h3><div class="row"><div class="ico t-hotel">👤</div><div class="grow"><a href="#/market/seller/${s.id}"><strong>${esc(s.name)}</strong></a>
        <div class="small mute">${s.rating ? `<span class="stars">${stars(s.rating)}</span> ${s.rating}/5 (${s.reviews} đánh giá)` : 'Chưa có đánh giá'} · ${s.completed_sales} giao dịch thành công · Tham gia ${fmtDate(s.created_at)}</div></div></div>
        ${l.seller_reviews.map((r) => `<div class="list-item small"><div class="grow"><strong>${esc(r.name)}</strong> <span class="stars">${stars(r.rating)}</span><div>${esc(r.comment)}</div></div></div>`).join('')}</div>
      <div class="card"><h3>🛡️ Quy trình giao dịch an toàn</h3><ol class="small" style="padding-left:18px;margin:0">
        <li>Bạn thanh toán – tiền được <strong>sàn giữ ký quỹ</strong>, người bán chưa nhận được.</li>
        <li>Người bán gửi thông tin vé (mã đặt chỗ, e-ticket, hướng dẫn đổi tên…).</li>
        <li>Bạn kiểm tra & bấm <strong>“Đã nhận vé”</strong> → sàn giải ngân cho người bán.</li>
        <li>Có vấn đề? Bấm <strong>“Khiếu nại”</strong>, sàn sẽ xử lý và hoàn tiền nếu vé không hợp lệ.</li></ol>
        <div class="small mute" style="margin-top:8px">Nếu không phản hồi trong ${cfg.auto_release_days} ngày sau khi nhận vé, hệ thống tự động giải ngân.</div></div>
    </section>
    <aside><div class="card sticky stack">
      ${l.original_price > l.price ? `<div class="strike">Giá gốc ${money(l.original_price)}</div>` : ''}
      <div class="price" style="font-size:1.6rem">${money(l.price)} <small>/ vé</small></div>
      <div class="small mute">Còn ${l.quantity} · ${l.views} lượt xem</div>
      ${l.is_owner ? `<div class="notice info small">Đây là tin đăng của bạn.</div><a class="btn block" href="#/market/me?tab=listings">Quản lý tin đăng</a>`
      : l.status === 'active' ? `<form id="buy" class="stack"><div><label>Số lượng</label><input type="number" name="qty" value="1" min="1" max="${l.quantity}"></div>
        <button class="btn acc block">Mua ngay (ký quỹ)</button></form>
        ${l.allow_offers ? '<button class="btn block" id="offer">💬 Trả giá</button>' : ''}` : '<div class="notice">Tin đăng không còn mở bán.</div>'}
    </div></aside></div></div>`);
  const buy = $('#buy');
  if (buy) buy.addEventListener('submit', (e) => {
    e.preventDefault(); if (needLogin()) return;
    const qty = Number(formData(buy).qty) || 1;
    modal(`<h2>Xác nhận mua vé</h2><p>${esc(l.title)}</p><div class="row between"><span>${qty} × ${money(l.price)}</span><strong class="price">${money(qty * l.price)}</strong></div>
      <p class="small mute">Thanh toán từ ví (số dư ${money(state.user.wallet)}). Tiền được giữ ký quỹ cho tới khi bạn xác nhận đã nhận vé.</p>
      <div class="row"><button class="btn acc grow" id="ok">Thanh toán</button><button class="btn" data-close>Huỷ</button></div>`, (m, close) => {
      $('#ok', m).onclick = (ev) => act(ev.target, async () => {
        const o = await api(`/market/listings/${l.id}/buy`, { method: 'POST', body: { qty } });
        close(); await refreshMe(); toast('Đặt mua thành công! Chờ người bán giao vé.'); location.hash = '#/market/order/' + o.id;
      });
    });
  });
  const ob = $('#offer');
  if (ob) ob.onclick = () => {
    if (needLogin()) return;
    modal(`<h2>💬 Trả giá</h2><form id="of"><div class="field"><label>Giá đề nghị / vé (giá niêm yết ${money(l.price)})</label><input type="number" name="price" required min="1000" max="${l.price - 1}" value="${Math.round(l.price * 0.9 / 1000) * 1000}"></div>
      <div class="field"><label>Số lượng</label><input type="number" name="qty" value="1" min="1" max="${l.quantity}"></div>
      <div class="field"><label>Lời nhắn</label><textarea name="message" placeholder="Chào bạn, mình muốn mua với giá…"></textarea></div>
      <button class="btn pri block">Gửi đề nghị</button></form>`, (m, close) => {
      $('#of', m).onsubmit = (e) => { e.preventDefault(); const f = formData(e.target); act(e.submitter, async () => {
        await api(`/market/listings/${l.id}/offers`, { method: 'POST', body: { price: Number(f.price), qty: Number(f.qty), message: f.message } });
        close(); toast('Đã gửi đề nghị. Bạn sẽ thanh toán khi người bán đồng ý.');
      }); };
    });
  };
}

async function pageSell() {
  if (needLogin()) return;
  const cfg = await getMarketCfg();
  view(`<div class="wrap page"><form class="card" id="sell" style="max-width:760px;margin:0 auto">
    <h1>+ Đăng bán / chuyển nhượng vé</h1>
    <div class="notice info small">Phí sàn <strong>${cfg.fee_percent}%</strong> trên giá trị giao dịch, chỉ thu khi bán thành công. Tin có giá bán <strong>cao hơn giá gốc</strong> cần được kiểm duyệt (chống đầu cơ).</div><br>
    <div class="grid2"><div class="field"><label>Danh mục</label><select name="category" id="cat">${Object.keys(CAT).map((k) => `<option value="${k}">${CAT_ICON[k]} ${CAT[k]}</option>`).join('')}</select></div>
      <div class="field"><label>Ngày sử dụng</label><input type="date" name="use_date" min="${isoDay(0)}"></div></div>
    <div class="field"><label>Tiêu đề</label><input name="title" required minlength="8" maxlength="150" placeholder="VD: Pass vé HAN → SGN ngày 20/12, đổi tên được"></div>
    <div class="field"><label>Địa điểm / hành trình</label><input name="location" placeholder="VD: Hà Nội → TP.HCM"></div>
    <div id="extra" class="grid2"></div>
    <div class="grid3"><div class="field"><label>Giá gốc (đ)</label><input type="number" name="original_price" min="0" placeholder="0"></div>
      <div class="field"><label>Giá bán / vé (đ)</label><input type="number" name="price" required min="1000"></div>
      <div class="field"><label>Số lượng</label><input type="number" name="quantity" value="1" min="1" max="100" required></div></div>
    <div class="field"><label>Mô tả chi tiết</label><textarea name="description" placeholder="Điều kiện vé, đổi tên, hạn dùng, lý do pass…"></textarea></div>
    <label class="row" style="color:var(--ink)"><input type="checkbox" name="allow_offers" checked style="width:auto"> Cho phép người mua trả giá</label><br>
    <div class="row between"><span class="mute small" id="net"></span><button class="btn acc">Đăng tin</button></div>
  </form></div>`);
  const EXTRA = {
    flight: [['airline', 'Hãng bay'], ['from', 'Mã sân bay đi (HAN)'], ['to', 'Mã sân bay đến (SGN)'], ['can_change_name', 'Đổi tên được? (có/không)']],
    hotel: [['room', 'Loại phòng'], ['nights', 'Số đêm']], homestay: [['nights', 'Số đêm'], ['guests', 'Số khách']],
    tour: [['people', 'Số người']], event: [['zone', 'Khu vực / hạng vé'], ['seat', 'Ghế']], service: [['kind', 'Loại dịch vụ']],
  };
  const renderExtra = () => { $('#extra').innerHTML = EXTRA[$('#cat').value].map(([k, t]) => `<div class="field"><label>${t}</label><input data-attr="${k}"></div>`).join(''); };
  $('#cat').onchange = renderExtra; renderExtra();
  const f = $('#sell');
  f.addEventListener('input', () => {
    const p = Number(f.price.value) || 0; const qn = Number(f.quantity.value) || 1;
    $('#net').textContent = p ? `Bạn nhận về: ${money(Math.round(p * qn * (1 - cfg.fee_percent / 100)))} (sau phí sàn)` : '';
  });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = formData(f);
    const attrs = {};
    $$('[data-attr]', f).forEach((i) => { if (i.value.trim()) attrs[i.dataset.attr] = /^(có|co|yes)$/i.test(i.value) ? true : /^(không|khong|no)$/i.test(i.value) ? false : i.value.trim(); });
    act(e.submitter, async () => {
      const l = await api('/market/listings', { method: 'POST', body: {
        ...d, original_price: Number(d.original_price) || 0, price: Number(d.price), quantity: Number(d.quantity), allow_offers: !!d.allow_offers, attrs, use_date: d.use_date || undefined,
      } });
      toast(l.status === 'pending_review' ? 'Tin đã gửi, đang chờ kiểm duyệt' : 'Đăng tin thành công');
      location.hash = '#/market/l/' + l.id;
    });
  });
}

async function pageMarketMe(q) {
  if (needLogin()) return;
  const tab = q.get('tab') || 'purchases';
  view(`<div class="wrap page"><div class="row between"><h1>🔁 Giao dịch sàn vé</h1><a class="btn acc" href="#/market/sell">+ Đăng bán</a></div>
    <div class="tabs">${[['purchases', '🛍️ Vé đã mua'], ['sales', '💰 Đơn bán'], ['listings', '📋 Tin đăng'], ['offers', '💬 Trả giá']].map(([k, t]) =>
      `<a href="#/market/me?tab=${k}" class="${tab === k ? 'on' : ''}">${t}</a>`).join('')}</div><div id="pane"><div class="loading">Đang tải…</div></div></div>`);
  const pane = $('#pane');
  const orderRow = (o, role) => `<a class="list-item" href="#/market/order/${o.id}" style="color:inherit">
    <div class="ico t-${o.category === 'event' || o.category === 'service' ? 'event' : o.category}">${CAT_ICON[o.category]}</div>
    <div class="grow"><strong>${esc(o.title)}</strong><div class="small mute">${esc(o.code)} · ${role === 'buyer' ? 'Người bán: ' + esc(o.seller_name) : 'Người mua: ' + esc(o.buyer_name)} · ${fmtDT(o.created_at)}</div></div>
    <div style="text-align:right">${pill(OSTATUS, o.status)}<div class="price" style="font-size:1rem">${money(role === 'seller' ? o.amount - o.fee : o.amount)}</div></div></a>`;
  if (tab === 'purchases' || tab === 'sales') {
    const role = tab === 'purchases' ? 'buyer' : 'seller';
    const list = await api('/market/orders?role=' + role);
    pane.innerHTML = list.length ? `<div class="card">${list.map((o) => orderRow(o, role)).join('')}</div>` : empty(role === 'buyer' ? '🛍️' : '💰', role === 'buyer' ? 'Bạn chưa mua vé nào' : 'Chưa có đơn bán');
  } else if (tab === 'listings') {
    const list = await api('/market/my/listings');
    pane.innerHTML = list.length ? `<div class="card table-wrap"><table><thead><tr><th>Tin đăng</th><th>Giá</th><th>Còn</th><th>Trạng thái</th><th></th></tr></thead><tbody>
      ${list.map((l) => `<tr><td><a href="#/market/l/${l.id}">${esc(l.title)}</a><div class="small mute">${l.views} lượt xem${l.pending_offers ? ` · <strong style="color:var(--pri-d)">${l.pending_offers} trả giá mới</strong>` : ''}</div></td>
        <td>${money(l.price)}</td><td>${l.quantity}</td><td>${pill(LSTATUS, l.status)}</td>
        <td class="row">${['active', 'closed', 'sold_out', 'pending_review'].includes(l.status) ? `<button class="btn sm" data-edit="${l.id}">Sửa</button>` : ''}
          ${l.status === 'active' ? `<button class="btn sm danger" data-close="${l.id}">Đóng</button>` : ''}${l.status === 'closed' ? `<button class="btn sm" data-open="${l.id}">Mở lại</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div>` : empty('📋', 'Bạn chưa có tin đăng', '<a class="btn acc" href="#/market/sell">Đăng bán vé</a>');
    pane.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const id = b.dataset.edit || b.dataset.close || b.dataset.open;
      if (b.dataset.close || b.dataset.open) return act(b, async () => { await api('/market/listings/' + id, { method: 'PATCH', body: { status: b.dataset.close ? 'closed' : 'active' } }); route(); });
      const l = list.find((x) => String(x.id) === id);
      modal(`<h2>Sửa tin đăng</h2><form id="ef"><div class="grid2"><div class="field"><label>Giá bán</label><input type="number" name="price" value="${l.price}" min="1000"></div>
        <div class="field"><label>Số lượng</label><input type="number" name="quantity" value="${l.quantity}" min="0"></div></div>
        <div class="field"><label>Mô tả</label><textarea name="description">${esc(l.description)}</textarea></div><button class="btn pri block">Lưu</button></form>`, (m, close) => {
        $('#ef', m).onsubmit = (ev) => { ev.preventDefault(); const f = formData(ev.target); act(ev.submitter, async () => {
          await api('/market/listings/' + id, { method: 'PATCH', body: { price: Number(f.price), quantity: Number(f.quantity), description: f.description } }); close(); toast('Đã cập nhật'); route();
        }); };
      });
    };
  } else {
    const { sent, received } = await api('/market/offers');
    const row = (o, mine) => `<div class="list-item"><div class="grow"><a href="#/market/l/${o.listing_id}"><strong>${esc(o.title)}</strong></a>
      <div class="small mute">${mine ? 'Gửi tới ' + esc(o.seller_name) : 'Từ ' + esc(o.buyer_name)} · ${o.qty} vé × <strong>${money(o.price)}</strong> (niêm yết ${money(o.list_price)}) · ${fmtDT(o.created_at)}</div>
      ${o.message ? `<div class="small">“${esc(o.message)}”</div>` : ''}</div>${pill(OFSTATUS, o.status)}
      ${!mine && o.status === 'pending' ? `<button class="btn sm pri" data-a="accept" data-id="${o.id}">Đồng ý</button><button class="btn sm danger" data-a="reject" data-id="${o.id}">Từ chối</button>` : ''}
      ${mine && o.status === 'pending' ? `<button class="btn sm" data-a="withdraw" data-id="${o.id}">Rút</button>` : ''}
      ${mine && o.status === 'accepted' ? `<button class="btn sm acc" data-a="checkout" data-id="${o.id}">Thanh toán ${money(o.price * o.qty)}</button>` : ''}</div>`;
    pane.innerHTML = `<div class="card"><h3>Đề nghị nhận được</h3>${received.map((o) => row(o, false)).join('') || '<div class="mute small">Chưa có.</div>'}</div><br>
      <div class="card"><h3>Đề nghị đã gửi</h3>${sent.map((o) => row(o, true)).join('') || '<div class="mute small">Chưa có.</div>'}</div>`;
    pane.onclick = (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      act(b, async () => {
        const r = await api(`/market/offers/${b.dataset.id}/${b.dataset.a}`, { method: 'POST' });
        if (b.dataset.a === 'checkout') { await refreshMe(); toast('Thanh toán thành công'); location.hash = '#/market/order/' + r.id; } else { toast('Đã cập nhật'); route(); }
      });
    };
  }
}

async function pageOrder(id) {
  if (needLogin()) return;
  const [o, cfg] = await Promise.all([api('/market/orders/' + id), getMarketCfg()]);
  const me = state.user;
  const isBuyer = o.buyer_id === me.id;
  const isSeller = o.seller_id === me.id;
  const flow = ['paid_escrow', 'delivered', 'completed'];
  const idx = flow.indexOf(o.status);
  view(`<div class="wrap page"><div class="layout detail">
    <section class="card stack">
      <div class="row between"><h1 style="margin:0">Đơn ${esc(o.code)}</h1>${pill(OSTATUS, o.status)}</div>
      <a href="#/market/l/${o.listing_id}"><strong>${esc(o.title)}</strong></a>
      <div class="steps">${['Thanh toán ký quỹ', 'Người bán giao vé', 'Hoàn tất'].map((t, i) => `<div class="${idx >= i || (idx === -1 && i === 0) ? 'done' : ''}">${t}</div>`).join('')}</div>
      <dl class="kv"><dt>Người mua</dt><dd>${esc(o.buyer_name)}</dd><dt>Người bán</dt><dd>${esc(o.seller_name)}</dd>
        <dt>Số lượng</dt><dd>${o.qty} × ${money(o.unit_price)}${o.offer_id ? ' <span class="chip">giá thương lượng</span>' : ''}</dd>
        <dt>Tổng tiền</dt><dd><strong>${money(o.amount)}</strong></dd>
        ${isSeller ? `<dt>Phí sàn</dt><dd>-${money(o.fee)}</dd><dt>Bạn nhận</dt><dd><strong>${money(o.amount - o.fee)}</strong></dd>` : ''}
        ${o.use_date ? `<dt>Ngày sử dụng</dt><dd>${fmtDate(o.use_date)}</dd>` : ''}</dl>
      ${o.delivery_info ? `<div><label>🎫 Thông tin vé</label><div class="ticket">${esc(o.delivery_info)}</div></div>` : ''}
      ${o.dispute_reason ? `<div class="notice">⚠️ <strong>Khiếu nại:</strong> ${esc(o.dispute_reason)}</div>` : ''}
      ${o.resolution ? `<div class="notice info">📝 ${esc(o.resolution)}</div>` : ''}
      ${isBuyer && o.status === 'paid_escrow' ? '<div class="notice info small">Tiền của bạn đang được sàn giữ an toàn. Người bán sẽ gửi thông tin vé sớm.</div>' : ''}
      ${isBuyer && o.status === 'delivered' ? `<div class="notice small">Vui lòng kiểm tra vé. Hệ thống tự động giải ngân cho người bán sau ${cfg.auto_release_days} ngày nếu bạn không khiếu nại.</div>` : ''}
      <div class="row">
        ${isSeller && o.status === 'paid_escrow' ? '<button class="btn acc" id="deliver">📤 Giao vé</button><button class="btn danger" id="cancel">Huỷ đơn & hoàn tiền</button>' : ''}
        ${isBuyer && o.status === 'delivered' ? '<button class="btn acc" id="confirm">✅ Đã nhận vé hợp lệ</button>' : ''}
        ${isBuyer && ['paid_escrow', 'delivered'].includes(o.status) ? '<button class="btn danger" id="dispute">⚠️ Khiếu nại</button>' : ''}
        ${isBuyer && o.status === 'completed' && !o.review ? '<button class="btn" id="review">⭐ Đánh giá người bán</button>' : ''}
      </div>
      ${o.review ? `<div class="small">Đánh giá của người mua: <span class="stars">${stars(o.review.rating)}</span> ${esc(o.review.comment)}</div>` : ''}
    </section>
    <aside class="card"><h3>💬 Trao đổi</h3><div class="chat" id="chat">
      ${o.messages.map((m) => `<div class="msg ${m.sender_id === me.id ? 'me' : ''}"><small>${esc(m.sender_name)} · ${fmtDT(m.created_at)}</small>${esc(m.body)}</div>`).join('') || '<div class="mute small">Chưa có tin nhắn.</div>'}</div>
      <form id="msg" class="row"><input name="body" placeholder="Nhập tin nhắn…" class="grow" style="width:auto" required><button class="btn pri">Gửi</button></form>
      <div class="small mute" style="margin-top:8px">Không giao dịch ngoài sàn để được bảo vệ.</div></aside>
  </div></div>`);
  const chat = $('#chat'); chat.scrollTop = chat.scrollHeight;
  $('#msg').addEventListener('submit', (e) => { e.preventDefault(); act(e.submitter, async () => { await api(`/market/orders/${o.id}/messages`, { method: 'POST', body: formData(e.target) }); route(); }); });
  const on = (sel, fn) => { const el = $(sel); if (el) el.onclick = () => fn(el); };
  on('#deliver', () => modal(`<h2>📤 Giao vé cho người mua</h2><form id="f"><div class="field"><label>Mã vé / mã đặt chỗ / link e-ticket / hướng dẫn đổi tên</label>
    <textarea name="delivery_info" required minlength="5" placeholder="VD: PNR: ABC123 – Vietnam Airlines. Đã đổi tên sang Nguyễn Văn Khách."></textarea></div><button class="btn acc block">Xác nhận giao vé</button></form>`, (m, close) => {
    $('#f', m).onsubmit = (e) => { e.preventDefault(); act(e.submitter, async () => { await api(`/market/orders/${o.id}/deliver`, { method: 'POST', body: formData(e.target) }); close(); toast('Đã giao vé'); route(); }); };
  }));
  on('#cancel', async (b) => { if (await ask('Huỷ đơn và hoàn tiền cho người mua?', { okText: 'Huỷ đơn', danger: true })) act(b, async () => { await api(`/market/orders/${o.id}/cancel`, { method: 'POST' }); toast('Đã huỷ đơn'); route(); }); });
  on('#confirm', async (b) => { if (await ask('Xác nhận bạn đã nhận vé hợp lệ? Tiền sẽ được chuyển cho người bán.', { okText: 'Đã nhận vé' })) act(b, async () => { await api(`/market/orders/${o.id}/confirm`, { method: 'POST' }); toast('Giao dịch hoàn tất'); route(); }); });
  on('#dispute', () => modal(`<h2>⚠️ Khiếu nại đơn hàng</h2><form id="f"><div class="field"><label>Mô tả vấn đề</label><textarea name="reason" required minlength="10" placeholder="VD: Mã đặt chỗ không tồn tại / người bán không giao vé…"></textarea></div>
    <button class="btn danger block">Gửi khiếu nại</button></form>`, (m, close) => {
    $('#f', m).onsubmit = (e) => { e.preventDefault(); act(e.submitter, async () => { await api(`/market/orders/${o.id}/dispute`, { method: 'POST', body: formData(e.target) }); close(); toast('Đã gửi khiếu nại, sàn sẽ xử lý trong 24h'); route(); }); };
  }));
  on('#review', () => modal(`<h2>⭐ Đánh giá người bán</h2><form id="f"><div class="field"><select name="rating">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${'★'.repeat(n)}</option>`).join('')}</select></div>
    <div class="field"><textarea name="comment" placeholder="Nhận xét"></textarea></div><button class="btn pri block">Gửi</button></form>`, (m, close) => {
    $('#f', m).onsubmit = (e) => { e.preventDefault(); const f = formData(e.target); act(e.submitter, async () => { await api(`/market/orders/${o.id}/review`, { method: 'POST', body: { rating: Number(f.rating), comment: f.comment } }); close(); toast('Cảm ơn bạn!'); route(); }); };
  }));
}

async function pageSeller(id) {
  const s = await api('/market/sellers/' + id);
  view(`<div class="wrap page"><div class="card row"><div class="ico t-hotel" style="width:72px;height:72px;font-size:2.2rem">👤</div>
    <div class="grow"><h1 style="margin:0">${esc(s.name)}</h1><div class="mute">${s.rating ? `<span class="stars">${stars(s.rating)}</span> ${s.rating}/5 · ${s.reviews} đánh giá · ` : ''}${s.completed_sales} giao dịch thành công · Tham gia ${fmtDate(s.created_at)}</div></div></div>
    <div class="section"><h2>Vé đang bán</h2><div class="cards">${s.listings.map((l) => listingCard({ ...l, seller_name: s.name })).join('') || empty('🎫', 'Chưa có tin đăng')}</div></div></div>`);
}

// ================= QUẢN TRỊ =================
async function pageAdmin(q) {
  if (needLogin()) return;
  if (state.user.role !== 'admin') return view(`<div class="wrap page">${empty('⛔', 'Bạn không có quyền truy cập trang này')}</div>`);
  const tab = q.get('tab') || 'stats';
  const tabs = [['stats', '📊 Tổng quan'], ['bookings', '🧾 Đặt chỗ'], ['products', '🏨 Sản phẩm'], ['listings', '📋 Duyệt tin sàn'], ['orders', '⚖️ Đơn sàn & khiếu nại'], ['users', '👥 Người dùng']];
  view(`<div class="wrap page"><h1>⚙️ Quản trị Hồng Phúc Booking</h1><div class="tabs">${tabs.map(([k, t]) => `<a href="#/admin?tab=${k}" class="${tab === k ? 'on' : ''}">${t}</a>`).join('')}</div>
    <div id="pane"><div class="loading">Đang tải…</div></div></div>`);
  const pane = $('#pane');
  const reload = () => route();

  if (tab === 'stats') {
    const s = await api('/admin/stats');
    const maxD = Math.max(1, ...s.revenue_daily.map((d) => d.revenue));
    const maxT = Math.max(1, ...s.revenue_by_type.map((d) => d.revenue));
    pane.innerHTML = `<h3>V1 – Kinh doanh dịch vụ</h3><div class="stats">
      <div class="stat"><div class="l">Doanh thu đặt chỗ</div><div class="v">${money(s.revenue)}</div></div>
      <div class="stat"><div class="l">Đơn đã thanh toán / tổng</div><div class="v">${s.paid_bookings} / ${s.bookings}</div></div>
      <div class="stat"><div class="l">Đơn chờ xử lý</div><div class="v" style="color:var(--warn)">${s.pending_bookings}</div></div>
      <div class="stat"><div class="l">Sản phẩm / Người dùng</div><div class="v">${s.products} / ${s.users}</div></div></div><br>
      <h3>V2 – Sàn giao dịch vé</h3><div class="stats">
      <div class="stat"><div class="l">GMV hoàn tất</div><div class="v">${money(s.market.gmv)}</div></div>
      <div class="stat"><div class="l">Doanh thu phí sàn</div><div class="v" style="color:var(--ok)">${money(s.market.fees)}</div></div>
      <div class="stat"><div class="l">Tiền đang ký quỹ</div><div class="v">${money(s.market.escrow_balance)}</div></div>
      <div class="stat"><div class="l">Tin đang bán / chờ duyệt</div><div class="v">${s.market.active_listings} / <span style="color:var(--warn)">${s.market.pending_review}</span></div></div>
      <div class="stat"><div class="l">Khiếu nại cần xử lý</div><div class="v" style="color:var(--err)">${s.market.disputes}</div></div></div><br>
      <div class="grid2"><div class="card"><h3>Doanh thu 30 ngày</h3>${s.revenue_daily.length ? `<div class="bars">${s.revenue_daily.map((d) => `<div style="height:${(d.revenue / maxD) * 100}%" data-t="${fmtDate(d.d)}: ${money(d.revenue)}"></div>`).join('')}</div>` : '<div class="mute small">Chưa có dữ liệu</div>'}</div>
      <div class="card"><h3>Doanh thu theo loại dịch vụ</h3>${s.revenue_by_type.map((t) => `<div style="margin:10px 0"><div class="row between small"><span>${TYPE[t.type]}</span><strong>${money(t.revenue)}</strong></div>
        <div class="hbar"><i style="width:${(t.revenue / maxT) * 100}%"></i></div></div>`).join('') || '<div class="mute small">Chưa có dữ liệu</div>'}</div></div>`;
  }

  if (tab === 'bookings') {
    const list = await api('/admin/bookings');
    pane.innerHTML = `<div class="card table-wrap"><table><thead><tr><th>Mã</th><th>Khách</th><th>Dịch vụ</th><th>Tổng</th><th>Thanh toán</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>
      ${list.map((b) => `<tr><td><strong>${esc(b.code)}</strong><div class="small mute">${fmtDT(b.created_at)}</div></td>
        <td>${esc(b.contact.name)}<div class="small mute">${esc(b.contact.phone)}</div></td>
        <td class="small">${b.items.map((i) => `${esc(i.title)} ×${i.qty}${i.start_date ? ' (' + fmtDate(i.start_date) + ')' : ''}`).join('<br>')}</td>
        <td>${money(b.total)}</td><td class="small">${PAY[b.payment_method]}</td><td>${pill(BSTATUS, b.status)}</td>
        <td><select data-b="${b.id}" style="width:auto;padding:5px"><option value="">Chuyển…</option>
          ${({ pending: ['paid', 'confirmed', 'cancelled'], paid: ['confirmed', 'completed', 'cancelled'], confirmed: ['paid', 'completed', 'cancelled'] }[b.status] || [])
            .map((s) => `<option value="${s}">${BSTATUS[s][0]}</option>`).join('')}</select></td></tr>`).join('') || '<tr><td colspan="7" class="mute">Chưa có đơn</td></tr>'}
      </tbody></table></div>`;
    pane.onchange = (e) => { const s = e.target.closest('[data-b]'); if (!s || !s.value) return;
      act(s, async () => { await api('/admin/bookings/' + s.dataset.b, { method: 'PATCH', body: { status: s.value } }); toast('Đã cập nhật'); reload(); }); };
  }

  if (tab === 'products') {
    const list = await api('/admin/products');
    pane.innerHTML = `<button class="btn pri" id="newP">+ Thêm sản phẩm</button><br><br><div class="card table-wrap"><table><thead><tr><th></th><th>Tên</th><th>Loại</th><th>Giá</th><th>Tồn</th><th>Trạng thái</th><th></th></tr></thead><tbody>
      ${list.map((p) => `<tr><td style="font-size:1.4rem">${esc(p.icon)}</td><td><strong>${esc(p.title)}</strong><div class="small mute">${esc(p.location)}${p.featured ? ' · ⭐ Nổi bật' : ''}</div></td>
        <td>${TYPE[p.type]}</td><td>${money(p.price)}/${esc(p.unit)}</td><td>${p.stock}</td><td>${p.active ? '<span class="pill s-ok">Đang bán</span>' : '<span class="pill s-mute">Ẩn</span>'}</td>
        <td><button class="btn sm" data-p="${p.id}">Sửa</button></td></tr>`).join('')}</tbody></table></div>`;
    const edit = (p = { type: 'hotel', unit: 'đêm', icon: '🏨', stock: 10, active: true, attrs: {} }) => modal(`<h2>${p.id ? 'Sửa' : 'Thêm'} sản phẩm</h2><form id="pf">
      <div class="grid2"><div class="field"><label>Loại</label><select name="type">${Object.keys(TYPE).map((k) => `<option value="${k}" ${k === p.type ? 'selected' : ''}>${TYPE[k]}</option>`).join('')}</select></div>
        <div class="field"><label>Biểu tượng</label><input name="icon" value="${esc(p.icon)}"></div></div>
      <div class="field"><label>Tên</label><input name="title" value="${esc(p.title || '')}" required></div>
      <div class="field"><label>Địa điểm</label><input name="location" value="${esc(p.location || '')}" required></div>
      <div class="grid3"><div class="field"><label>Giá</label><input type="number" name="price" value="${p.price ?? ''}" required></div>
        <div class="field"><label>Đơn vị</label><input name="unit" value="${esc(p.unit)}"></div><div class="field"><label>Tồn kho</label><input type="number" name="stock" value="${p.stock}"></div></div>
      <div class="field"><label>Mô tả</label><textarea name="description">${esc(p.description || '')}</textarea></div>
      <div class="field"><label>Thuộc tính (JSON)</label><textarea name="attrs" style="font-family:monospace;font-size:.8rem">${esc(JSON.stringify(p.attrs, null, 1))}</textarea></div>
      <div class="row"><label class="row" style="color:var(--ink)"><input type="checkbox" name="active" ${p.active ? 'checked' : ''} style="width:auto"> Đang bán</label>
        <label class="row" style="color:var(--ink)"><input type="checkbox" name="featured" ${p.featured ? 'checked' : ''} style="width:auto"> Nổi bật</label></div><br>
      <button class="btn pri block">Lưu</button></form>`, (m, close) => {
      $('#pf', m).onsubmit = (e) => { e.preventDefault(); const f = formData(e.target);
        act(e.submitter, async () => {
          let attrs; try { attrs = JSON.parse(f.attrs || '{}'); } catch { throw new Error('JSON thuộc tính không hợp lệ'); }
          const body = { ...f, attrs, price: Number(f.price), stock: Number(f.stock), active: !!f.active, featured: !!f.featured };
          await api('/admin/products' + (p.id ? '/' + p.id : ''), { method: p.id ? 'PATCH' : 'POST', body }); close(); toast('Đã lưu'); reload();
        }); };
    });
    $('#newP').onclick = () => edit();
    pane.onclick = (e) => { const b = e.target.closest('[data-p]'); if (b) edit(list.find((x) => String(x.id) === b.dataset.p)); };
  }

  if (tab === 'listings') {
    const list = await api('/admin/listings');
    list.sort((a, b) => (b.status === 'pending_review') - (a.status === 'pending_review'));
    pane.innerHTML = `<div class="card table-wrap"><table><thead><tr><th>Tin đăng</th><th>Người bán</th><th>Giá gốc → bán</th><th>Trạng thái</th><th></th></tr></thead><tbody>
      ${list.map((l) => `<tr><td><a href="#/market/l/${l.id}">${esc(l.title)}</a><div class="small mute">${CAT[l.category]} · ${fmtDT(l.created_at)}</div></td><td>${esc(l.seller_name)}</td>
        <td>${money(l.original_price)} → <strong style="color:${l.original_price && l.price > l.original_price ? 'var(--err)' : 'inherit'}">${money(l.price)}</strong></td><td>${pill(LSTATUS, l.status)}</td>
        <td class="row">${l.status !== 'active' && l.status !== 'sold_out' ? `<button class="btn sm pri" data-l="${l.id}" data-s="active">Duyệt</button>` : ''}
          ${l.status !== 'rejected' ? `<button class="btn sm danger" data-l="${l.id}" data-s="rejected">Từ chối</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
    pane.onclick = (e) => { const b = e.target.closest('[data-l]'); if (b) act(b, async () => { await api('/admin/listings/' + b.dataset.l, { method: 'PATCH', body: { status: b.dataset.s } }); toast('Đã cập nhật'); reload(); }); };
  }

  if (tab === 'orders') {
    const list = await api('/admin/orders');
    list.sort((a, b) => (b.status === 'disputed') - (a.status === 'disputed'));
    pane.innerHTML = `<div class="card table-wrap"><table><thead><tr><th>Đơn</th><th>Mua / Bán</th><th>Giá trị</th><th>Phí</th><th>Trạng thái</th><th></th></tr></thead><tbody>
      ${list.map((o) => `<tr><td><a href="#/market/order/${o.id}"><strong>${esc(o.code)}</strong></a><div class="small mute">${esc(o.title)}</div>
          ${o.dispute_reason ? `<div class="small" style="color:var(--err)">⚠️ ${esc(o.dispute_reason)}</div>` : ''}</td>
        <td class="small">${esc(o.buyer_name)}<br>${esc(o.seller_name)}</td><td>${money(o.amount)}</td><td>${money(o.fee)}</td><td>${pill(OSTATUS, o.status)}</td>
        <td>${o.status === 'disputed' ? `<div class="row"><button class="btn sm" data-o="${o.id}" data-d="refund">Hoàn tiền người mua</button><button class="btn sm pri" data-o="${o.id}" data-d="release">Giải ngân người bán</button></div>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="mute">Chưa có đơn</td></tr>'}
      </tbody></table></div>`;
    pane.onclick = async (e) => { const b = e.target.closest('[data-o]'); if (!b) return;
      const note = await ask(b.dataset.d === 'refund' ? 'Hoàn tiền cho người mua?' : 'Giải ngân cho người bán?', { input: true, okText: 'Xác nhận xử lý' }); if (note === null) return;
      act(b, async () => { await api(`/admin/orders/${b.dataset.o}/resolve`, { method: 'POST', body: { decision: b.dataset.d, note } }); toast('Đã xử lý khiếu nại'); reload(); }); };
  }

  if (tab === 'users') {
    const list = await api('/admin/users');
    pane.innerHTML = `<div class="card table-wrap"><table><thead><tr><th>#</th><th>Tên</th><th>Email</th><th>Điện thoại</th><th>Vai trò</th><th>Ví</th><th>Ngày tạo</th></tr></thead><tbody>
      ${list.map((u) => `<tr><td>${u.id}</td><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${esc(u.phone || '')}</td><td>${u.role === 'admin' ? '<span class="pill s-info">Admin</span>' : 'Khách'}</td>
        <td>${money(u.wallet)}</td><td>${fmtDate(u.created_at)}</td></tr>`).join('')}</tbody></table></div>`;
  }
}

// ================= Router =================
const ROUTES = [
  [/^\/$/, pageHome],
  [/^\/search$/, pageSearch],
  [/^\/p\/(\d+)$/, pageProduct],
  [/^\/cart$/, pageCart],
  [/^\/checkout$/, pageCheckout],
  [/^\/booking\/(\d+)$/, pageBooking],
  [/^\/account$/, pageAccount],
  [/^\/login$/, () => pageLogin('login')],
  [/^\/register$/, () => pageLogin('register')],
  [/^\/profile$/, pageProfile],
  [/^\/market$/, pageMarket],
  [/^\/market\/l\/(\d+)$/, pageListing],
  [/^\/market\/sell$/, pageSell],
  [/^\/market\/me$/, pageMarketMe],
  [/^\/market\/order\/(\d+)$/, pageOrder],
  [/^\/market\/seller\/(\d+)$/, pageSeller],
  [/^\/admin$/, pageAdmin],
  [/^\/install$/, pageInstall],
];

async function route() {
  const raw = location.hash.slice(1) || '/';
  const [path, qs] = raw.split('?');
  const q = new URLSearchParams(qs || '');
  // Đánh dấu menu
  const key = path.startsWith('/market') ? 'market' : path === '/search' ? (q.get('type') || 'search') : path === '/' ? 'home'
    : path === '/account' || path.startsWith('/booking') ? 'account' : path === '/profile' || path === '/login' ? 'profile' : '';
  $$('#nav a, #tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.k === key || (a.dataset.k === 'search' && !!TYPE[key])));
  for (const [re, fn] of ROUTES) {
    const m = path.match(re);
    if (!m) continue;
    try {
      const arg = m[1] !== undefined ? m[1] : q;
      await fn(arg, q);
    } catch (e) {
      view(`<div class="wrap page">${empty('⚠️', e.message, '<a class="btn" href="#/">Về trang chủ</a>')}</div>`);
    }
    return;
  }
  view(`<div class="wrap page">${empty('🧭', 'Không tìm thấy trang', '<a class="btn" href="#/">Về trang chủ</a>')}</div>`);
}

// ================= PWA: cài đặt, cập nhật, ngoại tuyến =================
let deferredInstall = null;
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const storeGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const storeSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* bỏ qua */ } };

async function promptInstall() {
  if (!deferredInstall) return false;
  deferredInstall.prompt();
  const { outcome } = await deferredInstall.userChoice;
  deferredInstall = null;
  renderInstallBar();
  if (outcome === 'accepted') toast('Đang cài Hồng Phúc Booking…');
  return true;
}

function renderInstallBar() {
  const bar = $('#installBar');
  const hidden = isStandalone() || storeGet('hp_install_dismissed') || location.hash.startsWith('#/install') || !(deferredInstall || isIOS());
  bar.classList.toggle('hide', !!hidden);
  if (hidden) return;
  bar.innerHTML = `<img src="/icons/icon-192.png" alt="" width="40" height="40">
    <div class="grow"><strong>Cài Hồng Phúc lên điện thoại</strong><div class="small mute">Mở nhanh từ màn hình chính, dùng như ứng dụng</div></div>
    <button class="btn sm acc" id="ibInstall">Cài đặt</button><button class="btn sm ghost" id="ibClose" aria-label="Đóng">✕</button>`;
  $('#ibInstall').onclick = async () => { if (!(await promptInstall())) location.hash = '#/install'; };
  $('#ibClose').onclick = () => { storeSet('hp_install_dismissed', '1'); renderInstallBar(); };
}

function pageInstall() {
  const ios = isIOS();
  const standalone = isStandalone();
  const secure = window.isSecureContext;
  view(`<div class="wrap page"><div class="card stack" style="max-width:760px;margin:0 auto">
    <div class="row"><img src="/icons/icon-192.png" alt="" width="64" height="64" style="border-radius:16px">
      <div class="grow"><h1 style="margin:0">Cài ứng dụng Hồng Phúc Booking</h1><div class="mute">Miễn phí · không cần kho ứng dụng · dung lượng dưới 1 MB</div></div></div>
    ${standalone ? '<div class="notice info">✅ Bạn đang dùng Hồng Phúc Booking dưới dạng ứng dụng đã cài.</div>' : ''}
    ${!secure ? '<div class="notice">⚠️ Trang chưa chạy qua HTTPS nên trình duyệt sẽ không cho cài. Hãy mở bằng địa chỉ https:// của website.</div>' : ''}
    ${deferredInstall ? '<button class="btn acc block" id="doInstall">📲 Cài đặt ngay</button>' : ''}
    <div class="grid2">
      <div class="card" style="box-shadow:none;border:1px solid var(--line)${ios ? ';outline:2px solid var(--pri)' : ''}"><h3>🍎 iPhone / iPad (Safari)</h3>
        <ol class="small" style="padding-left:18px;margin:0">
          <li>Mở website bằng <strong>Safari</strong>.</li>
          <li>Bấm nút <strong>Chia sẻ</strong> (hình vuông có mũi tên lên) ở thanh dưới.</li>
          <li>Kéo xuống, chọn <strong>“Thêm vào MH chính”</strong>.</li>
          <li>Bấm <strong>Thêm</strong>. Biểu tượng Hồng Phúc xuất hiện trên màn hình chính.</li></ol></div>
      <div class="card" style="box-shadow:none;border:1px solid var(--line)${!ios ? ';outline:2px solid var(--pri)' : ''}"><h3>🤖 Android (Chrome, Samsung Internet)</h3>
        <ol class="small" style="padding-left:18px;margin:0">
          <li>Mở website bằng <strong>Chrome</strong>.</li>
          <li>Bấm <strong>“Cài đặt”</strong> trên thanh gợi ý, hoặc mở menu <strong>⋮</strong>.</li>
          <li>Chọn <strong>“Cài đặt ứng dụng”</strong> / <strong>“Thêm vào màn hình chính”</strong>.</li>
          <li>Xác nhận <strong>Cài đặt</strong>.</li></ol></div>
    </div>
    <div class="small mute">Máy tính (Chrome, Edge): bấm biểu tượng cài đặt ở cuối thanh địa chỉ. Sau khi cài, ứng dụng tự cập nhật khi có phiên bản mới; danh mục đã xem vẫn mở được khi mất mạng.</div>
  </div></div>`);
  const b = $('#doInstall');
  if (b) b.onclick = () => promptInstall().then(() => route());
}

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; renderInstallBar(); });
window.addEventListener('appinstalled', () => { deferredInstall = null; renderInstallBar(); toast('Đã cài Hồng Phúc Booking lên thiết bị'); });
window.addEventListener('offline', () => toast('Mất kết nối mạng. Bạn vẫn xem được các trang đã mở trước đó.', true));
window.addEventListener('online', () => toast('Đã kết nối mạng trở lại'));

if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('/sw.js').then((reg) => {
    const offerUpdate = (worker) => {
      const t = document.createElement('div');
      t.className = 'toast';
      t.innerHTML = 'Đã có phiên bản mới. <button class="btn sm acc" style="margin-left:8px">Cập nhật</button>';
      t.querySelector('button').onclick = () => worker.postMessage('SKIP_WAITING');
      $('#toast').appendChild(t);
    };
    if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(w); });
    });
  }).catch(() => {});
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
}
window.addEventListener('hashchange', renderInstallBar);

window.addEventListener('hashchange', route);
(async () => {
  renderCartCount();
  renderUserBox();
  await refreshMe();
  route();
  renderInstallBar();
})();
