# TEAWAY – Đạo Trà · Website & App bán hàng

Cửa hàng online (cấp B: web + PWA cài lên điện thoại) cho thương hiệu **TEAWAY – Đạo Trà**.
Không cần máy chủ, không cần cơ sở dữ liệu, chi phí vận hành gần như 0đ (chỉ tốn tên miền).

## Tính năng
- Trang chủ có video đồi chè, biểu tượng vòng tre, slogan "Đạo trong từng chén trà".
- Danh mục 4 vị trà (xanh, trắng, ô long, hồng trà) + hộp quà, mỗi sản phẩm có nhiều quy cách.
- Chi tiết sản phẩm: mô tả, hương vị, cách pha, chọn quy cách, số lượng, Mua ngay.
- Giỏ hàng lưu trong trình duyệt, tự tính phí giao/miễn phí giao.
- Đặt hàng: kiểm tra họ tên, số điện thoại Việt Nam, địa chỉ.
- Thanh toán **VietQR** (mã QR tạo ngay trên trang, đã điền số tiền và mã đơn; quét bằng mọi app ngân hàng) hoặc **COD**.
- Đơn tự ghi vào **Google Sheets** (tùy chọn) + nút gửi đơn qua **Zalo**.
- Ý nghĩa logo, hành trình trà, bảng pha trà, chính sách, câu hỏi thường gặp, liên hệ, nút Zalo/Gọi nổi.
- PWA: cài lên màn hình điện thoại như app, mở nhanh, dùng được khi mạng yếu.
- SEO: title/description, Open Graph (chia sẻ Facebook/Zalo có ảnh), schema.org, sitemap, robots.

## Cấu trúc
```
index.html            Trang chính
css/style.css         Giao diện (bảng màu thương hiệu ở đầu file)
js/config.js          ← SỬA: hotline, Zalo, ngân hàng, phí giao, link Google Sheets
data/products.js      ← SỬA: sản phẩm, giá, mô tả, ảnh
js/app.js             Logic giỏ hàng, đặt hàng, VietQR
js/vendor/qrcode.js   Thư viện tạo mã QR (MIT, Kazuhiko Arase)
apps-script/Code.gs   Mã nhận đơn vào Google Sheets
assets/               Logo, icon app, ảnh sản phẩm, video
manifest.webmanifest, sw.js   PWA
```

## Việc cần làm trước khi mở bán
1. `js/config.js`: thay hotline, Zalo, email, địa chỉ, **số tài khoản ngân hàng** (đang là dữ liệu mẫu).
2. `data/products.js`: thay **giá mẫu** bằng giá thật, chỉnh mô tả/quy cách.
3. Ảnh sản phẩm hiện được cắt từ brand board (độ phân giải thấp). Nên chụp ảnh lon/hộp thật nền sạch, xuất WebP ~800px, đặt vào `assets/img/` cùng tên.
4. Nhận đơn vào Google Sheets: làm theo hướng dẫn trong `apps-script/Code.gs`, dán URL vào `donHangEndpoint`.
5. Đổi `teaway.vn` trong `robots.txt`, `sitemap.xml` thành tên miền thật.

## Chạy thử trên máy
```
cd teaway
python3 -m http.server 8000
```
Mở http://localhost:8000

## Đưa lên mạng (miễn phí)
**Cloudflare Pages / Netlify:** đăng nhập → tạo site mới → kéo thả thư mục `teaway` → nhận link `https://...`.
Gắn tên miền riêng trong mục Custom domain; HTTPS được bật tự động.

## Pháp lý (tham khảo, nên hỏi chuyên gia)
Website bán hàng tại Việt Nam thường phải thông báo với Bộ Công Thương (online.gov.vn), công khai thông tin
doanh nghiệp, chính sách bảo mật, đổi trả, vận chuyển, và tuân thủ quy định bảo vệ dữ liệu cá nhân khi thu số điện thoại,
địa chỉ khách. Kiểm tra quy định hiện hành trước khi mở bán.
