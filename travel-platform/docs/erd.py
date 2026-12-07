"""Sinh sơ đồ quan hệ CSDL (ERD) dạng SVG cho Hồng Phúc Booking.

Chạy: python3 docs/erd.py  -> docs/db-diagram.svg
Màu: chữ và nét dùng currentColor (tự theo nền sáng/tối); đầu bảng tô màu theo nhóm.
"""
from pathlib import Path
from html import escape

W_BOX, HEAD, ROW = 220, 28, 18
PINK, GOLD, SLATE = '#d6336c', '#d4a017', '#6b4a5a'

# (tên bảng, x, y, màu đầu bảng, chữ trên đầu bảng, [(cột, nhãn bên phải)])
TABLES = [
    ('products', 20, 80, PINK, '#fff', [('id', 'PK'), ('type', 'hotel|homestay|tour…'), ('title', ''), ('location', ''), ('price', 'VND'),
                                        ('unit', 'đêm|người|vé'), ('stock', ''), ('attrs', 'JSON'), ('active', '')]),
    ('reviews', 20, 340, PINK, '#fff', [('id', 'PK'), ('product_id', '→ products'), ('user_id', '→ users'), ('rating', '1–5'), ('comment', '')]),
    ('coupons', 20, 530, PINK, '#fff', [('code', 'PK'), ('percent', '%'), ('max_discount', ''), ('min_total', ''), ('active', '')]),
    ('booking_items', 270, 80, PINK, '#fff', [('id', 'PK'), ('booking_id', '→ bookings'), ('product_id', '→ products'), ('qty', ''),
                                              ('nights', ''), ('start_date', ''), ('end_date', ''), ('subtotal', 'VND')]),
    ('bookings', 270, 340, PINK, '#fff', [('id', 'PK'), ('code', 'UQ'), ('user_id', '→ users'), ('status', 'pending…'), ('total', 'VND'),
                                          ('discount', ''), ('coupon', '→ coupons'), ('payment_method', ''), ('paid_at', '')]),
    ('sessions', 520, 80, SLATE, '#fff', [('token', 'PK'), ('user_id', '→ users'), ('expires_at', '')]),
    ('users', 520, 240, SLATE, '#fff', [('id', 'PK'), ('name', ''), ('email', 'UQ'), ('phone', ''), ('password_hash', 'scrypt'),
                                        ('role', 'customer|admin'), ('wallet', 'số dư VND'), ('created_at', '')]),
    ('wallet_tx', 520, 490, SLATE, '#fff', [('id', 'PK'), ('user_id', '→ users'), ('amount', '+/− VND'), ('balance_after', ''),
                                            ('kind', 'topup|refund…'), ('ref', 'mã đơn')]),
    ('listings', 770, 80, GOLD, '#3d2b00', [('id', 'PK'), ('seller_id', '→ users'), ('category', ''), ('title', ''), ('use_date', ''),
                                            ('original_price', ''), ('price', 'VND'), ('quantity', ''), ('status', 'active…')]),
    ('offers', 770, 360, GOLD, '#3d2b00', [('id', 'PK'), ('listing_id', '→ listings'), ('buyer_id', '→ users'), ('price', ''),
                                           ('qty', ''), ('status', 'pending…')]),
    ('orders', 1020, 80, GOLD, '#3d2b00', [('id', 'PK'), ('code', 'UQ'), ('listing_id', '→ listings'), ('buyer_id', '→ users'),
                                           ('seller_id', '→ users'), ('offer_id', '→ offers'), ('amount', 'VND'), ('fee', 'phí sàn'),
                                           ('status', 'paid_escrow…'), ('delivery_info', 'mã vé')]),
    ('order_reviews', 1020, 370, GOLD, '#3d2b00', [('order_id', 'PK → orders'), ('seller_id', '→ users'), ('rating', '1–5'), ('comment', '')]),
    ('messages', 1020, 520, GOLD, '#3d2b00', [('id', 'PK'), ('order_id', '→ orders'), ('sender_id', '→ users'), ('body', '')]),
]

box = {}
for name, x, y, *_rest in TABLES:
    rows = _rest[2]
    box[name] = (x, y, W_BOX, HEAD + len(rows) * ROW + 8)


def edge(name, side, t=0.5):
    x, y, w, h = box[name]
    return {'l': (x, y + h * t), 'r': (x + w, y + h * t), 't': (x + w * t, y), 'b': (x + w * t, y + h)}[side]


# Quan hệ: danh sách điểm; điểm đầu là phía "nhiều" (chân chim), điểm cuối là phía "một".
REL = [
    [(270, 160), (240, 160)],                                   # booking_items.product_id → products
    [(380, 260), (380, 340)],                                   # booking_items.booking_id → bookings
    [(490, 390), (520, 390)],                                   # bookings.user_id → users
    [(130, 340), (130, 278)],                                   # reviews.product_id → products
    [(630, 170), (630, 240)],                                   # sessions.user_id → users
    [(630, 490), (630, 420)],                                   # wallet_tx.user_id → users
    [(770, 260), (740, 260)],                                   # listings.seller_id → users
    [(880, 360), (880, 278)],                                   # offers.listing_id → listings
    [(1020, 170), (990, 170)],                                  # orders.listing_id → listings
    [(1020, 288), (1005, 288), (1005, 320), (740, 320)],        # orders.buyer_id / seller_id → users
    [(1130, 370), (1130, 296)],                                 # order_reviews.order_id → orders
    [(1240, 570), (1252, 570), (1252, 200), (1240, 200)],       # messages.order_id → orders
]

# Kiểm tra: mỗi đầu đường nối phải nằm đúng trên cạnh một bảng
def on_edge(px, py):
    for x, y, w, h in box.values():
        if (px in (x, x + w) and y <= py <= y + h) or (py in (y, y + h) and x <= px <= x + w):
            return True
    return False
for pts in REL:
    assert on_edge(*pts[0]) and on_edge(*pts[-1]), pts


def crow(px, py, qx, qy):
    """Chân chim (đầu nhiều) tại (px,py), hướng về (qx,qy)."""
    import math
    dx, dy = qx - px, qy - py
    L = math.hypot(dx, dy) or 1
    ux, uy = dx / L, dy / L
    nx, ny = -uy, ux
    bx, by = px + ux * 10, py + uy * 10
    return (f'<path d="M{bx:.1f},{by:.1f} L{px + nx * 6:.1f},{py + ny * 6:.1f} M{bx:.1f},{by:.1f} L{px:.1f},{py:.1f} '
            f'M{bx:.1f},{by:.1f} L{px - nx * 6:.1f},{py - ny * 6:.1f}" fill="none" stroke="currentColor" stroke-width="1.4"/>')


def bar(px, py, qx, qy):
    """Gạch đơn (đầu một) tại (px,py)."""
    import math
    dx, dy = qx - px, qy - py
    L = math.hypot(dx, dy) or 1
    ux, uy = dx / L, dy / L
    nx, ny = -uy, ux
    cx, cy = px + ux * 7, py + uy * 7
    return f'<line x1="{cx + nx * 6:.1f}" y1="{cy + ny * 6:.1f}" x2="{cx - nx * 6:.1f}" y2="{cy - ny * 6:.1f}" stroke="currentColor" stroke-width="1.4"/>'


VW, VH = 1270, 698
out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {VW} {VH}" role="img" '
       f'aria-label="Sơ đồ quan hệ 13 bảng: nhóm V1 đặt dịch vụ, nhóm dùng chung quanh bảng users, nhóm V2 sàn vé" '
       f'font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="12">']

# Vùng nhóm
for x, w, label, col in [(10, 490, 'V1 · Đặt dịch vụ', PINK), (510, 240, 'Dùng chung', SLATE), (760, 500, 'V2 · Sàn giao dịch vé', GOLD)]:
    out.append(f'<rect x="{x}" y="36" width="{w}" height="{VH - 72}" rx="14" fill="{col}" fill-opacity="0.06" stroke="{col}" stroke-opacity="0.35"/>')
    out.append(f'<text x="{x + 14}" y="60" font-size="14" font-weight="700" fill="{col}">{escape(label)}</text>')

# Đường quan hệ (vẽ trước để nằm dưới bảng)
for pts in REL:
    d = 'M' + ' L'.join(f'{x},{y}' for x, y in pts)
    out.append(f'<path d="{d}" fill="none" stroke="currentColor" stroke-opacity="0.7" stroke-width="1.4"/>')
    out.append(crow(*pts[0], *pts[1]))
    out.append(bar(*pts[-1], *pts[-2]))

# Bảng
for name, x, y, head, headInk, rows in TABLES:
    _, _, w, h = box[name]
    out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="#fff" fill-opacity="0.92" stroke="currentColor" stroke-opacity="0.35"/>')
    out.append(f'<path d="M{x},{y + 8} a8,8 0 0 1 8,-8 h{w - 16} a8,8 0 0 1 8,8 v{HEAD - 8} h-{w} z" fill="{head}"/>')
    out.append(f'<text x="{x + 10}" y="{y + 19}" font-size="13" font-weight="700" fill="{headInk}">{escape(name)}</text>')
    for i, (col, tag) in enumerate(rows):
        ry = y + HEAD + 14 + i * ROW
        weight = '700' if tag.startswith('PK') else '400'
        out.append(f'<text x="{x + 10}" y="{ry}" font-weight="{weight}" fill="#2a1520">{escape(col)}</text>')
        if tag:
            colr = PINK if tag.startswith('→') or 'PK →' in tag else ('#9a7300' if tag in ('PK', 'UQ') else '#76606a')
            out.append(f'<text x="{x + w - 10}" y="{ry}" text-anchor="end" font-size="11" fill="{colr}">{escape(tag)}</text>')

# Chú giải
lx, ly = 20, 688
out.append(f'<text x="{lx}" y="{ly}" font-size="11" fill="currentColor" fill-opacity="0.8">'
           'Ký hiệu: chân chim = phía “nhiều”, gạch đơn = phía “một” · PK khoá chính · UQ duy nhất · '
           '“→ bảng” khoá ngoại (cả những khoá không vẽ đường nối, để sơ đồ gọn)</text>')
out.append('</svg>')

svg = '\n'.join(out)
Path(__file__).with_name('db-diagram.svg').write_text(svg, encoding='utf-8')
print('db-diagram.svg', len(svg), 'bytes')
