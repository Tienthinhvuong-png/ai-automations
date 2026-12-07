# Hồng Phúc Booking: nền tảng du lịch và sàn giao dịch vé

Website kiêm ứng dụng di động (PWA) cho việc kinh doanh **khách sạn, homestay, tour lữ hành, vé máy bay và các dịch vụ du lịch đi kèm** (V1). Phiên bản 2 bổ sung **sàn giao dịch mua bán, chuyển nhượng vé** giữa người dùng, tiền được sàn giữ ký quỹ.

- Backend chỉ dùng Node.js (`node:http`, `node:sqlite`, `node:crypto`) và **không cần cài thêm thư viện nào**.
- Frontend là một trang SPA viết bằng JavaScript thuần, responsive. Trên điện thoại có thể “Thêm vào màn hình chính” để dùng như app, có thanh tab dưới và cache offline.

## Tài liệu

- **Tài liệu kỹ thuật** (kiến trúc, sơ đồ CSDL, trạng thái đơn, 55 API, PWA, triển khai, hướng dẫn sử dụng): [`docs/hong-phuc-booking-tai-lieu-ky-thuat.pdf`](docs/hong-phuc-booking-tai-lieu-ky-thuat.pdf) · [HTML](docs/hong-phuc-booking-tai-lieu-ky-thuat.html)
- **Sơ đồ cơ sở dữ liệu**: [`docs/db-diagram.svg`](docs/db-diagram.svg) (sinh lại bằng `python3 docs/erd.py`)
- **Tài liệu giới thiệu**: [`docs/hong-phuc-booking.pdf`](docs/hong-phuc-booking.pdf) (A4 ngang) · [HTML](docs/hong-phuc-booking.html)
- Dựng lại cả hai tài liệu: `node docs/build.js`

![Sơ đồ cơ sở dữ liệu](docs/db-diagram.svg)

## Bản demo chạy trong trình duyệt

[`demo/hong-phuc-booking-demo.html`](demo/hong-phuc-booking-demo.html) là một file HTML duy nhất chứa toàn bộ giao diện và một máy chủ giả lập (`demo/mock-api.js`) trả lời đủ 55 API với cùng quy tắc nghiệp vụ, nên mở bằng trình duyệt là dùng được ngay, không cần Node.js. Dữ liệu chỉ lưu trên trình duyệt của người xem; thanh trên cùng có nút đăng nhập nhanh theo vai trò và nút khôi phục dữ liệu mẫu.

- Dựng lại sau khi sửa `public/` hoặc `server/`: `node demo/build.js` (dữ liệu mẫu và hàm kiểm tra được lấy trực tiếp từ `server/seed.js`, `server/http.js`).
- Bộ test API cũng đã chạy đạt 12/12 trên máy chủ giả lập này.

## Chạy thử

Yêu cầu Node.js 22.13 trở lên.

```bash
cd travel-platform
npm start            # http://localhost:3000
npm test             # 12 bài kiểm thử API cho các luồng V1 và V2
npm run seed         # xoá CSDL và tạo lại dữ liệu mẫu
```

Tài khoản demo:

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Khách hàng (ví có sẵn 20 triệu) | khach@hongphuc.vn | khach123 |
| Người bán trên sàn vé | ban@hongphuc.vn | ban123 |
| Quản trị | admin@hongphuc.vn | admin123 |

Mã giảm giá mẫu: `CHAOMUNG10` (giảm 10%, tối đa 500k, cho đơn từ 1 triệu) và `HE2027` (giảm 15%).

## Tính năng

### V1: Kinh doanh dịch vụ du lịch
- **5 nhóm sản phẩm**: khách sạn, homestay, tour (trong và ngoài nước), vé máy bay, dịch vụ đi kèm (thuê xe, đưa đón sân bay, visa, bảo hiểm, SIM, vé tham quan).
- **Tìm kiếm và lọc** theo loại, điểm đến, khoảng giá, chặng bay (mã sân bay đi và đến). Sắp xếp theo giá hoặc theo đánh giá.
- **Trang chi tiết**: tiện ích, lịch trình, đánh giá, sản phẩm liên quan. Giá được tính theo số đêm × số phòng, hoặc số khách/vé.
- **Giỏ hàng**: một đơn có thể gộp nhiều dịch vụ, ví dụ vé máy bay + khách sạn + đưa đón.
- **Thanh toán**: ví Hồng Phúc Booking, thẻ/QR (cổng giả lập), chuyển khoản (admin xác nhận khi nhận tiền), hoặc trả tại nơi lưu trú.
- **Mã giảm giá**, **huỷ đơn có hoàn tiền vào ví**, hoàn lại tồn kho vé/tour khi huỷ.
- **Đánh giá**: chỉ khách đã đặt và thanh toán mới được viết.
- **Ví điện tử**: nạp tiền, rút tiền, xem lịch sử giao dịch.

### V2: Sàn giao dịch mua bán vé (C2C, có ký quỹ)
- Đăng bán hoặc pass lại **vé máy bay, voucher khách sạn, phòng homestay, suất tour, vé sự kiện, voucher dịch vụ**.
- **Mua ngay** hoặc **trả giá**: người bán đồng ý thì người mua thanh toán theo giá đã thương lượng.
- **Ký quỹ (escrow)**:
  1. Người mua thanh toán, sàn giữ tiền (`paid_escrow`).
  2. Người bán gửi thông tin vé như mã đặt chỗ hay e-ticket (`delivered`).
  3. Người mua xác nhận đã nhận vé, sàn giải ngân cho người bán sau khi trừ **phí sàn 5%** (`completed`).
  4. Nếu có vấn đề, người mua **khiếu nại** (`disputed`) và admin quyết định hoàn tiền hoặc giải ngân.
  5. Người bán có thể huỷ trước khi giao vé, tiền được hoàn ngay cho người mua.
  6. Nếu người mua không phản hồi sau 3 ngày kể từ khi nhận vé, hệ thống tự động giải ngân.
- **Chống đầu cơ**: tin đăng có giá bán cao hơn giá gốc phải được admin duyệt.
- **Chat trong đơn hàng**, **đánh giá người bán**, trang hồ sơ người bán (điểm uy tín, số giao dịch thành công).

### Trang quản trị
- Tổng quan doanh thu V1 (theo ngày, theo loại dịch vụ) và chỉ số sàn V2 (GMV, doanh thu phí, tiền đang ký quỹ, khiếu nại).
- Quản lý đơn đặt chỗ (xác nhận thanh toán, hoàn thành, huỷ), thêm, sửa hoặc ẩn sản phẩm.
- Duyệt hoặc từ chối tin đăng trên sàn, xử lý khiếu nại, xem danh sách người dùng.

## Cấu trúc

```
travel-platform/
├── server/
│   ├── index.js         # HTTP server, định tuyến, phục vụ file tĩnh, tự giải ngân định kỳ
│   ├── db.js            # Schema SQLite và helper transaction
│   ├── seed.js          # Dữ liệu mẫu
│   ├── config.js        # Cấu hình qua biến môi trường
│   ├── auth.js          # Băm mật khẩu (scrypt), sinh token
│   ├── wallet.js        # Ghi sổ ví
│   ├── http.js          # Router, kiểm tra dữ liệu đầu vào
│   └── routes/
│       ├── core.js      # V1: tài khoản, sản phẩm, đặt chỗ, thanh toán, ví
│       ├── market.js    # V2: tin đăng, trả giá, đơn ký quỹ, khiếu nại
│       └── admin.js     # Quản trị
├── public/              # SPA + PWA (index.html, app.js, styles.css, sw.js, manifest)
└── test/api.test.js     # Kiểm thử end-to-end qua HTTP
```

## Cài lên điện thoại (PWA)

Ứng dụng đạt đủ tiêu chí cài đặt của Chrome (manifest, biểu tượng 192/512 và maskable, service worker) và mở lại được trang chủ, sàn vé khi mất mạng. Điều kiện bắt buộc: website phải chạy qua **HTTPS** trên tên miền thật.

- Android (Chrome): mở website → bấm thanh “Cài ứng dụng” hoặc menu ⋮ → *Cài đặt ứng dụng*.
- iPhone (Safari): nút Chia sẻ → *Thêm vào MH chính*.
- Trang `/#/install` trong app hướng dẫn từng bước. Khi phát hành bản mới, tăng `VERSION` trong `public/sw.js`.

## Triển khai

```bash
# VPS có Docker, bản ghi DNS A của tên miền trỏ về VPS
DOMAIN=booking.tenmien.vn DEMO_PAYMENTS=false docker compose up -d --build
curl https://booking.tenmien.vn/api/health
docker compose exec app node server/backup.js   # sao lưu khi đang chạy
```

Caddy tự xin chứng chỉ HTTPS. Dữ liệu nằm trong volume `app-data`. Có sẵn `render.yaml` để triển khai lên Render (Blueprint, cần gói có disk). Chạy không Docker: `npm start` phía sau Nginx/Caddy, sao lưu bằng `npm run backup`.

## Cấu hình (biến môi trường)

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | 3000 | Cổng HTTP |
| `DB_PATH` | `data/hongphuc.db` | File SQLite |
| `MARKET_FEE_PERCENT` | 5 | Phí sàn (%) người bán chịu |
| `AUTO_RELEASE_DAYS` | 3 | Số ngày tự động giải ngân |
| `DEMO_PAYMENTS` | true | Bật nạp ví và cổng thẻ giả lập. Đặt `false` khi chạy thật |

## Trước khi đưa vào kinh doanh thật

Bản này chạy được đầy đủ luồng nghiệp vụ, nhưng một số phần vẫn là **giả lập** và cần thay trước khi nhận tiền thật:
1. **Cổng thanh toán**: thay `POST /api/bookings/:id/pay` và `/api/wallet/topup` bằng VNPay, MoMo hoặc Stripe (xác minh chữ ký qua IPN/webhook). Đặt `DEMO_PAYMENTS=false`.
2. **Rút tiền**: hiện số dư bị trừ ngay. Bản thật cần hàng đợi duyệt chi và chuyển khoản qua API ngân hàng.
3. **Kết nối nhà cung cấp**: vé máy bay qua GDS hoặc API hãng bay, phòng khách sạn qua channel manager. Hiện dữ liệu được nhập tay trong trang quản trị.
4. **Pháp lý**: giấy phép lữ hành, đại lý vé máy bay, điều khoản sàn TMĐT (Nghị định 52/2013, 85/2021), KYC người bán, hoá đơn điện tử.
5. **Vận hành**: HTTPS, sao lưu CSDL, gửi email/SMS xác nhận, giới hạn tần suất đăng nhập. Khi tải tăng, chuyển SQLite sang PostgreSQL.
