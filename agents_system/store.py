"""Nhật ký chạy (SQLite): mỗi lần chạy agent và các sự kiện của nó — dashboard đọc từ đây."""

from __future__ import annotations

import json
import sqlite3
import threading
import time
import uuid
from pathlib import Path
from typing import Any

SCHEMA = """
CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY,
  parent_id TEXT,
  agent TEXT NOT NULL,
  mode TEXT NOT NULL,
  task TEXT NOT NULL,
  created_by TEXT,
  status TEXT NOT NULL,
  output TEXT,
  error TEXT,
  input_tokens INTEGER DEFAULT 0,
  output_tokens INTEGER DEFAULT 0,
  started_at REAL NOT NULL,
  finished_at REAL
);
CREATE INDEX IF NOT EXISTS runs_parent ON runs(parent_id);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id TEXT NOT NULL,
  ts REAL NOT NULL,
  kind TEXT NOT NULL,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS events_run ON events(run_id);
"""


class RunStore:
    def __init__(self, db_path: Path | str):
        if str(db_path) != ":memory:":
            Path(db_path).parent.mkdir(parents=True, exist_ok=True)
        self._conn = sqlite3.connect(str(db_path), check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._lock = threading.Lock()
        with self._lock:
            self._conn.executescript(SCHEMA)
            cols = {r[1] for r in self._conn.execute("PRAGMA table_info(runs)")}
            if "created_by" not in cols:  # nâng cấp CSDL từ phiên bản trước
                self._conn.execute("ALTER TABLE runs ADD COLUMN created_by TEXT")
            # Lần chạy bị bỏ dở khi tiến trình tắt giữa chừng
            self._conn.execute(
                "UPDATE runs SET status='failed', error='interrupted', finished_at=? WHERE status='running'",
                (time.time(),),
            )
            self._conn.commit()

    def create_run(self, agent: str, task: str, mode: str, parent_id: str | None = None,
                   created_by: str | None = None) -> str:
        run_id = uuid.uuid4().hex[:12]
        with self._lock:
            self._conn.execute(
                "INSERT INTO runs (id, parent_id, agent, mode, task, created_by, status, started_at)"
                " VALUES (?,?,?,?,?,?,?,?)",
                (run_id, parent_id, agent, mode, task, created_by, "running", time.time()),
            )
            self._conn.commit()
        return run_id

    def finish_run(self, run_id: str, status: str, output: str = "", error: str | None = None,
                   input_tokens: int = 0, output_tokens: int = 0) -> None:
        with self._lock:
            self._conn.execute(
                "UPDATE runs SET status=?, output=?, error=?, input_tokens=?, output_tokens=?, finished_at=? WHERE id=?",
                (status, output, error, input_tokens, output_tokens, time.time(), run_id),
            )
            self._conn.commit()

    def set_agent(self, run_id: str, agent: str) -> None:
        with self._lock:
            self._conn.execute("UPDATE runs SET agent=? WHERE id=?", (agent, run_id))
            self._conn.commit()

    def add_event(self, run_id: str, kind: str, data: dict[str, Any]) -> None:
        with self._lock:
            self._conn.execute(
                "INSERT INTO events (run_id, ts, kind, data) VALUES (?,?,?,?)",
                (run_id, time.time(), kind, json.dumps(data, ensure_ascii=False, default=str)),
            )
            self._conn.commit()

    def get_run(self, run_id: str) -> dict[str, Any] | None:
        with self._lock:
            row = self._conn.execute("SELECT * FROM runs WHERE id=?", (run_id,)).fetchone()
            if not row:
                return None
            run = dict(row)
            run["events"] = [
                {**dict(e), "data": json.loads(e["data"])}
                for e in self._conn.execute("SELECT * FROM events WHERE run_id=? ORDER BY id", (run_id,))
            ]
            run["children"] = [
                dict(c) for c in self._conn.execute(
                    "SELECT * FROM runs WHERE parent_id=? ORDER BY started_at", (run_id,)
                )
            ]
        return run

    def list_runs(self, limit: int = 50, top_level_only: bool = True) -> list[dict[str, Any]]:
        q = "SELECT * FROM runs"
        if top_level_only:
            q += " WHERE parent_id IS NULL"
        q += " ORDER BY started_at DESC LIMIT ?"
        with self._lock:
            return [dict(r) for r in self._conn.execute(q, (limit,))]

    def stats(self) -> dict[str, Any]:
        with self._lock:
            row = self._conn.execute(
                """SELECT COUNT(*) AS total,
                          SUM(status='running') AS running,
                          SUM(status='completed') AS completed,
                          SUM(status IN ('failed','refused','max_iterations')) AS failed,
                          COALESCE(SUM(input_tokens),0) AS input_tokens,
                          COALESCE(SUM(output_tokens),0) AS output_tokens
                   FROM runs"""
            ).fetchone()
            per_agent = [
                dict(r) for r in self._conn.execute(
                    "SELECT agent, COUNT(*) AS runs FROM runs GROUP BY agent ORDER BY runs DESC"
                )
            ]
        return {**{k: (row[k] or 0) for k in row.keys()}, "per_agent": per_agent}
