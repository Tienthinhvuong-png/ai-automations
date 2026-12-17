"""Cấu hình chung, đọc từ biến môi trường."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

DEFAULT_MODEL = "claude-opus-5-5"
# Bật server-side fallback: khi bộ phân loại an toàn từ chối, API tự chạy lại
# trên model dự phòng mà Anthropic khuyến nghị cho loại từ chối đó.
FALLBACK_BETA = "server-side-fallback-2026-07-01"
EFFORT_LEVELS = ("low", "medium", "high", "xhigh", "max")


def _bool(name: str, default: bool = False) -> bool:
    v = os.environ.get(name)
    if v is None:
        return default
    return v.strip().lower() in {"1", "true", "yes", "on"}


@dataclass
class Settings:
    model: str = field(default_factory=lambda: os.environ.get("AGENTS_MODEL", DEFAULT_MODEL))
    agents_dir: Path = field(default_factory=lambda: Path(os.environ.get("AGENTS_DIR", ROOT / "agents")))
    data_dir: Path = field(default_factory=lambda: Path(os.environ.get("AGENTS_DATA_DIR", ROOT / "data")))
    workspace_dir: Path = field(
        default_factory=lambda: Path(os.environ.get("AGENTS_WORKSPACE_DIR", ROOT / "workspace"))
    )
    max_tokens: int = 16000
    max_iterations: int = int(os.environ.get("AGENTS_MAX_ITERATIONS", "20"))
    max_delegation_depth: int = 2
    use_fallbacks: bool = field(default_factory=lambda: _bool("AGENTS_FALLBACKS", True))
    offline: bool = field(default_factory=lambda: _bool("AGENTS_OFFLINE", False))
    # Đăng nhập dashboard
    cookie_secure: bool = field(default_factory=lambda: _bool("AGENTS_COOKIE_SECURE", False))
    admin_username: str | None = field(default_factory=lambda: os.environ.get("AGENTS_ADMIN_USER"))
    admin_password: str | None = field(default_factory=lambda: os.environ.get("AGENTS_ADMIN_PASSWORD"))

    @property
    def db_path(self) -> Path:
        return self.data_dir / "runs.sqlite3"
