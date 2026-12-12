# Nhạc Sĩ AI

Web app một trang để sáng tác ca khúc gốc bằng tiếng Việt.

- **Sáng tác mới**: nhập chủ đề, cảm xúc, thể loại, giọng hát, tempo và tông, rồi AI viết lời có vần, khớp đủ 6 thanh.
- **Phổ nhạc lời có sẵn**: giữ nguyên ý nghĩa, mặc định không sửa chữ nào.
- Kết quả gồm: lời kèm hợp âm (ChordPro), giai điệu dạng ABC notation (hiện bản nhạc, nghe thử, tải .abc/.mid), ghi chú khớp thanh điệu, phối khí, prompt Style và Lyrics cho Suno/Udio.
- Chỉnh sửa tiếp bằng lời nhắn ("điệp khúc bắt tai hơn", "đổi sang bolero"...); các bài đã viết được lưu trong trình duyệt.

Trang chạy dưới dạng artifact trên claude.ai (AI qua capability `sample`, tải file qua `downloads`).
Nếu mở `index.html` trực tiếp, bạn vẫn xem được bài mẫu và nghe thử, nhưng không gọi được AI.
