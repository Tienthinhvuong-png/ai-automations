"""Điểm vào chính: gom registry, công cụ, runtime, router, factory và nhật ký."""

from __future__ import annotations

from typing import Any

from .auth import AuthStore
from .config import Settings
from .factory import AgentFactory
from .models import RunResult
from .registry import AgentRegistry
from .router import ORCHESTRATOR, RouteDecision, Router
from .runtime import AgentRuntime
from .store import RunStore
from .tools import build_tools


def make_client(settings: Settings) -> Any | None:
    if settings.offline:
        return None
    import anthropic

    # Tự tìm thông tin đăng nhập: ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN hoặc profile của `ant auth login`.
    return anthropic.Anthropic()


class AgentSystem:
    def __init__(self, settings: Settings | None = None, client: Any | None = None, *,
                 store: RunStore | None = None, auth: AuthStore | None = None):
        self.settings = settings or Settings()
        self.client = client if client is not None else make_client(self.settings)
        self.tools = build_tools(self.settings.workspace_dir)
        self.registry = AgentRegistry(self.settings.agents_dir, known_tools=set(self.tools))
        self.store = store or RunStore(self.settings.db_path)
        self.auth = auth or AuthStore(self.settings.db_path)
        self.runtime = AgentRuntime(self.settings, self.registry, self.tools, self.store, self.client)
        self.router = Router(self.registry, self.settings, self.client)
        self.factory = AgentFactory(self.registry, self.tools, self.settings, self.client)

    @property
    def offline(self) -> bool:
        return self.client is None

    def start(self, task: str, mode: str = "auto", agent: str | None = None, user: str | None = None) -> str:
        """Tạo bản ghi run và trả run_id ngay (để chạy nền). Gọi execute() sau đó."""
        name = agent or (ORCHESTRATOR if mode == "orchestrate" else "router")
        return self.store.create_run(name, task, mode, created_by=user)

    def execute(self, run_id: str, task: str, mode: str = "auto", agent: str | None = None) -> tuple[RunResult, RouteDecision | None]:
        decision = None
        if agent:
            target = agent
        elif mode == "orchestrate":
            target = ORCHESTRATOR
        else:
            decision = self.router.route(task)
            self.store.add_event(run_id, "route", decision.to_dict())
            target = decision.agent
        self.store.set_agent(run_id, target)
        return self.runtime.run(target, task, mode=mode, run_id=run_id), decision

    def ask(self, task: str, mode: str = "auto", agent: str | None = None) -> tuple[RunResult, RouteDecision | None]:
        run_id = self.start(task, mode, agent)
        return self.execute(run_id, task, mode, agent)
