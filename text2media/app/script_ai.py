"""Dùng Claude để biên tập văn bản thành kịch bản video theo từng cảnh.

Không có API key? Ứng dụng tự chuyển sang chế độ tách câu đơn giản (không cần AI).
"""
import json
import os
import re

from .config import CLAUDE_MODEL

SCENE_SCHEMA = {
    "type": "object",
    "properties": {
        "title": {"type": "string"},
        "scenes": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "heading": {"type": "string"},
                    "narration": {"type": "string"},
                    "color": {"type": "string"},
                },
                "required": ["heading", "narration", "color"],
                "additionalProperties": False,
            },
        },
    },
    "required": ["title", "scenes"],
    "additionalProperties": False,
}

STYLE_HINTS = {
    "giu-nguyen": "Giữ nguyên câu chữ gốc, chỉ chia cảnh hợp lý. Không thêm, không bớt ý.",
    "tom-tat": "Tóm tắt nội dung thành kịch bản ngắn gọn, súc tích, dễ nghe.",
    "ke-chuyen": "Viết lại theo giọng kể chuyện cuốn hút, tự nhiên như người dẫn chuyện.",
    "quang-cao": "Viết lại thành kịch bản video quảng cáo ngắn: mở đầu gây chú ý, lợi ích rõ ràng, kết thúc bằng lời kêu gọi hành động.",
    "giao-duc": "Viết lại thành bài giảng ngắn, giải thích rõ ràng từng ý, dễ hiểu.",
}


def has_ai() -> bool:
    return bool(os.getenv("ANTHROPIC_API_KEY") or os.getenv("ANTHROPIC_AUTH_TOKEN")
                or os.getenv("ANTHROPIC_PROFILE") or os.path.isdir(os.path.expanduser("~/.config/anthropic")))


def split_simple(text: str, max_chars: int = 220) -> dict:
    """Chia văn bản thành cảnh theo đoạn/câu, không cần AI."""
    text = re.sub(r"[ \t]+", " ", text.strip())
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n|\n", text) if p.strip()]
    chunks: list[str] = []
    for para in paragraphs:
        sentences = re.split(r"(?<=[.!?…。！？])\s+", para)
        buf = ""
        for s in sentences:
            if buf and len(buf) + len(s) + 1 > max_chars:
                chunks.append(buf)
                buf = s
            else:
                buf = f"{buf} {s}".strip()
        if buf:
            chunks.append(buf)
    palette = ["#1e3a8a", "#7c2d12", "#14532d", "#581c87", "#0f766e", "#9f1239"]
    first = chunks[0] if chunks else ""
    title = (first[:60] + "…") if len(first) > 60 else first
    return {
        "title": title,
        "scenes": [
            {"heading": "", "narration": c, "color": palette[i % len(palette)]}
            for i, c in enumerate(chunks)
        ],
    }


def build_script(text: str, style: str = "giu-nguyen", language: str = "auto",
                 max_scenes: int = 12) -> dict:
    """Trả về {"title", "scenes": [{heading, narration, color}], "engine"}."""
    if style == "giu-nguyen" and not has_ai():
        return {**split_simple(text), "engine": "simple"}
    if not has_ai():
        result = split_simple(text)
        result["engine"] = "simple"
        result["warning"] = "Chưa cấu hình Claude (ANTHROPIC_API_KEY) nên dùng chế độ tách câu đơn giản."
        return result

    import anthropic

    client = anthropic.Anthropic()
    lang_line = ("Viết lời dẫn bằng cùng ngôn ngữ với văn bản gốc." if language == "auto"
                 else f"Viết lời dẫn bằng ngôn ngữ: {language}.")
    system = (
        "Bạn là biên tập viên kịch bản video và lời đọc (voice-over). "
        "Nhiệm vụ: biến văn bản người dùng thành kịch bản video gồm nhiều cảnh. "
        "Mỗi cảnh có: heading (tiêu đề ngắn hiển thị trên màn hình, tối đa 8 từ), "
        "narration (lời đọc cho cảnh đó, 1–3 câu, viết để đọc thành tiếng: không dùng ký hiệu, "
        "viết số và từ viết tắt ở dạng đọc được), color (mã màu hex nền tối hợp với nội dung cảnh, ví dụ #1e3a8a). "
        f"Tối đa {max_scenes} cảnh. {lang_line} "
        f"Phong cách: {STYLE_HINTS.get(style, STYLE_HINTS['giu-nguyen'])}"
    )
    resp = client.beta.messages.create(
        model=CLAUDE_MODEL,
        max_tokens=16000,
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
        output_config={"effort": "low", "format": {"type": "json_schema", "schema": SCENE_SCHEMA}},
        system=system,
        messages=[{"role": "user", "content": f"<van_ban>\n{text}\n</van_ban>"}],
    )
    if resp.stop_reason == "refusal":
        raise RuntimeError("Claude từ chối xử lý nội dung này.")
    if resp.stop_reason == "max_tokens":
        raise RuntimeError("Văn bản quá dài, kịch bản bị cắt. Hãy giảm độ dài văn bản.")
    raw = next(b.text for b in resp.content if b.type == "text")
    data = json.loads(raw)
    data["scenes"] = [s for s in data["scenes"] if s.get("narration", "").strip()][:max_scenes]
    data["engine"] = "claude"
    return data
