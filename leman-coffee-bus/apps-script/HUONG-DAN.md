# Nhận đơn hàng vào Google Sheets (miễn phí)

1. Vào sheets.google.com, tạo bảng tính mới, đặt tên `Léman – Đơn hàng`.
2. Menu **Tiện ích mở rộng → Apps Script**. Xóa code có sẵn, dán toàn bộ nội dung file `Code.gs`.
3. (Tùy chọn) Điền email nhận thông báo đơn mới vào dòng `NOTIFY_EMAIL`.
4. Bấm **Triển khai → Tùy chọn triển khai mới → chọn loại: Ứng dụng web**.
   - Thực thi dưới dạng: **Tôi**
   - Người có quyền truy cập: **Bất kỳ ai**
5. Bấm Triển khai, cấp quyền khi Google hỏi. Sao chép **URL ứng dụng web** (dạng `https://script.google.com/macros/s/.../exec`).
6. Mở `config.js`, dán URL vào `orderEndpoint: '...'`, lưu và đưa lại lên hosting.
7. Đặt thử một đơn trên website: một dòng mới sẽ xuất hiện ở trang tính **Don hang**.

**Vận hành tại xe:** nhân viên mở bảng tính trên điện thoại/máy tính bảng, đổi cột *Trạng thái* (Mới → Đang pha → Đã giao), tích *Đã nhận tiền* sau khi đối chiếu app ngân hàng (nội dung chuyển khoản chứa mã đơn).

> Lưu ý: luôn đối chiếu số tiền thực nhận trong app ngân hàng với cột *Tổng* trước khi giao món. Mỗi lần sửa `Code.gs` phải **Triển khai → Quản lý triển khai → Chỉnh sửa → Phiên bản mới** thì thay đổi mới có hiệu lực.
