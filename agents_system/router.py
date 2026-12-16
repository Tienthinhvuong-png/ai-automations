"""Router: chọn agent phù hợp nhất cho một yêu cầu, hoặc chuyển cho điều phối viên khi cần cả nhóm."""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from typing import Any

from .config import Settings
from .llm import StructuredCallError, structured_call
from .registry import AgentRegistry

ORCHESTRATOR = "orchestrator"

ROUTER_SYSTEM = """Bạn là bộ định tuyến của một hệ thống nhiều AI agent.
Đọc yêu cầu của người dùng và chọn MỘT agent phù hợp nhất dựa trên mô tả của từng agent.
Chọn "orchestrator" khi yêu cầu cần nhiều chuyên môn khác nhau phối hợp (vd: vừa nghiên cứu thị trường,
vừa viết kịch bản, vừa dựng app), hoặc khi không agent chuyên trách nào phù hợp rõ ràng.
Trả lời bằng JSON theo schema."""


@dataclass
class RouteDecision:
    agent: str
    confidence: float
    reason: str
    method: str  # "llm" | "keywords"

    def to_dict(self) -> dict[str, Any]:
        return self.__dict__.copy()


def _norm(text: str) -> str:
    text = unicodedata.normalize("NFD", text.lower()).replace("đ", "d")
    return "".join(c for c in text if unicodedata.category(c) != "Mn")


class Router:
    def __init__(self, registry: AgentRegistry, settings: Settings, client: Any | None = None):
        self.registry = registry
        self.settings = settings
        self.client = client

    def route(self, task: str) -> RouteDecision:
        if self.client is not None:
            try:
                return self._route_llm(task)
            except StructuredCallError:
                pass  # rơi về cách chấm điểm từ khoá
        return self.route_keywords(task)

    def _route_llm(self, task: str) -> RouteDecision:
        agents = [a for a in self.registry.list()]
        names = [a.name for a in agents]
        catalog = "\n".join(f"- {a.name}: {a.title} — {a.description}" for a in agents)
        schema = {
            "type": "object",
            "properties": {
                "agent": {"type": "string", "enum": names},
                "confidence": {"type": "number", "description": "0..1"},
                "reason": {"type": "string"},
            },
            "required": ["agent", "confidence", "reason"],
            "additionalProperties": False,
        }
        data = structured_call(
            self.client, self.settings, system=ROUTER_SYSTEM,
            prompt=f"Danh sách agent:\n{catalog}\n\nYêu cầu của người dùng:\n<request>\n{task}\n</request>",
            schema=schema, effort="low",
        )
        agent = data["agent"] if data["agent"] in names else self._default()
        conf = max(0.0, min(1.0, float(data.get("confidence", 0.5))))
        return RouteDecision(agent, conf, data.get("reason", ""), "llm")

    def _default(self) -> str:
        return ORCHESTRATOR if self.registry.has(ORCHESTRATOR) else self.registry.list()[0].name

    def route_keywords(self, task: str) -> RouteDecision:
        t = _norm(task)
        words = set(re.findall(r"\w+", t))
        scores: list[tuple[float, str, list[str]]] = []
        for spec in self.registry.list():
            if spec.name == ORCHESTRATOR:
                continue
            hits = []
            for kw in spec.keywords:
                k = _norm(kw)
                if (" " in k and k in t) or k in words:
                    hits.append(kw)
            if hits:
                scores.append((sum(1 + k.count(" ") for k in hits), spec.name, hits))
        if not scores:
            return RouteDecision(self._default(), 0.3, "Không khớp từ khoá nào — giao cho điều phối viên.", "keywords")
        scores.sort(reverse=True)
        best, name, hits = scores[0]
        domains = [s for s in scores if s[0] >= 2]
        if len(domains) >= 2 and self.registry.has(ORCHESTRATOR):
            return RouteDecision(ORCHESTRATOR, 0.6,
                                 "Yêu cầu chạm nhiều lĩnh vực: " + ", ".join(s[1] for s in domains), "keywords")
        conf = min(0.95, 0.4 + 0.15 * best)
        return RouteDecision(name, conf, "Khớp từ khoá: " + ", ".join(hits), "keywords")
