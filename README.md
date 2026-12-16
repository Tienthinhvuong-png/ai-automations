# ai-automations

Bộ plugin agent cho Claude Code.

## Trợ lý Phân tích Chứng khoán (`tro-ly-phan-tich-chung-khoan`)

Agent phân tích thị trường chứng khoán Việt Nam và thế giới, gợi ý mã cổ phiếu và xây dựng chiến lược đầu tư tại Việt Nam.

**Làm được gì**
- Báo cáo thị trường ngày/tuần/tháng: thế giới (Mỹ, châu Á, Fed, USD, dầu, hàng hóa) → tác động tới VN; VN-Index, thanh khoản, khối ngoại, ngành; vĩ mô VN; kịch bản tích cực/cơ sở/tiêu cực.
- Phân tích một mã: kinh doanh, KQKD, định giá (P/E, P/B, PEG, DCF/RNAV), kỹ thuật, chất xúc tác, rủi ro.
- Sàng lọc và gợi ý mã theo phễu ngành → cơ bản → kỹ thuật, kèm vùng mua, cắt lỗ, mục tiêu, R:R, tỷ trọng.
- Chiến lược đầu tư theo khẩu vị rủi ro và pha thị trường; phân bổ danh mục; đánh giá danh mục đang có.

**Cấu trúc**
```
.claude-plugin/marketplace.json
tro-ly-phan-tich-chung-khoan/
├── .claude-plugin/plugin.json
├── agents/chuyen-gia-chung-khoan.md          # subagent
└── skills/tro-ly-phan-tich-chung-khoan/
    ├── SKILL.md                              # quy trình làm việc của agent
    ├── references/                           # quy định thị trường VN, khung phân tích, chiến lược, nguồn dữ liệu, mẫu báo cáo
    ├── scripts/                              # lay_du_lieu, chi_bao_ky_thuat, cham_diem_co_ban, quan_tri_von
    └── examples/                             # dữ liệu mẫu hư cấu để thử script
```

**Cài đặt trong Claude Code**
```
/plugin marketplace add tienthinhvuong-png/ai-automations
/plugin install tro-ly-phan-tich-chung-khoan@ai-automations
```
Sau đó hỏi tự nhiên, ví dụ: *"Lập báo cáo thị trường tuần này"*, *"Phân tích FPT"*, *"Gợi ý 5 mã trung hạn, vốn 300 triệu, khẩu vị cân bằng"*, *"Đánh giá danh mục: HPG 2000cp giá vốn 28, MWG 500cp giá vốn 60"*.

**Script (Python 3)**
```bash
cd tro-ly-phan-tich-chung-khoan/skills/tro-ly-phan-tich-chung-khoan
pip install -U vnstock yfinance          # chỉ cần cho lay_du_lieu.py
python3 scripts/lay_du_lieu.py --ma FPT VNINDEX --tu 2025-01-01 --thu-muc du_lieu
python3 scripts/chi_bao_ky_thuat.py du_lieu/FPT.csv --chuan du_lieu/VNINDEX.csv
python3 scripts/cham_diem_co_ban.py examples/chi_so_co_ban_mau.csv
python3 scripts/quan_tri_von.py lenh --von 500000000 --rui-ro 1.5 --mua 120 --cat-lo 110 --muc-tieu 135 145
```

> Nội dung do agent tạo chỉ mang tính tham khảo, không phải tư vấn đầu tư được cấp phép. Đầu tư chứng khoán có rủi ro mất vốn.
