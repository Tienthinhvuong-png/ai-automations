/*
 * CẤU HÌNH CỬA HÀNG – LÉMAN COFFEE BUS
 * Chủ quán chỉ cần sửa file này (và data/menu.js), không phải đụng vào code.
 * Các giá trị dưới đây đang là GIÁ TRỊ MẪU – thay bằng thông tin thật trước khi chạy.
 */
window.LEMAN_CONFIG = {
  brand: 'LÉMAN COFFEE BUS',

  // Hotline và Zalo (chỉ chữ số). ĐANG LÀ SỐ MẪU.
  hotline: '0900000000',
  zalo: '0900000000',
  facebook: 'https://facebook.com/',

  // Tài khoản nhận chuyển khoản để tạo mã VietQR.
  // bin: mã ngân hàng theo chuẩn Napas (VD: Vietcombank 970436, Techcombank 970407,
  // MB 970422, ACB 970416, BIDV 970418, VietinBank 970415, TPBank 970423).
  // ĐANG LÀ TÀI KHOẢN MẪU – KHÔNG chuyển tiền vào.
  bank: {
    bin: '970436',
    bankName: 'Vietcombank',
    account: '0000000000',
    accountName: 'CONG TY LEMAN COFFEE BUS'
  },

  // Đường dẫn Web App của Google Apps Script (xem apps-script/HUONG-DAN.md).
  // Để trống = chế độ thử: đơn chỉ hiện trên máy khách, không gửi về quán.
  orderEndpoint: '',

  // Thời gian chuẩn bị món tối thiểu (phút)
  prepMinutes: 10,

  // Tên miền chính thức (dùng cho SEO, chia sẻ)
  siteUrl: 'https://lemancoffeebus.vn'
};
