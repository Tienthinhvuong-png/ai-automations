"""Kiểm thử offline: thay giọng đọc thật bằng âm thanh giả để test phần dựng video.

Chạy: python -m pytest tests -q   (hoặc python tests/test_pipeline.py)
"""
import asyncio
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import script_ai, video  # noqa: E402

TEXT = ("Trí tuệ nhân tạo đang thay đổi cách chúng ta làm việc. "
        "Chỉ với vài dòng văn bản, bạn có thể tạo ra giọng đọc tự nhiên và video có phụ đề.\n\n"
        "Ứng dụng này giúp người làm nội dung tiết kiệm hàng giờ dựng video mỗi ngày!")


async def fake_tts(text, out_path: Path, **_):
    secs = max(1.0, len(text) / 15)
    subprocess.run(["ffmpeg", "-y", "-f", "lavfi", "-i", f"sine=frequency=440:duration={secs}",
                    "-c:a", "libmp3lame", str(out_path)], capture_output=True, check=True)
    return out_path


def test_split_simple():
    s = script_ai.split_simple(TEXT)
    assert len(s["scenes"]) >= 2
    assert all(sc["narration"] for sc in s["scenes"])


def test_build_video(tmp_path: Path = Path("/tmp/t2m_test")):
    script = script_ai.split_simple(TEXT)
    script["scenes"][0]["heading"] = "AI tạo video"
    for aspect in ("16:9", "9:16"):
        res = asyncio.run(video.build_video(script, tmp_path / aspect.replace(":", "x"),
                                            voice="x", aspect=aspect, brand="Demo", tts_fn=fake_tts))
        assert res["video"].stat().st_size > 10_000
        assert video.media_duration(res["video"]) > 3
        assert "-->" in res["srt"].read_text(encoding="utf-8")


if __name__ == "__main__":
    test_split_simple()
    test_build_video()
    print("OK")
