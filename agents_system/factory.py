"""Tạo AI Agent mới.

- create_from_description: mô tả bằng lời → Claude thiết kế bản đặc tả agent (structured output).
- Bản đặc tả được kiểm tra rồi lưu vào agents/custom/<name>.json và dùng được ngay.
"""

from __future__ import annotations

import re
from typing import Any

from .config import EFFORT_LEVELS, Settings
from .llm import structured_call
from .models import AgentSpec, SpecError
from .registry import AgentRegistry
from .router import _norm
from .tools import Tool

ARCHITECT_SYSTEM = """Bạn là kiến trúc sư AI agent. Từ mô tả của người dùng, hãy thiết kế bản đặc tả một agent chuyên trách.

Yêu cầu:
- name: slug tiếng Việt không dấu, chữ thường, nối bằng '-', 2-48 ký tự (vd "tro-ly-marketing").
- title: tên hiển thị ngắn gọn.
- description: 1-2 câu nói agent làm gì và KHI NÀO nên chọn nó (router dựa vào đây).
- system_prompt: viết bằng ngôn ngữ người dùng dùng. Nêu vai trò, phạm vi, quy trình làm việc theo bước,
  định dạng đầu ra, và giới hạn (điều không làm, khi nào hỏi lại). Viết như hướng dẫn cho một chuyên gia giỏi,
  giải thích lý do thay vì chỉ ra lệnh. Không bắt agent viết ra quá trình suy luận.
- tools: chỉ chọn công cụ thực sự cần trong danh sách được cung cấp.
- keywords: 5-15 từ khoá (có dấu) người dùng hay dùng khi cần agent này.
- effort: "low" cho việc đơn giản/nhanh, "medium" mặc định, "high" cho phân tích/sáng tạo phức tạp.
- can_delegate: true chỉ khi agent cần điều phối các agent khác."""


def _slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", _norm(text)).strip("-")
    return (s or "agent")[:48].strip("-")


class AgentFactory:
    def __init__(self, registry: AgentRegistry, tools: dict[str, Tool], settings: Settings, client: Any | None = None):
        self.registry = registry
        self.tools = tools
        self.settings = settings
        self.client = client

    def design(self, description: str, name_hint: str | None = None) -> AgentSpec:
        """Thiết kế (chưa lưu) một agent từ mô tả."""
        if self.client is None:
            spec = self._design_offline(description, name_hint)
        else:
            spec = self._design_llm(description, name_hint)
        spec.name = self._unique(spec.name)
        return spec.validate(set(self.tools))

    def create(self, description: str, name_hint: str | None = None) -> AgentSpec:
        return self.registry.save(self.design(description, name_hint))

    def create_manual(self, data: dict[str, Any], overwrite: bool = False) -> AgentSpec:
        data = dict(data)
        if not data.get("name"):
            data["name"] = _slugify(data.get("title", ""))
        spec = AgentSpec.from_dict(data)
        return self.registry.save(spec, overwrite=overwrite)

    # ------------------------------------------------------------------
    def _unique(self, name: str) -> str:
        name = _slugify(name)
        if not self.registry.has(name):
            return name
        for i in range(2, 100):
            cand = f"{name[:44]}-{i}"
            if not self.registry.has(cand):
                return cand
        raise SpecError("Không tìm được tên trống cho agent.")

    def _design_llm(self, description: str, name_hint: str | None) -> AgentSpec:
        tool_names = list(self.tools)
        tool_list = "\n".join(f"- {t.name}: {t.description}" for t in self.tools.values())
        schema = {
            "type": "object",
            "properties": {
                "name": {"type": "string"},
                "title": {"type": "string"},
                "description": {"type": "string"},
                "category": {"type": "string"},
                "system_prompt": {"type": "string"},
                "tools": {"type": "array", "items": {"type": "string", "enum": tool_names}},
                "keywords": {"type": "array", "items": {"type": "string"}},
                "effort": {"type": "string", "enum": ["low", "medium", "high"]},
                "can_delegate": {"type": "boolean"},
            },
            "required": ["name", "title", "description", "category", "system_prompt", "tools",
                         "keywords", "effort", "can_delegate"],
            "additionalProperties": False,
        }
        existing = ", ".join(a.name for a in self.registry.list())
        prompt = (
            f"Công cụ có thể dùng:\n{tool_list}\n\nAgent đã có (tránh trùng): {existing}\n\n"
            + (f"Tên gợi ý: {name_hint}\n\n" if name_hint else "")
            + f"Mô tả agent cần tạo:\n<description>\n{description}\n</description>"
        )
        data = structured_call(self.client, self.settings, system=ARCHITECT_SYSTEM, prompt=prompt,
                               schema=schema, effort="medium")
        if name_hint:
            data["name"] = name_hint
        data["tools"] = list(dict.fromkeys(t for t in data["tools"] if t in self.tools))
        return AgentSpec.from_dict(data)

    def _design_offline(self, description: str, name_hint: str | None) -> AgentSpec:
        title = description.strip().split("\n")[0][:60].rstrip(".")
        words = [w for w in re.findall(r"\w+", description.lower()) if len(w) > 3]
        return AgentSpec(
            name=name_hint or _slugify(title),
            title=title[:1].upper() + title[1:],
            description=description.strip()[:300],
            category="custom",
            system_prompt=(
                f"Bạn là trợ lý chuyên trách cho nhiệm vụ sau:\n{description.strip()}\n\n"
                "Cách làm việc:\n1. Làm rõ mục tiêu và dữ liệu đầu vào; nếu thiếu thông tin quan trọng, hỏi lại ngắn gọn.\n"
                "2. Lập kế hoạch các bước rồi thực hiện.\n3. Trả kết quả có cấu trúc, rõ ràng, dùng được ngay.\n"
                "Khi tạo tài liệu dài, ghi vào workspace bằng write_file."
            ),
            tools=[t for t in ("current_datetime", "calculator", "write_file", "read_file") if t in self.tools],
            keywords=list(dict.fromkeys(words))[:10],
            effort="medium" if "medium" in EFFORT_LEVELS else "high",
        )
