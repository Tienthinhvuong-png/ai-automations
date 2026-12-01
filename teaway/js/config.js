/* ==========================================================
   CẤU HÌNH CỬA HÀNG TEAWAY – sửa file này, không cần sửa code
   Các giá trị đánh dấu MẪU phải thay bằng thông tin thật
   trước khi đưa website lên mạng.
   ========================================================== */
window.TEAWAY_CONFIG = {
  tenCuaHang: "TEAWAY – Đạo Trà",
  hotline: "0900 000 000",          // MẪU: số hotline thật
  zalo: "0900000000",               // MẪU: số Zalo (viết liền)
  email: "lienhe@teaway.vn",        // MẪU
  diaChi: "Cửa hàng TEAWAY, (địa chỉ thật)", // MẪU
  gioMoCua: "8:00 – 21:00 mỗi ngày",

  // Chuyển khoản VietQR. Mã BIN ngân hàng: Vietcombank 970436, Techcombank 970407,
  // MB 970422, BIDV 970418, VietinBank 970415, ACB 970416, Agribank 970405, TPBank 970423
  nganHang: {
    bin: "970436",                  // MẪU
    tenNganHang: "Vietcombank",     // MẪU
    soTaiKhoan: "0123456789",       // MẪU
    chuTaiKhoan: "CONG TY TEAWAY"   // MẪU
  },

  // Phí giao hàng (đồng)
  phiGiaoHang: 30000,
  mienPhiTu: 500000,                // đơn từ mức này được miễn phí giao

  // Đường dẫn Google Apps Script (xem apps-script/Code.gs) để đơn tự ghi vào Google Sheets.
  // Để trống: đơn vẫn hiển thị xác nhận và khách gửi đơn qua Zalo.
  donHangEndpoint: ""
};
