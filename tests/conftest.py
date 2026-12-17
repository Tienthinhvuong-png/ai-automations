from __future__ import annotations

import json
import shutil
from pathlib import Path
from types import SimpleNamespace as NS

import pytest

from agents_system.auth import AuthStore
from agents_system.config import ROOT, Settings
from agents_system.store import RunStore
from agents_system.system import AgentSystem


def text(t):
    return NS(type="text", text=t)


def tool_use(name, input, id=None):
    return NS(type="tool_use", name=name, input=input, id=id or f"tu_{name}_{abs(hash(json.dumps(input))) % 10**6}")


def resp(*blocks, stop="end_turn", category=None):
    return NS(
        content=list(blocks), stop_reason=stop, model="claude-opus-5-5",
        stop_details=NS(category=category) if category else None,
        usage=NS(input_tokens=10, output_tokens=5, cache_read_input_tokens=0, cache_creation_input_tokens=0),
    )


class FakeClient:
    """Giả lập client.beta.messages.create. `script` là hàm (kwargs) -> response hoặc list response."""

    def __init__(self, script):
        self.calls: list[dict] = []
        self._script = script
        self.beta = NS(messages=NS(create=self._create))

    def _create(self, **kwargs):
        kwargs = {**kwargs, "messages": list(kwargs["messages"])}  # chụp lại lịch sử tại thời điểm gọi
        self.calls.append(kwargs)
        if callable(self._script):
            return self._script(kwargs)
        return self._script.pop(0)


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    agents = tmp_path / "agents"
    shutil.copytree(ROOT / "agents" / "builtin", agents / "builtin")
    s = Settings()
    s.agents_dir = agents
    s.data_dir = tmp_path / "data"
    s.workspace_dir = tmp_path / "ws"
    s.offline = False
    s.model = "claude-opus-5-5"
    return s


@pytest.fixture
def make_system(settings):
    def _make(client=None, offline=False):
        if offline:
            settings.offline = True
        return AgentSystem(settings, client=client, store=RunStore(":memory:"), auth=AuthStore(":memory:"))
    return _make
