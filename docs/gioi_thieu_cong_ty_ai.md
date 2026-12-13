# Công ty AI: cơ cấu tổ chức và cách vận hành

Tài liệu giới thiệu hệ thống **Công ty AI** gồm 1 Tổng Giám đốc và 20 phòng ban, mỗi phòng là một AI agent chuyên môn chạy trên Claude Managed Agents.

## 1. Cơ cấu tổ chức

| Cấp | Vai trò | Model mặc định |
|---|---|---|
| Chủ tịch | Người dùng: giao việc, ra quyết định cuối cùng | (con người) |
| Tổng Giám đốc | Lập kế hoạch, giao việc, kiểm tra chéo, viết báo cáo tổng hợp | claude-opus-5-5 |
| 20 phòng ban | Thực hiện nhiệm vụ chuyên môn, nộp sản phẩm và báo cáo | claude-sonnet-5-5 |

## 2. Chức năng các phòng ban

| Phòng ban | Phụ trách chính | Sản phẩm điển hình |
|---|---|---|
| Kinh doanh | Chỉ tiêu doanh số, khách hàng mục tiêu, quy trình bán hàng, báo giá, pipeline | Kế hoạch doanh số, kịch bản chào hàng, dự báo pipeline (.csv) |
| Marketing | Thị trường, thương hiệu, kế hoạch đa kênh, nội dung, ngân sách & KPI | Kế hoạch marketing, lịch nội dung (.csv) |
| Kế toán | Hạch toán (TT 200/133), hóa đơn điện tử, thuế, bảo hiểm, báo cáo tài chính | Bảng tính thuế, lương & bảo hiểm, BCTC |
| Tài chính | Ngân sách, dòng tiền, mô hình tài chính, NPV/IRR, phương án vốn | Ngân sách năm, dòng tiền 12 tháng (3 kịch bản) |
| Hành chính | Văn bản theo NĐ 30/2020, nội quy, tài sản, sự kiện, hậu cần | Công văn, quyết định, tờ trình, checklist sự kiện |
| Nhân sự | Tổ chức, JD, tuyển dụng, hợp đồng lao động, lương 3P, KPI/OKR | JD, kế hoạch tuyển dụng, chi phí nhân sự |
| Đào tạo | Nhu cầu đào tạo, onboarding, giáo trình, bài kiểm tra | Chương trình onboarding 30-60-90, giáo trình, quiz |
| Công nghệ | Chuyển đổi số, phần mềm, lập trình, dữ liệu, an toàn thông tin | Đề xuất giải pháp, mã nguồn, lộ trình số hóa |
| Pháp chế | Hợp đồng, tuân thủ, điều lệ, sở hữu trí tuệ, tranh chấp | Hợp đồng mẫu, bảng rà soát rủi ro hợp đồng |
| Mua hàng | Kế hoạch mua hàng & tồn kho, nhà cung cấp, báo giá, nhập khẩu | Bảng so sánh nhà cung cấp, landed cost (.csv) |
| Chăm sóc khách hàng | Khiếu nại, kịch bản CSKH, bảo hành/đổi trả, CSAT/NPS | Quy trình & SLA, kịch bản, FAQ, khảo sát |
| Sản xuất | Kế hoạch sản xuất, công suất, BOM, giá thành, SOP, OEE, Lean/5S, an toàn xưởng | Kế hoạch sản xuất (.csv), SOP, bảng giá thành |
| R&D | Sản phẩm mới & cải tiến, thông số kỹ thuật, mẫu thử, thử nghiệm, tiêu chuẩn sản phẩm | Đề xuất sản phẩm, đặc tả kỹ thuật, kế hoạch thử nghiệm |
| QC | Kiểm tra IQC/IPQC/OQC, AQL, hàng không phù hợp, 8D/CAPA, SPC, ISO 9001 | Kế hoạch kiểm soát chất lượng, báo cáo 8D |
| Kho vận | Nhập/xuất/tồn kho, kiểm kê, bố trí kho, vận tải & giao hàng, OTIF | Quy trình kho, kế hoạch giao hàng, chi phí logistics (.csv) |
| Xuất nhập khẩu | Hải quan, mã HS & thuế, chứng từ, C/O & FTA, Incoterms, thanh toán quốc tế | Checklist chứng từ, quy trình thông quan, giá FOB/CIF, landed cost (.csv) |
| Dự án | Kế hoạch triển khai, tiến độ, nguồn lực, ngân sách dự án, rủi ro, báo cáo tiến độ | Điều lệ dự án, tiến độ Gantt (.csv), sổ rủi ro |
| Đầu tư | Cơ hội đầu tư, nghiên cứu khả thi, M&A & định giá, thủ tục và ưu đãi đầu tư | Đề xuất đầu tư, báo cáo khả thi, mô hình định giá (.csv) |
| Thương mại điện tử | Gian hàng trên sàn & website, trang sản phẩm, giá sau phí sàn, khuyến mãi, quảng cáo sàn, livestream | Kế hoạch kênh online, bảng giá sau phí sàn, lãi lỗ theo kênh (.csv) |
| Quan hệ cổ đông | Đại hội đồng cổ đông, công bố thông tin, báo cáo thường niên, truyền thông nhà đầu tư, cổ tức, gọi vốn | Tài liệu đại hội, nghị quyết, bản tin nhà đầu tư, báo cáo thường niên |

## 3. Quy trình xử lý một yêu cầu

1. **Chủ tịch** giao yêu cầu cho Tổng Giám đốc (trò chuyện hoặc một lệnh).
2. **Tổng Giám đốc** đọc hồ sơ công ty, chia yêu cầu thành nhiệm vụ độc lập, giao cho các phòng, chạy song song khi có thể.
3. **Các phòng ban** làm việc trong sandbox chung, tính toán bằng Python, lưu sản phẩm vào thư mục của phòng.
4. **Tổng Giám đốc** kiểm tra chéo số liệu giữa các phòng; văn bản có hệ quả pháp lý được chuyển **Pháp chế** rà soát.
5. **Báo cáo tổng hợp** `BAO_CAO_TONG_HOP.md` được viết; mọi tệp được tải về máy và xuất ra **Word, PDF và trang HTML**.

## 4. Phối hợp liên phòng ban

- Kinh doanh và Marketing cung cấp số liệu doanh thu, ngân sách cho **Tài chính** lập dòng tiền.
- Mua hàng lập kế hoạch mua theo dự báo của **Kinh doanh**; lịch thanh toán nhà cung cấp chuyển **Tài chính**.
- Nhân sự phát hiện nhu cầu đào tạo, chuyển **Đào tạo**; chi phí nhân sự chuyển **Kế toán** và **Tài chính**.
- R&D thiết kế sản phẩm, **Sản xuất** xác nhận khả năng sản xuất, **QC** đặt tiêu chuẩn kiểm tra trước khi ra mắt.
- Sản xuất tính nhu cầu vật tư (MRP) chuyển **Mua hàng**; thành phẩm chuyển **Kho vận** lưu kho và giao hàng.
- Mua hàng chọn nhà cung cấp nước ngoài, **Xuất nhập khẩu** lo thủ tục hải quan, thuế, chứng từ, rồi bàn giao hàng cho **Kho vận**.
- **Đầu tư** lập đề xuất đầu tư, **Tài chính** kiểm tra mô hình và vốn, **Pháp chế** rà pháp lý; khi Chủ tịch duyệt, **Dự án** lập kế hoạch triển khai.
- **Thương mại điện tử** vận hành sàn và website; **Marketing** lo thương hiệu và quảng cáo ngoài sàn; **Kho vận** đóng gói, giao hàng; **CSKH** xử lý đánh giá xấu.
- **Quan hệ cổ đông** lấy số liệu từ **Kế toán/Tài chính**, tài liệu gửi cổ đông được **Pháp chế** rà soát trước khi công bố.
- QC phân tích lỗi: lỗi quá trình về **Sản xuất**, lỗi thiết kế về **R&D**, lỗi vật tư về **Mua hàng**.
- Chăm sóc khách hàng chuyển lỗi sản phẩm cho **Mua hàng**, cơ hội bán thêm cho **Kinh doanh**, chính sách đổi trả cho **Pháp chế**.

## 5. Nguyên tắc vận hành

- Mọi tài liệu bằng tiếng Việt, áp dụng pháp luật và thông lệ Việt Nam.
- Không bịa số liệu: giả định được ghi rõ `[GIẢ ĐỊNH]`.
- Quyết định quan trọng (chi tiền lớn, tuyển dụng, ký hợp đồng, nộp thuế) chỉ là **đề xuất**; Chủ tịch quyết định.
- Mỗi phiên làm việc có trần chi phí (mặc định 10 USD).

## 6. Lệnh sử dụng

```
python -m ai_company.setup                      # tạo/cập nhật các agent
python -m ai_company.run                        # trò chuyện với Tổng Giám đốc
python -m ai_company.export outputs/<session>   # xuất lại Word, PDF, HTML
```
