"""Định nghĩa một agent (AgentSpec) và kết quả chạy."""

from __future__ import annotations

import re
from dataclasses import asdict, dataclass, field
from typing import Any

from .config import EFFORT_LEVELS

NAME_RE = re.compile(r"^[a-z0-9][a-z0-9-]{1,47}$")


class SpecError(ValueError):
    pass


@dataclass
class AgentSpec:
    name: str  # slug duy nhất, vd "tu-vi-phong-thuy"
    title: str  # tên hiển thị
    description: str  # agent làm gì — router dùng mô tả này để chọn agent
    system_prompt: str
    tools: list[str] = field(default_factory=list)
    keywords: list[str] = field(default_factory=list)
    effort: str = "medium"
    model: str | None = None  # None = dùng model mặc định
    category: str = "general"
    can_delegate: bool = False  # True = được giao việc cho agent khác (điều phối viên)
    builtin: bool = False  # được nạp từ agents/builtin (không xoá qua dashboard)

    def validate(self, known_tools: set[str] | None = None) -> "AgentSpec":
        if not NAME_RE.match(self.name):
            raise SpecError(
                f"Tên agent '{self.name}' không hợp lệ: chỉ dùng a-z, 0-9, dấu '-', dài 2-48 ký tự."
            )
        if not self.title.strip():
            raise SpecError("Thiếu tiêu đề (title).")
        if not self.description.strip():
            raise SpecError("Thiếu mô tả (description).")
        if len(self.system_prompt.strip()) < 20:
            raise SpecError("System prompt quá ngắn (tối thiểu 20 ký tự).")
        if self.effort not in EFFORT_LEVELS:
            raise SpecError(f"effort phải là một trong {EFFORT_LEVELS}.")
        if known_tools is not None:
            unknown = [t for t in self.tools if t not in known_tools]
            if unknown:
                raise SpecError(f"Công cụ không tồn tại: {', '.join(unknown)}")
        return self

    def to_dict(self) -> dict[str, Any]:
        d = asdict(self)
        d.pop("builtin", None)
        return d

    @classmethod
    def from_dict(cls, data: dict[str, Any], builtin: bool = False) -> "AgentSpec":
        fields = {f for f in cls.__dataclass_fields__}  # type: ignore[attr-defined]
        clean = {k: v for k, v in data.items() if k in fields}
        clean["builtin"] = builtin
        return cls(**clean)


@dataclass
class RunResult:
    run_id: str
    agent: str
    status: str  # completed | failed | refused | max_iterations
    output: str
    input_tokens: int = 0
    output_tokens: int = 0
    error: str | None = None
