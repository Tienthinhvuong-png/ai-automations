"""Chuyển văn bản thành giọng đọc (edge-tts: miễn phí, giọng Neural, có tiếng Việt)."""
import asyncio
from pathlib import Path

import edge_tts

# Giọng gợi ý hiển thị sẵn trên giao diện
PRESET_VOICES = [
    {"id": "vi-VN-HoaiMyNeural", "label": "Hoài My – Nữ (Tiếng Việt)"},
    {"id": "vi-VN-NamMinhNeural", "label": "Nam Minh – Nam (Tiếng Việt)"},
    {"id": "en-US-AriaNeural", "label": "Aria – Female (English US)"},
    {"id": "en-US-GuyNeural", "label": "Guy – Male (English US)"},
    {"id": "en-GB-SoniaNeural", "label": "Sonia – Female (English UK)"},
    {"id": "ja-JP-NanamiNeural", "label": "Nanami – 女性 (日本語)"},
    {"id": "ko-KR-SunHiNeural", "label": "SunHi – 여성 (한국어)"},
    {"id": "zh-CN-XiaoxiaoNeural", "label": "Xiaoxiao – 女 (中文)"},
]


def _pct(v: int) -> str:
    return f"{'+' if v >= 0 else ''}{int(v)}%"


def _hz(v: int) -> str:
    return f"{'+' if v >= 0 else ''}{int(v)}Hz"


async def synthesize(text: str, out_path: Path, voice: str = "vi-VN-HoaiMyNeural",
                     rate: int = 0, pitch: int = 0, volume: int = 0) -> Path:
    """Tạo file MP3 từ văn bản. rate/volume tính bằng %, pitch tính bằng Hz."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    comm = edge_tts.Communicate(text, voice, rate=_pct(rate), pitch=_hz(pitch), volume=_pct(volume))
    await comm.save(str(out_path))
    return out_path


async def list_all_voices() -> list[dict]:
    try:
        voices = await asyncio.wait_for(edge_tts.list_voices(), timeout=15)
    except Exception:
        return PRESET_VOICES
    return [
        {"id": v["ShortName"], "label": f"{v['ShortName']} ({v.get('Gender', '')})"}
        for v in sorted(voices, key=lambda v: v["ShortName"])
    ]
