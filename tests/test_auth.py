import time

import pytest
from fastapi.testclient import TestClient

from agents_system.auth import AuthError, AuthStore, LoginLimiter, hash_password, verify_password
from agents_system.web.app import COOKIE, create_app


def test_password_hashing():
    h = hash_password("mat-khau-dai")
    assert h.startswith("scrypt$") and "mat-khau-dai" not in h
    assert verify_password("mat-khau-dai", h)
    assert not verify_password("sai", h)
    assert not verify_password("x", "rác")


def test_user_store_rules():
    a = AuthStore(":memory:")
    a.create_user("Admin", "12345678", "admin")  # tên được chuẩn hoá thành chữ thường
    assert a.get_user("admin").is_admin
    for bad in [("ab", "12345678"), ("bad name", "12345678"), ("lan", "ngan")]:
        with pytest.raises(AuthError):
            a.create_user(*bad)
    with pytest.raises(AuthError):
        a.create_user("admin", "12345678")
    with pytest.raises(AuthError):
        a.delete_user("admin")  # admin cuối cùng
    with pytest.raises(AuthError):
        a.set_role("admin", "member")
    assert a.authenticate("ADMIN", "12345678") is not None
    assert a.authenticate("admin", "sai-mat-khau") is None
    assert a.authenticate("khong-co", "12345678") is None


def test_sessions_revoked_on_password_change():
    a = AuthStore(":memory:")
    a.create_user("lan", "12345678")
    tok = a.create_session("lan")
    assert a.session_user(tok).username == "lan"
    a.set_password("lan", "abcdefgh")
    assert a.session_user(tok) is None
    expired = a.create_session("lan", ttl=-1)
    assert a.session_user(expired) is None
    assert a.session_user("token-gia") is None


def test_limiter():
    lim = LoginLimiter(max_failures=3, window=60, lockout=60)
    for _ in range(3):
        lim.failure("ip:1")
    assert lim.retry_after("ip:1") > 0
    assert lim.retry_after("ip:2") == 0


def test_ensure_admin():
    a = AuthStore(":memory:")
    assert a.ensure_admin(None, None) is None
    assert a.ensure_admin("boss", "12345678").is_admin
    assert a.ensure_admin("other", "12345678") is None  # chỉ khi chưa có ai


@pytest.fixture
def web(make_system):
    sys = make_system(offline=True)
    sys.auth.create_user("admin", "admin-pass-1", "admin")
    sys.auth.create_user("lan", "member-pass-1", "member")
    return sys, create_app(sys)


def login(app, user, pw):
    c = TestClient(app)
    r = c.post("/api/login", json={"username": user, "password": pw})
    assert r.status_code == 200, r.text
    return c


def test_requires_login(web):
    _, app = web
    c = TestClient(app)
    r = c.get("/", follow_redirects=False)
    assert r.status_code == 303 and r.headers["location"] == "/login"
    assert "Đăng nhập" in c.get("/login").text
    for path in ["/api/status", "/api/agents", "/api/runs", "/api/me", "/api/users"]:
        assert c.get(path).status_code == 401, path
    assert c.post("/api/runs", json={"task": "x"}).status_code == 401
    assert c.get("/docs").status_code == 404  # không lộ tài liệu API
    assert c.get("/api/auth/status").json() == {"setup_required": False}


def test_login_cookie_and_logout(web):
    _, app = web
    c = TestClient(app)
    r = c.post("/api/login", json={"username": "lan", "password": "member-pass-1"})
    cookie = r.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=strict" in cookie
    assert c.get("/api/me").json()["role"] == "member"
    assert c.get("/login", follow_redirects=False).status_code == 303
    c.post("/api/logout", json={})
    assert c.get("/api/me").status_code == 401


def test_member_permissions(web):
    _, app = web
    c = login(app, "lan", "member-pass-1")
    assert c.get("/api/agents").status_code == 200
    assert c.post("/api/route", json={"task": "kịch bản tiktok"}).status_code == 200
    assert c.post("/api/runs", json={"task": "Làm landing page"}).status_code == 202
    body = {"title": "X", "description": "x", "system_prompt": "x" * 30}
    assert c.post("/api/agents", json=body).status_code == 403
    assert c.post("/api/agents/generate", json={"description": "trợ lý thử nghiệm"}).status_code == 403
    assert c.delete("/api/agents/writer").status_code == 403
    assert c.get("/api/users").status_code == 403


def test_admin_user_management(web):
    sys, app = web
    c = login(app, "admin", "admin-pass-1")
    assert {u["username"] for u in c.get("/api/users").json()} == {"admin", "lan"}
    assert c.post("/api/users", json={"username": "minh", "password": "ngan"}).status_code == 400
    assert c.post("/api/users", json={"username": "minh", "password": "minh-pass-1"}).status_code == 201
    assert c.put("/api/users/minh", json={"role": "admin"}).json()["role"] == "admin"
    assert c.put("/api/users/admin", json={"role": "member"}).status_code == 400  # tự hạ quyền
    assert c.delete("/api/users/admin").status_code == 400  # tự xoá
    assert c.delete("/api/users/khong-co").status_code == 404

    # đặt lại mật khẩu → phiên cũ của người đó mất hiệu lực
    lan = login(app, "lan", "member-pass-1")
    assert c.put("/api/users/lan", json={"password": "new-pass-123"}).status_code == 200
    assert lan.get("/api/me").status_code == 401
    login(app, "lan", "new-pass-123")
    assert c.delete("/api/users/lan").status_code == 200


def test_change_own_password(web):
    _, app = web
    c = login(app, "lan", "member-pass-1")
    other = login(app, "lan", "member-pass-1")
    assert c.post("/api/me/password", json={"current_password": "sai", "new_password": "xyz12345"}).status_code == 400
    assert c.post("/api/me/password",
                  json={"current_password": "member-pass-1", "new_password": "xyz12345"}).status_code == 200
    assert c.get("/api/me").status_code == 200  # phiên hiện tại được cấp mới
    assert other.get("/api/me").status_code == 401  # phiên khác bị đăng xuất


def test_csrf_protection(web):
    _, app = web
    c = login(app, "admin", "admin-pass-1")
    r = c.post("/api/runs", content="task=x", headers={"content-type": "application/x-www-form-urlencoded"})
    assert r.status_code == 415
    r = c.post("/api/runs", json={"task": "x"}, headers={"origin": "https://evil.example"})
    assert r.status_code == 403
    r = c.post("/api/runs", json={"task": "x"}, headers={"origin": "http://testserver"})
    assert r.status_code == 202


def test_login_lockout(web):
    _, app = web
    c = TestClient(app)
    for _ in range(5):
        assert c.post("/api/login", json={"username": "lan", "password": "sai"}).status_code == 401
    r = c.post("/api/login", json={"username": "lan", "password": "member-pass-1"})
    assert r.status_code == 429


def test_setup_required(make_system):
    sys = make_system(offline=True)
    c = TestClient(create_app(sys))
    assert c.get("/api/auth/status").json() == {"setup_required": True}
