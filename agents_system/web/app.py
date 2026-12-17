"""Dashboard web + JSON API (FastAPI), có đăng nhập.

Phân quyền:
- chưa đăng nhập: chỉ trang /login và POST /api/login;
- member: xem agent, giao việc, xem lịch sử, đổi mật khẩu của mình;
- admin: thêm quyền tạo/sửa/xoá agent và quản lý người dùng.
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any, Literal
from urllib.parse import urlsplit

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from pydantic import BaseModel, Field

from ..auth import SESSION_TTL, AuthError, LoginLimiter, User
from ..llm import StructuredCallError
from ..models import SpecError
from ..system import AgentSystem

STATIC = Path(__file__).parent / "static"
COOKIE = "agents_session"
UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


class RunRequest(BaseModel):
    task: str = Field(min_length=1, max_length=50_000)
    mode: Literal["auto", "agent", "orchestrate"] = "auto"
    agent: str | None = None


class RouteRequest(BaseModel):
    task: str = Field(min_length=1, max_length=50_000)


class GenerateRequest(BaseModel):
    description: str = Field(min_length=10, max_length=10_000)
    name: str | None = None
    save: bool = False


class AgentBody(BaseModel):
    name: str | None = None
    title: str
    description: str
    system_prompt: str
    tools: list[str] = []
    keywords: list[str] = []
    effort: str = "medium"
    model: str | None = None
    category: str = "custom"
    can_delegate: bool = False


class LoginBody(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=256)


class PasswordBody(BaseModel):
    current_password: str = Field(max_length=256)
    new_password: str = Field(max_length=256)


class NewUserBody(BaseModel):
    username: str = Field(max_length=64)
    password: str = Field(max_length=256)
    role: Literal["admin", "member"] = "member"


class UpdateUserBody(BaseModel):
    role: Literal["admin", "member"] | None = None
    password: str | None = Field(default=None, max_length=256)


def create_app(system: AgentSystem | None = None) -> FastAPI:
    system = system or AgentSystem()
    auth = system.auth
    auth.ensure_admin(system.settings.admin_username, system.settings.admin_password)
    limiter = LoginLimiter()
    pool = ThreadPoolExecutor(max_workers=4, thread_name_prefix="run")
    app = FastAPI(title="AI Agents System", docs_url=None, redoc_url=None, openapi_url=None)
    app.state.system = system

    # ------------------------------------------------------------ middleware
    @app.middleware("http")
    async def security(request: Request, call_next):
        # Chống CSRF: request ghi phải là JSON (form của trang khác không gửi được JSON
        # mà không qua CORS preflight) và, nếu có Origin, phải cùng host.
        if request.method in UNSAFE_METHODS and request.url.path.startswith("/api/"):
            ctype = request.headers.get("content-type", "")
            origin = request.headers.get("origin")
            # Chỉ POST là "simple request" gửi được từ trang khác mà không qua preflight.
            if request.method == "POST" and not ctype.startswith("application/json"):
                return JSONResponse({"detail": "Yêu cầu phải dùng Content-Type: application/json."}, 415)
            if origin and urlsplit(origin).netloc != request.headers.get("host"):
                return JSONResponse({"detail": "Origin không hợp lệ."}, 403)
        response = await call_next(request)
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "same-origin"
        if request.url.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    # ------------------------------------------------------------ phụ thuộc
    def optional_user(request: Request) -> User | None:
        return auth.session_user(request.cookies.get(COOKIE))

    def current_user(user: User | None = Depends(optional_user)) -> User:
        if user is None:
            raise HTTPException(401, "Chưa đăng nhập hoặc phiên đã hết hạn.")
        return user

    def admin_user(user: User = Depends(current_user)) -> User:
        if not user.is_admin:
            raise HTTPException(403, "Chỉ admin được làm việc này.")
        return user

    def _agent_json(a) -> dict[str, Any]:
        return {**a.to_dict(), "builtin": a.builtin}

    # ------------------------------------------------------------ trang
    @app.get("/", include_in_schema=False)
    def index(user: User | None = Depends(optional_user)):
        if user is None:
            return RedirectResponse("/login", 303)
        return FileResponse(STATIC / "index.html")

    @app.get("/login", include_in_schema=False)
    def login_page(user: User | None = Depends(optional_user)):
        if user is not None:
            return RedirectResponse("/", 303)
        return FileResponse(STATIC / "login.html")

    # ------------------------------------------------------------ đăng nhập
    @app.get("/api/auth/status")
    def auth_status():
        return {"setup_required": auth.count_users() == 0}

    @app.post("/api/login")
    def login(body: LoginBody, request: Request, response: Response):
        ip = request.client.host if request.client else "?"
        keys = (f"ip:{ip}", f"user:{body.username.strip().lower()}")
        wait = limiter.retry_after(*keys)
        if wait > 0:
            raise HTTPException(429, f"Đăng nhập sai quá nhiều lần. Thử lại sau {wait // 60 + 1} phút.")
        user = auth.authenticate(body.username, body.password)
        if user is None:
            limiter.failure(*keys)
            raise HTTPException(401, "Sai tên đăng nhập hoặc mật khẩu.")
        limiter.success(*keys)
        token = auth.create_session(user.username)
        response.set_cookie(COOKIE, token, max_age=SESSION_TTL, httponly=True, samesite="strict",
                            secure=system.settings.cookie_secure, path="/")
        return user.to_dict()

    @app.post("/api/logout")
    def logout(request: Request, response: Response):
        auth.delete_session(request.cookies.get(COOKIE))
        response.delete_cookie(COOKIE, path="/")
        return {"ok": True}

    @app.get("/api/me")
    def me(user: User = Depends(current_user)):
        return user.to_dict()

    @app.post("/api/me/password")
    def change_password(body: PasswordBody, response: Response, user: User = Depends(current_user)):
        if auth.authenticate(user.username, body.current_password) is None:
            raise HTTPException(400, "Mật khẩu hiện tại không đúng.")
        try:
            auth.set_password(user.username, body.new_password)  # xoá mọi phiên cũ
        except AuthError as e:
            raise HTTPException(400, str(e)) from e
        token = auth.create_session(user.username)
        response.set_cookie(COOKIE, token, max_age=SESSION_TTL, httponly=True, samesite="strict",
                            secure=system.settings.cookie_secure, path="/")
        return {"ok": True}

    # ------------------------------------------------------------ người dùng (admin)
    @app.get("/api/users")
    def list_users(_: User = Depends(admin_user)):
        return [u.to_dict() for u in auth.list_users()]

    @app.post("/api/users", status_code=201)
    def create_user(body: NewUserBody, _: User = Depends(admin_user)):
        try:
            return auth.create_user(body.username, body.password, body.role).to_dict()
        except AuthError as e:
            raise HTTPException(400, str(e)) from e

    @app.put("/api/users/{username}")
    def update_user(username: str, body: UpdateUserBody, admin: User = Depends(admin_user)):
        if auth.get_user(username) is None:
            raise HTTPException(404, "Không có người dùng này.")
        try:
            if body.role is not None:
                if username == admin.username and body.role != "admin":
                    raise AuthError("Không thể tự hạ quyền của chính mình.")
                auth.set_role(username, body.role)
            if body.password:
                auth.set_password(username, body.password)
        except AuthError as e:
            raise HTTPException(400, str(e)) from e
        return auth.get_user(username).to_dict()  # type: ignore[union-attr]

    @app.delete("/api/users/{username}")
    def delete_user(username: str, admin: User = Depends(admin_user)):
        if username == admin.username:
            raise HTTPException(400, "Không thể tự xoá tài khoản của chính mình.")
        try:
            auth.delete_user(username)
        except AuthError as e:
            raise HTTPException(404 if "Không có" in str(e) else 400, str(e)) from e
        return {"deleted": username}

    # ------------------------------------------------------------ hệ thống / agent
    @app.get("/api/status")
    def status(_: User = Depends(current_user)):
        return {"offline": system.offline, "model": system.settings.model, "stats": system.store.stats(),
                "agents": len(system.registry.list())}

    @app.get("/api/tools")
    def tools(_: User = Depends(current_user)):
        return [{"name": t.name, "description": t.description, "kind": t.kind} for t in system.tools.values()]

    @app.get("/api/agents")
    def list_agents(_: User = Depends(current_user)):
        return [_agent_json(a) for a in system.registry.list()]

    @app.get("/api/agents/{name}")
    def get_agent(name: str, _: User = Depends(current_user)):
        try:
            return _agent_json(system.registry.get(name))
        except KeyError as e:
            raise HTTPException(404, str(e)) from e

    @app.post("/api/agents", status_code=201)
    def create_agent(body: AgentBody, _: User = Depends(admin_user)):
        try:
            return _agent_json(system.factory.create_manual(body.model_dump()))
        except (SpecError, TypeError) as e:
            raise HTTPException(400, str(e)) from e

    @app.put("/api/agents/{name}")
    def update_agent(name: str, body: AgentBody, _: User = Depends(admin_user)):
        data = body.model_dump() | {"name": name}
        try:
            return _agent_json(system.factory.create_manual(data, overwrite=True))
        except SpecError as e:
            raise HTTPException(400, str(e)) from e

    @app.post("/api/agents/generate")
    def generate_agent(body: GenerateRequest, _: User = Depends(admin_user)):
        try:
            spec = system.factory.design(body.description, body.name)
            if body.save:
                spec = system.registry.save(spec)
            return {**_agent_json(spec), "saved": body.save}
        except (SpecError, StructuredCallError) as e:
            raise HTTPException(400, str(e)) from e

    @app.delete("/api/agents/{name}")
    def delete_agent(name: str, _: User = Depends(admin_user)):
        try:
            system.registry.delete(name)
        except KeyError as e:
            raise HTTPException(404, str(e)) from e
        except SpecError as e:
            raise HTTPException(400, str(e)) from e
        return {"deleted": name}

    # ------------------------------------------------------------ giao việc
    @app.post("/api/route")
    def route(body: RouteRequest, _: User = Depends(current_user)):
        return system.router.route(body.task).to_dict()

    @app.post("/api/runs", status_code=202)
    def start_run(body: RunRequest, user: User = Depends(current_user)):
        if body.mode == "agent":
            if not body.agent or not system.registry.has(body.agent):
                raise HTTPException(400, "Chọn một agent hợp lệ.")
        agent = body.agent if body.mode == "agent" else None
        run_id = system.start(body.task, body.mode, agent, user=user.username)
        pool.submit(system.execute, run_id, body.task, body.mode, agent)
        return {"run_id": run_id}

    @app.get("/api/runs")
    def runs(limit: int = 50, _: User = Depends(current_user)):
        return system.store.list_runs(limit=max(1, min(limit, 200)))

    @app.get("/api/runs/{run_id}")
    def run(run_id: str, _: User = Depends(current_user)):
        r = system.store.get_run(run_id)
        if not r:
            raise HTTPException(404, "Không có run này.")
        return r

    return app
