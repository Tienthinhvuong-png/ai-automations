'use strict';
const { hashPassword } = require('./auth');

const P = (type, title, location, price, unit, icon, rating, attrs, description, featured = 0, stock = 20) =>
  ({ type, title, location, price, unit, icon, rating, attrs, description, featured, stock });

const PRODUCTS = [
  // Khách sạn
  P('hotel', 'Khách sạn Biển Xanh Nha Trang', 'Nha Trang', 1450000, 'đêm', '🏨', 4.6,
    { stars: 4, amenities: ['Hồ bơi', 'Buffet sáng', 'Gần biển', 'Wifi'], room: 'Deluxe hướng biển' },
    'Khách sạn 4 sao ngay mặt đường Trần Phú, view biển toàn cảnh, cách bãi tắm 50m.', 1),
  P('hotel', 'Saigon Riverside Hotel', 'TP. Hồ Chí Minh', 1890000, 'đêm', '🏙️', 4.5,
    { stars: 5, amenities: ['Spa', 'Gym', 'Rooftop bar', 'Đưa đón sân bay'], room: 'Executive' },
    'Khách sạn 5 sao bên sông Sài Gòn, trung tâm Quận 1, phù hợp công tác và nghỉ dưỡng.', 1),
  P('hotel', 'Hanoi Old Quarter Boutique', 'Hà Nội', 980000, 'đêm', '🏮', 4.4,
    { stars: 3, amenities: ['Buffet sáng', 'Wifi', 'Lễ tân 24/7'], room: 'Superior' },
    'Boutique hotel giữa phố cổ, đi bộ 5 phút ra Hồ Gươm.'),
  P('hotel', 'Đà Nẵng Golden Bay Resort', 'Đà Nẵng', 2650000, 'đêm', '🌊', 4.8,
    { stars: 5, amenities: ['Bãi biển riêng', 'Hồ bơi vô cực', 'Spa', 'Kids club'], room: 'Ocean Suite' },
    'Resort 5 sao bãi biển Mỹ Khê, hồ bơi vô cực và nhà hàng hải sản.', 1),
  P('hotel', 'Phú Quốc Sunset Resort', 'Phú Quốc', 3200000, 'đêm', '🌅', 4.7,
    { stars: 5, amenities: ['Villa hồ bơi riêng', 'Buffet sáng', 'Đưa đón sân bay'], room: 'Pool Villa' },
    'Villa hồ bơi riêng ngắm hoàng hôn Bãi Trường.'),
  P('hotel', 'Huế Imperial Hotel', 'Huế', 850000, 'đêm', '🏯', 4.3,
    { stars: 4, amenities: ['Hồ bơi', 'Nhà hàng cung đình', 'Wifi'], room: 'Deluxe' },
    'Gần sông Hương và Đại Nội, ẩm thực cung đình đặc sắc.'),
  // Homestay
  P('homestay', 'Đà Lạt Pine Hill Homestay', 'Đà Lạt', 650000, 'đêm', '🌲', 4.9,
    { guests: 4, amenities: ['Lò sưởi', 'BBQ', 'View đồi thông', 'Bếp riêng'], host: 'Chị Lan' },
    'Nhà gỗ giữa đồi thông, săn mây buổi sáng, BBQ buổi tối.', 1),
  P('homestay', 'Hội An Lantern House', 'Hội An', 550000, 'đêm', '🏮', 4.8,
    { guests: 2, amenities: ['Xe đạp miễn phí', 'Bữa sáng', 'Sân vườn'], host: 'Anh Minh' },
    'Nhà cổ cách phố cổ 800m, miễn phí xe đạp và bữa sáng Cao Lầu.'),
  P('homestay', 'Sapa Cloud Valley', 'Sa Pa', 720000, 'đêm', '⛰️', 4.7,
    { guests: 3, amenities: ['View ruộng bậc thang', 'Tắm lá thuốc', 'Bữa tối'], host: 'Gia đình A Sử' },
    'Homestay người H\'Mông, view thung lũng Mường Hoa.', 1),
  P('homestay', 'Hà Giang Stone House', 'Hà Giang', 450000, 'đêm', '🪨', 4.6,
    { guests: 6, amenities: ['Bữa tối', 'Thuê xe máy', 'Lửa trại'], host: 'Anh Páo' },
    'Nhà trình tường cổ, điểm dừng chân lý tưởng cung đường Hà Giang.'),
  P('homestay', 'Ninh Bình Lotus Bungalow', 'Ninh Bình', 590000, 'đêm', '🪷', 4.7,
    { guests: 2, amenities: ['Hồ bơi', 'Xe đạp', 'View núi đá vôi'], host: 'Chị Hà' },
    'Bungalow giữa đầm sen, gần Tràng An và Hang Múa.'),
  // Tour
  P('tour', 'Tour Hạ Long 2N1Đ ngủ du thuyền', 'Hạ Long', 2890000, 'người', '🛳️', 4.8,
    { days: 2, departure: 'Hà Nội', schedule: 'Thứ 2, 4, 6, CN', includes: ['Du thuyền 5*', 'Ăn 4 bữa', 'Chèo kayak', 'Xe đưa đón'] },
    'Khám phá vịnh Hạ Long - Lan Hạ, ngủ đêm trên du thuyền 5 sao.', 1),
  P('tour', 'Tour Miền Tây 3N2Đ Cần Thơ - Châu Đốc', 'Cần Thơ', 3450000, 'người', '🛶', 4.5,
    { days: 3, departure: 'TP. Hồ Chí Minh', schedule: 'Hàng ngày', includes: ['Chợ nổi Cái Răng', 'Rừng tràm Trà Sư', 'Khách sạn 3*'] },
    'Trải nghiệm sông nước miền Tây, chợ nổi và rừng tràm.'),
  P('tour', 'Tour Đà Nẵng - Hội An - Bà Nà 4N3Đ', 'Đà Nẵng', 5990000, 'người', '🌉', 4.7,
    { days: 4, departure: 'Hà Nội / TP.HCM', schedule: 'Thứ 3, 6', includes: ['Vé máy bay', 'Cáp treo Bà Nà', 'Khách sạn 4*', 'HDV'] },
    'Trọn gói vé máy bay, khách sạn và vé Bà Nà Hills.', 1),
  P('tour', 'Tour Thái Lan Bangkok - Pattaya 5N4Đ', 'Thái Lan', 7490000, 'người', '🛕', 4.4,
    { days: 5, departure: 'TP. Hồ Chí Minh', schedule: 'Thứ 5 hàng tuần', includes: ['Vé máy bay', 'Visa-free', 'Khách sạn 4*', 'Ăn theo chương trình'] },
    'Tour nước ngoài bán chạy nhất, bay thẳng, khách sạn 4 sao.'),
  P('tour', 'Tour Nhật Bản cung đường vàng 6N5Đ', 'Nhật Bản', 28900000, 'người', '🗻', 4.9,
    { days: 6, departure: 'Hà Nội', schedule: 'Mùa hoa anh đào', includes: ['Vé máy bay', 'Visa', 'Tàu cao tốc', 'Khách sạn 4*'] },
    'Tokyo - Phú Sĩ - Kyoto - Osaka, ngắm hoa anh đào.'),
  // Vé máy bay
  P('flight', 'Hà Nội (HAN) → TP.HCM (SGN)', 'TP. Hồ Chí Minh', 1290000, 'vé', '✈️', 4.5,
    { from: 'HAN', to: 'SGN', airline: 'Vietnam Airlines', flight_no: 'VN213', depart: '07:00', arrive: '09:10', class: 'Phổ thông', baggage: '23kg' },
    'Bay thẳng, hành lý ký gửi 23kg.', 1, 60),
  P('flight', 'TP.HCM (SGN) → Hà Nội (HAN)', 'Hà Nội', 1190000, 'vé', '✈️', 4.4,
    { from: 'SGN', to: 'HAN', airline: 'Vietjet Air', flight_no: 'VJ122', depart: '13:30', arrive: '15:40', class: 'Phổ thông', baggage: '7kg xách tay' },
    'Giá rẻ, mua thêm hành lý khi đặt.', 0, 60),
  P('flight', 'Hà Nội (HAN) → Đà Nẵng (DAD)', 'Đà Nẵng', 890000, 'vé', '✈️', 4.6,
    { from: 'HAN', to: 'DAD', airline: 'Bamboo Airways', flight_no: 'QH101', depart: '09:15', arrive: '10:35', class: 'Phổ thông', baggage: '20kg' },
    'Bay thẳng, giờ bay đẹp.', 1, 60),
  P('flight', 'TP.HCM (SGN) → Phú Quốc (PQC)', 'Phú Quốc', 790000, 'vé', '✈️', 4.3,
    { from: 'SGN', to: 'PQC', airline: 'Vietjet Air', flight_no: 'VJ321', depart: '06:10', arrive: '07:10', class: 'Phổ thông', baggage: '7kg xách tay' },
    'Chuyến sáng sớm, tận hưởng trọn ngày ở đảo ngọc.', 0, 60),
  P('flight', 'Hà Nội (HAN) → Đà Lạt (DLI)', 'Đà Lạt', 1050000, 'vé', '✈️', 4.4,
    { from: 'HAN', to: 'DLI', airline: 'Vietnam Airlines', flight_no: 'VN1561', depart: '10:00', arrive: '11:50', class: 'Phổ thông', baggage: '23kg' },
    'Bay thẳng đến thành phố ngàn hoa.', 0, 60),
  P('flight', 'TP.HCM (SGN) → Bangkok (BKK)', 'Thái Lan', 2150000, 'vé', '🌏', 4.5,
    { from: 'SGN', to: 'BKK', airline: 'Thai Airways', flight_no: 'TG551', depart: '11:25', arrive: '13:00', class: 'Phổ thông', baggage: '30kg' },
    'Chặng quốc tế, suất ăn trên máy bay.', 0, 60),
  P('flight', 'Hà Nội (HAN) → Tokyo (NRT)', 'Nhật Bản', 8900000, 'vé', '🌏', 4.8,
    { from: 'HAN', to: 'NRT', airline: 'Vietnam Airlines', flight_no: 'VN310', depart: '23:55', arrive: '07:15', class: 'Phổ thông', baggage: '2 x 23kg' },
    'Bay đêm, đến Tokyo buổi sáng.', 0, 60),
  // Dịch vụ liên quan
  P('service', 'Thuê xe 7 chỗ có tài xế', 'Toàn quốc', 1600000, 'ngày', '🚐', 4.7,
    { kind: 'Thuê xe', detail: 'Xe đời mới, tài xế kinh nghiệm, đã gồm xăng & phí cầu đường nội thành' },
    'Phù hợp gia đình, đoàn nhỏ đi tham quan.', 1, 30),
  P('service', 'Đưa đón sân bay Nội Bài / Tân Sơn Nhất', 'Hà Nội / TP.HCM', 350000, 'lượt', '🚕', 4.8,
    { kind: 'Đưa đón', detail: 'Đón đúng giờ, theo dõi chuyến bay, miễn phí chờ 60 phút' },
    'Đặt trước, giá cố định, không phụ phí.', 0, 100),
  P('service', 'Làm visa du lịch Nhật Bản', 'Toàn quốc', 1800000, 'hồ sơ', '🛂', 4.6,
    { kind: 'Visa', detail: 'Tư vấn hồ sơ, nộp đại sứ quán, tỉ lệ đậu cao' },
    'Hỗ trợ trọn gói, theo dõi hồ sơ online.', 0, 100),
  P('service', 'Bảo hiểm du lịch quốc tế', 'Toàn quốc', 250000, 'người', '🛡️', 4.5,
    { kind: 'Bảo hiểm', detail: 'Chi trả y tế đến 1 tỷ đồng, hành lý, trễ chuyến' },
    'Cấp đơn điện tử ngay sau thanh toán.', 0, 500),
  P('service', 'SIM 4G du lịch Thái Lan / Nhật Bản', 'Quốc tế', 220000, 'sim', '📶', 4.4,
    { kind: 'SIM / eSIM', detail: 'Data tốc độ cao 8 ngày, nhận tại sân bay hoặc eSIM qua email' },
    'Kích hoạt tức thì, không cần đăng ký.', 0, 500),
  P('service', 'Vé công viên giải trí Phú Quốc', 'Phú Quốc', 950000, 'vé', '🎢', 4.7,
    { kind: 'Vé tham quan', detail: 'Vé vào cổng trọn ngày, dùng trong 30 ngày' },
    'Nhận e-ticket QR qua email.', 1, 200),
];

const LISTINGS = [
  ['flight', 'Pass vé HAN → SGN ngày 20/12 (Vietnam Airlines)', 'Hà Nội → TP.HCM', '2026-12-20', 1650000, 1200000, 1,
    { from: 'HAN', to: 'SGN', airline: 'Vietnam Airlines', can_change_name: true }, 'Bận việc đột xuất, vé đổi tên được, hỗ trợ làm thủ tục đổi tên.'],
  ['hotel', 'Voucher 2 đêm resort 5* Nha Trang (Deluxe)', 'Nha Trang', '2027-03-31', 5200000, 3900000, 2,
    { nights: 2, room: 'Deluxe', breakfast: true }, 'Voucher mua dịp khuyến mãi, hạn dùng đến 31/03/2027, áp dụng cả cuối tuần.'],
  ['tour', 'Nhượng suất tour Hạ Long 2N1Đ - 2 người', 'Hạ Long', '2027-01-10', 5780000, 4500000, 1,
    { people: 2 }, 'Suất tour đã thanh toán đủ, công ty hỗ trợ đổi tên miễn phí.'],
  ['homestay', 'Pass phòng homestay Đà Lạt 24-26/12', 'Đà Lạt', '2026-12-24', 1950000, 1500000, 1,
    { nights: 2, guests: 4 }, 'Đặt cho nhóm 4 người dịp Noel nhưng không đi được.'],
  ['event', 'Vé concert Countdown Hà Nội - Hạng VIP', 'Hà Nội', '2026-12-31', 3500000, 2900000, 4,
    { zone: 'VIP', seat: 'Khu A' }, 'Vé điện tử, chuyển nhượng qua app chính thức của BTC.'],
  ['flight', 'Vé SGN → BKK khứ hồi Tết (Thai Airways)', 'TP.HCM → Bangkok', '2027-02-14', 6800000, 5500000, 2,
    { from: 'SGN', to: 'BKK', airline: 'Thai Airways', round_trip: true }, 'Vé khứ hồi 14/02 - 19/02, hành lý 30kg.'],
  ['service', 'Voucher thuê xe tự lái 3 ngày', 'TP. Hồ Chí Minh', '2027-06-30', 2400000, 1700000, 1,
    { kind: 'Thuê xe' }, 'Voucher xe 5 chỗ, nhận xe tại quận 1.'],
  ['event', 'Vé công viên giải trí Nha Trang (2 vé người lớn)', 'Nha Trang', '2027-04-30', 1900000, 1450000, 1,
    { people: 2 }, 'Vé QR chưa kích hoạt, dùng được mọi ngày.'],
];

function seed(db) {
  const has = db.prepare('SELECT COUNT(*) n FROM users').get().n;
  if (has > 0) return false;

  const insUser = db.prepare('INSERT INTO users (name, email, phone, password_hash, role, wallet) VALUES (?,?,?,?,?,?)');
  const admin = insUser.run('Quản trị viên', 'admin@hongphuc.vn', '0900000000', hashPassword('admin123'), 'admin', 0);
  const buyer = insUser.run('Nguyễn Văn Khách', 'khach@hongphuc.vn', '0911111111', hashPassword('khach123'), 'customer', 20000000);
  const seller = insUser.run('Trần Thị Bán', 'ban@hongphuc.vn', '0922222222', hashPassword('ban123'), 'customer', 0);
  void admin;

  const insTx = db.prepare('INSERT INTO wallet_tx (user_id, amount, balance_after, kind, note) VALUES (?,?,?,?,?)');
  insTx.run(buyer.lastInsertRowid, 20000000, 20000000, 'topup', 'Số dư khởi tạo (demo)');

  const insP = db.prepare(`INSERT INTO products
    (type, title, location, description, price, unit, rating, reviews_count, icon, attrs, stock, featured)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  PRODUCTS.forEach((p, i) => insP.run(p.type, p.title, p.location, p.description, p.price, p.unit,
    p.rating, 20 + ((i * 37) % 300), p.icon, JSON.stringify(p.attrs), p.stock, p.featured));

  const insL = db.prepare(`INSERT INTO listings
    (seller_id, category, title, location, use_date, original_price, price, quantity, attrs, description)
    VALUES (?,?,?,?,?,?,?,?,?,?)`);
  for (const l of LISTINGS) {
    const [category, title, location, useDate, orig, price, qty, attrs, desc] = l;
    insL.run(seller.lastInsertRowid, category, title, location, useDate, orig, price, qty, JSON.stringify(attrs), desc);
  }

  const insC = db.prepare('INSERT INTO coupons (code, percent, max_discount, min_total) VALUES (?,?,?,?)');
  insC.run('CHAOMUNG10', 10, 500000, 1000000);
  insC.run('HE2027', 15, 1500000, 5000000);
  return true;
}

module.exports = { seed };

if (require.main === module) {
  const fs = require('node:fs');
  const { open } = require('./db');
  const config = require('./config');
  if (process.argv.includes('--reset') && fs.existsSync(config.dbPath)) {
    for (const f of [config.dbPath, config.dbPath + '-wal', config.dbPath + '-shm']) fs.rmSync(f, { force: true });
  }
  const db = open(config.dbPath);
  console.log(seed(db) ? 'Đã tạo dữ liệu mẫu.' : 'CSDL đã có dữ liệu, bỏ qua.');
}
