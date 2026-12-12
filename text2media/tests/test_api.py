"""Kiểm thử API với giọng đọc giả (không cần mạng)."""
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient  # noqa: E402

from app import main, tts  # noqa: E402
from tests.test_pipeline import TEXT, fake_tts  # noqa: E402


def test_api_flow(monkeypatch=None):
    tts.synthesize = fake_tts  # thay giọng thật bằng âm giả
    with TestClient(main.app) as c:
        _flow(c)


def _flow(c):
    assert c.get("/api/health").json()["ok"]
    assert c.get("/").status_code == 200
    sc = c.post("/api/script", json={"text": TEXT}).json()
    assert sc["scenes"]
    r = c.post("/api/tts", json={"text": "Xin chào"}).json()
    assert c.get(r["audio"]).status_code == 200
    job = c.post("/api/video", data={"script": json.dumps(sc), "aspect": "1:1"}).json()["job_id"]
    for _ in range(120):
        st = c.get(f"/api/jobs/{job}").json()
        if st["status"] != "running":
            break
        time.sleep(0.5)
    assert st["status"] == "done", st
    assert c.get(st["result"]["video"]).status_code == 200
    assert c.get(f"/files/{job}/_background.png").status_code == 404
    assert c.post("/api/tts", json={"text": "  "}).status_code == 400


if __name__ == "__main__":
    test_api_flow()
    print("OK")
