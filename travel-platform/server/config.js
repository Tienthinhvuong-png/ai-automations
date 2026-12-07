'use strict';
const path = require('node:path');

module.exports = {
  port: Number(process.env.PORT || 3000),
  dbPath: process.env.DB_PATH || path.join(__dirname, '..', 'data', 'viettrip.db'),
  // Phí sàn giao dịch (V2) tính trên giá trị đơn, người bán chịu
  marketFeePercent: Number(process.env.MARKET_FEE_PERCENT || 5),
  // Số ngày tự động giải ngân cho người bán nếu người mua không xác nhận / khiếu nại
  autoReleaseDays: Number(process.env.AUTO_RELEASE_DAYS || 3),
  sessionDays: 30,
  // Chế độ demo: cho phép nạp ví ảo & cổng thanh toán giả lập
  demoPayments: process.env.DEMO_PAYMENTS !== 'false',
};
