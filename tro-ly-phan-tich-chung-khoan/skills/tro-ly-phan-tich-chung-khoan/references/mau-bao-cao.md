# Mẫu báo cáo

Giữ cấu trúc, bỏ mục không có dữ liệu thay vì điền bừa. Mỗi bảng số liệu ghi nguồn và thời điểm ở dưới.

---

## Mẫu A — Báo cáo thị trường (ngày / tuần)

```markdown
# Báo cáo thị trường chứng khoán — <ngày/tuần>

**Tóm tắt (3–5 dòng):** <Nhận định chính, pha thị trường, hành động khuyến nghị: tỷ trọng cổ phiếu X%>

## 1. Thế giới
| Chỉ số / tài sản | Giá trị | % ngày | % tuần | Ghi chú |
|---|---|---|---|---|
| S&P 500 / Nasdaq / Dow | | | | |
| Nikkei / Hang Seng / Shanghai / KOSPI | | | | |
| UST 10 năm / DXY | | | | |
| Dầu Brent / Vàng / Thép HRC TQ | | | | |
**Sự kiện chính:** <Fed, dữ liệu vĩ mô, địa chính trị, thuế quan> → **Tác động tới VN:** <kênh truyền dẫn, ngành hưởng lợi/bất lợi>

## 2. Thị trường Việt Nam
| Chỉ số | Điểm | % | Thanh khoản (tỷ đồng) | So TB 20 phiên |
|---|---|---|---|---|
- Độ rộng: <số mã tăng/giảm/đứng giá>
- Khối ngoại: <mua/bán ròng, mã chính>; Tự doanh: <…>
- Ngành dẫn dắt / kéo lùi: <…>; Cổ phiếu tác động mạnh nhất tới chỉ số: <…>

## 3. Vĩ mô Việt Nam
| Yếu tố | Số liệu mới nhất | Đánh giá (+/0/–) |
|---|---|---|
| Lãi suất liên ngân hàng / huy động 12T | | |
| Tỷ giá USD/VND | | |
| Tín dụng / CPI / PMI / FDI | | |
| Chính sách mới | | |

## 4. Phân tích kỹ thuật VN-Index
- Xu hướng: <so với MA20/50/200>; Pha: <tăng giá/tích lũy/phân phối/giảm giá>
- Hỗ trợ: <…>; Kháng cự: <…>; RSI: <…>; MACD: <…>; Số phiên phân phối 25 phiên: <…>

## 5. Kịch bản
| Kịch bản | Xác suất | Diễn biến | Tín hiệu nhận biết | Hành động |
|---|---|---|---|---|
| Tích cực | | | | |
| Cơ sở | | | | |
| Tiêu cực | | | | |

## 6. Chiến lược & cơ hội
- Tỷ trọng cổ phiếu khuyến nghị: <…> (thận trọng / cân bằng / mạo hiểm)
- Ngành ưu tiên: <…>; Ngành tránh: <…>
- Mã theo dõi (bảng ở Mẫu C)

## 7. Lịch sự kiện sắp tới
| Ngày | Sự kiện | Mức ảnh hưởng |

## Nguồn
<danh sách nguồn + thời điểm truy cập>

## Lưu ý
Báo cáo do trợ lý AI tổng hợp từ nguồn công khai, chỉ mang tính tham khảo, không phải khuyến nghị đầu tư cá nhân hay tư vấn đầu tư được cấp phép. Dữ liệu có thể chậm hoặc sai sót; nhà đầu tư cần kiểm tra lại và tự chịu trách nhiệm với quyết định của mình. Đầu tư chứng khoán có rủi ro mất vốn.
```

---

## Mẫu B — Phân tích một mã cổ phiếu

```markdown
# <MÃ> — <Tên doanh nghiệp> | <Sàn> | <Ngành> — <ngày>

**Khuyến nghị:** <MUA / THEO DÕI / NẮM GIỮ / BÁN> — Giá hiện tại <…> | Vùng mua <…> | Cắt lỗ <…> | Mục tiêu <…/…> | R:R <…> | Khung TG <…>
**Điểm:** Cơ bản <x/100> · Kỹ thuật <y/100>

## 1. Luận điểm đầu tư (3 ý)
## 2. Hoạt động kinh doanh & vị thế ngành
## 3. Kết quả kinh doanh
| Chỉ tiêu | Q gần nhất | Cùng kỳ | % | 4 quý gần nhất | Kế hoạch năm | % hoàn thành |
## 4. Chỉ số tài chính & định giá
| P/E | P/B | ROE | ROA | Nợ vay/VCSH | Biên LN gộp | Cổ tức | So ngành |
Định giá mục tiêu: <phương pháp 1> → <giá>; <phương pháp 2> → <giá>; khoảng giá trị <thấp – cơ sở – cao>
## 5. Phân tích kỹ thuật
Xu hướng, hỗ trợ/kháng cự, chỉ báo (kết quả `chi_bao_ky_thuat.py`), khối lượng, RS so với VN-Index.
## 6. Chất xúc tác & rủi ro
## 7. Kế hoạch giao dịch (kết quả `quan_tri_von.py`)
## 8. Điều kiện vô hiệu hóa luận điểm
## Nguồn · Lưu ý
```

---

## Mẫu C — Bảng gợi ý mã

```markdown
| Mã | Sàn | Ngành | Giá (ngày) | Luận điểm | Vùng mua | Cắt lỗ | MT1 / MT2 | R:R | Tỷ trọng | Khung TG | Rủi ro chính | CB/KT |
|---|---|---|---|---|---|---|---|---|---|---|---|---|

**Danh sách theo dõi:** <mã — điều kiện kích hoạt mua>
**Danh sách tránh:** <mã — lý do>
```

---

## Mẫu D — Chiến lược đầu tư / đánh giá danh mục

```markdown
# Chiến lược đầu tư — <tháng/quý> — Hồ sơ: <thận trọng/cân bằng/mạo hiểm>

## 1. Bối cảnh & pha thị trường
## 2. Phân bổ tài sản
| Loại | Tỷ trọng | Ghi chú |
| Cổ phiếu | | |
| Tiền mặt / tiền gửi / quỹ trái phiếu | | |
## 3. Danh mục mục tiêu
| Mã | Ngành | Tỷ trọng | Số CP | Giá trị | Vùng mua | Cắt lỗ | Mục tiêu |
## 4. Kế hoạch giải ngân (đợt – điều kiện – tỷ trọng)
## 5. Kế hoạch phòng thủ (điều kiện hạ tỷ trọng, cắt lỗ danh mục)
## 6. Đánh giá danh mục hiện có (nếu có)
| Mã | Giá vốn | Giá hiện tại | Lãi/lỗ % | Tỷ trọng | Đánh giá | Hành động |
## 7. Lịch rà soát
## Nguồn · Lưu ý
```
