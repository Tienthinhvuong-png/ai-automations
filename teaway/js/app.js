/* TEAWAY – logic cửa hàng: danh mục, giỏ hàng, đặt hàng, mã VietQR */
{
  const C = window.TEAWAY_CONFIG || {};
  const P = window.TEAWAY_PRODUCTS || [];
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const vnd = n => n.toLocaleString("vi-VN") + "₫";
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const byId = id => P.find(p => p.id === id);
  const minPrice = p => Math.min(...p.luaChon.map(o => o.gia));

  /* ---------- Thông tin liên hệ từ config ---------- */
  const telHref = "tel:" + (C.hotline || "").replace(/\D/g, "");
  const zaloHref = "https://zalo.me/" + (C.zalo || "");
  $$("[data-tel]").forEach(a => { a.href = telHref; a.textContent = C.hotline; });
  $$("[data-tel-btn]").forEach(a => a.href = telHref);
  $$("[data-zalo]").forEach(a => { a.href = zaloHref; a.textContent = C.zalo; });
  $$("[data-zalo-btn]").forEach(a => a.href = zaloHref);
  $$("[data-email]").forEach(a => { a.href = "mailto:" + C.email; a.textContent = C.email; });
  $$("[data-address]").forEach(e => e.textContent = C.diaChi);
  $$("[data-hours]").forEach(e => e.textContent = C.gioMoCua);
  $$("[data-free]").forEach(e => e.textContent = vnd(C.mienPhiTu));
  $$("[data-ship]").forEach(e => e.textContent = vnd(C.phiGiaoHang));
  $("#b2bZalo").href = zaloHref; $("#b2bZalo").target = "_blank";
  $("#year").textContent = new Date().getFullYear();

  /* ---------- Video hero: tắt khi người dùng giảm chuyển động ---------- */
  const vid = $("#heroVideo");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { vid.removeAttribute("autoplay"); vid.pause(); }

  /* ---------- Danh mục sản phẩm ---------- */
  $("#productGrid").innerHTML = P.filter(p => p.nhom === "tra").map(p => `
    <article class="card">
      <button class="card-img" data-open="${esc(p.id)}" aria-label="Xem chi tiết ${esc(p.ten)}">
        <img src="${esc(p.anh)}" alt="Lon ${esc(p.ten)} TEAWAY" loading="lazy">
      </button>
      <div class="card-body">
        <h3><span class="swatch" style="background:${esc(p.mau)}"></span>${esc(p.ten)} <small>${esc(p.tenEn)}</small></h3>
        <p>${esc(p.ngan)}</p>
        <div class="card-foot">
          <span class="price">từ ${vnd(minPrice(p))}</span>
          <button class="add" data-quick="${esc(p.id)}">Thêm vào giỏ</button>
        </div>
      </div>
    </article>`).join("");

  $("#brewRows").innerHTML = P.filter(p => p.nhom === "tra").map(p => `
    <tr><td><span class="swatch" style="background:${esc(p.mau)}"></span>${esc(p.ten)}</td>
    <td data-l="Nhiệt độ">${esc(p.pha.nhiet)}</td><td data-l="Lượng trà">${esc(p.pha.luong)}</td><td data-l="Thời gian">${esc(p.pha.thoiGian)}</td></tr>`).join("");

  /* ---------- Giỏ hàng (lưu trong trình duyệt) ---------- */
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem("teaway-cart") || "[]").filter(l => byId(l.id)); } catch (e) { cart = []; }
  const save = () => { try { localStorage.setItem("teaway-cart", JSON.stringify(cart)); } catch (e) {} };
  const lineInfo = l => { const p = byId(l.id); const o = p.luaChon[l.opt] || p.luaChon[0]; return { p, o, sub: o.gia * l.qty }; };
  const totals = () => {
    const sub = cart.reduce((s, l) => s + lineInfo(l).sub, 0);
    const ship = sub === 0 || sub >= C.mienPhiTu ? 0 : C.phiGiaoHang;
    return { sub, ship, total: sub + ship, count: cart.reduce((s, l) => s + l.qty, 0) };
  };

  function addToCart(id, opt = 0, qty = 1) {
    const ex = cart.find(l => l.id === id && l.opt === opt);
    ex ? ex.qty = Math.min(99, ex.qty + qty) : cart.push({ id, opt, qty });
    save(); renderCart();
    const b = $("#openCart"); b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
    toast("Đã thêm " + byId(id).ten + " vào giỏ");
  }

  function renderCart() {
    const t = totals();
    $("#cartCount").textContent = t.count;
    $("#cartItems").innerHTML = cart.length ? cart.map((l, i) => {
      const { p, o, sub } = lineInfo(l);
      return `<div class="line">
        <img src="${esc(p.anh)}" alt="">
        <div><b>${esc(p.ten)}</b><small>${esc(o.ten)} · ${vnd(o.gia)}</small><br>
          <button class="rm" data-rm="${i}">Xóa</button></div>
        <div class="line-end"><span class="price">${vnd(sub)}</span>
          <div class="qty"><button data-q="${i}" data-d="-1" aria-label="Giảm">−</button><output>${l.qty}</output><button data-q="${i}" data-d="1" aria-label="Tăng">+</button></div></div>
      </div>`;
    }).join("") : `<p class="empty">Giỏ trà đang trống. Chọn một vị trà để bắt đầu.</p>`;
    const left = C.mienPhiTu - t.sub;
    $("#cartSum").innerHTML = cart.length ? `
      <span>Tạm tính</span><span>${vnd(t.sub)}</span>
      <span>Phí giao hàng${left > 0 ? ` <small>(mua thêm ${vnd(left)} để miễn phí)</small>` : ""}</span><span>${t.ship ? vnd(t.ship) : "Miễn phí"}</span>
      <span class="total">Tổng cộng</span><span class="total">${vnd(t.total)}</span>` : "";
    $("#checkout").hidden = !cart.length;
  }

  $("#cartItems").addEventListener("click", e => {
    const q = e.target.closest("[data-q]"), r = e.target.closest("[data-rm]");
    if (q) { const l = cart[+q.dataset.q]; l.qty += +q.dataset.d; if (l.qty < 1) cart.splice(+q.dataset.q, 1); else l.qty = Math.min(99, l.qty); }
    if (r) cart.splice(+r.dataset.rm, 1);
    if (q || r) { save(); renderCart(); }
  });

  /* ---------- Hộp thoại chi tiết sản phẩm ---------- */
  const pdDlg = $("#productDlg"), cartDlg = $("#cartDlg");
  function openProduct(id) {
    const p = byId(id); if (!p) return;
    let qty = 1;
    $("#pdBody").innerHTML = `
      <div class="pd-img"><img src="${esc(p.anh)}" alt="${esc(p.ten)} TEAWAY"></div>
      <div class="pd-info">
        <h2 id="pdName">${esc(p.ten)}<small>${esc(p.tenEn)}</small></h2>
        <p>${esc(p.moTa)}</p>
        <ul class="chips">${p.huongVi.map(h => `<li>${esc(h)}</li>`).join("")}</ul>
        <fieldset class="opts"><legend>Quy cách</legend>
          ${p.luaChon.map((o, i) => `<label class="opt"><input type="radio" name="opt" value="${i}" ${i ? "" : "checked"}><span>${esc(o.ten)}<b>${vnd(o.gia)}</b></span></label>`).join("")}
        </fieldset>
        <div class="pd-buy">
          <div class="qty"><button type="button" data-pq="-1" aria-label="Giảm">−</button><output id="pdQty">1</output><button type="button" data-pq="1" aria-label="Tăng">+</button></div>
          <button class="btn gold" id="pdAdd">Thêm vào giỏ</button>
          <button class="btn ghost" id="pdBuy">Mua ngay</button>
        </div>
        ${p.pha.luong ? `<p class="brewline">Pha: ${esc(p.pha.nhiet)} · ${esc(p.pha.luong)} · ${esc(p.pha.thoiGian)}</p>` : ""}
      </div>`;
    const body = $("#pdBody");
    body.onclick = e => {
      const b = e.target.closest("[data-pq]");
      if (b) { qty = Math.max(1, Math.min(99, qty + +b.dataset.pq)); $("#pdQty").textContent = qty; }
      const opt = +($("input[name=opt]:checked", body) || { value: 0 }).value;
      if (e.target.id === "pdAdd") { addToCart(p.id, opt, qty); pdDlg.close(); }
      if (e.target.id === "pdBuy") { addToCart(p.id, opt, qty); pdDlg.close(); openCart(); }
    };
    pdDlg.showModal();
  }
  function openCart() { showCartView(); cartDlg.showModal(); }
  function showCartView() { $("#cartView").hidden = false; $("#doneView").hidden = true; }

  document.addEventListener("click", e => {
    const o = e.target.closest("[data-open]"); if (o) { e.preventDefault(); openProduct(o.dataset.open); }
    const q = e.target.closest("[data-quick]"); if (q) addToCart(q.dataset.quick, 0, 1);
  });
  $("#openCart").addEventListener("click", openCart);
  [pdDlg, cartDlg].forEach(d => d.addEventListener("click", e => { if (e.target === d) d.close(); }));

  /* ---------- Kiểm tra form và đặt hàng ---------- */
  const normPhone = s => s.replace(/[\s.\-()]/g, "").replace(/^\+?84/, "0");
  const validPhone = s => /^0(3|5|7|8|9)\d{8}$/.test(normPhone(s));

  $("#checkout").addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target.elements, err = $("#formErr");
    const v = { name: f.name.value.trim(), phone: f.phone.value.trim(), address: f.address.value.trim(), note: f.note.value.trim(), pay: f.pay.value };
    $$("input,textarea", e.target).forEach(i => i.removeAttribute("aria-invalid"));
    const bad = [];
    if (v.name.length < 2) bad.push([f.name, "Vui lòng nhập họ tên."]);
    if (!validPhone(v.phone)) bad.push([f.phone, "Số điện thoại chưa đúng (10 số, ví dụ 0912 345 678)."]);
    if (v.address.length < 8) bad.push([f.address, "Vui lòng nhập địa chỉ đầy đủ."]);
    if (bad.length) { bad.forEach(b => b[0].setAttribute("aria-invalid", "true")); err.textContent = bad.map(b => b[1]).join(" "); bad[0][0].focus(); return; }
    err.textContent = "";

    const t = totals();
    const code = "TW" + Date.now().toString(36).toUpperCase().slice(-6);
    const order = {
      code, time: new Date().toISOString(), ...v, phone: normPhone(v.phone),
      items: cart.map(l => { const { p, o } = lineInfo(l); return { ten: p.ten, quyCach: o.ten, gia: o.gia, sl: l.qty }; }),
      ...t
    };
    let synced = false;
    if (C.donHangEndpoint) {
      try { await fetch(C.donHangEndpoint, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(order) }); synced = true; } catch (x) { synced = false; }
    }
    showDone(order, synced);
    cart = []; save(); renderCart();
  });

  function showDone(o, synced) {
    const msg = `Đơn ${o.code} – ${o.name} – ${o.phone}\n` + o.items.map(i => `${i.ten} (${i.quyCach}) x${i.sl}`).join("\n") + `\nTổng: ${vnd(o.total)} – ${o.pay === "QR" ? "Chuyển khoản" : "COD"}\nGiao: ${o.address}`;
    const B = C.nganHang || {};
    $("#cartView").hidden = true;
    const d = $("#doneView"); d.hidden = false;
    d.innerHTML = `<div class="done">
      <h2>Cảm ơn ${esc(o.name)}!</h2>
      <p>Mã đơn <span class="code">${esc(o.code)}</span>, tổng <b>${vnd(o.total)}</b>. ${synced ? "TEAWAY đã nhận đơn và sẽ gọi xác nhận." : "Bấm nút bên dưới để gửi đơn qua Zalo cho TEAWAY xác nhận."}</p>
      ${o.pay === "QR" ? `<div class="qr-box"><div id="qr" role="img" aria-label="Mã VietQR chuyển khoản ${vnd(o.total)}"></div>
        <dl class="bank"><dt>Ngân hàng</dt><dd>${esc(B.tenNganHang)}</dd><dt>Số tài khoản</dt><dd>${esc(B.soTaiKhoan)}</dd><dt>Chủ tài khoản</dt><dd>${esc(B.chuTaiKhoan)}</dd><dt>Số tiền</dt><dd>${vnd(o.total)}</dd><dt>Nội dung</dt><dd>${esc(o.code)}</dd></dl></div>`
        : `<p>Bạn thanh toán ${vnd(o.total)} tiền mặt khi nhận hàng.</p>`}
      <p><b>Nội dung đơn để gửi Zalo:</b></p>
      <textarea id="orderText" rows="5" readonly style="width:100%;font:14px var(--sans);padding:10px;border-radius:12px;border:1px solid var(--line)">${esc(msg)}</textarea>
      <button class="btn ghost wide" id="copyOrder" type="button">Sao chép nội dung đơn</button>
      <a class="btn gold wide" href="https://zalo.me/${esc(C.zalo)}" target="_blank" rel="noopener">Gửi đơn qua Zalo ${esc(C.zalo)}</a>
      <button class="btn ghost wide" id="keepShop" type="button">Tiếp tục mua</button>
    </div>`;
    if (o.pay === "QR") {
      try { const q = qrcode(0, "M"); q.addData(vietQR(B.bin, B.soTaiKhoan, o.total, o.code)); q.make(); $("#qr").innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); }
      catch (x) { $("#qr").textContent = "Không tạo được mã QR, vui lòng chuyển khoản theo thông tin bên dưới."; }
    }
    $("#copyOrder").onclick = async () => { try { await navigator.clipboard.writeText(msg); toast("Đã sao chép nội dung đơn"); } catch (x) { $("#orderText").select(); toast("Hãy chọn và sao chép nội dung"); } };
    $("#keepShop").onclick = () => { cartDlg.close(); showCartView(); };
  }

  /* ---------- Chuỗi VietQR (chuẩn EMVCo / NAPAS 247) ---------- */
  function tlv(id, v) { return id + String(v.length).padStart(2, "0") + v; }
  function crc16(s) {
    let c = 0xFFFF;
    for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) c = c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1; c &= 0xFFFF; }
    return c.toString(16).toUpperCase().padStart(4, "0");
  }
  function vietQR(bin, acc, amount, note) {
    const merchant = tlv("00", "A000000727") + tlv("01", tlv("00", bin) + tlv("01", acc)) + tlv("02", "QRIBFTTA");
    const body = tlv("00", "01") + tlv("01", "12") + tlv("38", merchant) + tlv("53", "704") + tlv("54", String(amount)) + tlv("58", "VN") + tlv("62", tlv("08", note)) + "6304";
    return body + crc16(body);
  }
  window.TEAWAY_vietQR = vietQR; // để kiểm thử

  /* ---------- Thông báo nhỏ ---------- */
  let tt;
  function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 2200); }

  renderCart();

  /* ---------- PWA: cài lên điện thoại, chạy offline ---------- */
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}
