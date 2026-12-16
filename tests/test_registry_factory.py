import json

import pytest

from agents_system.models import SpecError

from .conftest import FakeClient, resp, text


def test_builtin_agents_load(make_system):
    sys = make_system(offline=True)
    names = [a.name for a in sys.registry.list()]
    assert names[0] == "orchestrator"
    for n in ["video-quang-cao", "tu-vi-phong-thuy", "quan-tri-nha-sach", "app-ban-hang", "xuat-ban-sach",
              "researcher", "writer", "reviewer"]:
        assert n in names


def test_manual_create_update_delete(make_system):
    sys = make_system(offline=True)
    spec = sys.factory.create_manual({
        "title": "CSKH Mỹ phẩm", "description": "Trả lời khách hàng shop mỹ phẩm",
        "system_prompt": "Bạn là nhân viên chăm sóc khách hàng thân thiện.", "tools": ["current_datetime"],
    })
    assert spec.name == "cskh-my-pham"
    assert (sys.settings.agents_dir / "custom" / "cskh-my-pham.json").exists()
    with pytest.raises(SpecError):
        sys.factory.create_manual({**spec.to_dict()})  # trùng tên
    sys.factory.create_manual({**spec.to_dict(), "effort": "high"}, overwrite=True)
    sys.registry.reload()
    assert sys.registry.get("cskh-my-pham").effort == "high"
    with pytest.raises(SpecError):
        sys.registry.delete("orchestrator")
    sys.registry.delete("cskh-my-pham")
    assert not sys.registry.has("cskh-my-pham")


def test_invalid_specs(make_system):
    sys = make_system(offline=True)
    with pytest.raises(SpecError):
        sys.factory.create_manual({"name": "Bad Name!", "title": "x", "description": "x", "system_prompt": "x" * 30})
    with pytest.raises(SpecError):
        sys.factory.create_manual({"title": "x", "description": "x", "system_prompt": "x" * 30, "tools": ["rm_rf"]})
    with pytest.raises(SpecError):
        sys.factory.create_manual({"name": "orchestrator", "title": "x", "description": "x", "system_prompt": "x" * 30})


def test_factory_llm_design(make_system):
    design = {
        "name": "writer", "title": "Trợ lý viết", "description": "Viết bài", "category": "custom",
        "system_prompt": "Bạn là trợ lý viết bài chuẩn SEO cho blog.", "tools": ["write_file", "web_search"],
        "keywords": ["seo", "blog"], "effort": "medium", "can_delegate": False,
    }
    client = FakeClient([resp(text(json.dumps(design)))])
    sys = make_system(client)
    spec = sys.factory.create("Agent viết blog SEO")
    assert spec.name == "writer-2"  # tránh trùng agent có sẵn
    call = client.calls[0]
    assert call["output_config"]["format"]["type"] == "json_schema"
    assert call["fallbacks"] == "default"
    assert sys.registry.get("writer-2").tools == ["write_file", "web_search"]


def test_factory_offline(make_system):
    sys = make_system(offline=True)
    spec = sys.factory.design("Trợ lý lập thực đơn ăn kiêng hàng tuần")
    assert spec.name.startswith("tro-ly-lap-thuc-don")
    assert len(spec.system_prompt) > 50
