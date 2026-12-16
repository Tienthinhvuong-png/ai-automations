# Khung phân tích và bộ tiêu chí chấm điểm

## 1. Vĩ mô thế giới → tác động tới Việt Nam

| Yếu tố | Kênh truyền dẫn tới VN | Tích cực cho VN khi | Nhóm ngành nhạy cảm |
|---|---|---|---|
| Lãi suất Fed, lợi suất UST 10 năm | Tỷ giá, dòng vốn ngoại, dư địa nới lỏng của NHNN | Fed giảm lãi suất, lợi suất giảm | Ngân hàng, chứng khoán, bất động sản |
| Chỉ số USD (DXY) | Áp lực tỷ giá USD/VND | DXY giảm | Toàn thị trường; doanh nghiệp vay USD |
| Chứng khoán Mỹ, châu Á | Tâm lý, khẩu vị rủi ro toàn cầu | Ổn định/tăng, biến động (VIX) thấp | Nhóm vốn hóa lớn |
| Kinh tế Trung Quốc | Nhu cầu hàng hóa, cạnh tranh thép, xuất khẩu nông sản | Kích thích kinh tế hiệu quả | Thép, hóa chất, thủy sản, cao su |
| Thương mại, thuế quan Mỹ | Xuất khẩu, FDI, KCN | Thỏa thuận thuế quan thuận lợi | Dệt may, gỗ, thủy sản, KCN, cảng |
| Giá dầu | Lạm phát, lợi nhuận ngành dầu khí, hàng không | Ổn định ở mức vừa phải | Dầu khí (+ khi tăng), hàng không, vận tải (– khi tăng) |
| Giá hàng hóa (thép, urea, cao su, đồng) | Lợi nhuận ngành liên quan | Tùy ngành | Thép, phân bón, cao su |
| Địa chính trị | Tâm lý, giá năng lượng, chuỗi cung ứng | Căng thẳng giảm | Toàn thị trường |

## 2. Vĩ mô Việt Nam

Đánh giá từng mục là **Hỗ trợ (+) / Trung tính (0) / Bất lợi (–)**, ghi số liệu và nguồn:
- **Chính sách tiền tệ:** lãi suất điều hành, lãi suất liên ngân hàng qua đêm, lãi suất huy động 12 tháng của nhóm NHTM lớn, bơm/hút OMO, tín phiếu NHNN.
- **Tỷ giá:** USD/VND trung tâm, niêm yết NHTM, chợ tự do; dự trữ ngoại hối.
- **Tăng trưởng tín dụng** so với chỉ tiêu năm và cùng kỳ.
- **Lạm phát (CPI)** so với mục tiêu Quốc hội.
- **Tăng trưởng:** GDP quý, PMI sản xuất, sản xuất công nghiệp, bán lẻ, xuất nhập khẩu, FDI giải ngân, khách quốc tế.
- **Tài khóa:** giải ngân đầu tư công, chính sách thuế (VAT, TNDN), gói hỗ trợ.
- **Thể chế:** luật mới, tinh gọn bộ máy, quy hoạch, nghị quyết lớn, tiến trình nâng hạng.
- **Định giá thị trường:** P/E, P/B VN-Index hiện tại vs trung bình 5 năm, 10 năm và ±1 độ lệch chuẩn; so sánh khu vực (Thái Lan, Indonesia, Philippines, Ấn Độ). Chỉ số "Lợi suất lợi nhuận (1/PE) – lãi suất tiền gửi 12 tháng" để đánh giá sức hấp dẫn tương đối.

**Tổng hợp vĩ mô:** cộng điểm (+1/0/–1) → nghiêng tích cực / trung tính / tiêu cực.

## 3. Phân tích kỹ thuật & dòng tiền

### 3.1 Chỉ số thị trường — xác định pha

| Pha | Dấu hiệu | Tỷ trọng cổ phiếu gợi ý (cân bằng) |
|---|---|---|
| **Tăng giá** | Giá > MA50 > MA200, MA200 dốc lên, đỉnh/đáy sau cao hơn, thanh khoản tăng khi tăng điểm, độ rộng tốt | 70–90% |
| **Tích lũy / đi ngang** | Giá dao động biên độ hẹp quanh MA50/MA200, thanh khoản giảm dần | 40–60% |
| **Phân phối** | Nhiều phiên giảm với thanh khoản lớn gần đỉnh, độ rộng xấu dù chỉ số còn cao, phân kỳ âm RSI/MACD | 20–40% |
| **Giảm giá** | Giá < MA50 < MA200, đỉnh/đáy sau thấp hơn, bán tháo, margin bị call | 0–20% |

Theo dõi thêm: **số phiên phân phối** (giảm > 0,2% với thanh khoản cao hơn phiên trước) trong 25 phiên gần nhất; ≥ 5–6 phiên là cảnh báo.

### 3.2 Cổ phiếu — điểm kỹ thuật (script `chi_bao_ky_thuat.py`, thang 100)

| Tiêu chí | Điểm tối đa |
|---|---|
| Xu hướng: giá > MA20 (5), > MA50 (10), > MA200 (10), MA50 > MA200 (5) | 30 |
| Động lượng: RSI(14) trong 50–70 (15); 40–50 hoặc 70–80 (8) | 15 |
| MACD: MACD > Signal (8), histogram tăng (4), MACD > 0 (3) | 15 |
| Khối lượng: KL trung bình 5 phiên > 20 phiên khi giá tăng (10) | 10 |
| Vị trí: cách đỉnh 52 tuần ≤ 15% (10); ≤ 25% (5) | 10 |
| Sức mạnh tương đối so với VN-Index 3 tháng (RS > 0: 10, > 10%: 20) | 20 |

Diễn giải: ≥ 70 mạnh; 50–69 trung tính – tích cực; 35–49 yếu; < 35 tránh.
Tín hiệu cảnh báo bổ sung: RSI > 80 (quá mua), giá vượt Bollinger trên quá xa, gãy MA50 với khối lượng > 1,5× trung bình.

## 4. Phân tích cơ bản

### 4.1 Bộ câu hỏi định tính
- Mô hình kinh doanh, lợi thế cạnh tranh (thương hiệu, chi phí thấp, mạng lưới, quy mô, giấy phép).
- Vị thế ngành, thị phần, chu kỳ ngành đang ở đâu.
- Ban lãnh đạo, cổ đông lớn, lịch sử minh bạch, giao dịch nội bộ gần đây, tài sản đảm bảo của cổ đông lớn.
- Chất xúc tác 6–12 tháng: dự án mới, M&A, thoái vốn nhà nước, chính sách, niêm yết chuyển sàn, vào rổ ETF.
- Rủi ro: pháp lý, nợ, phụ thuộc khách hàng/nguyên liệu, tỷ giá, phát hành pha loãng.

### 4.2 Điểm cơ bản (script `cham_diem_co_ban.py`, thang 100)

| Nhóm | Tiêu chí | Điểm |
|---|---|---|
| Tăng trưởng (30) | Tăng trưởng EPS 4 quý gần nhất so với cùng kỳ: ≥ 25% (15), ≥ 10% (10), > 0 (5) | 15 |
| | Tăng trưởng doanh thu: ≥ 15% (10), ≥ 5% (6), > 0 (3) | 10 |
| | Dự phóng EPS năm tới tăng (5) | 5 |
| Chất lượng (30) | ROE: ≥ 20% (12), ≥ 15% (9), ≥ 10% (5) | 12 |
| | Nợ vay/VCSH (không áp dụng ngân hàng, chứng khoán): ≤ 0,5 (10), ≤ 1 (6), ≤ 1,5 (3) | 10 |
| | Dòng tiền kinh doanh / LNST ≥ 0,8 (8), ≥ 0,5 (4) | 8 |
| Định giá (30) | P/E so với trung vị ngành: thấp hơn ≥ 20% (12), thấp hơn (8), cao hơn ≤ 20% (4) | 12 |
| | PEG (P/E ÷ tăng trưởng EPS %): ≤ 1 (10), ≤ 1,5 (6), ≤ 2 (3) | 10 |
| | P/B so với ROE (P/B ≤ ROE%/10: 8) | 8 |
| Cổ tức (10) | Tỷ suất cổ tức tiền mặt ≥ 5% (10), ≥ 3% (6), > 0 (3) | 10 |

**Ngân hàng** thay "Nợ vay/VCSH" và "Dòng tiền/LNST" bằng: tỷ lệ nợ xấu (NPL) ≤ 1,5% (10), ≤ 2,5% (6); tỷ lệ bao phủ nợ xấu ≥ 100% (8), ≥ 70% (4). Nhập vào cột `npl` và `bao_phu_no_xau`.

Diễn giải: ≥ 70 chất lượng tốt, định giá hợp lý; 50–69 khá; < 50 cần lý do đặc biệt (câu chuyện chu kỳ/tái cấu trúc) mới đưa vào.

### 4.3 Định giá mục tiêu (dùng ít nhất 2 phương pháp)
- **P/E mục tiêu:** EPS dự phóng 12 tháng × P/E mục tiêu (trung bình lịch sử 3–5 năm hoặc trung vị ngành, điều chỉnh theo tăng trưởng).
- **P/B mục tiêu** (ngân hàng, chứng khoán, bảo hiểm): BVPS dự phóng × P/B mục tiêu (gắn với ROE bền vững).
- **DCF / chiết khấu cổ tức:** cho doanh nghiệp dòng tiền ổn định (tiện ích, tiêu dùng). WACC VN tham khảo: lãi suất phi rủi ro (TPCP 10 năm) + phần bù rủi ro thị trường ~7–9% × beta.
- **RNAV:** cho bất động sản.
Ghi rõ giả định; đưa ra **khoảng giá trị** (thấp – cơ sở – cao), không chỉ một con số.

## 5. Kết hợp tín hiệu ra quyết định

| Điểm CB | Điểm KT | Hành động gợi ý |
|---|---|---|
| ≥ 70 | ≥ 70 | Mua theo kế hoạch, ưu tiên tỷ trọng cao |
| ≥ 70 | 50–69 | Mua thăm dò hoặc chờ điểm mua (vượt nền, kiểm định hỗ trợ) |
| ≥ 70 | < 50 | Danh sách theo dõi — chờ xu hướng cải thiện |
| 50–69 | ≥ 70 | Lướt sóng/ngắn hạn với cắt lỗ chặt |
| < 50 | bất kỳ | Tránh (trừ câu chuyện đặc biệt có luận điểm rõ) |
