/* Léman Coffee Bus – logic cửa hàng: menu, giỏ hàng, đặt món, thanh toán VietQR */
{
  const C = window.LEMAN_CONFIG;
  const D = window.LEMAN_DATA;
  const $ = s => document.querySelector(s);
  const fmt = n => n.toLocaleString('vi-VN') + 'đ';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const byId = (arr, id) => arr.find(x => x.id === id);

  // Lưu trữ trong trình duyệt (có thể bị chặn – luôn bọc try/catch)
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };
  const CART_KEY = 'leman_cart_v1', CUST_KEY = 'leman_customer_v1', ORDERS_KEY = 'leman_orders_v1';
  let cart = store.get(CART_KEY, []);
  let curCat = D.categories[0].id;

  /* ---------- Hình minh họa món (SVG) ---------- */
  function art(p) {
    if (p.img) return `<img src="${esc(p.img)}" alt="${esc(p.name)}" loading="lazy">`;
    const a = p.art || {}, g = 'g' + p.id.replace(/[^a-z0-9]/gi, '');
    const grad = `<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a.c1}"/><stop offset="1" stop-color="${a.c2}"/></linearGradient></defs>`;
    const shadow = '<ellipse cx="60" cy="152" rx="40" ry="6" fill="#1d2a2c" opacity=".15"/>';
    if (a.type === 'hot') return `<svg viewBox="0 0 120 160" aria-hidden="true">${grad}${shadow}
      <path d="M26 40 h68 l-8 106 a6 6 0 0 1-6 5 h-40 a6 6 0 0 1-6-5z" fill="#fffaf2" stroke="#d9cbb3" stroke-width="2"/>
      <path d="M29 78 h62 l-3 40 h-56z" fill="#0c4727"/><text x="60" y="103" text-anchor="middle" font-size="13" font-weight="800" fill="#fffaf2" font-family="sans-serif">LÉMAN</text>
      <rect x="20" y="30" width="80" height="14" rx="6" fill="url(#${g})"/><rect x="34" y="20" width="52" height="12" rx="5" fill="url(#${g})" opacity=".85"/>
      <path d="M50 14 q-6 -8 0 -14 M70 14 q-6 -8 0 -14" stroke="#b9a68a" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
    if (a.type === 'pastry') return `<svg viewBox="0 0 120 160" aria-hidden="true">${shadow}
      <path d="M12 112 q8 -46 48 -52 q40 6 48 52 q-10 10 -22 4 q-10 -30 -26 -32 q-16 2 -26 32 q-12 6 -22 -4z" fill="#d98b3a"/>
      <path d="M34 112 q6 -36 26 -40 q20 4 26 40 q-26 14 -52 0z" fill="#e9a54d"/><path d="M44 88 q16 -8 32 0 M40 100 q20 -8 40 0" stroke="#b86d24" stroke-width="3" fill="none"/></svg>`;
    if (a.type === 'bread') return `<svg viewBox="0 0 120 160" aria-hidden="true">${shadow}
      <rect x="8" y="76" width="104" height="34" rx="17" fill="#d98b3a" transform="rotate(-14 60 93)"/>
      <path d="M30 96 l10 -14 M50 90 l10 -14 M70 84 l10 -14" stroke="#f4cf96" stroke-width="5" stroke-linecap="round"/></svg>`;
    const top = a.type === 'blend'
      ? `<path d="M30 46 q30 -34 60 0z" fill="${a.top || '#fffaf2'}"/><path d="M26 46 h68" stroke="#d9e6e8" stroke-width="6" stroke-linecap="round"/>`
      : `<rect x="24" y="40" width="72" height="8" rx="4" fill="#d6e6df"/>`;
    const ice = a.type === 'iced' ? `<g fill="#fff" opacity=".55"><rect x="38" y="62" width="16" height="16" rx="3" transform="rotate(12 46 70)"/><rect x="62" y="70" width="16" height="16" rx="3" transform="rotate(-10 70 78)"/><rect x="48" y="88" width="14" height="14" rx="3"/></g>` : '';
    const cap = a.top && a.type === 'iced' ? `<path d="M29 50 h62 l-1 14 h-60z" fill="${a.top}"/>` : '';
    return `<svg viewBox="0 0 120 160" aria-hidden="true">${grad}${shadow}
      <path d="M74 44 l14 -40" stroke="#94b8b4" stroke-width="6" stroke-linecap="round"/>
      <path d="M28 48 h64 l-8 98 a6 6 0 0 1-6 5 h-36 a6 6 0 0 1-6-5z" fill="url(#${g})"/>${cap}${ice}
      <path d="M28 48 h64 l-8 98 a6 6 0 0 1-6 5 h-36 a6 6 0 0 1-6-5z" fill="none" stroke="#ffffff" stroke-opacity=".7" stroke-width="3"/>
      <path d="M36 56 l6 84" stroke="#fff" stroke-opacity=".45" stroke-width="4" stroke-linecap="round"/>${top}</svg>`;
  }

  /* ---------- Menu ---------- */
  function renderTabs() {
    $('#tabs').innerHTML = D.categories.map(c =>
      `<button type="button" role="tab" data-cat="${esc(c.id)}" aria-selected="${c.id === curCat}">${esc(c.name)}</button>`).join('');
  }
  function renderGrid() {
    $('#grid').innerHTML = D.products.filter(p => p.cat === curCat).map(p => `
      <button type="button" class="card" data-p="${esc(p.id)}" aria-label="Chọn ${esc(p.name)}, ${fmt(p.price)}">
        <div class="art">${art(p)}${p.tag ? `<span class="tag">${esc(p.tag)}</span>` : ''}</div>
        <div class="body"><h3>${esc(p.name)}</h3><p>${esc(p.desc)}</p>
          <div class="row"><span class="price">${fmt(p.price)}</span><span class="plus" aria-hidden="true">+</span></div></div>
      </button>`).join('');
  }
  $('#tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    curCat = b.dataset.cat; renderTabs(); renderGrid();
  });
  $('#grid').addEventListener('click', e => {
    const b = e.target.closest('[data-p]'); if (b) openProduct(b.dataset.p);
  });

  /* ---------- Điểm bán ---------- */
  const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const isOpen = s => { const n = nowMin(); return n >= toMin(s.open) && n < toMin(s.close); };
  function renderStores() {
    $('#storeList').innerHTML = D.stores.map(s => `
      <article class="store"><h3>${esc(s.name)}</h3><span>${esc(s.address)}</span>
        <span class="open ${isOpen(s) ? 'on' : 'off'}">${isOpen(s) ? 'Đang mở' : 'Đang đóng'} · ${esc(s.open)}–${esc(s.close)}</span>
        <a class="btn line" href="${esc(s.map)}" target="_blank" rel="noopener">Chỉ đường</a></article>`).join('');
  }

  /* ---------- Bảng chọn món ---------- */
  let sel = null, qty = 1;
  const optGroup = (name, legend, items, checked) => `<fieldset><legend>${legend}</legend><div class="opts">${items.map((it, i) =>
    `<label><input type="radio" name="${name}" value="${esc(it.v)}" ${i === checked ? 'checked' : ''}><span>${esc(it.t)}</span></label>`).join('')}</div></fieldset>`;

  function openProduct(id) {
    sel = byId(D.products, id); qty = 1;
    $('#pArt').innerHTML = art(sel);
    $('#pName').textContent = sel.name;
    $('#pDesc').textContent = sel.desc;
    let h = '';
    if (sel.sizes) h += optGroup('size', 'Size', D.sizes.map(s => ({ v: s.id, t: s.name + (s.add ? ' +' + fmt(s.add) : '') })), 0);
    if (sel.ice) h += optGroup('ice', 'Đá', D.ice.map(v => ({ v, t: v })), 0);
    if (sel.sugar) h += optGroup('sugar', 'Đường', D.sugar.map(v => ({ v, t: v })), 0);
    if (sel.topping) h += `<fieldset><legend>Topping</legend><div class="opts">${D.toppings.map(t =>
      `<label><input type="checkbox" name="top" value="${esc(t.id)}"><span>${esc(t.name)} +${fmt(t.price)}</span></label>`).join('')}</div></fieldset>`;
    $('#pForm').innerHTML = h;
    updateAdd();
    openSheet('#pSheet');
  }
  function readChoice() {
    const f = new FormData($('#pForm'));
    const size = sel.sizes ? byId(D.sizes, f.get('size')) : null;
    const tops = f.getAll('top').map(id => byId(D.toppings, id)).filter(Boolean);
    const unit = sel.price + (size ? size.add : 0) + tops.reduce((a, t) => a + t.price, 0);
    return { id: sel.id, size: size ? size.id : '', ice: f.get('ice') || '', sugar: f.get('sugar') || '', tops: tops.map(t => t.id), unit };
  }
  function updateAdd() {
    $('#qVal').textContent = qty;
    $('#addBtn').textContent = `Thêm vào giỏ · ${fmt(readChoice().unit * qty)}`;
  }
  $('#pForm').addEventListener('change', updateAdd);
  $('#qMinus').addEventListener('click', () => { qty = Math.max(1, qty - 1); updateAdd(); });
  $('#qPlus').addEventListener('click', () => { qty = Math.min(20, qty + 1); updateAdd(); });
  $('#addBtn').addEventListener('click', () => {
    const c = readChoice();
    const key = [c.id, c.size, c.ice, c.sugar, c.tops.slice().sort().join('+')].join('|');
    const ex = cart.find(i => i.key === key);
    if (ex) ex.qty = Math.min(50, ex.qty + qty); else cart.push({ key, ...c, qty });
    saveCart(); closeSheets(); toast(`Đã thêm ${qty} × ${sel.name}`);
  });

  /* ---------- Giỏ hàng ---------- */
  // Giá luôn tính lại từ menu hiện tại, không tin số đã lưu trong trình duyệt
  function lineInfo(i) {
    const p = byId(D.products, i.id); if (!p) return null;
    const size = i.size ? byId(D.sizes, i.size) : null;
    const tops = (i.tops || []).map(t => byId(D.toppings, t)).filter(Boolean);
    const unit = p.price + (size ? size.add : 0) + tops.reduce((a, t) => a + t.price, 0);
    const opts = [size && 'Size ' + size.id, i.ice, i.sugar, ...tops.map(t => t.name)].filter(Boolean).join(' · ');
    return { p, unit, opts, total: unit * i.qty };
  }
  const total = () => cart.reduce((a, i) => a + (lineInfo(i)?.total || 0), 0);
  const count = () => cart.reduce((a, i) => a + i.qty, 0);

  function saveCart() {
    cart = cart.filter(i => lineInfo(i) && i.qty > 0);
    store.set(CART_KEY, cart);
    const n = count();
    $('#cartCount').textContent = n;
    $('#dock').hidden = n === 0 || !$('#cSheet').hidden;
    $('#dockCount').textContent = n + ' món';
    $('#dockTotal').textContent = fmt(total());
  }

  function renderCart() {
    $('#cTitle').textContent = 'Giỏ hàng';
    if (!cart.length) {
      $('#cBody').innerHTML = `<div class="empty"><svg viewBox="0 0 120 160" aria-hidden="true"><path d="M28 48 h64 l-8 98 a6 6 0 0 1-6 5 h-36 a6 6 0 0 1-6-5z" fill="none" stroke="#9aa6a8" stroke-width="4" stroke-dasharray="8 6"/></svg>
        <p>Giỏ đang trống.</p><a class="btn red" href="#menu" data-close>Xem menu</a></div>`;
      return;
    }
    $('#cBody').innerHTML = cart.map((i, n) => {
      const L = lineInfo(i);
      return `<div class="line"><b>${esc(L.p.name)}</b><span class="lp">${fmt(L.total)}</span>
        ${L.opts ? `<small>${esc(L.opts)}</small>` : ''}
        <div class="qty"><button type="button" data-dec="${n}" aria-label="Bớt một ${esc(L.p.name)}">−</button><output>${i.qty}</output><button type="button" data-inc="${n}" aria-label="Thêm một ${esc(L.p.name)}">+</button></div></div>`;
    }).join('') + `<div class="sum"><span>Tạm tính</span><span>${fmt(total())}</span></div>
      <button class="btn red" style="width:100%" type="button" id="toCheckout">Tiếp tục đặt món</button>`;
  }
  $('#cBody').addEventListener('click', e => {
    const d = e.target.closest('[data-dec]'), u = e.target.closest('[data-inc]');
    if (d) { cart[+d.dataset.dec].qty--; saveCart(); renderCart(); }
    if (u) { const it = cart[+u.dataset.inc]; it.qty = Math.min(50, it.qty + 1); saveCart(); renderCart(); }
    if (e.target.closest('#toCheckout')) renderCheckout();
    if (e.target.closest('#backCart')) renderCart();
    if (e.target.closest('#copyOrder')) copyOrder();
    if (e.target.closest('#newOrder')) { closeSheets(); location.hash = 'menu'; }
  });
  $('#openCart').addEventListener('click', () => { renderCart(); openSheet('#cSheet'); });
  $('#dock').addEventListener('click', () => { renderCart(); openSheet('#cSheet'); });

  /* ---------- Thanh toán ---------- */
  const pad = n => String(n).padStart(2, '0');
  const hm = m => pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60);
  // Khung giờ lấy món: từ (bây giờ + thời gian pha) đến trước giờ đóng cửa, mỗi 15 phút
  function slots(s) {
    const open = toMin(s.open), close = toMin(s.close), n = nowMin();
    const out = [];
    const first = Math.max(open, n + (C.prepMinutes || 10));
    if (n >= open && n < close - (C.prepMinutes || 10)) out.push({ v: 'asap', t: `Sớm nhất (khoảng ${C.prepMinutes || 10} phút)` });
    for (let m = Math.ceil((first + 5) / 15) * 15; m <= close - 15; m += 15) out.push({ v: 'today ' + hm(m), t: 'Hôm nay ' + hm(m) });
    if (!out.length) for (let m = open + 15; m <= Math.min(open + 240, close - 15); m += 15) out.push({ v: 'tomorrow ' + hm(m), t: 'Ngày mai ' + hm(m) });
    return out;
  }
  function fillSlots() {
    const s = byId(D.stores, $('#fStore').value);
    $('#fTime').innerHTML = slots(s).map(o => `<option value="${esc(o.v)}">${esc(o.t)}</option>`).join('');
  }

  function renderCheckout() {
    const c = store.get(CUST_KEY, {});
    $('#cTitle').textContent = 'Thông tin nhận món';
    $('#cBody').innerHTML = `<form class="f" id="coForm" novalidate>
      <label class="t" for="fName">Tên của bạn<input type="text" id="fName" name="name" autocomplete="name" maxlength="60" value="${esc(c.name || '')}"><span class="err" id="eName"></span></label>
      <label class="t" for="fPhone">Số điện thoại<input type="tel" id="fPhone" name="phone" autocomplete="tel" inputmode="tel" maxlength="15" placeholder="VD 0912 345 678" value="${esc(c.phone || '')}"><span class="err" id="ePhone"></span></label>
      <label class="t" for="fStore">Lấy món tại<select id="fStore" name="store">${D.stores.map(s => `<option value="${esc(s.id)}" ${s.id === c.store ? 'selected' : ''}>${esc(s.name)} – ${esc(s.address)}</option>`).join('')}</select></label>
      <label class="t" for="fTime">Giờ lấy<select id="fTime" name="time"></select></label>
      <fieldset><legend>Thanh toán</legend><div class="pay">
        <label><input type="radio" name="pay" value="qr" checked><span>Chuyển khoản QR <small class="muted">(quét bằng app ngân hàng)</small></span></label>
        <label><input type="radio" name="pay" value="cash"><span>Tiền mặt khi nhận món</span></label></div></fieldset>
      <label class="t" for="fNote">Ghi chú cho quán<textarea id="fNote" name="note" maxlength="200" placeholder="VD: ly riêng đá, không ống hút"></textarea></label>
      <div class="sum"><span>Tổng cộng</span><span>${fmt(total())}</span></div>
      <div class="actions"><button type="button" class="btn line" id="backCart">Quay lại</button><button type="submit" class="btn red grow" id="placeBtn">Đặt món</button></div>
      <p class="note">Bằng việc đặt món, bạn đồng ý để quán dùng tên và số điện thoại để liên hệ về đơn hàng.</p>
    </form>`;
    $('#cSheet .panel').scrollTop = 0;
    fillSlots();
    $('#fStore').addEventListener('change', fillSlots);
    $('#coForm').addEventListener('submit', placeOrder);
  }

  // Số di động Việt Nam: 10 số, đầu 03/05/07/08/09 (chấp nhận +84)
  const normPhone = v => v.replace(/[\s.\-()]/g, '').replace(/^\+84/, '0').replace(/^84(?=\d{9}$)/, '0');
  const validPhone = v => /^0(3|5|7|8|9)\d{8}$/.test(normPhone(v));

  function setErr(id, el, msg) { $(id).textContent = msg; el.setAttribute('aria-invalid', msg ? 'true' : 'false'); return !msg; }

  async function placeOrder(e) {
    e.preventDefault();
    const name = $('#fName'), phone = $('#fPhone');
    const ok1 = setErr('#eName', name, name.value.trim().length >= 2 ? '' : 'Vui lòng nhập tên (ít nhất 2 ký tự).');
    const ok2 = setErr('#ePhone', phone, validPhone(phone.value) ? '' : 'Số điện thoại chưa đúng. Nhập số di động 10 chữ số, VD 0912345678.');
    if (!ok1) { name.focus(); return; }
    if (!ok2) { phone.focus(); return; }
    if (!cart.length) return renderCart();

    const st = byId(D.stores, $('#fStore').value);
    const timeOpt = $('#fTime').selectedOptions[0];
    const now = new Date();
    const order = {
      code: 'LM' + now.getTime().toString(36).slice(-5).toUpperCase() + Math.random().toString(36).slice(2, 4).toUpperCase(),
      createdAt: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`,
      name: name.value.trim(),
      phone: normPhone(phone.value),
      store: st.name,
      storeId: st.id,
      pickup: timeOpt ? timeOpt.textContent : '',
      pay: new FormData(e.target).get('pay'),
      note: $('#fNote').value.trim(),
      items: cart.map(i => { const L = lineInfo(i); return { name: L.p.name, opts: L.opts, qty: i.qty, unit: L.unit, total: L.total }; }),
      total: total()
    };
    store.set(CUST_KEY, { name: order.name, phone: order.phone, store: st.id });

    const btn = $('#placeBtn'); btn.disabled = true; btn.textContent = 'Đang gửi đơn…';
    let sent = false;
    if (C.orderEndpoint) {
      try {
        // text/plain để tránh yêu cầu preflight CORS với Google Apps Script
        const r = await fetch(C.orderEndpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(order) });
        const j = await r.json().catch(() => ({}));
        sent = r.ok && j.ok !== false;
      } catch { sent = false; }
    }
    const hist = store.get(ORDERS_KEY, []); hist.unshift({ ...order, sent }); store.set(ORDERS_KEY, hist.slice(0, 20));
    cart = []; saveCart();
    lastOrder = order;
    renderDone(order, sent);
  }

  let lastOrder = null;
  function orderText(o) {
    return [`Đơn ${o.code} – ${C.brand}`, `${o.name} – ${o.phone}`, `Lấy tại: ${o.store}, ${o.pickup}`,
      ...o.items.map(i => `${i.qty} × ${i.name}${i.opts ? ' (' + i.opts + ')' : ''} = ${fmt(i.total)}`),
      `Tổng: ${fmt(o.total)} – ${o.pay === 'qr' ? 'Chuyển khoản QR' : 'Tiền mặt'}`, o.note ? 'Ghi chú: ' + o.note : ''].filter(Boolean).join('\n');
  }
  async function copyOrder() {
    try { await navigator.clipboard.writeText(orderText(lastOrder)); toast('Đã sao chép đơn – dán vào Zalo gửi quán'); }
    catch { toast('Không sao chép được, hãy chụp màn hình đơn'); }
  }

  function renderDone(o, sent) {
    $('#cTitle').textContent = 'Đặt món thành công';
    let qr = '';
    if (o.pay === 'qr') {
      const info = `${o.code} ${o.phone}`;
      const data = VietQR.payload({ bin: C.bank.bin, account: C.bank.account, amount: o.total, info });
      qr = `<div class="qrbox">${VietQR.svg(data)}<dl>
        <dt>Ngân hàng</dt><dd>${esc(C.bank.bankName)}</dd><dt>Số TK</dt><dd>${esc(C.bank.account)}</dd>
        <dt>Chủ TK</dt><dd>${esc(C.bank.accountName)}</dd><dt>Số tiền</dt><dd>${fmt(o.total)}</dd><dt>Nội dung</dt><dd>${esc(VietQR.ascii(info))}</dd></dl></div>
        <p>Mở app ngân hàng, chọn quét QR. Số tiền và nội dung đã điền sẵn.</p>`;
    }
    const warn = sent ? '' : `<p class="warn">${C.orderEndpoint ? 'Chưa gửi được đơn về quán do lỗi mạng.' : 'Chế độ thử: đơn chưa được gửi về quán (chưa cấu hình Google Sheets).'} Bấm “Sao chép đơn” rồi gửi qua Zalo ${esc(C.zalo)} để quán nhận.</p>`;
    $('#cBody').innerHTML = `<div class="done">
      <p>Mã đơn của bạn</p><div class="code">${esc(o.code)}</div>
      <p class="muted">${esc(o.store)} · ${esc(o.pickup)} · ${fmt(o.total)}</p>
      ${warn}${qr}
      ${o.pay === 'cash' ? '<p>Đọc mã đơn tại xe và thanh toán khi nhận món.</p>' : ''}
      <div class="actions"><button type="button" class="btn line grow" id="copyOrder">Sao chép đơn</button><a class="btn line grow" href="https://zalo.me/${esc(C.zalo)}" target="_blank" rel="noopener">Nhắn Zalo quán</a></div>
      <div class="actions"><button type="button" class="btn red grow" id="newOrder">Đặt thêm món</button></div></div>`;
    $('#cSheet .panel').scrollTop = 0;
  }

  /* ---------- Bảng trượt, thông báo ---------- */
  let lastFocus = null;
  function openSheet(id) {
    lastFocus = document.activeElement;
    closeSheets(true);
    $(id).hidden = false; $('#dock').hidden = true;
    document.body.style.overflow = 'hidden';
    $(id).querySelector('.x').focus();
  }
  function closeSheets(silent) {
    document.querySelectorAll('.sheet').forEach(s => s.hidden = true);
    document.body.style.overflow = '';
    if (!silent) { saveCart(); lastFocus?.focus?.(); }
  }
  document.querySelectorAll('.sheet').forEach(s => s.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheets(); }));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheets(); });

  let tt;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2400); }

  /* ---------- Liên hệ ---------- */
  const prettyPhone = p => p.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3');
  $('#hotlineText').textContent = prettyPhone(C.hotline);
  $('#hotlineLink').href = 'tel:' + C.hotline;
  $('#zaloText').textContent = prettyPhone(C.zalo);
  $('#zaloLink').href = 'https://zalo.me/' + C.zalo;

  /* ---------- PWA: cài lên màn hình chính ---------- */
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('#installBtn').hidden = false; });
  $('#installBtn').addEventListener('click', async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice.catch(() => {}); deferred = null; $('#installBtn').hidden = true; });
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch {}
  }

  renderTabs(); renderGrid(); renderStores(); saveCart();
}
