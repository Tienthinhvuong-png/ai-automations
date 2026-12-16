"""Công cụ mà agent có thể dùng.

Hai loại:
- local: hàm Python chạy trên máy của bạn (có input_schema, strict).
- server: công cụ do Anthropic chạy (web search / web fetch), chỉ cần khai báo.
"""

from __future__ import annotations

import ast
import datetime as dt
import operator
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable


@dataclass
class Tool:
    name: str
    description: str
    kind: str  # "local" | "server"
    input_schema: dict[str, Any] | None = None
    fn: Callable[..., str] | None = None
    server_def: dict[str, Any] | None = None

    def api_definition(self) -> dict[str, Any]:
        if self.kind == "server":
            assert self.server_def is not None
            return dict(self.server_def)
        return {
            "name": self.name,
            "description": self.description,
            "input_schema": self.input_schema,
            "strict": True,
        }


def _obj(props: dict[str, Any], required: list[str] | None = None) -> dict[str, Any]:
    return {
        "type": "object",
        "properties": props,
        "required": required if required is not None else list(props),
        "additionalProperties": False,
    }


# ---------- tính toán an toàn ----------
_OPS = {
    ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul,
    ast.Div: operator.truediv, ast.FloorDiv: operator.floordiv, ast.Mod: operator.mod,
    ast.Pow: operator.pow, ast.USub: operator.neg, ast.UAdd: operator.pos,
}


def _eval(node: ast.AST) -> float:
    if isinstance(node, ast.Expression):
        return _eval(node.body)
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
        return node.value
    if isinstance(node, ast.BinOp) and type(node.op) in _OPS:
        if isinstance(node.op, ast.Pow) and abs(_eval(node.right)) > 100:
            raise ValueError("Số mũ quá lớn")
        return _OPS[type(node.op)](_eval(node.left), _eval(node.right))
    if isinstance(node, ast.UnaryOp) and type(node.op) in _OPS:
        return _OPS[type(node.op)](_eval(node.operand))
    raise ValueError("Biểu thức không được hỗ trợ")


def calculator(expression: str) -> str:
    if len(expression) > 300:
        raise ValueError("Biểu thức quá dài")
    result = _eval(ast.parse(expression, mode="eval"))
    return str(round(result, 10) if isinstance(result, float) else result)


def current_datetime() -> str:
    now = dt.datetime.now(dt.timezone(dt.timedelta(hours=7)))
    return now.strftime("%A %d/%m/%Y %H:%M (giờ Việt Nam, UTC+7)")


# ---------- Can Chi (tử vi) ----------
CAN = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"]
CHI = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"]
# Ngũ hành nạp âm theo cặp 60 hoa giáp (mỗi phần tử ứng 2 năm liên tiếp)
NAP_AM = [
    "Hải Trung Kim", "Lư Trung Hỏa", "Đại Lâm Mộc", "Lộ Bàng Thổ", "Kiếm Phong Kim",
    "Sơn Đầu Hỏa", "Giản Hạ Thủy", "Thành Đầu Thổ", "Bạch Lạp Kim", "Dương Liễu Mộc",
    "Tuyền Trung Thủy", "Ốc Thượng Thổ", "Tích Lịch Hỏa", "Tùng Bách Mộc", "Trường Lưu Thủy",
    "Sa Trung Kim", "Sơn Hạ Hỏa", "Bình Địa Mộc", "Bích Thượng Thổ", "Kim Bạch Kim",
    "Phú Đăng Hỏa", "Thiên Hà Thủy", "Đại Trạch Thổ", "Thoa Xuyến Kim", "Tang Đố Mộc",
    "Đại Khê Thủy", "Sa Trung Thổ", "Thiên Thượng Hỏa", "Thạch Lựu Mộc", "Đại Hải Thủy",
]


def can_chi_nam(year: int) -> str:
    """Can Chi + nạp âm của năm âm lịch (tính theo năm, chưa xét ngày Tết)."""
    if not 1 <= year <= 9999:
        raise ValueError("Năm phải trong khoảng 1-9999")
    idx = (year - 4) % 60
    can, chi = CAN[(year - 4) % 10], CHI[(year - 4) % 12]
    return f"Năm {year}: {can} {chi} — mệnh {NAP_AM[idx // 2]} (lưu ý: trước Tết âm lịch thuộc năm trước)"


# ---------- workspace (sandbox file) ----------
class Workspace:
    def __init__(self, root: Path):
        self.root = Path(root).resolve()

    def _path(self, rel: str) -> Path:
        p = (self.root / rel).resolve()
        if p != self.root and self.root not in p.parents:
            raise ValueError("Đường dẫn nằm ngoài workspace")
        return p

    def write(self, path: str, content: str) -> str:
        if len(content) > 2_000_000:
            raise ValueError("Nội dung quá lớn (>2MB)")
        p = self._path(path)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(content, encoding="utf-8")
        return f"Đã ghi {len(content)} ký tự vào workspace/{p.relative_to(self.root)}"

    def read(self, path: str) -> str:
        p = self._path(path)
        if not p.is_file():
            raise FileNotFoundError(f"Không có file {path}")
        return p.read_text(encoding="utf-8")[:200_000]

    def list(self) -> str:
        if not self.root.is_dir():
            return "(workspace trống)"
        files = [str(p.relative_to(self.root)) for p in sorted(self.root.rglob("*")) if p.is_file()]
        return "\n".join(files[:500]) or "(workspace trống)"


def build_tools(workspace_dir: Path) -> dict[str, Tool]:
    ws = Workspace(workspace_dir)
    tools = [
        Tool("current_datetime", "Lấy ngày giờ hiện tại theo giờ Việt Nam.", "local", _obj({}), lambda: current_datetime()),
        Tool(
            "calculator",
            "Tính biểu thức số học (+ - * / // % **). Dùng cho giá, chiết khấu, doanh thu, tồn kho.",
            "local",
            _obj({"expression": {"type": "string", "description": "Ví dụ: (120000*0.85)*3"}}),
            calculator,
        ),
        Tool(
            "can_chi_nam",
            "Tra Can Chi và mệnh nạp âm của một năm âm lịch.",
            "local",
            _obj({"year": {"type": "integer", "description": "Năm dương lịch, vd 1990"}}),
            can_chi_nam,
        ),
        Tool(
            "write_file",
            "Ghi một file văn bản (kịch bản, đặc tả, code, báo cáo) vào workspace dùng chung.",
            "local",
            _obj({
                "path": {"type": "string", "description": "Đường dẫn tương đối, vd 'video/kich-ban.md'"},
                "content": {"type": "string"},
            }),
            ws.write,
        ),
        Tool(
            "read_file",
            "Đọc một file văn bản trong workspace dùng chung.",
            "local",
            _obj({"path": {"type": "string"}}),
            ws.read,
        ),
        Tool("list_files", "Liệt kê các file trong workspace dùng chung.", "local", _obj({}), lambda: ws.list()),
        Tool(
            "web_search",
            "Tìm kiếm web (do Anthropic chạy).",
            "server",
            server_def={"type": "web_search_20260318", "name": "web_search", "max_uses": 5},
        ),
        Tool(
            "web_fetch",
            "Đọc nội dung một URL đã xuất hiện trong hội thoại (do Anthropic chạy).",
            "server",
            server_def={"type": "web_fetch_20260318", "name": "web_fetch", "max_uses": 5},
        ),
    ]
    return {t.name: t for t in tools}


# Công cụ dành riêng cho điều phối viên — được tạo động trong runtime.
DELEGATION_TOOLS = {"list_agents", "delegate_task"}
