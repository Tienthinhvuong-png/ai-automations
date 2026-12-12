"""Cài đặt (chạy MỘT lần, và chạy lại mỗi khi sửa prompt/phòng ban).

    python -m ai_company.setup

Tạo hoặc cập nhật trên Claude Managed Agents:
  - 1 environment (sandbox cloud nơi các agent chạy bash, đọc/ghi tệp)
  - 18 agent phòng ban
  - 1 agent Tổng Giám đốc với danh sách 18 phòng ban (multiagent) và dynamic workflows
ID được lưu vào .ai_company_state.json; lần chạy sau sẽ cập nhật (tạo version mới) thay vì tạo mới.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

import anthropic

from .ceo import CEO_DESCRIPTION, CEO_EFFORT, CEO_MODEL, CEO_NAME, CEO_SYSTEM
from .departments import DEPARTMENTS, DEPT_MODEL, ENABLE_WEB

STATE_FILE = Path(os.environ.get("AI_COMPANY_STATE", ".ai_company_state.json"))


def load_state() -> dict:
    if STATE_FILE.exists():
        return json.loads(STATE_FILE.read_text(encoding="utf-8"))
    return {}


def save_state(state: dict) -> None:
    STATE_FILE.write_text(json.dumps(state, indent=2, ensure_ascii=False), encoding="utf-8")


def environment_config() -> dict:
    if os.environ.get("AI_COMPANY_UNRESTRICTED_NETWORK") == "1":
        # Cảnh báo: toàn bộ sandbox được ra Internet tự do, không chỉ công cụ web.
        return {"type": "cloud", "networking": {"type": "unrestricted"}}
    hosts = [h.strip() for h in os.environ.get("AI_COMPANY_ALLOWED_HOSTS", "").split(",") if h.strip()]
    networking: dict = {"type": "limited", "allow_package_managers": True}
    if hosts:
        networking["allowed_hosts"] = hosts
    return {"type": "cloud", "networking": networking}


def upsert_agent(client: anthropic.Anthropic, existing: dict | None, **fields) -> dict:
    if existing:
        agent = client.beta.agents.update(existing["id"], **fields)
        action = "cập nhật"
    else:
        agent = client.beta.agents.create(**fields)
        action = "tạo mới"
    print(f"  - {fields['name']}: {action} ({agent.id}, version {agent.version})")
    return {"id": agent.id, "version": agent.version}


def main() -> None:
    client = anthropic.Anthropic()
    state = load_state()

    # 1. Environment
    if "environment_id" in state:
        client.beta.environments.update(state["environment_id"], config=environment_config())
        print(f"Environment: cập nhật {state['environment_id']}")
    else:
        env = client.beta.environments.create(name="ai-company-env", config=environment_config())
        state["environment_id"] = env.id
        print(f"Environment: tạo mới {env.id}")
    save_state(state)

    # 2. Phòng ban (phải có trước, vì CEO tham chiếu ID của họ)
    print(f"Phòng ban (model {DEPT_MODEL}, web {'bật' if ENABLE_WEB else 'tắt'}):")
    depts = state.setdefault("departments", {})
    for d in DEPARTMENTS:
        depts[d.key] = upsert_agent(
            client,
            depts.get(d.key),
            name=d.name,
            description=d.description,
            model=DEPT_MODEL,
            system=d.system,
            tools=d.tools(),
        )
        save_state(state)

    # 3. Tổng Giám đốc. Gửi lại danh sách phòng ban với version mới nhất mỗi lần setup.
    roster = [{"type": "agent", "id": v["id"], "version": v["version"]} for v in depts.values()]
    print(f"Tổng Giám đốc (model {CEO_MODEL}, effort {CEO_EFFORT}):")
    state["ceo"] = upsert_agent(
        client,
        state.get("ceo"),
        name=CEO_NAME,
        description=CEO_DESCRIPTION,
        model={"id": CEO_MODEL, "effort": CEO_EFFORT},
        system=CEO_SYSTEM,
        tools=[
            {
                "type": "agent_toolset_20260401",
                "default_config": {"enabled": True, "permission_policy": {"type": "always_allow"}},
                "configs": [
                    {"name": "web_search", "enabled": ENABLE_WEB},
                    {"name": "web_fetch", "enabled": ENABLE_WEB},
                ],
            }
        ],
        multiagent={
            "type": "multiagent_20261001",
            # Chỉ giao việc cho các phòng ban đã định nghĩa (không tự tạo agent khác)
            "subagents": {
                "type": "enabled",
                "predefined_agents": roster,
                "inline_agents": {"type": "disabled"},
            },
            # Dynamic workflows: dự án nhiều hạng mục được xử lý song song theo giai đoạn.
            # Tắt bằng {"type": "disabled"} nếu muốn tiết kiệm chi phí.
            "workflows": {
                "type": "enabled",
                "predefined_agents": roster,
                "inline_agents": {"type": "disabled"},
            },
        },
    )
    save_state(state)
    print(f"\nXong. Trạng thái lưu tại {STATE_FILE}. Chạy: python -m ai_company.run")


if __name__ == "__main__":
    main()
