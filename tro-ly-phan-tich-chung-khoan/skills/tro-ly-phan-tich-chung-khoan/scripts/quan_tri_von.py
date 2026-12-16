#!/usr/bin/env python3
"""Quản trị vốn: kế hoạch cho một lệnh và phân bổ danh mục.

Giá có thể nhập theo đồng (125000) hoặc nghìn đồng (125 hoặc 125.0); số < 1000 được hiểu là nghìn đồng.

1) Kế hoạch một lệnh:
    python3 quan_tri_von.py lenh --von 500000000 --rui-ro 1.5 --mua 125 --cat-lo 116 --muc-tieu 140 150 --san HOSE
   Tùy chọn: --atr 3.2 --he-so-atr 2 (tự tính cắt lỗ = mua − hệ số × ATR nếu không có --cat-lo),
             --ty-trong-toi-da 20 (%), --phi 0.4 (% tổng phí + thuế khứ hồi)

2) Phân bổ danh mục từ CSV (cột: ma, ty_trong, gia, san [, cat_lo]):
    python3 quan_tri_von.py danh-muc --von 500000000 --file danh_muc.csv --tien-mat 20
"""
import argparse
import csv
import math
import sys


def ve_dong(g):
    return None if g is None else (g * 1000 if g < 1000 else g)


def buoc_gia(gia, san):
    san = (san or "HOSE").upper()
    if san != "HOSE":
        return 100
    if gia < 10000:
        return 10
    if gia < 50000:
        return 50
    return 100


def lam_tron_gia(gia, san, huong="gan"):
    b = buoc_gia(gia, san)
    f = {"gan": round, "xuong": math.floor, "len": math.ceil}[huong]
    return int(f(gia / b) * b)


def dinh_dang(x):
    return f"{x:,.0f}".replace(",", ".")


def lenh(a):
    mua = lam_tron_gia(ve_dong(a.mua), a.san)
    if a.cat_lo is not None:
        cat_lo = lam_tron_gia(ve_dong(a.cat_lo), a.san, "xuong")
    elif a.atr is not None:
        cat_lo = lam_tron_gia(mua - a.he_so_atr * ve_dong(a.atr), a.san, "xuong")
    else:
        sys.exit("Cần --cat-lo hoặc --atr")
    if cat_lo >= mua:
        sys.exit("Giá cắt lỗ phải thấp hơn giá mua")

    rui_ro_tien = a.von * a.rui_ro / 100
    rui_ro_moi_cp = mua - cat_lo + mua * a.phi / 100
    sl_theo_rui_ro = int(rui_ro_tien // rui_ro_moi_cp // 100 * 100)
    sl_theo_ty_trong = int(a.von * a.ty_trong_toi_da / 100 // mua // 100 * 100)
    sl = min(sl_theo_rui_ro, sl_theo_ty_trong)
    gioi_han = "rủi ro" if sl == sl_theo_rui_ro else f"tỷ trọng tối đa {a.ty_trong_toi_da}%"

    print(f"## Kế hoạch lệnh ({a.san.upper()}, bước giá {buoc_gia(mua, a.san)}đ)")
    print(f"- Giá mua: {dinh_dang(mua)}đ | Cắt lỗ: {dinh_dang(cat_lo)}đ ({(cat_lo / mua - 1) * 100:.2f}%)")
    print(f"- Rủi ro chấp nhận: {a.rui_ro}% vốn = {dinh_dang(rui_ro_tien)}đ (đã tính phí/thuế khứ hồi {a.phi}%)")
    if sl <= 0:
        print("- Khối lượng: 0 — vốn/rủi ro quá nhỏ cho một lô 100 cổ phiếu với điểm cắt lỗ này. Cân nhắc lô lẻ hoặc cắt lỗ gần hơn.")
        return
    gia_tri = sl * mua
    print(f"- Khối lượng: {dinh_dang(sl)} cổ phiếu (giới hạn bởi {gioi_han}) | Giá trị: {dinh_dang(gia_tri)}đ = {gia_tri / a.von * 100:.1f}% vốn")
    print(f"- Lỗ tối đa nếu chạm cắt lỗ: {dinh_dang(sl * rui_ro_moi_cp)}đ ({sl * rui_ro_moi_cp / a.von * 100:.2f}% vốn)")
    for i, mt in enumerate(a.muc_tieu or [], 1):
        mt = lam_tron_gia(ve_dong(mt), a.san)
        lai = mt - mua - mua * a.phi / 100
        print(f"- Mục tiêu {i}: {dinh_dang(mt)}đ (+{(mt / mua - 1) * 100:.2f}%) | R:R = {lai / rui_ro_moi_cp:.2f} | Lãi ước tính {dinh_dang(sl * lai)}đ")
    print(f"- Dời cắt lỗ về hòa vốn khi giá đạt {dinh_dang(lam_tron_gia(mua + (mua - cat_lo), a.san))}đ (+1R)")


def danh_muc(a):
    with open(a.file, newline="", encoding="utf-8-sig") as f:
        dong = [{(k or "").strip().lower(): (v or "").strip() for k, v in r.items()} for r in csv.DictReader(f)]
    tong_tt = sum(float(r["ty_trong"]) for r in dong)
    von_cp = a.von * (100 - a.tien_mat) / 100
    print(f"## Phân bổ danh mục — vốn {dinh_dang(a.von)}đ, tiền mặt {a.tien_mat}%, cổ phiếu {dinh_dang(von_cp)}đ")
    if abs(tong_tt - 100) > 0.01:
        print(f"> Tổng tỷ trọng nhập vào = {tong_tt}%, đã chuẩn hóa về 100% phần cổ phiếu.")
    print("| Mã | Tỷ trọng CP | % tổng vốn | Giá | Số CP | Giá trị | Cắt lỗ | Lỗ tối đa (% vốn) |")
    print("|---|---|---|---|---|---|---|---|")
    da_dung, tong_lo = 0, 0
    for r in dong:
        tt = float(r["ty_trong"]) / tong_tt * 100
        san = r.get("san") or "HOSE"
        gia = ve_dong(float(r["gia"]))
        sl = int(von_cp * tt / 100 // gia // 100 * 100)
        gt = sl * gia
        da_dung += gt
        cl = r.get("cat_lo")
        if cl:
            cl = ve_dong(float(cl))
            lo = sl * (gia - cl)
            tong_lo += lo
            cl_txt, lo_txt = dinh_dang(cl), f"{lo / a.von * 100:.2f}%"
        else:
            cl_txt = lo_txt = "–"
        canh_bao = " ⚠ >25%" if gt / a.von > 0.25 else ""
        print(f"| {r['ma'].upper()} | {tt:.1f}% | {gt / a.von * 100:.1f}%{canh_bao} | {dinh_dang(gia)} | {dinh_dang(sl)} | {dinh_dang(gt)} | {cl_txt} | {lo_txt} |")
    print(f"\n- Tổng giải ngân: {dinh_dang(da_dung)}đ ({da_dung / a.von * 100:.1f}% vốn); tiền mặt còn lại {dinh_dang(a.von - da_dung)}đ")
    if tong_lo:
        print(f"- Tổng lỗ nếu mọi mã chạm cắt lỗ: {dinh_dang(tong_lo)}đ ({tong_lo / a.von * 100:.2f}% vốn)")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = p.add_subparsers(dest="lenh", required=True)
    l = sp.add_parser("lenh", help="Kế hoạch một lệnh")
    l.add_argument("--von", type=float, required=True, help="Tổng vốn (đồng)")
    l.add_argument("--rui-ro", type=float, default=1.5, help="%% vốn chấp nhận mất mỗi lệnh")
    l.add_argument("--mua", type=float, required=True)
    l.add_argument("--cat-lo", type=float)
    l.add_argument("--atr", type=float)
    l.add_argument("--he-so-atr", type=float, default=2.0)
    l.add_argument("--muc-tieu", type=float, nargs="*")
    l.add_argument("--san", default="HOSE", choices=["HOSE", "HNX", "UPCOM", "hose", "hnx", "upcom"])
    l.add_argument("--ty-trong-toi-da", type=float, default=20.0)
    l.add_argument("--phi", type=float, default=0.4, help="%% tổng phí + thuế khứ hồi")
    d = sp.add_parser("danh-muc", help="Phân bổ danh mục từ CSV")
    d.add_argument("--von", type=float, required=True)
    d.add_argument("--file", required=True)
    d.add_argument("--tien-mat", type=float, default=10.0, help="%% vốn giữ tiền mặt")
    a = p.parse_args()
    lenh(a) if a.lenh == "lenh" else danh_muc(a)


if __name__ == "__main__":
    main()
