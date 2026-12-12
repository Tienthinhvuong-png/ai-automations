"""Dựng video từ kịch bản: mỗi cảnh = giọng đọc + khung hình có tiêu đề và phụ đề."""
import asyncio
import json
import re
import shutil
import subprocess
from pathlib import Path
from typing import Awaitable, Callable

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from .config import ASPECTS, FONT_BOLD_CANDIDATES, FONT_CANDIDATES
from . import tts

ProgressFn = Callable[[float, str], None]
TtsFn = Callable[..., Awaitable[Path]]


def _font(candidates: list[str], size: int) -> ImageFont.FreeTypeFont:
    for path in candidates:
        if path and Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default(size)


def _run(cmd: list[str]) -> None:
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg lỗi: {proc.stderr[-1500:]}")


def media_duration(path: Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", str(path)],
        capture_output=True, text=True, check=True,
    ).stdout
    return float(json.loads(out)["format"]["duration"])


def _hex(color: str, default=(30, 58, 138)) -> tuple[int, int, int]:
    m = re.fullmatch(r"#?([0-9a-fA-F]{6})", (color or "").strip())
    if not m:
        return default
    h = m.group(1)
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def _wrap(draw: ImageDraw.ImageDraw, text: str, font, max_w: int) -> list[str]:
    lines, cur = [], ""
    for word in text.split():
        trial = f"{cur} {word}".strip()
        if draw.textlength(trial, font=font) <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def subtitle_chunks(text: str, max_chars: int = 90) -> list[str]:
    """Chia lời đọc thành các đoạn phụ đề ngắn."""
    parts = re.split(r"(?<=[.!?…,;:。！？，])\s+", text.strip())
    chunks, buf = [], ""
    for p in parts:
        if buf and len(buf) + len(p) + 1 > max_chars:
            chunks.append(buf)
            buf = p
        else:
            buf = f"{buf} {p}".strip()
    if buf:
        chunks.append(buf)
    # Câu quá dài: cắt theo từ
    out = []
    for c in chunks:
        while len(c) > max_chars * 1.5:
            cut = c.rfind(" ", 0, max_chars)
            cut = cut if cut > 0 else max_chars
            out.append(c[:cut].strip())
            c = c[cut:].strip()
        out.append(c)
    return [c for c in out if c]


def _background(size, color: str, bg_image: Path | None) -> Image.Image:
    w, h = size
    if bg_image and bg_image.exists():
        img = Image.open(bg_image).convert("RGB")
        scale = max(w / img.width, h / img.height)
        img = img.resize((int(img.width * scale) + 1, int(img.height * scale) + 1))
        left, top = (img.width - w) // 2, (img.height - h) // 2
        img = img.crop((left, top, left + w, top + h))
        shade = Image.new("RGB", size, (0, 0, 0))
        return Image.blend(img, shade, 0.45)
    base = _hex(color)
    img = Image.new("RGB", size)
    px = ImageDraw.Draw(img)
    for y in range(h):
        t = y / h
        c = tuple(int(base[i] * (1 - t * 0.65)) for i in range(3))
        px.line([(0, y), (w, y)], fill=c)
    # Vệt sáng trang trí
    glow = Image.new("L", size, 0)
    ImageDraw.Draw(glow).ellipse([w * 0.55, -h * 0.3, w * 1.3, h * 0.6], fill=90)
    glow = glow.filter(ImageFilter.GaussianBlur(min(w, h) // 8))
    return Image.composite(Image.new("RGB", size, (255, 255, 255)), img, glow.point(lambda v: v // 3))


def render_frame(size, heading: str, subtitle: str, color: str, bg_image: Path | None,
                 progress: float, show_subtitle: bool, brand: str = "") -> Image.Image:
    w, h = size
    img = _background(size, color, bg_image)
    draw = ImageDraw.Draw(img)
    unit = min(w, h)
    margin = int(w * 0.07)

    if heading:
        hf = _font(FONT_BOLD_CANDIDATES, int(unit * 0.075))
        lines = _wrap(draw, heading, hf, w - 2 * margin)[:3]
        y = int(h * (0.12 if h > w else 0.16))
        for line in lines:
            tw = draw.textlength(line, font=hf)
            draw.text(((w - tw) / 2, y), line, font=hf, fill="white",
                      stroke_width=max(2, unit // 300), stroke_fill=(0, 0, 0))
            y += int(hf.size * 1.25)

    if show_subtitle and subtitle:
        sf = _font(FONT_CANDIDATES, int(unit * 0.045))
        lines = _wrap(draw, subtitle, sf, w - 2 * margin)[:5]
        lh = int(sf.size * 1.35)
        block_h = lh * len(lines)
        anchor = (0.70 if h > w else 0.78) if heading else 0.5
        y0 = int(h * anchor) - block_h // 2
        pad = int(unit * 0.02)
        box = Image.new("RGBA", size, (0, 0, 0, 0))
        ImageDraw.Draw(box).rounded_rectangle(
            [margin - pad, y0 - pad, w - margin + pad, y0 + block_h + pad],
            radius=pad, fill=(0, 0, 0, 150))
        img = Image.alpha_composite(img.convert("RGBA"), box).convert("RGB")
        draw = ImageDraw.Draw(img)
        for i, line in enumerate(lines):
            tw = draw.textlength(line, font=sf)
            draw.text(((w - tw) / 2, y0 + i * lh), line, font=sf, fill=(255, 241, 118))

    if brand:
        bf = _font(FONT_BOLD_CANDIDATES, int(unit * 0.03))
        draw.text((margin, int(h * 0.04)), brand, font=bf, fill=(255, 255, 255))

    bar_h = max(4, unit // 120)
    draw.rectangle([0, h - bar_h, w, h], fill=(0, 0, 0))
    draw.rectangle([0, h - bar_h, int(w * progress), h], fill=(250, 204, 21))
    return img


def _srt_time(t: float) -> str:
    ms = int(round(t * 1000))
    hh, ms = divmod(ms, 3_600_000)
    mm, ms = divmod(ms, 60_000)
    ss, ms = divmod(ms, 1000)
    return f"{hh:02}:{mm:02}:{ss:02},{ms:03}"


async def build_video(script: dict, work_dir: Path, *, voice: str, rate: int = 0, pitch: int = 0,
                      aspect: str = "16:9", bg_image: Path | None = None, music: Path | None = None,
                      music_volume: float = 0.12, show_subtitle: bool = True, brand: str = "",
                      progress: ProgressFn = lambda p, m: None, tts_fn: TtsFn | None = None) -> dict:
    """Tạo video MP4 + file âm thanh MP3 + phụ đề SRT. Trả về đường dẫn các file."""
    tts_fn = tts_fn or tts.synthesize
    size = ASPECTS.get(aspect, ASPECTS["16:9"])
    scenes = [s for s in script.get("scenes", []) if s.get("narration", "").strip()]
    if not scenes:
        raise ValueError("Kịch bản không có cảnh nào.")
    work_dir.mkdir(parents=True, exist_ok=True)
    tmp = work_dir / "_tmp"
    tmp.mkdir(exist_ok=True)

    # 1) Giọng đọc cho từng cảnh (chạy song song, tối đa 4 luồng)
    sem = asyncio.Semaphore(4)
    done = 0

    async def speak(i, scene):
        nonlocal done
        async with sem:
            path = await tts_fn(scene["narration"], tmp / f"voice_{i:03}.mp3",
                                voice=voice, rate=rate, pitch=pitch)
        done += 1
        progress(0.05 + 0.45 * done / len(scenes), f"Đang tạo giọng đọc {done}/{len(scenes)}")
        return path

    audio_paths = await asyncio.gather(*(speak(i, s) for i, s in enumerate(scenes)))
    durations = [await asyncio.to_thread(media_duration, p) for p in audio_paths]
    total = sum(durations) + 0.4 * len(scenes)

    # 2) Khung hình + đoạn video cho từng cảnh
    segments, srt_lines, t_cursor, idx = [], [], 0.0, 1
    for i, (scene, audio, dur) in enumerate(zip(scenes, audio_paths, durations)):
        progress(0.5 + 0.4 * i / len(scenes), f"Đang dựng cảnh {i + 1}/{len(scenes)}")
        chunks = subtitle_chunks(scene["narration"]) or [scene["narration"]]
        weights = [max(len(c), 1) for c in chunks]
        scene_len = dur + 0.4  # nghỉ 0,4 giây giữa các cảnh
        listing, local_t = [], 0.0
        for j, (chunk, wgt) in enumerate(zip(chunks, weights)):
            d = dur * wgt / sum(weights)
            if j == len(chunks) - 1:
                d += 0.4
            frame = tmp / f"f_{i:03}_{j:02}.png"
            prog = (t_cursor + local_t + d / 2) / total
            img = await asyncio.to_thread(render_frame, size, scene.get("heading", ""), chunk,
                                          scene.get("color", ""), bg_image, prog, show_subtitle, brand)
            img.save(frame)
            listing.append(f"file '{frame.name}'\nduration {d:.3f}")
            srt_lines.append(f"{idx}\n{_srt_time(t_cursor + local_t)} --> "
                             f"{_srt_time(t_cursor + local_t + min(d, dur * wgt / sum(weights)))}\n{chunk}\n")
            idx += 1
            local_t += d
        listing.append(f"file '{frame.name}'")  # ffmpeg cần lặp lại khung cuối
        list_file = tmp / f"list_{i:03}.txt"
        list_file.write_text("\n".join(listing) + "\n", encoding="utf-8")
        seg = tmp / f"seg_{i:03}.mp4"
        fade_out = max(scene_len - 0.3, 0)
        await asyncio.to_thread(_run, [
            "ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(list_file), "-i", str(audio),
            "-filter_complex",
            f"[0:v]fps=25,format=yuv420p,fade=t=in:st=0:d=0.3,fade=t=out:st={fade_out:.3f}:d=0.3[v];"
            f"[1:a]aresample=44100,apad=pad_dur=0.4[a]",
            "-map", "[v]", "-map", "[a]", "-t", f"{scene_len:.3f}",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-tune", "stillimage",
            "-c:a", "aac", "-b:a", "160k", "-ac", "2", str(seg),
        ])
        segments.append(seg)
        t_cursor += scene_len

    # 3) Ghép các cảnh
    progress(0.92, "Đang ghép video")
    concat_list = tmp / "segments.txt"
    concat_list.write_text("".join(f"file '{s.name}'\n" for s in segments), encoding="utf-8")
    joined = tmp / "joined.mp4"
    await asyncio.to_thread(_run, ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_list),
                                   "-c", "copy", str(joined)])

    video_out = work_dir / "video.mp4"
    if music and music.exists():
        progress(0.95, "Đang chèn nhạc nền")
        await asyncio.to_thread(_run, [
            "ffmpeg", "-y", "-i", str(joined), "-stream_loop", "-1", "-i", str(music),
            "-filter_complex",
            f"[1:a]volume={music_volume},afade=t=out:st={max(t_cursor - 2, 0):.2f}:d=2[m];"
            f"[0:a][m]amix=inputs=2:duration=first:dropout_transition=0[a]",
            "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k",
            "-movflags", "+faststart", str(video_out),
        ])
    else:
        await asyncio.to_thread(_run, ["ffmpeg", "-y", "-i", str(joined), "-c", "copy",
                                       "-movflags", "+faststart", str(video_out)])

    # 4) Xuất thêm MP3 và SRT
    audio_out = work_dir / "audio.mp3"
    await asyncio.to_thread(_run, ["ffmpeg", "-y", "-i", str(video_out), "-vn", "-c:a", "libmp3lame",
                                   "-q:a", "3", str(audio_out)])
    srt_out = work_dir / "subtitles.srt"
    srt_out.write_text("\n".join(srt_lines), encoding="utf-8")
    thumb = work_dir / "thumbnail.jpg"
    render_frame(size, script.get("title") or scenes[0].get("heading", ""), "",
                 scenes[0].get("color", ""), bg_image, 0, False, brand).save(thumb, quality=90)
    (work_dir / "script.json").write_text(json.dumps(script, ensure_ascii=False, indent=2), encoding="utf-8")

    shutil.rmtree(tmp, ignore_errors=True)
    progress(1.0, "Hoàn tất")
    return {"video": video_out, "audio": audio_out, "srt": srt_out, "thumbnail": thumb,
            "duration": round(t_cursor, 2)}
