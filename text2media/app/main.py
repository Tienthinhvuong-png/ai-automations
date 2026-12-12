"""API + giao diện web cho ứng dụng Văn bản → Giọng đọc & Video."""
import asyncio
import json
import uuid
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import script_ai, tts, video
from .config import ASPECTS, BASE_DIR, MAX_TEXT_CHARS, OUTPUT_DIR

app = FastAPI(title="AI Text → Voice & Video")
JOBS: dict[str, dict] = {}
_TASKS: set[asyncio.Task] = set()


def _check_text(text: str) -> str:
    text = (text or "").strip()
    if not text:
        raise HTTPException(400, "Vui lòng nhập văn bản.")
    if len(text) > MAX_TEXT_CHARS:
        raise HTTPException(400, f"Văn bản quá dài (tối đa {MAX_TEXT_CHARS} ký tự).")
    return text


def _url(job_id: str, path: Path) -> str:
    return f"/files/{job_id}/{path.name}"


@app.get("/api/health")
def health():
    return {"ok": True, "ai": script_ai.has_ai()}


@app.get("/api/voices")
async def voices(all: bool = False):
    return {"voices": await tts.list_all_voices() if all else tts.PRESET_VOICES,
            "aspects": list(ASPECTS), "styles": list(script_ai.STYLE_HINTS)}


class ScriptReq(BaseModel):
    text: str
    style: str = "giu-nguyen"
    language: str = "auto"
    max_scenes: int = Field(12, ge=1, le=40)


@app.post("/api/script")
async def make_script(req: ScriptReq):
    text = _check_text(req.text)
    try:
        return await asyncio.to_thread(script_ai.build_script, text, req.style, req.language, req.max_scenes)
    except Exception as e:  # lỗi AI → trả về thông báo dễ hiểu
        raise HTTPException(502, f"Không tạo được kịch bản: {e}")


class TtsReq(BaseModel):
    text: str
    voice: str = "vi-VN-HoaiMyNeural"
    rate: int = Field(0, ge=-50, le=100)
    pitch: int = Field(0, ge=-50, le=50)


@app.post("/api/tts")
async def make_tts(req: TtsReq):
    text = _check_text(req.text)
    job_id = uuid.uuid4().hex[:12]
    out = OUTPUT_DIR / job_id / "voice.mp3"
    out.parent.mkdir(parents=True, exist_ok=True)
    try:
        await tts.synthesize(text, out, voice=req.voice, rate=req.rate, pitch=req.pitch)
    except Exception as e:
        raise HTTPException(502, f"Không tạo được giọng đọc: {e}")
    return {"job_id": job_id, "audio": _url(job_id, out), "duration": video.media_duration(out)}


async def _save_upload(f: UploadFile | None, dest_dir: Path, name: str) -> Path | None:
    if not f or not f.filename:
        return None
    suffix = Path(f.filename).suffix.lower()[:6]
    dest = dest_dir / f"{name}{suffix}"
    dest.write_bytes(await f.read())
    return dest


@app.post("/api/video")
async def make_video(
    script: str = Form(..., description="JSON kịch bản {title, scenes[]}"),
    voice: str = Form("vi-VN-HoaiMyNeural"),
    rate: int = Form(0),
    pitch: int = Form(0),
    aspect: str = Form("16:9"),
    show_subtitle: bool = Form(True),
    brand: str = Form(""),
    music_volume: float = Form(0.12),
    background: UploadFile | None = File(None),
    music: UploadFile | None = File(None),
):
    try:
        data = json.loads(script)
        assert isinstance(data.get("scenes"), list) and data["scenes"]
    except Exception:
        raise HTTPException(400, "Kịch bản không hợp lệ. Hãy tạo kịch bản trước.")
    job_id = uuid.uuid4().hex[:12]
    job_dir = OUTPUT_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)
    bg = await _save_upload(background, job_dir, "_background")
    mus = await _save_upload(music, job_dir, "_music")
    JOBS[job_id] = {"status": "running", "progress": 0.0, "message": "Đang bắt đầu…"}

    def on_progress(p: float, msg: str):
        JOBS[job_id].update(progress=round(p, 3), message=msg)

    async def run():
        try:
            res = await video.build_video(
                data, job_dir, voice=voice, rate=rate, pitch=pitch, aspect=aspect, bg_image=bg,
                music=mus, music_volume=max(0.0, min(music_volume, 1.0)), show_subtitle=show_subtitle,
                brand=brand[:40], progress=on_progress)
            JOBS[job_id].update(status="done", result={
                k: _url(job_id, v) if isinstance(v, Path) else v for k, v in res.items()})
        except Exception as e:
            JOBS[job_id].update(status="error", message=str(e))

    task = asyncio.create_task(run())
    _TASKS.add(task)
    task.add_done_callback(_TASKS.discard)
    return {"job_id": job_id}


@app.get("/api/jobs/{job_id}")
def job_status(job_id: str):
    if job_id not in JOBS:
        raise HTTPException(404, "Không tìm thấy tác vụ.")
    return JOBS[job_id]


@app.get("/files/{job_id}/{name}")
def get_file(job_id: str, name: str):
    path = (OUTPUT_DIR / job_id / name).resolve()
    if not path.is_relative_to(OUTPUT_DIR.resolve()) or not path.is_file() or name.startswith("_"):
        raise HTTPException(404)
    return FileResponse(path)


app.mount("/", StaticFiles(directory=BASE_DIR / "static", html=True), name="static")
