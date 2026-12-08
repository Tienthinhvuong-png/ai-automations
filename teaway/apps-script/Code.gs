/**
 * TEAWAY – nhận đơn hàng từ website vào Google Sheets.
 * Cách dùng:
 * 1. Tạo Google Sheet mới, đặt tên trang tính là "DonHang".
 * 2. Tiện ích mở rộng > Apps Script, dán toàn bộ file này, bấm Lưu.
 * 3. Triển khai > Tùy chọn triển khai mới > Ứng dụng web:
 *    Thực thi với tư cách: Tôi; Ai có quyền truy cập: Bất kỳ ai.
 * 4. Sao chép URL ứng dụng web, dán vào donHangEndpoint trong js/config.js.
 */
function doPost(e) {
  const o = JSON.parse(e.postData.contents);
  const sh = SpreadsheetApp.getActive().getSheetByName("DonHang");
  if (sh.getLastRow() === 0) {
    sh.appendRow(["Thời gian", "Mã đơn", "Khách hàng", "Điện thoại", "Địa chỉ", "Sản phẩm",
      "Tạm tính", "Phí giao", "Tổng", "Thanh toán", "Ghi chú", "Trạng thái"]);
  }
  const items = (o.items || []).map(i => i.ten + " (" + i.quyCach + ") x" + i.sl).join("\n");
  sh.appendRow([new Date(o.time), o.code, o.name, "'" + o.phone, o.address, items,
    o.sub, o.ship, o.total, o.pay === "QR" ? "Chuyển khoản" : "COD", o.note, "Mới"]);
  // Bỏ dấu // dòng dưới để nhận email mỗi khi có đơn mới:
  // MailApp.sendEmail("email-cua-ban@gmail.com", "Đơn mới " + o.code, items + "\nTổng: " + o.total);
  return ContentService.createTextOutput("ok");
}
