"""Đăng nhập cho dashboard: người dùng, mật khẩu (scrypt), phiên đăng nhập, chống dò mật khẩu.

- Mật khẩu băm bằng hashlib.scrypt (thư viện chuẩn), so sánh thời gian hằng.
- Phiên: token ngẫu nhiên trong cookie HttpOnly; CSDL chỉ lưu SHA-256 của token.
- Vai trò: "admin" (quản lý agent và người dùng) và "member" (giao việc, xem kết quả).
- Không có trang tự đăng ký: tài khoản admin đầu tiên tạo bằng CLI hoặc biến môi trường.
"""

from __future__ import annotations

import hashlib
import hmac
import re
import secrets
import sqlite3
import threading
import time
from dataclasses import dataclass
from pathlib import Path

ROLES = ("admin", "member")
USERNAME_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{2,31}$")
MIN_PASSWORD = 8
SESSION_TTL = 7 * 24 * 3600  # 7 ngày
SCRYPT_N, SCRYPT_R, SCRYPT_P = 2**14, 8, 1

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
  username TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL,
  created_at REAL NOT NULL,
  last_login REAL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  created_at REAL NOT NULL,
  expires_at REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(username);
"""


class AuthError(ValueError):
    pass


@dataclass
class User:
    username: str
    role: str
    created_at: float
    last_login: float | None = None

    @property
    def is_admin(self) -> bool:
        return self.role == "admin"

    def to_dict(self) -> dict:
        return {"username": self.username, "role": self.role, "created_at": self.created_at,
                "last_login": self.last_login}


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.scrypt(password.encode(), salt=salt, n=SCRYPT_N, r=SCRYPT_R, p=SCRYPT_P, dklen=32)
    return f"scrypt${SCRYPT_N}${SCRYPT_R}${SCRYPT_P}${salt.hex()}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algo, n, r, p, salt, expected = stored.split("$")
        if algo != "scrypt":
            return False
        dk = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=int(n), r=int(r), p=int(p),
                            dklen=len(expected) // 2)
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(dk.hex(), expected)


# Dùng khi tên đăng nhập không tồn tại, để thời gian phản hồi không lộ tên nào có thật.
_DUMMY_HASH = hash_password(secrets.token_hex(8))


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def validate_password(password: str) -> None:
    if len(password) < MIN_PASSWORD:
        raise AuthError(f"Mật khẩu phải có ít nhất {MIN_PASSWORD} ký tự.")
    if len(password) > 256:
        raise AuthError("Mật khẩu quá dài.")


class LoginLimiter:
    """Khoá tạm sau nhiều lần đăng nhập sai (theo IP và theo tên đăng nhập)."""

    def __init__(self, max_failures: int = 5, window: float = 900, lockout: float = 900):
        self.max_failures, self.window, self.lockout = max_failures, window, lockout
        self._fails: dict[str, list[float]] = {}
        self._locked: dict[str, float] = {}
        self._lock = threading.Lock()

    def retry_after(self, *keys: str) -> int:
        now = time.time()
        with self._lock:
            return max([int(self._locked.get(k, 0) - now) for k in keys] + [0])

    def failure(self, *keys: str) -> None:
        now = time.time()
        with self._lock:
            for k in keys:
                fails = [t for t in self._fails.get(k, []) if now - t < self.window] + [now]
                self._fails[k] = fails
                if len(fails) >= self.max_failures:
                    self._locked[k] = now + self.lockout
                    self._fails[k] = []

    def success(self, *keys: str) -> None:
        with self._lock:
            for k in keys:
                self._fails.pop(k, None)
                self._locked.pop(k, None)


class AuthStore:
    def __init__(self, db_path: Path | str):
        if str(db_path) != ":memory:":
            Path(db_path).parent.mkdir(parents=True, exist_ok=True)
        self._conn = sqlite3.connect(str(db_path), check_same_thread=False, timeout=10)
        self._conn.row_factory = sqlite3.Row
        self._lock = threading.Lock()
        with self._lock:
            self._conn.execute("PRAGMA foreign_keys = ON")
            self._conn.executescript(SCHEMA)
            self._conn.execute("DELETE FROM sessions WHERE expires_at < ?", (time.time(),))
            self._conn.commit()

    # ---------------- người dùng ----------------
    def count_users(self) -> int:
        with self._lock:
            return self._conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]

    def list_users(self) -> list[User]:
        with self._lock:
            rows = self._conn.execute("SELECT * FROM users ORDER BY username").fetchall()
        return [User(r["username"], r["role"], r["created_at"], r["last_login"]) for r in rows]

    def get_user(self, username: str) -> User | None:
        with self._lock:
            r = self._conn.execute("SELECT * FROM users WHERE username=?", (username,)).fetchone()
        return User(r["username"], r["role"], r["created_at"], r["last_login"]) if r else None

    def create_user(self, username: str, password: str, role: str = "member") -> User:
        username = username.strip().lower()
        if not USERNAME_RE.match(username):
            raise AuthError("Tên đăng nhập 3-32 ký tự: a-z, 0-9, '.', '_', '-'.")
        if role not in ROLES:
            raise AuthError(f"Vai trò phải là một trong {ROLES}.")
        validate_password(password)
        with self._lock:
            try:
                self._conn.execute(
                    "INSERT INTO users (username, password_hash, role, created_at) VALUES (?,?,?,?)",
                    (username, hash_password(password), role, time.time()),
                )
                self._conn.commit()
            except sqlite3.IntegrityError as e:
                raise AuthError(f"Tên đăng nhập '{username}' đã tồn tại.") from e
        return self.get_user(username)  # type: ignore[return-value]

    def set_password(self, username: str, password: str) -> None:
        validate_password(password)
        with self._lock:
            cur = self._conn.execute("UPDATE users SET password_hash=? WHERE username=?",
                                     (hash_password(password), username))
            if cur.rowcount == 0:
                raise AuthError(f"Không có người dùng '{username}'.")
            # Đổi mật khẩu thì đăng xuất mọi phiên cũ
            self._conn.execute("DELETE FROM sessions WHERE username=?", (username,))
            self._conn.commit()

    def set_role(self, username: str, role: str) -> None:
        if role not in ROLES:
            raise AuthError(f"Vai trò phải là một trong {ROLES}.")
        with self._lock:
            if role != "admin" and self._is_last_admin(username):
                raise AuthError("Không thể hạ quyền admin cuối cùng.")
            cur = self._conn.execute("UPDATE users SET role=? WHERE username=?", (role, username))
            if cur.rowcount == 0:
                raise AuthError(f"Không có người dùng '{username}'.")
            self._conn.commit()

    def delete_user(self, username: str) -> None:
        with self._lock:
            if self._is_last_admin(username):
                raise AuthError("Không thể xoá admin cuối cùng.")
            self._conn.execute("DELETE FROM sessions WHERE username=?", (username,))
            cur = self._conn.execute("DELETE FROM users WHERE username=?", (username,))
            if cur.rowcount == 0:
                raise AuthError(f"Không có người dùng '{username}'.")
            self._conn.commit()

    def _is_last_admin(self, username: str) -> bool:
        r = self._conn.execute("SELECT role FROM users WHERE username=?", (username,)).fetchone()
        if not r or r["role"] != "admin":
            return False
        return self._conn.execute("SELECT COUNT(*) FROM users WHERE role='admin'").fetchone()[0] <= 1

    # ---------------- đăng nhập / phiên ----------------
    def authenticate(self, username: str, password: str) -> User | None:
        username = username.strip().lower()
        with self._lock:
            r = self._conn.execute("SELECT password_hash FROM users WHERE username=?", (username,)).fetchone()
        if not r:
            verify_password(password, _DUMMY_HASH)
            return None
        if not verify_password(password, r["password_hash"]):
            return None
        with self._lock:
            self._conn.execute("UPDATE users SET last_login=? WHERE username=?", (time.time(), username))
            self._conn.commit()
        return self.get_user(username)

    def create_session(self, username: str, ttl: int = SESSION_TTL) -> str:
        token = secrets.token_urlsafe(32)
        now = time.time()
        with self._lock:
            self._conn.execute(
                "INSERT INTO sessions (token_hash, username, created_at, expires_at) VALUES (?,?,?,?)",
                (_token_hash(token), username, now, now + ttl),
            )
            self._conn.commit()
        return token

    def session_user(self, token: str | None) -> User | None:
        if not token or len(token) > 200:
            return None
        with self._lock:
            r = self._conn.execute(
                """SELECT u.username, u.role, u.created_at, u.last_login, s.expires_at
                   FROM sessions s JOIN users u ON u.username = s.username WHERE s.token_hash=?""",
                (_token_hash(token),),
            ).fetchone()
        if not r or r["expires_at"] < time.time():
            return None
        return User(r["username"], r["role"], r["created_at"], r["last_login"])

    def delete_session(self, token: str | None) -> None:
        if not token:
            return
        with self._lock:
            self._conn.execute("DELETE FROM sessions WHERE token_hash=?", (_token_hash(token),))
            self._conn.commit()

    def ensure_admin(self, username: str | None, password: str | None) -> User | None:
        """Tạo admin đầu tiên từ biến môi trường nếu chưa có người dùng nào."""
        if not username or not password or self.count_users() > 0:
            return None
        return self.create_user(username, password, "admin")
