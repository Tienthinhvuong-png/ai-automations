# Nguồn dữ liệu

Luôn ghi nguồn + thời điểm cho mỗi số liệu. Ưu tiên nguồn chính thức; khi hai nguồn lệch nhau, ghi cả hai hoặc dùng nguồn chính thức.

## 1. Thị trường Việt Nam

| Loại dữ liệu | Nguồn chính thức | Nguồn tổng hợp phổ biến |
|---|---|---|
| Giá, chỉ số, giao dịch | hsx.vn, hnx.vn | cafef.vn, vietstock.vn, fireant.vn, vndirect, SSI iBoard, TradingView, Investing.com |
| Công bố thông tin, BCTC | Website doanh nghiệp, ssc.gov.vn, hsx.vn, hnx.vn | cafef.vn (mục Dữ liệu), vietstock.vn (Finance) |
| Khối ngoại, tự doanh | hsx.vn | cafef.vn, vietstock.vn |
| Báo cáo phân tích | — | Trang nghiên cứu của SSI, VCSC (Vietcap), HSC, VNDirect, MBS, KBSV, Mirae Asset, BSC, ACBS (ghi rõ đây là quan điểm của CTCK) |
| Vĩ mô | sbv.gov.vn (NHNN), gso.gov.vn / nso.gov.vn (Tổng cục/Cục Thống kê), mof.gov.vn (Bộ Tài chính), customs.gov.vn | vneconomy.vn, vnexpress.net/kinh-doanh, thoibaotaichinhvietnam.vn |
| Lãi suất huy động, tỷ giá | sbv.gov.vn, website các NHTM | cafef.vn, webgia.com |

## 2. Thế giới

| Loại dữ liệu | Nguồn |
|---|---|
| Chỉ số, hàng hóa, tỷ giá | Yahoo Finance, Investing.com, TradingView, Bloomberg, Reuters, CNBC |
| Fed, lãi suất, vĩ mô Mỹ | federalreserve.gov, FRED (fred.stlouisfed.org), bls.gov, CME FedWatch |
| Trung Quốc, châu Âu, Nhật | pbc.gov.cn, ecb.europa.eu, boj.or.jp |
| Hàng hóa | EIA (dầu), LME (kim loại), World Bank Pink Sheet |

## 3. Lấy dữ liệu bằng script

```bash
# Cài thư viện (một lần). vnstock lấy dữ liệu từ các nguồn công khai của CTCK.
pip install -U vnstock yfinance

# Giá cổ phiếu VN (CSV: time,open,high,low,close,volume)
python3 scripts/lay_du_lieu.py --ma FPT --tu 2025-01-01 --ra du_lieu/FPT.csv
python3 scripts/lay_du_lieu.py --ma VNINDEX --tu 2025-01-01 --ra du_lieu/VNINDEX.csv

# Chỉ số/hàng hóa thế giới qua yfinance (^GSPC, ^IXIC, ^N225, ^HSI, DX-Y.NYB, CL=F, GC=F, ^TNX)
python3 scripts/lay_du_lieu.py --ma ^GSPC --nguon yfinance --tu 2025-01-01 --ra du_lieu/SP500.csv
```

Lưu ý:
- Môi trường chạy agent có thể chặn mạng tới một số trang. Nếu script báo lỗi kết nối/không được phép, **không bịa dữ liệu**: báo cho người dùng, đề nghị (a) cho phép truy cập host đó, hoặc (b) người dùng tải file CSV giá và gửi vào.
- File CSV từ nguồn khác: script chỉ báo đọc được cột tên tiếng Anh hoặc tiếng Việt phổ biến (`date/time/ngay`, `open/mo_cua`, `high/cao`, `low/thap`, `close/dong_cua/gia`, `volume/khoi_luong`).
- Dữ liệu giá nên là **giá đã điều chỉnh** (sau chia cổ tức, phát hành) khi phân tích kỹ thuật dài hạn.
- vnstock có thể đổi API giữa các phiên bản; nếu lỗi, kiểm tra tài liệu vnstock hiện hành và sửa lại hàm `lay_vnstock` trong script.

## 4. Bảng chỉ số tài chính cho chấm điểm cơ bản

Tạo CSV (ví dụ `examples/chi_so_co_ban_mau.csv`) với các cột:
`ma, nganh, gia, eps_tang_truong, dt_tang_truong, eps_du_phong_tang, roe, no_vay_vcsh, cfo_lnst, pe, pe_nganh, pb, co_tuc_tien, la_ngan_hang, npl, bao_phu_no_xau`

- Tỷ lệ phần trăm ghi dạng số (ví dụ ROE 18% → `18`).
- `eps_du_phong_tang`, `la_ngan_hang`: 1/0.
- `co_tuc_tien`: cổ tức tiền mặt mỗi cổ phiếu (đồng) trong 12 tháng; `gia` tính bằng đồng.
- Để trống ô không có dữ liệu — script sẽ không cộng điểm và đánh dấu "thiếu dữ liệu".
