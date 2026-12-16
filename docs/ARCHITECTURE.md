# Kiến trúc AI Agents System

## 1. Tổng quan

```
                       ┌──────────────────────── Dashboard (FastAPI + HTML) ─┐
 Người dùng ──► CLI ───┤  /api/runs  /api/agents  /api/route  /api/status   │
                       └──────────────────────────────┬──────────────────────┘
                                                      ▼
                                              AgentSystem (system.py)
              ┌───────────────┬───────────────┬───────┴───────┬────────────────┐
              ▼               ▼               ▼               ▼                ▼
          Router         AgentRuntime     AgentFactory    AgentRegistry     RunStore
       (router.py)      (runtime.py)     (factory.py)    (registry.py)     (store.py)
       chọn agent       vòng lặp agent   tạo agent mới   agents/*.json     SQLite: runs,
                        + công cụ        từ mô tả                          events
                              │
                              ▼
                   Claude Messages API (claude-opus-5-5)
```

## 2. Các luồng chính

### 2.1 Tự động (mode `auto`)
1. `Router.route(task)` gọi Claude với **structured output** (JSON schema, `enum` = tên các agent, `effort: low`).
   Lỗi hoặc offline → chấm điểm từ khoá (bỏ dấu tiếng Việt). Nhiều lĩnh vực cùng khớp → `orchestrator`.
2. `AgentRuntime.run(agent, task)` chạy vòng lặp agent.

### 2.2 Cả đội (mode `orchestrate`)
`orchestrator` có `can_delegate: true` nên runtime cấp thêm 2 công cụ động:
- `list_agents()` — danh mục agent.
- `delegate_task(agent, task)` — chạy agent con, trả kết quả về làm `tool_result`.

Khi model gọi nhiều `delegate_task` trong cùng một lượt, runtime chạy chúng **song song** (ThreadPool) và
trả mọi `tool_result` trong **một** user message. Agent con là một run riêng (`parent_id` = run cha) nên
dashboard hiển thị được cây giao việc. Độ sâu uỷ quyền giới hạn bởi `max_delegation_depth` (mặc định 2).

### 2.3 Tạo agent
`AgentFactory.design(description)` → Claude (structured output, `effort: medium`) trả về đặc tả gồm
name/title/description/system_prompt/tools/keywords/effort/can_delegate. Hệ thống:
1. lọc công cụ không tồn tại, chuẩn hoá `name` thành slug và tránh trùng tên (`-2`, `-3`…);
2. kiểm tra (`AgentSpec.validate`);
3. lưu `agents/custom/<name>.json`. Agent dùng được ngay cho router và giao việc.

Dashboard luôn cho xem và sửa bản thiết kế **trước khi lưu**.

## 3. Vòng lặp agent (runtime.py)

Dùng vòng lặp thủ công (không dùng tool runner) để ghi nhật ký từng bước, chạy song song tool và tạo công cụ động.

Mỗi request:

| Tham số | Giá trị | Lý do |
|---|---|---|
| `model` | `claude-opus-5-5` (hoặc `spec.model`) | Model mặc định. |
| `thinking` | `{"type": "adaptive"}` | Model tự quyết định suy nghĩ bao nhiêu. |
| `output_config.effort` | theo agent (`low`…`max`) | Đánh đổi chất lượng / chi phí theo từng agent. |
| `cache_control` | `{"type": "ephemeral"}` | Tự cache system + tools + lịch sử giữa các vòng. |
| `fallbacks` + beta `server-side-fallback-2026-07-01` | `"default"` | Khi bộ phân loại an toàn từ chối, API tự chạy lại trên model dự phòng. |
| `tools` | công cụ local có `strict: true` + công cụ server | Đầu vào công cụ luôn đúng schema. |

Xử lý `stop_reason`:
- `tool_use` → chạy công cụ, lỗi trả về `is_error: true` để model tự xử lý;
- `pause_turn` → gửi lại để server tiếp tục (web search dài);
- `refusal` → kết thúc run với trạng thái `refused` và category;
- `max_tokens` → kết thúc kèm cảnh báo;
- quá `max_iterations` → trạng thái `max_iterations`.

Toàn bộ `response.content` (kể cả thinking block) được gửi lại nguyên vẹn ở vòng sau.

## 4. Dữ liệu

- **Agent**: file JSON (`agents/builtin` chỉ đọc, `agents/custom` đọc/ghi). Quản lý bằng git được.
- **Nhật ký** (`data/runs.sqlite3`):
  - `runs(id, parent_id, agent, mode, task, status, output, error, input_tokens, output_tokens, started_at, finished_at)`
  - `events(run_id, ts, kind, data)` — `kind`: start, route, model_call, text, tool_call, tool_result, delegate, refusal, fallback, warning, end.
- **Workspace** (`workspace/`): nơi duy nhất công cụ file được đọc/ghi (chặn `../`).

## 5. Bảo mật & giới hạn

- Công cụ local không chạy shell; `calculator` dùng AST an toàn, giới hạn số mũ.
- File chỉ trong `workspace/`, tối đa 2MB/file.
- Dashboard mặc định chỉ nghe `127.0.0.1`. Chưa có xác thực — **đừng mở ra Internet** khi chưa thêm đăng nhập.
- Chi phí: mỗi run lưu số token; chế độ cả đội nhân chi phí theo số agent con.

## 6. Mở rộng

| Muốn | Làm |
|---|---|
| Thêm công cụ | Thêm `Tool(...)` trong `tools.build_tools()`; khai báo tên trong `tools` của agent. |
| Agent mới | Dashboard → Tạo Agent, `agents create`, hoặc thêm JSON vào `agents/custom/`. |
| Model khác cho một agent | Trường `model` trong JSON của agent. |
| Kết nối MCP server | Dùng `mcp_servers` + `mcp_toolset` của Messages API trong `_request_kwargs`. |
| Chạy agent theo lịch / host hộ | Cân nhắc Claude Managed Agents (Anthropic chạy vòng lặp và sandbox). |

## 7. Lộ trình đề xuất

1. Đăng nhập/phân quyền cho dashboard; triển khai sau reverse proxy.
2. Streaming câu trả lời lên dashboard (SSE) thay vì polling.
3. Bộ đánh giá (eval) cho router và từng agent chuyên ngành.
4. Công cụ chuyên ngành thật: đổi âm-dương lịch đầy đủ, kết nối POS/kho, tạo ảnh/video.
5. Bộ nhớ dài hạn theo khách hàng / dự án.
