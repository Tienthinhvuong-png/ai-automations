/**
 * NHẬN ĐƠN HÀNG LÉMAN COFFEE BUS VÀO GOOGLE SHEETS
 * Dán file này vào Google Apps Script của bảng tính (Tiện ích mở rộng → Apps Script),
 * rồi Triển khai → Ứng dụng web. Xem HUONG-DAN.md.
 */
const SHEET_NAME = 'Don hang';
const NOTIFY_EMAIL = ''; // Email nhận thông báo đơn mới, VD 'chuquan@gmail.com'. Để trống = không gửi.
const HEADERS = ['Thời gian', 'Mã đơn', 'Khách', 'Điện thoại', 'Điểm lấy', 'Giờ lấy', 'Thanh toán', 'Món', 'Tổng (đ)', 'Ghi chú', 'Trạng thái', 'Đã nhận tiền'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const o = JSON.parse(e.postData.contents);
    if (!o || !o.code || !o.phone || !Array.isArray(o.items) || !o.items.length) throw new Error('Đơn không hợp lệ');
    if (!/^0(3|5|7|8|9)\d{8}$/.test(o.phone)) throw new Error('Số điện thoại không hợp lệ');

    const items = o.items.slice(0, 50).map(i => `${Number(i.qty)} × ${i.name}${i.opts ? ' (' + i.opts + ')' : ''} = ${Number(i.total)}`).join('\n');
    const sh = sheet_();
    sh.appendRow([
      new Date(), safe_(o.code), safe_(o.name), "'" + o.phone, safe_(o.store), safe_(o.pickup),
      o.pay === 'qr' ? 'Chuyển khoản QR' : 'Tiền mặt', safe_(items), Number(o.total) || 0, safe_(o.note), 'Mới', false
    ]);
    sh.getRange(sh.getLastRow(), 12).insertCheckboxes();

    if (NOTIFY_EMAIL) {
      MailApp.sendEmail(NOTIFY_EMAIL, `[Léman] Đơn mới ${o.code} – ${o.store}`,
        `${o.name} – ${o.phone}\nLấy tại: ${o.store}, ${o.pickup}\n\n${items}\n\nTổng: ${o.total}đ (${o.pay === 'qr' ? 'Chuyển khoản' : 'Tiền mặt'})\nGhi chú: ${o.note || '-'}`);
    }
    return json_({ ok: true, code: o.code });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

// Mở link Web App trên trình duyệt để kiểm tra script đang chạy
function doGet() {
  return json_({ ok: true, service: 'leman-orders' });
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#0e5e6f').setFontColor('#ffffff');
    sh.getRange('K2:K').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Mới', 'Đang pha', 'Đã giao', 'Đã hủy']).build());
  }
  return sh;
}

// Chống chèn công thức vào bảng tính (=, +, -, @ ở đầu ô) và giới hạn độ dài
function safe_(v) {
  const s = String(v == null ? '' : v).slice(0, 1000);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
