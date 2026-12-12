"""Làm việc với Tổng Giám đốc AI.

    python -m ai_company.run                         # trò chuyện nhiều lượt
    python -m ai_company.run -t "Lập kế hoạch ra mắt sản phẩm X"   # giao một việc rồi thoát
    python -m ai_company.run --session sesn_...       # tiếp tục phiên cũ
    python -m ai_company.run --budget 20              # trần chi phí phiên (USD), mặc định 10

Kết quả (các tệp phòng ban tạo ra) được tải về ./outputs/<session_id>/ sau mỗi lượt, và các báo cáo
.md được xuất sang Word, PDF và một trang HTML tại ./outputs/<session_id>/_xuat_ban/.
"""

from __future__ import annotations

import argparse
import hashlib
import os
import sys
import time
from pathlib import Path

import anthropic

from .export import export
from .setup import load_state, save_state

PROFILE_FILE = Path(os.environ.get("AI_COMPANY_PROFILE", "company_profile.md"))
PROFILE_MOUNT = "/workspace/ho_so_cong_ty.md"
OUTPUT_DIR = Path(os.environ.get("AI_COMPANY_OUTPUT_DIR", "outputs"))

DIM, BOLD, CYAN, GREEN, YELLOW, RED, RESET = (
    "\033[2m", "\033[1m", "\033[36m", "\033[32m", "\033[33m", "\033[31m", "\033[0m"
)
if not sys.stdout.isatty():
    DIM = BOLD = CYAN = GREEN = YELLOW = RED = RESET = ""


def text_of(content) -> str:
    """Lấy phần chữ từ content (list các block hoặc chuỗi)."""
    if content is None:
        return ""
    if isinstance(content, str):
        return content
    parts = []
    for block in content:
        t = getattr(block, "text", None)
        if t is None and isinstance(block, dict):
            t = block.get("text")
        if t:
            parts.append(t)
    return "\n".join(parts)


def short(s: str, n: int = 400) -> str:
    s = " ".join(s.split())
    return s if len(s) <= n else s[: n - 1] + "…"


def budget_param(usd: float) -> dict:
    return {"type": "limit", "max_list_cost": {"amount": str(int(round(usd * 100))), "currency": "USD"}}


# ---------------------------------------------------------------------------
# Phiên làm việc
# ---------------------------------------------------------------------------

def upload_profile(client: anthropic.Anthropic, state: dict) -> str | None:
    """Tải hồ sơ công ty lên Files API (chỉ tải lại khi nội dung đổi)."""
    if not PROFILE_FILE.exists():
        print(f"{YELLOW}Không thấy {PROFILE_FILE}; các agent sẽ làm việc không có hồ sơ công ty.{RESET}")
        return None
    data = PROFILE_FILE.read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    cached = state.get("profile_file", {})
    if cached.get("sha256") == digest:
        return cached["id"]
    uploaded = client.beta.files.upload(file=(PROFILE_FILE.name, data, "text/markdown"))
    state["profile_file"] = {"sha256": digest, "id": uploaded.id}
    save_state(state)
    return uploaded.id


def create_session(client: anthropic.Anthropic, state: dict, budget_usd: float) -> str:
    resources = []
    file_id = upload_profile(client, state)
    if file_id:
        resources.append({"type": "file", "file_id": file_id, "mount_path": PROFILE_MOUNT})
    params = dict(
        agent=state["ceo"]["id"],  # luôn dùng version mới nhất của Tổng Giám đốc
        environment_id=state["environment_id"],
        title="Công ty AI - phiên làm việc",
        budget=budget_param(budget_usd),
        resources=resources,
    )
    try:
        # Async tools: các phòng ban tiếp tục làm việc trong khi công cụ chạy, và bạn có thể
        # nhắn thêm cho CEO giữa chừng.
        session = client.beta.sessions.create(async_tools={"type": "enabled"}, **params)
    except anthropic.BadRequestError as e:
        if "async_tools_unsupported" not in str(e):
            raise
        print(f"{YELLOW}Model hiện tại không hỗ trợ async tools; tạo phiên không có async tools.{RESET}")
        session = client.beta.sessions.create(**params)
    print(f"{DIM}Phiên: {session.id}\n"
          f"Xem chi tiết: https://platform.claude.com/workspaces/default/agents/sessions/{session.id}{RESET}")
    return session.id


# ---------------------------------------------------------------------------
# Một lượt làm việc: gửi yêu cầu, theo dõi CEO & các phòng ban đến khi xong
# ---------------------------------------------------------------------------

class TurnRunner:
    def __init__(self, client: anthropic.Anthropic, session_id: str):
        self.client = client
        self.session_id = session_id
        self.seen: set[str] = set()
        self.confirmed: set[str] = set()
        self.open_runs: set[str] = set()
        self.run_phases: dict[str, dict[str, str]] = {}

    def send(self, events: list[dict]) -> None:
        self.client.with_options(max_retries=10).beta.sessions.events.send(self.session_id, events=events)

    def approve(self, event) -> bool:
        """Công cụ nào cần duyệt thì hỏi Chủ tịch (không có người trả lời -> từ chối)."""
        if not sys.stdin.isatty():
            return False
        who = getattr(event, "session_thread_id", None) or "CEO"
        print(f"\n{YELLOW}⚠ Yêu cầu duyệt công cụ '{event.name}' từ {who}:{RESET} {short(str(event.input), 300)}")
        return input("Cho phép? [y/N] ").strip().lower() in ("y", "yes", "c", "co", "có")

    def handle(self, event) -> str | None:
        """Xử lý một event. Trả về 'done' / 'stop' khi lượt kết thúc."""
        if event.id in self.seen:
            return None
        self.seen.add(event.id)
        t = event.type

        if t == "agent.message":
            txt = text_of(event.content)
            if txt:
                print(f"\n{BOLD}{GREEN}Tổng Giám đốc:{RESET} {txt}")
        elif t == "agent.thread_message_sent":
            print(f"\n{CYAN}📤 CEO → {event.to_agent_name}:{RESET} {DIM}{short(text_of(event.content))}{RESET}")
        elif t == "agent.thread_message_received":
            name = event.from_agent_name
            if name == "anthropic.advisor":
                return None
            print(f"\n{CYAN}📥 {name} báo cáo:{RESET} {short(text_of(event.content), 1200)}")
        elif t == "session.thread_created":
            run = f" (workflow {event.workflow_run_id})" if getattr(event, "workflow_run_id", None) else ""
            print(f"{DIM}  + {event.agent_name} bắt đầu làm việc{run}{RESET}")
        elif t == "agent.tool_use":
            if getattr(event, "evaluated_permission", None) == "ask" and event.id not in self.confirmed:
                self.confirmed.add(event.id)
                ok = self.approve(event)
                self.send([{"type": "user.tool_confirmation", "tool_use_id": event.id,
                            "result": "allow" if ok else "deny"}])
            elif not getattr(event, "session_thread_id", None):
                print(f"{DIM}  · CEO dùng công cụ {event.name}{RESET}")
        elif t == "agent.mcp_tool_use":
            if getattr(event, "evaluated_permission", None) == "ask" and event.id not in self.confirmed:
                self.confirmed.add(event.id)
                ok = self.approve(event)
                self.send([{"type": "user.tool_confirmation", "tool_use_id": event.id,
                            "result": "allow" if ok else "deny"}])
        elif t == "workflow_run.created":
            self.open_runs.add(event.workflow_run_id)
            self.run_phases[event.workflow_run_id] = {p.id: p.name for p in (event.phases or [])}
            print(f"\n{CYAN}⚙ Workflow '{event.name}' khởi tạo ({len(event.phases or [])} giai đoạn){RESET}")
        elif t == "workflow_run.phase_started":
            name = self.run_phases.get(event.workflow_run_id, {}).get(
                event.workflow_run_phase_id, event.workflow_run_phase_id)
            print(f"{DIM}  ⚙ Giai đoạn: {name}{RESET}")
        elif t == "workflow_run.error":
            print(f"{RED}  ⚙ Lỗi workflow: {event.error.message}{RESET}")
        elif t == "workflow_run.status_ended":
            self.open_runs.discard(event.workflow_run_id)
            print(f"{CYAN}⚙ Workflow kết thúc: {event.result.type}{RESET}")
        elif t == "session.error":
            err = getattr(event, "error", None)
            print(f"{RED}Lỗi phiên: {getattr(err, 'message', err)}{RESET}")
        elif t == "session.status_idle":
            reason = event.stop_reason.type
            if reason == "end_turn" and not self.open_runs:
                return "done"
            if reason == "budget_reached":
                return "budget"
            if reason == "retries_exhausted":
                print(f"{RED}Agent dừng do lỗi lặp lại. Bạn có thể nhắn 'tiếp tục' để thử lại.{RESET}")
                return "done"
            # requires_action hoặc còn workflow đang mở: tiếp tục chờ
        elif t == "session.status_terminated":
            print(f"{RED}Phiên đã kết thúc.{RESET}")
            return "stop"
        return None

    def handle_budget(self) -> bool:
        session = self.client.beta.sessions.retrieve(self.session_id)
        print(f"\n{YELLOW}Đã chạm trần ngân sách của phiên. Chi phí hiện tại: {session.usage}{RESET}")
        if not sys.stdin.isatty():
            return False
        raw = input("Nhập trần ngân sách MỚI (USD, lớn hơn chi phí đã dùng) hoặc Enter để dừng: ").strip()
        if not raw:
            return False
        try:
            self.client.beta.sessions.update(self.session_id, budget=budget_param(float(raw)))
            print(f"{DIM}Đã nâng trần ngân sách lên ${raw}. Tiếp tục…{RESET}")
            return True
        except (ValueError, anthropic.BadRequestError) as e:
            print(f"{RED}Không nâng được ngân sách: {e}{RESET}")
            return False

    def run_turn(self, message: str | None) -> str:
        """Gửi message (nếu có) và theo dõi đến khi lượt kết thúc. Tự kết nối lại khi stream rớt."""
        to_send = message
        while True:
            try:
                with self.client.beta.sessions.events.stream(self.session_id) as stream:
                    if to_send is not None:
                        self.send([{"type": "user.message", "content": [{"type": "text", "text": to_send}]}])
                        to_send = None
                    else:
                        # Kết nối lại: bắt kịp các event bị lỡ (event đã xử lý được bỏ qua)
                        last = None
                        for ev in self.client.beta.sessions.events.list(self.session_id):
                            r = self.handle(ev)
                            if r:
                                last = r
                            elif ev.type in ("session.status_running", "user.message"):
                                last = None
                        if last == "budget":
                            if not self.handle_budget():
                                return "stop"
                        elif last:
                            return last
                    for event in stream:
                        result = self.handle(event)
                        if result == "budget":
                            if self.handle_budget():
                                continue
                            return "stop"
                        if result:
                            return result
            except (anthropic.APIConnectionError, anthropic.InternalServerError) as e:
                print(f"{DIM}Mất kết nối stream ({e.__class__.__name__}), đang kết nối lại…{RESET}")
                time.sleep(2)
            # Stream kết thúc mà lượt chưa xong: kết nối lại


def download_outputs(client: anthropic.Anthropic, session_id: str) -> None:
    target = OUTPUT_DIR / session_id
    for attempt in range(3):
        files = [f for f in client.beta.files.list(scope_id=session_id, betas=["managed-agents-2026-04-01"])
                 if getattr(f, "downloadable", False)]
        if files:
            break
        time.sleep(2)  # độ trễ lập chỉ mục vài giây sau khi agent dừng
    else:
        return
    target.mkdir(parents=True, exist_ok=True)
    new = 0
    for f in files:
        name = f.filename.replace("/mnt/session/outputs/", "").lstrip("/")
        path = target / name
        if path.exists() and path.stat().st_size == f.size_bytes:
            continue
        path.parent.mkdir(parents=True, exist_ok=True)
        client.beta.files.download(f.id).write_to_file(path)
        new += 1
    if new:
        print(f"\n{GREEN}📁 Đã tải {new} tệp kết quả về {target}/{RESET}")
    if os.environ.get("AI_COMPANY_EXPORT", "docx,pdf,html").strip():
        formats = tuple(f.strip() for f in os.environ.get("AI_COMPANY_EXPORT", "docx,pdf,html").split(","))
        try:
            out = export(target, formats, quiet=True)
            print(f"{GREEN}📄 Bản Word / PDF / HTML: {out}/ (mở {out / 'index.html'} để xem tất cả){RESET}")
        except Exception as e:  # không để lỗi xuất tệp làm hỏng phiên làm việc
            print(f"{YELLOW}Không xuất được Word/PDF/HTML: {e}{RESET}")


def main() -> None:
    ap = argparse.ArgumentParser(description="Làm việc với công ty AI")
    ap.add_argument("-t", "--task", help="Giao một nhiệm vụ rồi thoát")
    ap.add_argument("--session", help="ID phiên cũ để tiếp tục")
    ap.add_argument("--budget", type=float, default=float(os.environ.get("AI_COMPANY_BUDGET_USD", "10")),
                    help="Trần chi phí cho phiên mới, USD (mặc định 10)")
    args = ap.parse_args()

    state = load_state()
    if "ceo" not in state:
        sys.exit("Chưa cài đặt. Chạy trước: python -m ai_company.setup")

    client = anthropic.Anthropic()
    session_id = args.session or create_session(client, state, args.budget)
    runner = TurnRunner(client, session_id)
    if args.session:
        # Đánh dấu lịch sử cũ là đã xem để không in lại
        for ev in client.beta.sessions.events.list(session_id):
            runner.seen.add(ev.id)

    if args.task:
        runner.run_turn(args.task)
        download_outputs(client, session_id)
        return

    print(f"{BOLD}Công ty AI sẵn sàng.{RESET} Nhập yêu cầu cho Tổng Giám đốc (gõ 'thoat' để kết thúc).")
    while True:
        try:
            msg = input(f"\n{BOLD}Chủ tịch > {RESET}").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if not msg:
            continue
        if msg.lower() in ("thoat", "thoát", "exit", "quit"):
            break
        try:
            result = runner.run_turn(msg)
        except KeyboardInterrupt:
            # Ctrl+C: dừng lượt hiện tại của mọi agent
            runner.send([{"type": "user.interrupt"}])
            print(f"\n{YELLOW}Đã yêu cầu dừng lượt hiện tại.{RESET}")
            continue
        download_outputs(client, session_id)
        if result == "stop":
            break
    print(f"{DIM}Tiếp tục phiên này sau: python -m ai_company.run --session {session_id}{RESET}")


if __name__ == "__main__":
    main()
