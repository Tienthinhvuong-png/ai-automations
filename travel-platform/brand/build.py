"""Tạo ảnh logo và biểu tượng ứng dụng từ brand/logo-source.png (PNG nền trong suốt).

Chạy: python3 brand/build.py
Kết quả:
  public/brand/logo.webp     logo đầy đủ (rộng 960px) cho trang chủ, đăng nhập, chân trang
  public/brand/emblem.webp   phần hình hoa sen (cao 160px) cho thanh trên cùng
  public/icons/*.png         biểu tượng PWA, iPhone, tab trình duyệt
Sau khi chạy: tăng VERSION trong public/sw.js, rồi `node demo/build.js` và `node docs/build.js`.
"""
import math
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'brand' / 'logo-source.png'
EMBLEM_BOTTOM = 576  # dòng cuối của hình hoa sen, ngay trên chữ "HONG PHUC"
FAINT = 12           # bỏ quầng sáng gần như trong suốt cho ảnh gọn


def clean(im):
    a = im.getchannel('A').point(lambda v: 0 if v < FAINT else v)
    im.putalpha(a)
    return im.crop(im.getbbox())


def fit(im, w=None, h=None):
    r = w / im.width if w else h / im.height
    return im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)


def background(n, rounded):
    g = Image.new('RGBA', (n, n))
    px, c = g.load(), n / 2
    inner, outer = (122, 24, 70), (38, 6, 22)  # tím hồng đậm, sáng ở giữa
    for y in range(n):
        for x in range(n):
            t = min(1, math.hypot(x - c, y - c) / (n * 0.72))
            px[x, y] = tuple(round(inner[i] + (outer[i] - inner[i]) * t) for i in range(3)) + (255,)
    if rounded:
        m = Image.new('L', (n, n), 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, n - 1, n - 1), radius=round(n * 0.215), fill=255)
        g.putalpha(m)
    return g


def main():
    src = Image.open(SRC).convert('RGBA')
    full = clean(src.copy())
    emblem = clean(src.crop((0, 0, src.width, EMBLEM_BOTTOM)))
    (ROOT / 'public' / 'brand').mkdir(exist_ok=True)
    fit(full, w=960).save(ROOT / 'public/brand/logo.webp', quality=88, method=6)
    fit(emblem, h=160).save(ROOT / 'public/brand/emblem.webp', quality=90, method=6)
    # (tên file, cỡ, tỉ lệ chiều rộng hình hoa sen, bo góc trong suốt)
    for name, n, scale, rounded in [('icon-192.png', 192, 0.94, True), ('icon-512.png', 512, 0.94, True),
                                    ('maskable-512.png', 512, 0.72, False), ('apple-touch-icon.png', 180, 0.9, False),
                                    ('favicon-32.png', 32, 1.0, True)]:
        g = background(n, rounded)
        e = fit(emblem, w=round(n * scale))
        g.alpha_composite(e, ((n - e.width) // 2, (n - e.height) // 2))
        (g if rounded else g.convert('RGB')).save(ROOT / 'public/icons' / name, optimize=True)
    print('logo', full.size, 'emblem', emblem.size)


if __name__ == '__main__':
    main()
