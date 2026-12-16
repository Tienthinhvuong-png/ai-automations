"""Vòng lặp agent (manual agentic loop) trên Claude Messages API.

Dùng vòng lặp thủ công thay vì tool runner để:
- ghi từng bước (lời gọi model, tool, uỷ quyền) vào nhật ký cho dashboard;
- chạy song song nhiều tool_use trong cùng một lượt (vd điều phối viên giao việc cho 3 agent một lúc);
- tạo công cụ uỷ quyền động cho điều phối viên.
"""

from __future__ import annotations

import json
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Callable

import anthropic

from .config import FALLBACK_BETA, Settings
from .models import AgentSpec, RunResult
from .registry import AgentRegistry
from .store import RunStore
from .tools import Tool, _obj

# Model nhận tham số `fallbacks` phía server.
FALLBACK_MODELS = {"claude-fable-5-2", "claude-fable-5-1", "claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5"}
# Model không dùng adaptive thinking.
NO_ADAPTIVE = {"claude-haiku-4-5"}

DELEGATION_GUIDE = """

## Làm việc nhóm
Bạn có thể giao việc cho agent chuyên trách bằng công cụ `delegate_task` (xem danh sách bằng `list_agents`).
- Chia việc thành các phần độc lập; gọi nhiều `delegate_task` trong cùng một lượt để chúng chạy song song.
- Mỗi nhiệm vụ giao đi phải tự đủ ngữ cảnh: agent nhận việc không thấy cuộc trò chuyện này.
- Việc nhỏ, đơn giản thì tự làm, không cần giao.
- Cuối cùng, tổng hợp kết quả thành một câu trả lời hoàn chỉnh cho người dùng."""


class AgentRuntime:
    def __init__(
        self,
        settings: Settings,
        registry: AgentRegistry,
        tools: dict[str, Tool],
        store: RunStore,
        client: Any | None = None,
    ):
        self.settings = settings
        self.registry = registry
        self.tools = tools
        self.store = store
        # client=None => chế độ offline (không gọi API, dùng để thử giao diện)
        self.client = client
        self._pool = ThreadPoolExecutor(max_workers=8, thread_name_prefix="tool")

    @property
    def offline(self) -> bool:
        return self.client is None

    # ------------------------------------------------------------------ public
    def run(
        self,
        agent_name: str,
        task: str,
        *,
        parent_id: str | None = None,
        mode: str = "agent",
        depth: int = 0,
        run_id: str | None = None,
    ) -> RunResult:
        spec = self.registry.get(agent_name)
        if run_id is None:
            run_id = self.store.create_run(spec.name, task, mode, parent_id)
        self.store.add_event(run_id, "start", {"agent": spec.name, "task": task, "depth": depth})
        try:
            if self.offline:
                result = self._run_offline(spec, task, run_id)
            else:
                result = self._run_loop(spec, task, run_id, depth)
        except anthropic.APIError as e:  # lỗi API: ghi lại, không làm sập tiến trình
            result = RunResult(run_id, spec.name, "failed", "", error=f"{type(e).__name__}: {e}")
        except Exception as e:  # noqa: BLE001
            result = RunResult(run_id, spec.name, "failed", "", error=f"{type(e).__name__}: {e}")
        self.store.finish_run(
            run_id, result.status, result.output, result.error, result.input_tokens, result.output_tokens
        )
        self.store.add_event(run_id, "end", {"status": result.status, "error": result.error})
        return result

    # ------------------------------------------------------------------ internals
    def _tools_for(self, spec: AgentSpec, run_id: str, depth: int) -> tuple[list[dict], dict[str, Callable[..., str]]]:
        defs: list[dict] = []
        handlers: dict[str, Callable[..., str]] = {}
        for name in spec.tools:
            tool = self.tools[name]
            defs.append(tool.api_definition())
            if tool.kind == "local" and tool.fn is not None:
                handlers[name] = tool.fn
        if spec.can_delegate and depth < self.settings.max_delegation_depth:
            d_defs, d_handlers = self._delegation_tools(spec, run_id, depth)
            defs += d_defs
            handlers.update(d_handlers)
        return defs, handlers

    def _delegation_tools(self, spec: AgentSpec, run_id: str, depth: int):
        others = [a for a in self.registry.list() if a.name != spec.name]
        names = [a.name for a in others]

        def list_agents() -> str:
            return "\n".join(f"- {a.name}: {a.title} — {a.description}" for a in others)

        def delegate_task(agent: str, task: str) -> str:
            if agent not in names:
                raise ValueError(f"Không có agent '{agent}'. Hãy gọi list_agents.")
            self.store.add_event(run_id, "delegate", {"agent": agent, "task": task})
            sub = self.run(agent, task, parent_id=run_id, mode="delegated", depth=depth + 1)
            if sub.status != "completed":
                raise RuntimeError(f"Agent {agent} không hoàn thành ({sub.status}): {sub.error or sub.output}")
            return sub.output

        defs = [
            {
                "name": "list_agents",
                "description": "Liệt kê các agent chuyên trách có thể nhận việc.",
                "input_schema": _obj({}),
                "strict": True,
            },
            {
                "name": "delegate_task",
                "description": "Giao một nhiệm vụ tự đủ ngữ cảnh cho một agent chuyên trách và nhận lại kết quả.",
                "input_schema": _obj({
                    "agent": {"type": "string", "enum": names, "description": "Tên agent nhận việc"},
                    "task": {"type": "string", "description": "Mô tả nhiệm vụ đầy đủ, kèm mọi dữ liệu cần thiết"},
                }),
                "strict": True,
            },
        ]
        return defs, {"list_agents": list_agents, "delegate_task": delegate_task}

    def _request_kwargs(self, spec: AgentSpec, system: str, tools: list[dict]) -> dict[str, Any]:
        model = spec.model or self.settings.model
        kwargs: dict[str, Any] = {
            "model": model,
            "max_tokens": self.settings.max_tokens,
            "system": system,
            "output_config": {"effort": spec.effort},
            # Tự động cache phần đầu (system + tools + lịch sử) giữa các vòng lặp
            "cache_control": {"type": "ephemeral"},
        }
        if model not in NO_ADAPTIVE:
            kwargs["thinking"] = {"type": "adaptive"}
        if tools:
            kwargs["tools"] = tools
        if self.settings.use_fallbacks and model in FALLBACK_MODELS:
            kwargs["betas"] = [FALLBACK_BETA]
            kwargs["fallbacks"] = "default"
        return kwargs

    def _run_loop(self, spec: AgentSpec, task: str, run_id: str, depth: int) -> RunResult:
        tool_defs, handlers = self._tools_for(spec, run_id, depth)
        system = spec.system_prompt
        if "delegate_task" in handlers:
            system += DELEGATION_GUIDE
        kwargs = self._request_kwargs(spec, system, tool_defs)
        messages: list[dict[str, Any]] = [{"role": "user", "content": task}]
        in_tok = out_tok = 0

        for iteration in range(1, self.settings.max_iterations + 1):
            response = self.client.beta.messages.create(messages=messages, **kwargs)
            usage = response.usage
            in_tok += (usage.input_tokens or 0) + (getattr(usage, "cache_read_input_tokens", 0) or 0) \
                + (getattr(usage, "cache_creation_input_tokens", 0) or 0)
            out_tok += usage.output_tokens or 0
            self.store.add_event(run_id, "model_call", {
                "iteration": iteration, "stop_reason": response.stop_reason, "model": response.model,
                "input_tokens": usage.input_tokens, "output_tokens": usage.output_tokens,
                "cache_read_input_tokens": getattr(usage, "cache_read_input_tokens", 0),
            })
            for block in response.content:
                if block.type == "fallback":
                    self.store.add_event(run_id, "fallback", {"to": getattr(block.to, "model", None)})
                elif block.type == "text" and block.text.strip():
                    self.store.add_event(run_id, "text", {"text": block.text})

            if response.stop_reason == "refusal":
                details = response.stop_details
                category = getattr(details, "category", None) if details else None
                self.store.add_event(run_id, "refusal", {"category": category})
                return RunResult(run_id, spec.name, "refused", _text(response),
                                 in_tok, out_tok, error=f"Model từ chối (category={category})")

            # Luôn giữ nguyên toàn bộ content (gồm thinking blocks) khi gửi lại
            messages.append({"role": "assistant", "content": response.content})

            if response.stop_reason == "pause_turn":
                continue
            if response.stop_reason != "tool_use":
                if response.stop_reason == "max_tokens":
                    self.store.add_event(run_id, "warning", {"message": "Đầu ra bị cắt do max_tokens"})
                return RunResult(run_id, spec.name, "completed", _text(response), in_tok, out_tok)

            tool_uses = [b for b in response.content if b.type == "tool_use"]
            results = list(self._pool.map(lambda b: self._exec_tool(run_id, handlers, b), tool_uses)) \
                if len(tool_uses) > 1 else [self._exec_tool(run_id, handlers, b) for b in tool_uses]
            # Mọi tool_result trả về trong MỘT user message
            messages.append({"role": "user", "content": results})

        return RunResult(run_id, spec.name, "max_iterations", _text(response), in_tok, out_tok,
                         error=f"Vượt quá {self.settings.max_iterations} vòng lặp")

    def _exec_tool(self, run_id: str, handlers: dict[str, Callable[..., str]], block: Any) -> dict[str, Any]:
        args = block.input if isinstance(block.input, dict) else {}
        self.store.add_event(run_id, "tool_call", {"tool": block.name, "input": args})
        fn = handlers.get(block.name)
        try:
            if fn is None:
                raise ValueError(f"Công cụ '{block.name}' không tồn tại")
            output = str(fn(**args))
            is_error = False
        except Exception as e:  # noqa: BLE001 — trả lỗi cho model tự xử lý
            output, is_error = f"Lỗi: {e}", True
        self.store.add_event(run_id, "tool_result", {"tool": block.name, "is_error": is_error, "output": output[:4000]})
        return {"type": "tool_result", "tool_use_id": block.id, "content": output, "is_error": is_error}

    def _run_offline(self, spec: AgentSpec, task: str, run_id: str) -> RunResult:
        text = (
            f"[Chế độ offline] Agent **{spec.title}** đã nhận nhiệm vụ:\n\n> {task}\n\n"
            f"Công cụ sẵn có: {', '.join(spec.tools) or '(không)'}.\n"
            "Đặt ANTHROPIC_API_KEY (hoặc chạy `ant auth login`) và tắt AGENTS_OFFLINE để chạy thật."
        )
        self.store.add_event(run_id, "text", {"text": text})
        return RunResult(run_id, spec.name, "completed", text)


def _text(response: Any) -> str:
    return "\n".join(b.text for b in response.content if b.type == "text").strip()


def dumps(obj: Any) -> str:
    return json.dumps(obj, ensure_ascii=False, indent=2, default=str)
