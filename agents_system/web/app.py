"""Dashboard web + JSON API (FastAPI)."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any, Literal

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from ..llm import StructuredCallError
from ..models import SpecError
from ..system import AgentSystem

STATIC = Path(__file__).parent / "static"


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


def create_app(system: AgentSystem | None = None) -> FastAPI:
    system = system or AgentSystem()
    pool = ThreadPoolExecutor(max_workers=4, thread_name_prefix="run")
    app = FastAPI(title="AI Agents System")
    app.state.system = system

    def _agent_json(a) -> dict[str, Any]:
        return {**a.to_dict(), "builtin": a.builtin}

    @app.get("/api/status")
    def status():
        return {"offline": system.offline, "model": system.settings.model, "stats": system.store.stats(),
                "agents": len(system.registry.list())}

    @app.get("/api/tools")
    def tools():
        return [{"name": t.name, "description": t.description, "kind": t.kind} for t in system.tools.values()]

    @app.get("/api/agents")
    def list_agents():
        return [_agent_json(a) for a in system.registry.list()]

    @app.get("/api/agents/{name}")
    def get_agent(name: str):
        try:
            return _agent_json(system.registry.get(name))
        except KeyError as e:
            raise HTTPException(404, str(e)) from e

    @app.post("/api/agents", status_code=201)
    def create_agent(body: AgentBody):
        try:
            return _agent_json(system.factory.create_manual(body.model_dump()))
        except (SpecError, TypeError) as e:
            raise HTTPException(400, str(e)) from e

    @app.put("/api/agents/{name}")
    def update_agent(name: str, body: AgentBody):
        data = body.model_dump() | {"name": name}
        try:
            return _agent_json(system.factory.create_manual(data, overwrite=True))
        except SpecError as e:
            raise HTTPException(400, str(e)) from e

    @app.post("/api/agents/generate")
    def generate_agent(body: GenerateRequest):
        try:
            spec = system.factory.design(body.description, body.name)
            if body.save:
                spec = system.registry.save(spec)
            return {**_agent_json(spec), "saved": body.save}
        except (SpecError, StructuredCallError) as e:
            raise HTTPException(400, str(e)) from e

    @app.delete("/api/agents/{name}")
    def delete_agent(name: str):
        try:
            system.registry.delete(name)
        except KeyError as e:
            raise HTTPException(404, str(e)) from e
        except SpecError as e:
            raise HTTPException(400, str(e)) from e
        return {"deleted": name}

    @app.post("/api/route")
    def route(body: RouteRequest):
        return system.router.route(body.task).to_dict()

    @app.post("/api/runs", status_code=202)
    def start_run(body: RunRequest):
        if body.mode == "agent":
            if not body.agent or not system.registry.has(body.agent):
                raise HTTPException(400, "Chọn một agent hợp lệ.")
        agent = body.agent if body.mode == "agent" else None
        run_id = system.start(body.task, body.mode, agent)
        pool.submit(system.execute, run_id, body.task, body.mode, agent)
        return {"run_id": run_id}

    @app.get("/api/runs")
    def runs(limit: int = 50):
        return system.store.list_runs(limit=min(limit, 200))

    @app.get("/api/runs/{run_id}")
    def run(run_id: str):
        r = system.store.get_run(run_id)
        if not r:
            raise HTTPException(404, "Không có run này.")
        return r

    @app.get("/")
    def index():
        return FileResponse(STATIC / "index.html")

    app.mount("/static", StaticFiles(directory=STATIC), name="static")
    return app
