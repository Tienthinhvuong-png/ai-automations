import time

from fastapi.testclient import TestClient

from agents_system.web.app import create_app


def test_dashboard_api(make_system):
    sys = make_system(offline=True)
    sys.auth.create_user("admin", "matkhau-123", "admin")
    c = TestClient(create_app(sys))
    assert c.post("/api/login", json={"username": "admin", "password": "matkhau-123"}).status_code == 200
    assert "AI Agents System" in c.get("/").text
    assert c.get("/api/status").json()["offline"] is True
    assert len(c.get("/api/agents").json()) >= 9

    r = c.post("/api/agents/generate", json={"description": "Trợ lý tư vấn tuyển dụng nhân sự", "save": False})
    assert r.status_code == 200 and r.json()["saved"] is False
    body = {k: v for k, v in r.json().items() if k not in ("saved", "builtin")}
    assert c.post("/api/agents", json=body).status_code == 201
    assert c.post("/api/agents", json=body).status_code == 400  # trùng
    assert c.delete("/api/agents/orchestrator").status_code == 400

    assert c.post("/api/route", json={"task": "thiết kế bìa sách và xin giấy phép xuất bản"}).json()["agent"] == "xuat-ban-sach"

    run_id = c.post("/api/runs", json={"task": "Làm landing page bán cà phê", "mode": "auto"}).json()["run_id"]
    for _ in range(50):
        run = c.get(f"/api/runs/{run_id}").json()
        if run["status"] != "running":
            break
        time.sleep(0.05)
    assert run["status"] == "completed" and run["agent"] == "app-ban-hang"
    assert c.post("/api/runs", json={"task": "x", "mode": "agent", "agent": "khong-co"}).status_code == 400
    assert c.get("/api/runs").json()[0]["id"] == run_id
    assert c.get("/api/runs").json()[0]["created_by"] == "admin"
