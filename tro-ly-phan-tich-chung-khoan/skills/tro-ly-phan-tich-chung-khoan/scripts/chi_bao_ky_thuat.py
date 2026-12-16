#!/usr/bin/env python3
"""Tính chỉ báo kỹ thuật và chấm điểm kỹ thuật (thang 100) từ file CSV giá OHLCV.

Ví dụ:
    python3 chi_bao_ky_thuat.py du_lieu/FPT.csv --chuan du_lieu/VNINDEX.csv
    python3 chi_bao_ky_thuat.py du_lieu/*.csv --chuan du_lieu/VNINDEX.csv --json

Chỉ dùng thư viện chuẩn Python 3.
"""
import argparse
import csv
import json
import math
import os
import sys

TEN_COT = {
    "date": ["date", "time", "ngay", "ngày", "tradingdate", "datetime"],
    "open": ["open", "mo_cua", "mở cửa", "gia_mo_cua", "open_price"],
    "high": ["high", "cao", "cao nhất", "gia_cao_nhat", "high_price"],
    "low": ["low", "thap", "thấp", "thấp nhất", "gia_thap_nhat", "low_price"],
    "close": ["close", "dong_cua", "đóng cửa", "gia", "gia_dong_cua", "close_price", "adj close", "adj_close"],
    "volume": ["volume", "khoi_luong", "khối lượng", "kl", "vol"],
}


def _so(x):
    if x is None:
        return None
    s = str(x).strip().replace(",", "")
    if s == "" or s.lower() in ("nan", "none", "null", "-"):
        return None
    try:
        return float(s)
    except ValueError:
        return None


def doc_csv(duong_dan):
    with open(duong_dan, newline="", encoding="utf-8-sig") as f:
        doc = csv.DictReader(f)
        tieu_de = {h.strip().lower(): h for h in (doc.fieldnames or [])}
        anh_xa = {}
        for chuan, ten_khac in TEN_COT.items():
            for t in ten_khac:
                if t in tieu_de:
                    anh_xa[chuan] = tieu_de[t]
                    break
        if "close" not in anh_xa or "date" not in anh_xa:
            raise ValueError(f"{duong_dan}: cần ít nhất cột ngày và giá đóng cửa; có: {doc.fieldnames}")
        dong = []
        for r in doc:
            c = _so(r.get(anh_xa["close"]))
            if c is None:
                continue
            d = {"date": str(r.get(anh_xa["date"])).strip()[:10], "close": c}
            for k in ("open", "high", "low", "volume"):
                d[k] = _so(r.get(anh_xa[k])) if k in anh_xa else None
            d["open"] = d["open"] if d["open"] is not None else c
            d["high"] = d["high"] if d["high"] is not None else c
            d["low"] = d["low"] if d["low"] is not None else c
            dong.append(d)
    dong.sort(key=lambda r: r["date"])
    return dong


def sma(v, n):
    out, tong = [None] * len(v), 0.0
    for i, x in enumerate(v):
        tong += x
        if i >= n:
            tong -= v[i - n]
        if i >= n - 1:
            out[i] = tong / n
    return out


def ema(v, n):
    out, k, cur = [None] * len(v), 2 / (n + 1), None
    for i, x in enumerate(v):
        if i == n - 1:
            cur = sum(v[:n]) / n
        elif i >= n:
            cur = x * k + cur * (1 - k)
        out[i] = cur
    return out


def rsi(v, n=14):
    out = [None] * len(v)
    if len(v) <= n:
        return out
    lai = [max(v[i] - v[i - 1], 0) for i in range(1, len(v))]
    lo = [max(v[i - 1] - v[i], 0) for i in range(1, len(v))]
    tb_lai, tb_lo = sum(lai[:n]) / n, sum(lo[:n]) / n
    for i in range(n, len(v)):
        if i > n:
            tb_lai = (tb_lai * (n - 1) + lai[i - 1]) / n
            tb_lo = (tb_lo * (n - 1) + lo[i - 1]) / n
        out[i] = 100.0 if tb_lo == 0 else 100 - 100 / (1 + tb_lai / tb_lo)
    return out


def macd(v, nhanh=12, cham=26, tin_hieu=9):
    e1, e2 = ema(v, nhanh), ema(v, cham)
    m = [a - b if a is not None and b is not None else None for a, b in zip(e1, e2)]
    hop_le = [x for x in m if x is not None]
    s_hop_le = ema(hop_le, tin_hieu) if len(hop_le) >= tin_hieu else [None] * len(hop_le)
    s = [None] * (len(m) - len(hop_le)) + s_hop_le
    h = [a - b if a is not None and b is not None else None for a, b in zip(m, s)]
    return m, s, h


def atr(dong, n=14):
    tr = []
    for i, r in enumerate(dong):
        if i == 0:
            tr.append(r["high"] - r["low"])
        else:
            pc = dong[i - 1]["close"]
            tr.append(max(r["high"] - r["low"], abs(r["high"] - pc), abs(r["low"] - pc)))
    out, cur = [None] * len(tr), None
    for i, x in enumerate(tr):
        if i == n - 1:
            cur = sum(tr[:n]) / n
        elif i >= n:
            cur = (cur * (n - 1) + x) / n
        out[i] = cur
    return out


def bollinger(v, n=20, k=2):
    giua = sma(v, n)
    tren, duoi = [None] * len(v), [None] * len(v)
    for i in range(n - 1, len(v)):
        cua_so = v[i - n + 1:i + 1]
        do_lech = math.sqrt(sum((x - giua[i]) ** 2 for x in cua_so) / n)
        tren[i], duoi[i] = giua[i] + k * do_lech, giua[i] - k * do_lech
    return giua, tren, duoi


def ho_tro_khang_cu(dong, cua_so=5, so_phien=120):
    """Đỉnh/đáy cục bộ (pivot) trong so_phien gần nhất."""
    d = dong[-so_phien:]
    gia = d[-1]["close"]
    dinh, day = [], []
    for i in range(cua_so, len(d) - cua_so):
        lan_can = d[i - cua_so:i + cua_so + 1]
        if d[i]["high"] == max(x["high"] for x in lan_can):
            dinh.append(d[i]["high"])
        if d[i]["low"] == min(x["low"] for x in lan_can):
            day.append(d[i]["low"])
    ho_tro = sorted({round(x, 2) for x in day if x < gia}, reverse=True)[:3]
    khang_cu = sorted({round(x, 2) for x in dinh if x > gia})[:3]
    return ho_tro, khang_cu


def loi_suat(v, so_phien):
    if len(v) <= so_phien:
        return None
    return (v[-1] / v[-1 - so_phien] - 1) * 100


def phan_tich(dong, chuan=None):
    if len(dong) < 30:
        raise ValueError("Cần ít nhất 30 phiên dữ liệu")
    c = [r["close"] for r in dong]
    vol = [r["volume"] or 0 for r in dong]
    ma20, ma50, ma200 = sma(c, 20), sma(c, 50), sma(c, 200)
    r = rsi(c)
    m, s, h = macd(c)
    a = atr(dong)
    bb_giua, bb_tren, bb_duoi = bollinger(c)
    gia = c[-1]
    kl5 = sum(vol[-5:]) / 5
    kl20 = sum(vol[-20:]) / 20 if len(vol) >= 20 else None
    cua_so_52t = c[-250:]
    dinh_52t, day_52t = max(cua_so_52t), min(cua_so_52t)
    ho_tro, khang_cu = ho_tro_khang_cu(dong)

    diem, chi_tiet = 0, []

    def cong(dk, d, mo_ta):
        nonlocal diem
        if dk:
            diem += d
            chi_tiet.append(f"+{d} {mo_ta}")

    # Xu hướng (30)
    cong(ma20[-1] is not None and gia > ma20[-1], 5, "giá > MA20")
    cong(ma50[-1] is not None and gia > ma50[-1], 10, "giá > MA50")
    cong(ma200[-1] is not None and gia > ma200[-1], 10, "giá > MA200")
    cong(ma50[-1] is not None and ma200[-1] is not None and ma50[-1] > ma200[-1], 5, "MA50 > MA200")
    # Động lượng RSI (15)
    rv = r[-1]
    if rv is not None:
        if 50 <= rv <= 70:
            cong(True, 15, f"RSI {rv:.1f} trong vùng 50–70")
        elif 40 <= rv < 50 or 70 < rv <= 80:
            cong(True, 8, f"RSI {rv:.1f} trong vùng 40–50 hoặc 70–80")
    # MACD (15)
    if m[-1] is not None and s[-1] is not None:
        cong(m[-1] > s[-1], 8, "MACD > Signal")
        cong(h[-2] is not None and h[-1] > h[-2], 4, "Histogram MACD tăng")
        cong(m[-1] > 0, 3, "MACD > 0")
    # Khối lượng (10)
    cong(kl20 and kl5 > kl20 and len(c) > 5 and c[-1] > c[-6], 10, "KL 5 phiên > TB 20 phiên khi giá tăng")
    # Vị trí so với đỉnh 52 tuần (10)
    cach_dinh = (dinh_52t - gia) / dinh_52t * 100
    if cach_dinh <= 15:
        cong(True, 10, f"cách đỉnh 52 tuần {cach_dinh:.1f}%")
    elif cach_dinh <= 25:
        cong(True, 5, f"cách đỉnh 52 tuần {cach_dinh:.1f}%")
    # Sức mạnh tương đối (20)
    rs = None
    if chuan:
        bang_chuan = {x["date"]: x["close"] for x in chuan}
        chung = [(x["date"], x["close"], bang_chuan[x["date"]]) for x in dong if x["date"] in bang_chuan]
        if len(chung) > 63:
            rs = ((chung[-1][1] / chung[-64][1]) - (chung[-1][2] / chung[-64][2])) * 100
            if rs > 10:
                cong(True, 20, f"RS 3 tháng so với chuẩn +{rs:.1f}%")
            elif rs > 0:
                cong(True, 10, f"RS 3 tháng so với chuẩn +{rs:.1f}%")

    canh_bao = []
    if rv is not None and rv > 80:
        canh_bao.append(f"RSI {rv:.1f} > 80: quá mua")
    if rv is not None and rv < 30:
        canh_bao.append(f"RSI {rv:.1f} < 30: quá bán (chưa phải tín hiệu mua nếu xu hướng giảm)")
    if bb_tren[-1] is not None and gia > bb_tren[-1]:
        canh_bao.append("Giá trên dải Bollinger trên: dễ rung lắc")
    if ma50[-1] is not None and c[-2] >= (ma50[-2] or 0) and gia < ma50[-1] and kl20 and vol[-1] > 1.5 * kl20:
        canh_bao.append("Gãy MA50 với khối lượng lớn")
    if not chuan:
        canh_bao.append("Không có dữ liệu chỉ số chuẩn: chưa tính RS (tối đa 80 điểm)")

    if diem >= 70:
        danh_gia = "Mạnh"
    elif diem >= 50:
        danh_gia = "Trung tính – tích cực"
    elif diem >= 35:
        danh_gia = "Yếu"
    else:
        danh_gia = "Tránh"

    def lam_tron(x, n=2):
        return None if x is None else round(x, n)

    return {
        "ngay_cuoi": dong[-1]["date"],
        "so_phien": len(dong),
        "gia": gia,
        "thay_doi_pct": {"1_phien": lam_tron(loi_suat(c, 1)), "1_tuan": lam_tron(loi_suat(c, 5)),
                         "1_thang": lam_tron(loi_suat(c, 21)), "3_thang": lam_tron(loi_suat(c, 63)),
                         "1_nam": lam_tron(loi_suat(c, 250))},
        "ma20": lam_tron(ma20[-1]), "ma50": lam_tron(ma50[-1]), "ma200": lam_tron(ma200[-1]),
        "rsi14": lam_tron(rv),
        "macd": lam_tron(m[-1], 3), "macd_signal": lam_tron(s[-1], 3), "macd_hist": lam_tron(h[-1], 3),
        "bollinger": {"tren": lam_tron(bb_tren[-1]), "giua": lam_tron(bb_giua[-1]), "duoi": lam_tron(bb_duoi[-1])},
        "atr14": lam_tron(a[-1]), "atr_pct": lam_tron(a[-1] / gia * 100 if a[-1] else None),
        "kl_tb5": round(kl5), "kl_tb20": round(kl20) if kl20 else None,
        "dinh_52t": dinh_52t, "day_52t": day_52t, "cach_dinh_52t_pct": round(cach_dinh, 2),
        "ho_tro": ho_tro, "khang_cu": khang_cu,
        "rs_3t_pct": lam_tron(rs),
        "diem_ky_thuat": diem, "danh_gia": danh_gia,
        "chi_tiet_diem": chi_tiet, "canh_bao": canh_bao,
    }


def in_markdown(ten, kq):
    t = kq["thay_doi_pct"]
    print(f"## {ten} — {kq['ngay_cuoi']} — Điểm kỹ thuật: {kq['diem_ky_thuat']}/100 ({kq['danh_gia']})")
    print(f"- Giá: {kq['gia']} | 1 phiên {t['1_phien']}% | 1 tuần {t['1_tuan']}% | 1 tháng {t['1_thang']}% | 3 tháng {t['3_thang']}% | 1 năm {t['1_nam']}%")
    print(f"- MA20 {kq['ma20']} | MA50 {kq['ma50']} | MA200 {kq['ma200']}")
    print(f"- RSI14 {kq['rsi14']} | MACD {kq['macd']} / Signal {kq['macd_signal']} / Hist {kq['macd_hist']}")
    b = kq["bollinger"]
    print(f"- Bollinger {b['duoi']} – {b['giua']} – {b['tren']} | ATR14 {kq['atr14']} ({kq['atr_pct']}%)")
    print(f"- KL TB5 {kq['kl_tb5']:,} | KL TB20 {kq['kl_tb20'] if kq['kl_tb20'] is None else format(kq['kl_tb20'], ',')}")
    print(f"- Đỉnh/đáy 52 tuần {kq['dinh_52t']} / {kq['day_52t']} (cách đỉnh {kq['cach_dinh_52t_pct']}%)")
    print(f"- Hỗ trợ: {kq['ho_tro'] or 'chưa xác định'} | Kháng cự: {kq['khang_cu'] or 'chưa xác định (vùng đỉnh)'}")
    print(f"- RS 3 tháng so với chuẩn: {kq['rs_3t_pct']}%")
    print("- Chi tiết điểm: " + ("; ".join(kq["chi_tiet_diem"]) or "không có"))
    if kq["canh_bao"]:
        print("- Cảnh báo: " + "; ".join(kq["canh_bao"]))
    print()


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("files", nargs="+", help="File CSV giá OHLCV")
    p.add_argument("--chuan", help="CSV chỉ số chuẩn (VN-Index) để tính RS")
    p.add_argument("--json", action="store_true", help="Xuất JSON thay vì Markdown")
    a = p.parse_args()

    chuan = doc_csv(a.chuan) if a.chuan else None
    ket_qua, loi = {}, 0
    for f in a.files:
        if a.chuan and os.path.abspath(f) == os.path.abspath(a.chuan):
            continue
        ten = os.path.splitext(os.path.basename(f))[0].upper()
        try:
            ket_qua[ten] = phan_tich(doc_csv(f), chuan)
        except Exception as e:  # báo lỗi từng file, không dừng cả lô
            print(f"[lỗi] {f}: {e}", file=sys.stderr)
            loi += 1
    if a.json:
        print(json.dumps(ket_qua, ensure_ascii=False, indent=2))
    else:
        if len(ket_qua) > 1:
            print("| Mã | Ngày | Giá | Điểm KT | Đánh giá | RSI | RS 3T % |\n|---|---|---|---|---|---|---|")
            for ten, kq in sorted(ket_qua.items(), key=lambda x: -x[1]["diem_ky_thuat"]):
                print(f"| {ten} | {kq['ngay_cuoi']} | {kq['gia']} | {kq['diem_ky_thuat']} | {kq['danh_gia']} | {kq['rsi14']} | {kq['rs_3t_pct']} |")
            print()
        for ten, kq in ket_qua.items():
            in_markdown(ten, kq)
    sys.exit(1 if loi and not ket_qua else 0)


if __name__ == "__main__":
    main()
