# Léman Coffee Bus – Website & App đặt món

Web app (PWA) cho chuỗi xe cà phê **LÉMAN COFFEE BUS**: giới thiệu thương hiệu, menu, đặt món mang đi, chọn điểm bán và giờ lấy, thanh toán VietQR hoặc tiền mặt. Khách có thể **cài lên màn hình điện thoại như một app**, không cần App Store/Google Play.

## Brief dự án (theo giả định đã thống nhất)

| Mục | Nội dung |
|---|---|
| Mục tiêu | Giới thiệu thương hiệu, tìm xe gần nhất, đặt món trước rồi đến lấy |
| Khách hàng | Người trẻ 18–35, dùng điện thoại, mua mang đi |
| Cấp giải pháp | **B – Cửa hàng nhẹ + PWA**: chi phí vận hành gần 0đ (hosting tĩnh miễn phí + Google Sheets), chỉ trả tiền tên miền |
| Đã có | Hero, menu 6 danh mục, tùy chọn size/đá/đường/topping, giỏ hàng lưu trên máy, đặt món, kiểm tra SĐT Việt Nam, khung giờ lấy theo giờ mở cửa, VietQR tạo đúng số tiền + mã đơn, đơn về Google Sheets + email, danh sách điểm bán, câu chuyện, hỏi đáp/chính sách, SEO, cài app (PWA) |
| Để sau (cấp C) | Tài khoản khách & tích điểm, giao hàng, cổng thanh toán tự xác nhận (PayOS/VNPay/MoMo), trang quản trị riêng từng xe |
| Nghiệm thu | Đặt xong trong 3 bước (chọn món → thông tin → thanh toán); hoạt động ở màn hình 375px; không lỗi console; tổng tiền đúng |

## Cấu trúc

```
index.html            Trang chính
css/style.css         Giao diện: nền vàng kim sẫm ánh bóng #c99a2a, xanh rừng #0c4727 theo logo, xanh xám #94b8b4; font Be Vietnam Pro
config.js             ← SỬA: hotline, Zalo, tài khoản ngân hàng, link nhận đơn
data/menu.js          ← SỬA: món, giá, topping, điểm bán, giờ mở cửa
js/app.js             Logic giỏ hàng, đặt món
js/vietqr.js          Tạo mã VietQR chuẩn EMVCo/NAPAS (không gọi dịch vụ ngoài)
js/vendor/qrcode.js   Thư viện vẽ QR (MIT)
manifest.webmanifest, sw.js          PWA (cài lên điện thoại, mở nhanh, xem menu khi mạng yếu)
icons/                Logo (logo-256.webp), icon app 180/192/512, favicon, ảnh chia sẻ og.png
brand/logo-goc-1024.png  Logo gốc nền trong suốt (in ấn, mạng xã hội)
robots.txt, sitemap.xml               SEO
apps-script/          Nhận đơn vào Google Sheets (xem HUONG-DAN.md)
```

## Trước khi ra mắt – việc chủ quán cần làm

- [ ] `config.js`: thay hotline, Zalo, **tài khoản ngân hàng thật** (đang là tài khoản mẫu 0000000000), mã BIN ngân hàng.
- [ ] `data/menu.js`: thay menu, giá, địa chỉ, giờ mở cửa, link Google Maps thật của từng xe.
- [ ] Ảnh món thật: chụp nền sáng, xuất WebP ~800px, bỏ vào `images/`, thêm `img: 'images/ten.webp'` cho từng món.
- [ ] Cài nhận đơn Google Sheets (`apps-script/HUONG-DAN.md`), dán link vào `orderEndpoint`.
- [ ] Viết lại đoạn “Câu chuyện”, xác nhận chính sách đổi/hủy/hoàn tiền trong phần Hỏi đáp.
- [ ] Chân trang: tên doanh nghiệp, mã số thuế, địa chỉ đăng ký kinh doanh.
- [ ] Đổi tên miền `lemancoffeebus.vn` trong `index.html`, `config.js`, `robots.txt`, `sitemap.xml` thành tên miền thật.
- [ ] Mỗi lần sửa menu: tăng `VERSION` trong `sw.js` (VD `leman-v2`) để khách đã cài app nhận bản mới.

## Đưa lên mạng (miễn phí)

1. Mua tên miền `.vn` hoặc `.com` tại nhà đăng ký uy tín.
2. Tạo tài khoản Cloudflare Pages (hoặc Netlify). Chọn **Upload assets**, kéo thả cả thư mục `leman-coffee-bus`.
3. Trong mục **Custom domains**, gắn tên miền và làm theo hướng dẫn trỏ DNS. HTTPS được bật tự động (bắt buộc để cài app PWA).
4. Mở web trên điện thoại. Android: bấm “Cài app lên điện thoại”. iPhone: Safari → Chia sẻ → Thêm vào MH chính.

Chạy thử trên máy: `python3 -m http.server` trong thư mục này, mở http://localhost:8000.

## Pháp lý (tham khảo, nên hỏi luật sư/kế toán)

- Website có chức năng đặt hàng thường phải **thông báo với Bộ Công Thương** qua online.gov.vn (Nghị định 52/2013/NĐ-CP, sửa đổi bởi Nghị định 85/2021/NĐ-CP). Kiểm tra lại quy định hiện hành trước khi ra mắt.
- Phải có thông tin doanh nghiệp, chính sách bảo mật, đổi trả/hoàn tiền trên website.
- Thu tên và số điện thoại là dữ liệu cá nhân: chỉ dùng cho đơn hàng, có thông báo đồng ý (đã có dưới nút Đặt món). Tham khảo Nghị định 13/2023/NĐ-CP và Luật Bảo vệ dữ liệu cá nhân.

## Kiểm thử đã chạy (Chromium, 375px và 1280px)

| Hạng mục | Kết quả |
|---|---|
| Bố cục điện thoại 375px, không tràn ngang | Đạt |
| Chọn món + size L + topping, số lượng 2 → 102.000đ; thêm croissant → 131.000đ | Đạt |
| Tăng/giảm số lượng trong giỏ | Đạt |
| Bỏ trống tên, SĐT sai → báo lỗi rõ; `+84 912 345 678` → chuẩn hóa `0912345678` | Đạt |
| Khung giờ lấy theo giờ mở cửa, hết giờ chuyển sang ngày mai | Đạt |
| CRC16 VietQR khớp chuẩn (`123456789` → `29B1`) | Đạt |
| Đặt xong → giỏ trống, hiện mã đơn + QR đúng số tiền | Đạt |
| Lỗi console | Không có |
| Khóa bí mật trong code trình duyệt | Không có |
