#!/usr/bin/env python3
"""Chấm điểm cơ bản & định giá (thang 100) cho danh sách cổ phiếu từ file CSV.

Cột cần có (để trống nếu không có dữ liệu; phần trăm ghi dạng số, ví dụ 18 = 18%):
  ma, nganh, gia, eps_tang_truong, dt_tang_truong, eps_du_phong_tang (1/0), roe,
  no_vay_vcsh, cfo_lnst, pe, pe_nganh, pb, co_tuc_tien (đồng/cp), la_ngan_hang (1/0),
  npl, bao_phu_no_xau

Ví dụ:
    python3 cham_diem_co_ban.py ../examples/chi_so_co_ban_mau.csv
    python3 cham_diem_co_ban.py bang.csv --json
"""
import argparse
import csv
import json
import sys


def so(x):
    if x is None:
        return None
    s = str(x).strip().replace(",", "").replace("%", "")
    if s == "" or s.lower() in ("nan", "none", "-"):
        return None
    try:
        return float(s)
    except ValueError:
        return None


def bac(gia_tri, nguong, cao_la_tot=True):
    """nguong: danh sách (mốc, điểm) xét theo thứ tự; trả về điểm của mốc đầu tiên thỏa."""
    if gia_tri is None:
        return None
    for moc, diem in nguong:
        if (gia_tri >= moc) if cao_la_tot else (gia_tri <= moc):
            return diem
    return 0


def cham(r):
    chi_tiet, thieu = {}, []

    def ghi(ten, diem):
        if diem is None:
            thieu.append(ten)
            chi_tiet[ten] = 0
        else:
            chi_tiet[ten] = diem

    eps_g = so(r.get("eps_tang_truong"))
    ghi("tang_truong_eps", bac(eps_g, [(25, 15), (10, 10), (0.0001, 5)]))
    ghi("tang_truong_dt", bac(so(r.get("dt_tang_truong")), [(15, 10), (5, 6), (0.0001, 3)]))
    du_phong = so(r.get("eps_du_phong_tang"))
    ghi("eps_du_phong", None if du_phong is None else (5 if du_phong >= 1 else 0))

    roe = so(r.get("roe"))
    ghi("roe", bac(roe, [(20, 12), (15, 9), (10, 5)]))

    if (so(r.get("la_ngan_hang")) or 0) >= 1:
        ghi("npl", bac(so(r.get("npl")), [(1.5, 10), (2.5, 6)], cao_la_tot=False))
        ghi("bao_phu_no_xau", bac(so(r.get("bao_phu_no_xau")), [(100, 8), (70, 4)]))
    else:
        ghi("no_vay_vcsh", bac(so(r.get("no_vay_vcsh")), [(0.5, 10), (1.0, 6), (1.5, 3)], cao_la_tot=False))
        ghi("cfo_lnst", bac(so(r.get("cfo_lnst")), [(0.8, 8), (0.5, 4)]))

    pe, pe_nganh = so(r.get("pe")), so(r.get("pe_nganh"))
    if pe is None or pe_nganh is None or pe <= 0 or pe_nganh <= 0:
        ghi("pe_so_nganh", None)
    else:
        lech = (pe / pe_nganh - 1) * 100
        ghi("pe_so_nganh", 12 if lech <= -20 else 8 if lech < 0 else 4 if lech <= 20 else 0)

    if pe is None or eps_g is None or pe <= 0:
        ghi("peg", None)
    elif eps_g <= 0:
        ghi("peg", 0)
    else:
        ghi("peg", bac(pe / eps_g, [(1, 10), (1.5, 6), (2, 3)], cao_la_tot=False))

    pb = so(r.get("pb"))
    ghi("pb_so_roe", None if pb is None or roe is None else (8 if pb <= roe / 10 else 0))

    gia, co_tuc = so(r.get("gia")), so(r.get("co_tuc_tien"))
    ty_suat = None if not gia or co_tuc is None else co_tuc / gia * 100
    ghi("co_tuc", bac(ty_suat, [(5, 10), (3, 6), (0.0001, 3)]))

    tong = sum(chi_tiet.values())
    danh_gia = "Tốt" if tong >= 70 else "Khá" if tong >= 50 else "Yếu"
    return {
        "ma": (r.get("ma") or "").strip().upper(),
        "nganh": (r.get("nganh") or "").strip(),
        "diem_co_ban": tong,
        "danh_gia": danh_gia,
        "ty_suat_co_tuc_pct": None if ty_suat is None else round(ty_suat, 2),
        "peg": None if not (pe and eps_g and eps_g > 0) else round(pe / eps_g, 2),
        "chi_tiet": chi_tiet,
        "thieu_du_lieu": thieu,
    }


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("file", help="CSV chỉ số tài chính")
    p.add_argument("--json", action="store_true")
    a = p.parse_args()
    with open(a.file, newline="", encoding="utf-8-sig") as f:
        dong = [{(k or "").strip().lower(): v for k, v in r.items()} for r in csv.DictReader(f)]
    kq = sorted((cham(r) for r in dong if (r.get("ma") or "").strip()), key=lambda x: -x["diem_co_ban"])
    if a.json:
        print(json.dumps(kq, ensure_ascii=False, indent=2))
        return
    print("| Hạng | Mã | Ngành | Điểm CB | Đánh giá | PEG | Cổ tức % | Thiếu dữ liệu |")
    print("|---|---|---|---|---|---|---|---|")
    for i, x in enumerate(kq, 1):
        print(f"| {i} | {x['ma']} | {x['nganh']} | {x['diem_co_ban']} | {x['danh_gia']} | "
              f"{x['peg'] if x['peg'] is not None else '–'} | "
              f"{x['ty_suat_co_tuc_pct'] if x['ty_suat_co_tuc_pct'] is not None else '–'} | "
              f"{', '.join(x['thieu_du_lieu']) or '–'} |")
    print("\nChi tiết điểm:")
    for x in kq:
        print(f"- {x['ma']}: " + ", ".join(f"{k} {v}" for k, v in x["chi_tiet"].items()))


if __name__ == "__main__":
    sys.exit(main())
