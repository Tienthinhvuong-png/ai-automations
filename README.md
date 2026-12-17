# AI Agents System

Hệ thống nhiều AI agent chạy trên **Claude API** (model mặc định `claude-opus-5-5`), gồm:

| Thành phần | Chức năng |
|---|---|
| **Điều phối đa agent** | Agent `orchestrator` chia việc lớn, giao cho các agent chuyên trách **chạy song song**, rồi tổng hợp. |
| **Router** | Đọc yêu cầu và tự chọn agent phù hợp (Claude + structured output; rơi về chấm điểm từ khoá khi offline/lỗi). |
| **5 trợ lý chuyên ngành** | Video quảng cáo · App tử vi & phong thủy · Quản trị chuỗi nhà sách · App bán hàng · Xuất bản sách. |
| **Đội lõi** | Nhà nghiên cứu (web search), Biên tập viên, Kiểm duyệt chất lượng. |
| **Tạo AI Agent** | Mô tả bằng lời → Claude thiết kế system prompt, công cụ, từ khoá → xem lại, sửa, lưu. Hoặc tự viết từ đầu. |
| **Dashboard web** | Có đăng nhập. Giao việc, theo dõi từng bước (gọi model, công cụ, giao việc), lịch sử, thống kê token, quản lý agent và người dùng. |
| **CLI** | `agents list / ask / route / create / runs / serve`. |

Kiến trúc chi tiết: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Cài đặt

```bash
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
```

Đăng nhập Claude API (chọn một):

```bash
ant auth login                      # đăng nhập qua trình duyệt (tài khoản Claude Console)
# hoặc
export ANTHROPIC_API_KEY=sk-ant-...
```

> Nếu dùng Claude Code và thấy cảnh báo `/login` sắp hết hạn, hãy chạy `/login` trước — nếu không Claude Code có thể tự chuyển sang dùng đăng nhập Console ở trên (tính phí vào tổ chức Console).

## Sử dụng

### Dashboard

Tạo tài khoản admin đầu tiên (chỉ làm một lần), rồi chạy dashboard:

```bash
agents user add admin --role admin   # nhập mật khẩu (≥ 8 ký tự)
agents serve                         # http://127.0.0.1:8000 → trang đăng nhập
agents --offline serve               # thử giao diện, không gọi API
```

Có thể tạo admin đầu tiên bằng biến môi trường thay cho lệnh trên (hợp với Docker):
`AGENTS_ADMIN_USER=admin AGENTS_ADMIN_PASSWORD=... agents serve`. Biến này chỉ có tác dụng khi chưa có tài khoản nào.

**Phân quyền**

| Vai trò | Được làm |
|---|---|
| `member` | Xem agent, giao việc, xem lịch sử chạy, đổi mật khẩu của mình. |
| `admin` | Thêm: tạo / sửa / xoá agent, thêm / xoá người dùng, đổi vai trò, đặt lại mật khẩu. |

**Quản lý người dùng** — trong tab *Người dùng* của dashboard (admin), hoặc dòng lệnh:

```bash
agents user list
agents user add lan                  # member
agents user role lan admin
agents user passwd lan               # đặt lại mật khẩu, đăng xuất mọi phiên của lan
agents user delete lan
```

**Đưa dashboard lên mạng**: chạy sau reverse proxy có HTTPS (Caddy, Nginx…) và đặt
`AGENTS_COOKIE_SECURE=1` để cookie đăng nhập chỉ gửi qua HTTPS.

### Dòng lệnh

```bash
agents list                                             # danh sách agent
agents route "Viết kịch bản TikTok cho son môi"         # xem router chọn ai
agents ask "Viết kịch bản TikTok 30s cho son môi"       # router tự chọn agent
agents ask --agent tu-vi-phong-thuy "Luận giải tuổi Canh Ngọ 1990"
agents ask --team "Lập kế hoạch ra mắt thương hiệu cà phê: nghiên cứu thị trường, \
  kịch bản video quảng cáo và đặc tả landing page bán hàng"   # cả đội

# Tạo agent mới
agents create "Trợ lý CSKH cho shop mỹ phẩm online: tư vấn sản phẩm, đổi trả, theo dõi đơn" --dry-run
agents create "Trợ lý CSKH cho shop mỹ phẩm online..." --name cskh-my-pham
agents create --from-json my-agent.json
agents delete cskh-my-pham

agents runs                 # lịch sử
agents runs --id <run_id>   # chi tiết một lần chạy
```

Sản phẩm agent tạo ra (kịch bản, đặc tả, code…) được ghi vào thư mục `workspace/`.

### Dùng trong Python

```python
from agents_system.system import AgentSystem

system = AgentSystem()
result, decision = system.ask("Thiết kế mô hình dữ liệu cho sách ký gửi")
print(decision.agent, result.output)

spec = system.factory.create("Trợ lý lập thực đơn ăn kiêng hàng tuần")
system.ask("Thực đơn 7 ngày 1500 kcal", agent=spec.name)
```

## Định nghĩa một agent

Mỗi agent là một file JSON trong `agents/builtin/` (có sẵn) hoặc `agents/custom/` (do bạn tạo):

```json
{
  "name": "cskh-my-pham",
  "title": "CSKH Mỹ phẩm",
  "description": "Trả lời khách hàng shop mỹ phẩm: sản phẩm, đổi trả, đơn hàng.",
  "system_prompt": "Bạn là nhân viên chăm sóc khách hàng ...",
  "tools": ["current_datetime", "calculator", "write_file"],
  "keywords": ["mỹ phẩm", "đổi trả", "đơn hàng"],
  "effort": "medium",
  "category": "custom",
  "can_delegate": false
}
```

Công cụ có sẵn: `current_datetime`, `calculator`, `can_chi_nam`, `write_file`, `read_file`, `list_files`
(chạy trên máy bạn, giới hạn trong `workspace/`) và `web_search`, `web_fetch` (do Anthropic chạy).
Thêm công cụ mới trong `agents_system/tools.py` → `build_tools()`.

## Cấu hình (biến môi trường)

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `AGENTS_MODEL` | `claude-opus-5-5` | Model dùng cho mọi agent (agent có thể ghi đè bằng trường `model`). |
| `AGENTS_OFFLINE` | `0` | `1` = không gọi API. |
| `AGENTS_FALLBACKS` | `1` | Bật server-side fallback khi model từ chối yêu cầu. |
| `AGENTS_MAX_ITERATIONS` | `20` | Số vòng gọi model tối đa cho một agent. |
| `AGENTS_COOKIE_SECURE` | `0` | `1` = cookie đăng nhập chỉ gửi qua HTTPS (bật khi chạy sau HTTPS). |
| `AGENTS_ADMIN_USER` / `AGENTS_ADMIN_PASSWORD` | — | Tạo admin đầu tiên lúc khởi động nếu chưa có tài khoản nào. |
| `AGENTS_DIR` / `AGENTS_DATA_DIR` / `AGENTS_WORKSPACE_DIR` | `agents/` / `data/` / `workspace/` | Thư mục. |

## Kiểm thử

```bash
pytest          # không cần API key: dùng client giả lập
```

## Lưu ý chi phí

Mỗi lần chạy gọi Claude API và tính phí theo token; chế độ "cả đội" gọi nhiều agent nên tốn hơn.
Dashboard hiển thị số token của từng lần chạy. Hạ `effort` của agent (`low`/`medium`) để tiết kiệm cho việc đơn giản.
