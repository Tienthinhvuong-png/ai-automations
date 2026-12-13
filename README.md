# ai-automations: Công ty AI với 20 phòng ban

Một "công ty" gồm các AI agent chạy trên **Claude Managed Agents**. Bạn (Chủ tịch) giao việc cho
**Tổng Giám đốc AI**. Tổng Giám đốc lập kế hoạch, chia việc cho các **phòng ban AI** (chạy song song nếu
được), kiểm tra chéo kết quả rồi viết báo cáo tổng hợp.

```
                         Chủ tịch (bạn)
                               │
                     ┌─────────▼─────────┐
                     │   Tổng Giám đốc   │  claude-opus-5-5, effort high
                     │  (điều phối, tổng │  lập kế hoạch, giao việc, kiểm tra chéo,
                     │   hợp, kiểm tra)  │  viết BAO_CAO_TONG_HOP.md
                     └─────────┬─────────┘
   ┌────────┬────────┬────────┬┴───────┬────────┬────────┬────────┐
Kinh doanh Marketing Kế toán Tài chính Hành chính Nhân sự Đào tạo Công nghệ
  Pháp chế   Mua hàng   Chăm sóc khách hàng   Sản xuất   R&D   QC   Kho vận   Xuất nhập khẩu
  Dự án   Đầu tư   Thương mại điện tử   Quan hệ cổ đông
                                                     (các phòng: claude-sonnet-5-5)
```

| Phòng ban | Phụ trách |
|---|---|
| **Kinh doanh** | Chỉ tiêu doanh số, khách hàng mục tiêu, quy trình bán hàng, kịch bản chào hàng, báo giá, pipeline/CRM, chính sách chiết khấu |
| **Marketing** | Nghiên cứu thị trường, định vị thương hiệu, kế hoạch đa kênh (Facebook, TikTok, Zalo, Google, SEO), lịch nội dung, ngân sách & KPI |
| **Kế toán** | Hạch toán (TT 200/133), hóa đơn điện tử, thuế GTGT/TNDN/TNCN, bảo hiểm, báo cáo tài chính, công nợ |
| **Tài chính** | Ngân sách, dòng tiền 12 tháng, mô hình tài chính 3 kịch bản, NPV/IRR/hòa vốn, phương án vốn |
| **Hành chính** | Văn bản theo NĐ 30/2020 (công văn, quyết định, tờ trình, biên bản), nội quy, tài sản, sự kiện, hậu cần |
| **Nhân sự** | Sơ đồ tổ chức, JD, tuyển dụng, hợp đồng lao động (BLLĐ 2019), lương 3P, KPI/OKR, văn hóa |
| **Đào tạo** | Phân tích nhu cầu đào tạo, onboarding 30-60-90, giáo trình, bài kiểm tra, đánh giá Kirkpatrick |
| **Công nghệ** | Chuyển đổi số, chọn phần mềm (ERP/CRM/HRM), viết mã và script tự động hóa, dữ liệu, an toàn thông tin, AI |
| **Pháp chế** | Soạn & rà soát hợp đồng (BLDS 2015, Luật Thương mại), điều lệ, tuân thủ (quảng cáo, người tiêu dùng, dữ liệu cá nhân, SHTT), rủi ro & tranh chấp |
| **Mua hàng** | Kế hoạch mua hàng & tồn kho (EOQ, ABC), đánh giá nhà cung cấp, RFQ & so sánh báo giá, đàm phán, nhập khẩu (Incoterms, landed cost) |
| **Chăm sóc khách hàng** | Quy trình xử lý khiếu nại & SLA, kịch bản hotline/Zalo/Facebook, FAQ, bảo hành/đổi trả, khách hàng thân thiết, CSAT/NPS |
| **Sản xuất** | Kế hoạch sản xuất (MPS/MRP), cân đối công suất, định mức BOM, giá thành sản xuất, SOP, OEE, bảo trì, Lean/5S/Kaizen, an toàn lao động |
| **R&D** | Phát triển sản phẩm mới theo giai đoạn (Stage-Gate), thông số kỹ thuật, mẫu thử & kế hoạch thử nghiệm, TCVN/QCVN, công bố hợp quy, ghi nhãn |
| **QC** | Kế hoạch kiểm tra IQC/IPQC/OQC, lấy mẫu AQL, xử lý hàng không phù hợp, 8D/CAPA, FMEA, SPC (Cp/Cpk), ISO 9001, chất lượng nhà cung cấp |
| **Kho vận** | Nhập/xuất/tồn kho, FIFO/FEFO, kiểm kê, bố trí kho, vận tải & giao hàng (3PL, TMĐT, COD), hàng hoàn, OTIF, chi phí logistics, WMS |
| **Xuất nhập khẩu** | Thủ tục hải quan (VNACCS), mã HS & thuế, bộ chứng từ, C/O & ưu đãi FTA (CPTPP, EVFTA, RCEP), Incoterms 2020, L/C/T/T, forwarder & cước, giá FOB/CIF, landed cost |
| **Dự án** | Điều lệ dự án, WBS, tiến độ Gantt & đường găng, nguồn lực, ngân sách dự án, RACI, sổ rủi ro, báo cáo tiến độ EVM, đấu thầu (nghiệp vụ), nghiệm thu & đóng dự án |
| **Đầu tư** | Chiến lược đầu tư, sàng lọc cơ hội, nghiên cứu khả thi, M&A & định giá (DCF, bội số), thẩm định, Luật Đầu tư 2020 & ưu đãi, quản lý danh mục sau đầu tư |
| **Thương mại điện tử** | Gian hàng Shopee/TikTok Shop/Lazada/Tiki & website, trang sản phẩm & từ khóa sàn, giá sau phí sàn, voucher & mega sale, quảng cáo sàn, livestream/affiliate, GMV & lãi lỗ theo kênh |
| **Quan hệ cổ đông** | Đại hội đồng cổ đông/họp thành viên (tờ trình, nghị quyết, biên bản), công bố thông tin, báo cáo thường niên & quản trị, truyền thông nhà đầu tư, cổ tức, phát hành/gọi vốn, sổ cổ đông, ESG |

Mọi phòng ban làm việc trong cùng một sandbox (máy ảo trên cloud của Anthropic): chạy được Python/bash để
tính toán, đọc hồ sơ công ty, đọc tệp của phòng khác và ghi sản phẩm ra `/mnt/session/outputs/<mã_phòng>/`.
Sau mỗi lượt, các tệp kết quả được tải về `./outputs/<session_id>/` trên máy bạn và tự động xuất sang
**Word, PDF và một trang HTML** (xem mục [Xuất Word, PDF, HTML](#xuất-word-pdf-html)).

## Cài đặt

Cần Python 3.10 trở lên.

```bash
pip install -r requirements.txt

# Xác thực: đăng nhập bằng trình duyệt (khuyến nghị)...
ant auth login
# ...hoặc dùng API key từ https://platform.claude.com
export ANTHROPIC_API_KEY=sk-ant-...
```

Lưu ý: nếu Claude Code báo phiên `/login` của nó sắp hết hạn hoặc đã hết hạn, hãy chạy `/login` trước khi
tiếp tục. Nếu không, Claude Code có thể tự chuyển sang dùng thông tin đăng nhập `ant auth login` này mà không
hỏi bạn: khi đó cuộc trò chuyện được gửi tới tổ chức Console đó và tính phí vào tổ chức đó.

1. **Điền hồ sơ công ty** trong [`company_profile.md`](company_profile.md): lĩnh vực, sản phẩm, số liệu, nhân sự,
   ưu tiên. Hồ sơ càng đầy đủ thì kết quả càng sát thực tế.
2. **Tạo các agent** (chạy một lần, và chạy lại mỗi khi sửa prompt):
   ```bash
   python -m ai_company.setup
   ```
   Script tạo 1 environment, 20 agent phòng ban và 1 agent Tổng Giám đốc, rồi lưu ID vào
   `.ai_company_state.json`. Chạy lại thì agent được **cập nhật thành version mới**, không tạo agent mới.

## Sử dụng

```bash
# Trò chuyện nhiều lượt với Tổng Giám đốc
python -m ai_company.run

# Giao một việc rồi thoát
python -m ai_company.run -t "Lập kế hoạch ra mắt sản phẩm máy lọc không khí mới trong quý 1: \
marketing, chỉ tiêu bán hàng, ngân sách và dòng tiền, nhân sự cần tuyển thêm, đào tạo đội bán hàng"

# Tiếp tục một phiên cũ (giữ nguyên trí nhớ và các tệp trong sandbox)
python -m ai_company.run --session sesn_...

# Đặt trần chi phí khác cho phiên mới (USD, mặc định 10)
python -m ai_company.run --budget 25
```

Trong lúc chạy bạn sẽ thấy Tổng Giám đốc giao việc (`📤 CEO → Phong ...`), phòng ban báo cáo
(`📥 ... báo cáo`) và câu trả lời cuối. Nhấn `Ctrl+C` để dừng lượt hiện tại, gõ `thoat` để thoát.

Ví dụ yêu cầu:
- "Soạn JD và kế hoạch tuyển 3 nhân viên kinh doanh, kèm chương trình onboarding 30 ngày cho họ"
- "Tính tổng chi phí nhân sự tháng (lương + bảo hiểm phần công ty) cho cơ cấu hiện tại và đề xuất ngân sách lương năm sau"
- "Đánh giá có nên chuyển từ Excel sang phần mềm CRM không; nếu có, đề xuất phương án và lộ trình"
- "Soạn quyết định ban hành nội quy làm việc mới và thông báo gửi toàn công ty"

Bạn cũng có thể xem toàn bộ diễn biến của phiên (từng phòng ban, từng công cụ, chi phí) trên Console:
đường link được in ra khi phiên bắt đầu.

## Xuất Word, PDF, HTML

Sau mỗi lượt, mọi báo cáo `.md` của các phòng ban được xuất vào `outputs/<session_id>/_xuat_ban/`:

```
_xuat_ban/
  word/BAO_CAO_TONG_HOP.docx, word/<mã_phòng>/<tên>.docx
  pdf/BAO_CAO_TONG_HOP.pdf,   pdf/<mã_phòng>/<tên>.pdf
  index.html                  # một trang duy nhất: mọi báo cáo + bảng .csv, có mục lục theo phòng ban
```

- **Word**: tiêu đề, đoạn văn, chữ đậm/nghiêng, danh sách, bảng, khối mã; phông Arial.
- **PDF**: nếu máy có LibreOffice (`soffice`), PDF được chuyển từ bản Word để giữ định dạng đẹp nhất; nếu không,
  dùng fpdf2 với phông Unicode có sẵn trên máy (Arial trên Windows/macOS, DejaVu/Liberation trên Linux) để hiển thị
  đúng tiếng Việt. Không tìm thấy phông thì đặt `AI_COMPANY_PDF_FONT=/đường/dẫn/phông.ttf`.
- **HTML**: trang tự chứa (không cần Internet), hỗ trợ chế độ tối, in được (mỗi báo cáo một trang). Mở bằng trình
  duyệt, gửi qua email/Zalo, hoặc đăng làm artifact trên Claude để chia sẻ với đồng nghiệp.

Xuất lại thủ công, hoặc xuất một tệp bất kỳ:

```bash
python -m ai_company.export outputs/<session_id>
python -m ai_company.export outputs/<session_id> --formats docx,pdf
python -m ai_company.export docs/gioi_thieu_cong_ty_ai.md --title "Giới thiệu công ty AI"
```

Ví dụ có sẵn: [`docs/gioi_thieu_cong_ty_ai.md`](docs/gioi_thieu_cong_ty_ai.md) đã được xuất thành
[Word](docs/_xuat_ban/word/gioi_thieu_cong_ty_ai.docx), [PDF](docs/_xuat_ban/pdf/gioi_thieu_cong_ty_ai.pdf) và
[HTML](docs/_xuat_ban/index.html).

## Cấu hình (biến môi trường)

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `AI_COMPANY_CEO_MODEL` | `claude-opus-5-5` | Model của Tổng Giám đốc |
| `AI_COMPANY_CEO_EFFORT` | `high` | Mức suy luận của Tổng Giám đốc (`low`…`max`) |
| `AI_COMPANY_DEPT_MODEL` | `claude-sonnet-5-5` | Model của các phòng ban (đặt `claude-opus-5-5` để có chất lượng cao nhất) |
| `AI_COMPANY_BUDGET_USD` | `10` | Trần chi phí mặc định cho mỗi phiên |
| `AI_COMPANY_ENABLE_WEB` | `0` | `1` = bật web search/fetch cho CEO, Kinh doanh, Marketing, Đào tạo, Công nghệ, Mua hàng, R&D, Xuất nhập khẩu, Đầu tư, Thương mại điện tử, Quan hệ cổ đông |
| `AI_COMPANY_ALLOWED_HOSTS` | (trống) | Danh sách tên miền sandbox được truy cập, cách nhau bởi dấu phẩy |
| `AI_COMPANY_UNRESTRICTED_NETWORK` | `0` | `1` = sandbox được ra Internet tự do |
| `AI_COMPANY_PROFILE` | `company_profile.md` | Đường dẫn hồ sơ công ty |
| `AI_COMPANY_EXPORT` | `docx,pdf,html` | Định dạng xuất sau mỗi lượt (để trống để tắt) |
| `AI_COMPANY_PDF_FONT` | (tự tìm) | Phông .ttf Unicode cho PDF khi không có LibreOffice |

Sau khi đổi model, công cụ web hoặc mạng, chạy lại `python -m ai_company.setup`.

### Cho phép truy cập web

Mặc định sandbox chỉ được tải thư viện Python/npm, **không** ra Internet, và các công cụ web bị tắt.
Muốn phòng Marketing/Kinh doanh/Mua hàng tra cứu thị trường, đối thủ:

```bash
export AI_COMPANY_ENABLE_WEB=1
# Cách 1 (an toàn hơn): chỉ cho phép một số trang
export AI_COMPANY_ALLOWED_HOSTS="vnexpress.net,cafef.vn,thuvienphapluat.vn"
# Cách 2: cho phép mọi trang. Cảnh báo: TOÀN BỘ sandbox ra Internet tự do (không chỉ công cụ web),
# nên đừng để dữ liệu nhạy cảm trong hồ sơ công ty khi bật chế độ này.
# export AI_COMPANY_UNRESTRICTED_NETWORK=1
python -m ai_company.setup
```

## Chi phí và an toàn

- **Nền tảng:** hệ thống chạy trên Claude Managed Agents (đang ở giai đoạn beta). Anthropic chạy vòng lặp agent
  và sandbox; chi phí gồm token của từng agent cộng thời gian chạy phiên. Lịch sử phiên được lưu trên Anthropic
  cho đến khi bạn xóa.
- **Trần chi phí:** mỗi phiên có ngân sách cứng (mặc định 10 USD). Khi chạm trần, phiên tạm dừng và chương
  trình hỏi bạn có muốn nâng trần không.
- **Dynamic workflows** đang **bật** cho Tổng Giám đốc: với việc có rất nhiều hạng mục giống nhau (ví dụ soạn
  JD cho 30 vị trí), Tổng Giám đốc có thể khởi chạy một workflow để nhiều phòng ban xử lý song song theo giai
  đoạn. Việc này nhanh hơn nhưng tốn token hơn. Muốn tắt: trong `ai_company/setup.py` đổi
  `"workflows": {...}` thành `"workflows": {"type": "disabled"}` rồi chạy lại setup.
- **Async tools** được bật khi tạo phiên: các agent tiếp tục làm việc trong lúc công cụ đang chạy, và có thể
  làm tăng một chút chi phí. Tắt bằng cách bỏ tham số `async_tools` trong `create_session` (`ai_company/run.py`).
- Công cụ trong sandbox (bash, đọc/ghi tệp) được tự động cho phép vì sandbox là môi trường cô lập. Mọi
  quyết định quan trọng (chi tiền, tuyển dụng, nộp thuế, ký hợp đồng) đều chỉ là **đề xuất** để Chủ tịch quyết.
- Nội dung pháp lý, thuế, lao động do AI soạn cần được đối chiếu văn bản hiện hành hoặc chuyên gia trước khi dùng.

## Tùy biến

- **Sửa chuyên môn một phòng:** sửa `system` trong [`ai_company/departments.py`](ai_company/departments.py).
- **Thêm phòng ban:** hệ thống đã đủ **20 phòng**, mức tối đa một Tổng Giám đốc điều phối được. Muốn thêm phòng
  mới, gộp hai phòng gần nhau (ví dụ Kế toán + Tài chính, Dự án + Đầu tư) hoặc bỏ phòng ít dùng trong
  `DEPARTMENTS`, rồi thêm `Department(...)` mới và dòng mô tả trong `CEO_SYSTEM` ([`ai_company/ceo.py`](ai_company/ceo.py)).
- **Cách điều hành của CEO:** sửa `CEO_SYSTEM` trong `ai_company/ceo.py`.

Sau mỗi thay đổi: `python -m ai_company.setup`.

## Cấu trúc mã nguồn

```
ai_company/
  departments.py   # 20 phòng ban: mô tả, prompt chuyên môn, công cụ
  ceo.py           # Tổng Giám đốc: prompt điều phối
  setup.py         # tạo/cập nhật environment + agent (chạy khi cấu hình thay đổi)
  run.py           # trò chuyện với Tổng Giám đốc, theo dõi phòng ban, tải tệp kết quả
  export.py        # xuất báo cáo .md sang Word, PDF, trang HTML
company_profile.md # hồ sơ công ty (bạn điền)
docs/              # tài liệu giới thiệu hệ thống (+ bản Word/PDF/HTML)
```
