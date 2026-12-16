import json

from .conftest import FakeClient, resp, text, tool_use


def test_simple_run_request_shape(make_system):
    client = FakeClient([resp(text("Xin chào!"))])
    sys = make_system(client)
    r = sys.runtime.run("writer", "Chào")
    assert r.status == "completed" and r.output == "Xin chào!"
    call = client.calls[0]
    assert call["model"] == "claude-opus-5-5"
    assert call["thinking"] == {"type": "adaptive"}
    assert call["output_config"] == {"effort": "medium"}
    assert call["betas"] == ["server-side-fallback-2026-07-01"] and call["fallbacks"] == "default"
    assert "tool_choice" not in call
    names = {t["name"] for t in call["tools"]}
    assert "write_file" in names
    assert all(t.get("strict") for t in call["tools"] if "input_schema" in t)


def test_tool_loop_and_errors(make_system):
    client = FakeClient([
        resp(text("Tính đã"), tool_use("calculator", {"expression": "2+3"}, "a"),
             tool_use("nope", {}, "b"), stop="tool_use"),
        resp(text("Kết quả là 5")),
    ])
    sys = make_system(client)
    r = sys.runtime.run("quan-tri-nha-sach", "2+3?")
    assert r.output == "Kết quả là 5"
    results = client.calls[1]["messages"][-1]["content"]
    assert [x["tool_use_id"] for x in results] == ["a", "b"]  # cùng một user message, đúng thứ tự
    assert results[0]["content"] == "5" and not results[0]["is_error"]
    assert results[1]["is_error"]
    kinds = [e["kind"] for e in sys.store.get_run(r.run_id)["events"]]
    assert kinds.count("tool_call") == 2 and kinds[-1] == "end"


def test_refusal(make_system):
    sys = make_system(FakeClient([resp(stop="refusal", category="cyber")]))
    r = sys.runtime.run("writer", "x")
    assert r.status == "refused" and "cyber" in r.error


def test_max_iterations(make_system):
    sys = make_system(FakeClient(lambda kw: resp(tool_use("current_datetime", {}), stop="tool_use")))
    sys.settings.max_iterations = 3
    r = sys.runtime.run("writer", "x")
    assert r.status == "max_iterations"


def test_orchestrator_delegates_in_parallel(make_system):
    def script(kw):
        system = kw["system"]
        msgs = kw["messages"]
        if system.startswith("Bạn là điều phối viên"):
            if len(msgs) == 1:
                names = {t["name"] for t in kw["tools"]}
                assert {"delegate_task", "list_agents"} <= names
                return resp(
                    tool_use("delegate_task", {"agent": "researcher", "task": "Nghiên cứu thị trường cà phê"}, "d1"),
                    tool_use("delegate_task", {"agent": "video-quang-cao", "task": "Kịch bản TikTok cà phê"}, "d2"),
                    stop="tool_use",
                )
            outs = [c["content"] for c in msgs[-1]["content"]]
            return resp(text("TỔNG HỢP: " + " | ".join(outs)))
        # agent con: không được có công cụ uỷ quyền
        assert "delegate_task" not in {t.get("name") for t in kw.get("tools", [])}
        return resp(text(f"kết quả cho: {msgs[0]['content']}"))

    sys = make_system(FakeClient(script))
    result, decision = sys.ask("Dự án ra mắt cà phê", mode="orchestrate")
    assert decision is None
    assert result.status == "completed"
    assert "Nghiên cứu thị trường cà phê" in result.output and "Kịch bản TikTok" in result.output
    run = sys.store.get_run(result.run_id)
    assert {c["agent"] for c in run["children"]} == {"researcher", "video-quang-cao"}
    assert all(c["mode"] == "delegated" for c in run["children"])


def test_ask_auto_uses_llm_router(make_system):
    def script(kw):
        if "format" in kw.get("output_config", {}):
            return resp(text(json.dumps({"agent": "tu-vi-phong-thuy", "confidence": 0.9, "reason": "tử vi"})))
        return resp(text("Lá số đây"))

    sys = make_system(FakeClient(script))
    result, decision = sys.ask("xem tuổi 1990")
    assert decision.agent == "tu-vi-phong-thuy" and decision.method == "llm"
    assert result.output == "Lá số đây"
    assert sys.store.get_run(result.run_id)["agent"] == "tu-vi-phong-thuy"


def test_offline_run(make_system):
    sys = make_system(offline=True)
    result, decision = sys.ask("Viết kịch bản video TikTok")
    assert decision.method == "keywords" and decision.agent == "video-quang-cao"
    assert "offline" in result.output.lower()
