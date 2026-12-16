"""Gọi Claude lấy JSON theo schema (structured outputs)."""

from __future__ import annotations

import json
from typing import Any

from .config import FALLBACK_BETA, Settings
from .runtime import FALLBACK_MODELS


class StructuredCallError(RuntimeError):
    pass


def structured_call(client: Any, settings: Settings, *, system: str, prompt: str,
                    schema: dict[str, Any], effort: str = "low") -> dict[str, Any]:
    kwargs: dict[str, Any] = {
        "model": settings.model,
        "max_tokens": settings.max_tokens,
        "system": system,
        "messages": [{"role": "user", "content": prompt}],
        "output_config": {"effort": effort, "format": {"type": "json_schema", "schema": schema}},
    }
    if settings.use_fallbacks and settings.model in FALLBACK_MODELS:
        kwargs["betas"] = [FALLBACK_BETA]
        kwargs["fallbacks"] = "default"
    response = client.beta.messages.create(**kwargs)
    if response.stop_reason == "refusal":
        raise StructuredCallError("Model từ chối yêu cầu.")
    if response.stop_reason == "max_tokens":
        raise StructuredCallError("Kết quả bị cắt do max_tokens.")
    text = "".join(b.text for b in response.content if b.type == "text")
    try:
        return json.loads(text)
    except json.JSONDecodeError as e:
        raise StructuredCallError(f"JSON không hợp lệ: {e}") from e
