"""Kho agent: nạp từ agents/builtin/*.json và agents/custom/*.json."""

from __future__ import annotations

import json
import threading
from pathlib import Path

from .models import AgentSpec, SpecError


class AgentRegistry:
    def __init__(self, agents_dir: Path, known_tools: set[str] | None = None):
        self.builtin_dir = Path(agents_dir) / "builtin"
        self.custom_dir = Path(agents_dir) / "custom"
        self.known_tools = known_tools
        self._lock = threading.Lock()
        self._agents: dict[str, AgentSpec] = {}
        self.reload()

    def reload(self) -> None:
        agents: dict[str, AgentSpec] = {}
        for folder, builtin in ((self.builtin_dir, True), (self.custom_dir, False)):
            if not folder.is_dir():
                continue
            for path in sorted(folder.glob("*.json")):
                data = json.loads(path.read_text(encoding="utf-8"))
                spec = AgentSpec.from_dict(data, builtin=builtin).validate(self.known_tools)
                if spec.name in agents and agents[spec.name].builtin:
                    raise SpecError(f"Agent tuỳ chỉnh '{spec.name}' trùng tên agent có sẵn.")
                agents[spec.name] = spec
        with self._lock:
            self._agents = agents

    def list(self) -> list[AgentSpec]:
        with self._lock:
            return sorted(self._agents.values(), key=lambda a: (not a.builtin, a.name != "orchestrator", a.category != "core", a.category, a.name))

    def get(self, name: str) -> AgentSpec:
        with self._lock:
            if name not in self._agents:
                raise KeyError(f"Không có agent '{name}'.")
            return self._agents[name]

    def has(self, name: str) -> bool:
        with self._lock:
            return name in self._agents

    def save(self, spec: AgentSpec, overwrite: bool = False) -> AgentSpec:
        spec.builtin = False
        spec.validate(self.known_tools)
        with self._lock:
            existing = self._agents.get(spec.name)
            if existing and existing.builtin:
                raise SpecError(f"'{spec.name}' là agent có sẵn, không ghi đè được.")
            if existing and not overwrite:
                raise SpecError(f"Agent '{spec.name}' đã tồn tại.")
            self.custom_dir.mkdir(parents=True, exist_ok=True)
            path = self.custom_dir / f"{spec.name}.json"
            path.write_text(json.dumps(spec.to_dict(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            self._agents[spec.name] = spec
        return spec

    def delete(self, name: str) -> None:
        with self._lock:
            spec = self._agents.get(name)
            if spec is None:
                raise KeyError(f"Không có agent '{name}'.")
            if spec.builtin:
                raise SpecError(f"'{name}' là agent có sẵn, không xoá được.")
            (self.custom_dir / f"{name}.json").unlink(missing_ok=True)
            del self._agents[name]
