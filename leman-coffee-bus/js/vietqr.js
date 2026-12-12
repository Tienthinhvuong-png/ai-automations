/*
 * Tạo chuỗi VietQR (chuẩn EMVCo / NAPAS 247) ngay trên trình duyệt – không cần gọi dịch vụ ngoài.
 * App ngân hàng nào hỗ trợ VietQR quét được, số tiền và nội dung được điền sẵn.
 */
window.VietQR = (() => {
  const tlv = (id, v) => id + String(v.length).padStart(2, '0') + v;

  // CRC16-CCITT (đa thức 0x1021, khởi tạo 0xFFFF) theo chuẩn EMVCo
  function crc16(s) {
    let crc = 0xffff;
    for (let i = 0; i < s.length; i++) {
      crc ^= s.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }

  // Bỏ dấu tiếng Việt – nội dung chuyển khoản chỉ nên dùng ký tự ASCII
  const ascii = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9 ]/g, '').slice(0, 25);

  function payload({ bin, account, amount, info }) {
    const merchant = tlv('00', 'A000000727') + tlv('01', tlv('00', bin) + tlv('01', account)) + tlv('02', 'QRIBFTTA');
    let s = tlv('00', '01') + tlv('01', amount ? '12' : '11') + tlv('38', merchant) + tlv('53', '704');
    if (amount) s += tlv('54', String(Math.round(amount)));
    s += tlv('58', 'VN');
    if (info) s += tlv('62', tlv('08', ascii(info)));
    s += '6304';
    return s + crc16(s);
  }

  // Trả về SVG mã QR
  function svg(text) {
    const qr = window.qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    return qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  }

  return { payload, svg, crc16, ascii };
})();
