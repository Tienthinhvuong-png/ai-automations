# AI Văn bản → Giọng đọc & Video

Ứng dụng web biến văn bản thành **giọng đọc (MP3)** và **video có phụ đề (MP4)**.

## Tính năng

- **Văn bản → Giọng đọc**: giọng Neural tự nhiên (tiếng Việt: Hoài My – nữ, Nam Minh – nam; cùng nhiều ngôn ngữ khác), chỉnh tốc độ và cao độ, tải MP3.
- **AI biên tập kịch bản (Claude)**: tự chia văn bản thành các cảnh, đặt tiêu đề, chọn màu nền; có 5 kiểu: giữ nguyên, tóm tắt, kể chuyện, quảng cáo, bài giảng; có thể **dịch** lời đọc sang tiếng Anh, Nhật, Hàn, Trung.
- **Văn bản → Video**: mỗi cảnh có tiêu đề, phụ đề chạy theo lời đọc, thanh tiến trình và hiệu ứng chuyển cảnh; khung **16:9** (YouTube), **9:16** (TikTok/Reels), **1:1** (Facebook/Instagram).
- Tuỳ chọn: ảnh nền riêng, nhạc nền (tự giảm âm lượng và fade out), watermark thương hiệu.
- Xuất đồng thời: `video.mp4`, `audio.mp3`, `subtitles.srt`, `thumbnail.jpg`.
- Sửa kịch bản trực tiếp trên giao diện (thêm/xoá cảnh, đổi lời đọc, đổi màu) trước khi dựng video.
- Không cấu hình AI vẫn dùng được: ứng dụng tự tách câu để tạo cảnh.

## Cài đặt và chạy

Cần **Python 3.10+** và **ffmpeg**.

```bash
cd text2media
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# (Tuỳ chọn) bật AI biên tập kịch bản bằng Claude:
ant auth login            # hoặc: export ANTHROPIC_API_KEY=sk-ant-...

uvicorn app.main:app --port 8000
```

Mở trình duyệt: <http://localhost:8000>

Cài ffmpeg: Ubuntu `sudo apt install ffmpeg` · macOS `brew install ffmpeg` · Windows `winget install ffmpeg`.

### Chạy bằng Docker

```bash
docker build -t text2media .
docker run -p 8000:8000 -e ANTHROPIC_API_KEY=sk-ant-... text2media
```

## Cách dùng

1. Dán văn bản (hoặc tải file `.txt`), chọn cách AI biên tập và ngôn ngữ, bấm **Tạo kịch bản**.
   Chỉ cần file âm thanh? Bấm **Chỉ đọc toàn bộ văn bản (MP3)**.
2. Xem và sửa từng cảnh.
3. Chọn giọng, tốc độ, khung hình, ảnh/nhạc nền rồi bấm **Tạo video**. Khi xong, xem trực tiếp và tải về.

## API

| Phương thức | Đường dẫn | Mô tả |
|---|---|---|
| GET | `/api/voices?all=true` | Danh sách giọng đọc |
| POST | `/api/script` | `{text, style, language, max_scenes}` → kịch bản theo cảnh |
| POST | `/api/tts` | `{text, voice, rate, pitch}` → link MP3 |
| POST | `/api/video` | form-data: `script` (JSON), `voice`, `rate`, `pitch`, `aspect`, `show_subtitle`, `brand`, `music_volume`, `background` (ảnh), `music` (nhạc) → `job_id` |
| GET | `/api/jobs/{job_id}` | Tiến độ và kết quả dựng video |

Tài liệu API tương tác: <http://localhost:8000/docs>

## Cấu hình (biến môi trường)

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `ANTHROPIC_API_KEY` | – | Bật AI biên tập kịch bản |
| `T2M_CLAUDE_MODEL` | `claude-opus-5-5` | Model Claude dùng để biên tập |
| `T2M_OUTPUT_DIR` | `outputs/` | Thư mục lưu file xuất ra |
| `T2M_MAX_TEXT_CHARS` | `20000` | Giới hạn độ dài văn bản |
| `T2M_FONT`, `T2M_FONT_BOLD` | DejaVu Sans | Font chữ trên video (cần hỗ trợ tiếng Việt) |

## Ghi chú

- Giọng đọc dùng dịch vụ TTS của Microsoft Edge qua thư viện `edge-tts` (miễn phí, cần Internet). Nên kiểm tra điều khoản sử dụng trước khi dùng cho mục đích thương mại.
- Khi bật AI, các yêu cầu được gửi tới Claude với `fallbacks: "default"`: nếu model chính từ chối, API tự chuyển sang model dự phòng.
- Danh sách tác vụ video lưu trong bộ nhớ, nên sẽ mất khi khởi động lại server. File đã xuất vẫn còn trong `outputs/`.

## Kiểm thử

```bash
pip install pytest httpx
python -m pytest tests -q
```

Các bài test dùng âm thanh giả thay cho giọng đọc thật, nên chạy được khi không có mạng.

## Tài liệu

- `docs/Text2Media-huong-dan.pdf`: hướng dẫn sử dụng dạng PDF (5 trang).
- `docs/guide/`: trang giới thiệu HTML (nguồn của file PDF), kèm video mẫu và ảnh minh hoạ.
