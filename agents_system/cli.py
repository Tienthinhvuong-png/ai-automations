"""Dòng lệnh: agents list | show | ask | route | create | delete | runs | serve."""

from __future__ import annotations

import argparse
import getpass
import json
import sys

from .config import Settings
from .runtime import dumps


def _system(args):
    from .system import AgentSystem

    settings = Settings()
    if getattr(args, "offline", False):
        settings.offline = True
    return AgentSystem(settings)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="agents", description="Hệ thống AI Agents trên Claude API")
    p.add_argument("--offline", action="store_true", help="Không gọi API (thử giao diện/luồng)")
    sub = p.add_subparsers(dest="cmd", required=True)

    sub.add_parser("list", help="Liệt kê agent")
    s = sub.add_parser("show", help="Xem đặc tả một agent"); s.add_argument("name")

    s = sub.add_parser("ask", help="Giao nhiệm vụ (tự chọn agent, hoặc --agent / --team)")
    s.add_argument("task"); s.add_argument("--agent"); s.add_argument("--team", action="store_true",
                                                                      help="Dùng điều phối viên + cả đội")
    s = sub.add_parser("route", help="Chỉ xem router sẽ chọn agent nào"); s.add_argument("task")

    s = sub.add_parser("create", help="Tạo agent mới từ mô tả (Claude thiết kế) hoặc từ file JSON")
    s.add_argument("description", nargs="?"); s.add_argument("--name"); s.add_argument("--from-json")
    s.add_argument("--dry-run", action="store_true", help="Chỉ in bản thiết kế, không lưu")

    s = sub.add_parser("delete", help="Xoá agent tuỳ chỉnh"); s.add_argument("name")
    s = sub.add_parser("runs", help="Lịch sử chạy"); s.add_argument("--id")
    s = sub.add_parser("user", help="Quản lý tài khoản đăng nhập dashboard")
    us = s.add_subparsers(dest="ucmd", required=True)
    u = us.add_parser("add", help="Thêm người dùng"); u.add_argument("username")
    u.add_argument("--role", choices=["admin", "member"], default="member")
    u.add_argument("--password-stdin", action="store_true", help="Đọc mật khẩu từ stdin (cho script)")
    us.add_parser("list", help="Liệt kê người dùng")
    u = us.add_parser("passwd", help="Đặt lại mật khẩu (đăng xuất mọi phiên)"); u.add_argument("username")
    u.add_argument("--password-stdin", action="store_true")
    u = us.add_parser("role", help="Đổi vai trò"); u.add_argument("username"); u.add_argument("role", choices=["admin", "member"])
    u = us.add_parser("delete", help="Xoá người dùng"); u.add_argument("username")

    s = sub.add_parser("serve", help="Chạy dashboard web")
    s.add_argument("--host", default="127.0.0.1"); s.add_argument("--port", type=int, default=8000)

    args = p.parse_args(argv)

    if args.cmd == "serve":
        import os

        import uvicorn

        if args.offline:
            os.environ["AGENTS_OFFLINE"] = "1"
        from .auth import AuthStore

        settings = Settings()
        if AuthStore(settings.db_path).count_users() == 0 and not (settings.admin_username and settings.admin_password):
            print("⚠ Chưa có tài khoản nào. Tạo admin trước: agents user add admin --role admin", file=sys.stderr)
        if args.host not in ("127.0.0.1", "localhost", "::1") and not settings.cookie_secure:
            print("⚠ Đang mở ra mạng ngoài mà chưa bật AGENTS_COOKIE_SECURE=1 — hãy chạy sau HTTPS.", file=sys.stderr)
        uvicorn.run("agents_system.web.app:create_app", factory=True, host=args.host, port=args.port)
        return 0

    if args.cmd == "user":
        return _user_cmd(args)

    system = _system(args)
    if args.cmd == "list":
        for a in system.registry.list():
            tag = "có sẵn" if a.builtin else "tuỳ chỉnh"
            print(f"{a.name:22} {a.title:32} [{tag}] {a.description[:70]}")
    elif args.cmd == "show":
        print(dumps(system.registry.get(args.name).to_dict()))
    elif args.cmd == "route":
        print(dumps(system.router.route(args.task).to_dict()))
    elif args.cmd == "ask":
        mode = "orchestrate" if args.team else ("agent" if args.agent else "auto")
        result, decision = system.ask(args.task, mode=mode, agent=args.agent)
        if decision:
            print(f"→ Router chọn: {decision.agent} ({decision.confidence:.0%}) — {decision.reason}\n", file=sys.stderr)
        print(result.output or "")
        if result.status != "completed":
            print(f"\n[{result.status}] {result.error}", file=sys.stderr)
            return 1
        print(f"\n(run {result.run_id} · {result.input_tokens} tok vào / {result.output_tokens} tok ra)", file=sys.stderr)
    elif args.cmd == "create":
        if args.from_json:
            with open(args.from_json, encoding="utf-8") as f:
                spec = system.factory.create_manual(json.load(f))
        elif args.description:
            spec = system.factory.design(args.description, args.name)
            if not args.dry_run:
                spec = system.registry.save(spec)
        else:
            p.error("cần mô tả hoặc --from-json")
        print(dumps(spec.to_dict()))
        print("\n(chưa lưu — bỏ --dry-run để lưu)" if args.dry_run else f"\nĐã tạo agent '{spec.name}'.", file=sys.stderr)
    elif args.cmd == "delete":
        system.registry.delete(args.name)
        print(f"Đã xoá '{args.name}'.")
    elif args.cmd == "runs":
        if args.id:
            print(dumps(system.store.get_run(args.id)))
        else:
            for r in system.store.list_runs():
                print(f"{r['id']}  {r['status']:14} {r['agent']:20} {r['task'][:60]}")
    return 0


def _read_password(from_stdin: bool) -> str:
    if from_stdin:
        return sys.stdin.readline().rstrip("\n")
    pw = getpass.getpass("Mật khẩu: ")
    if getpass.getpass("Nhập lại mật khẩu: ") != pw:
        raise SystemExit("Mật khẩu nhập lại không khớp.")
    return pw


def _user_cmd(args) -> int:
    from .auth import AuthError, AuthStore

    auth = AuthStore(Settings().db_path)
    try:
        if args.ucmd == "add":
            user = auth.create_user(args.username, _read_password(args.password_stdin), args.role)
            print(f"Đã tạo '{user.username}' ({user.role}).")
        elif args.ucmd == "list":
            for u in auth.list_users():
                print(f"{u.username:24} {u.role}")
        elif args.ucmd == "passwd":
            auth.set_password(args.username, _read_password(args.password_stdin))
            print("Đã đặt lại mật khẩu; mọi phiên cũ đã bị đăng xuất.")
        elif args.ucmd == "role":
            auth.set_role(args.username, args.role)
            print(f"'{args.username}' giờ là {args.role}.")
        elif args.ucmd == "delete":
            auth.delete_user(args.username)
            print(f"Đã xoá '{args.username}'.")
    except AuthError as e:
        print(f"Lỗi: {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
