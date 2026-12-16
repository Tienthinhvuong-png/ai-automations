#!/usr/bin/env python3
"""Tải dữ liệu giá OHLCV ngày về CSV (time,open,high,low,close,volume).

Nguồn:
  vnstock  — cổ phiếu/chỉ số Việt Nam (mặc định). Cài: pip install -U vnstock
  yfinance — chỉ số/hàng hóa thế giới (^GSPC, ^IXIC, ^DJI, ^N225, ^HSI, 000001.SS, ^KS11,
             DX-Y.NYB, ^TNX, CL=F, BZ=F, GC=F, HG=F, BTC-USD). Cài: pip install -U yfinance

Ví dụ:
    python3 lay_du_lieu.py --ma FPT --tu 2025-01-01 --ra du_lieu/FPT.csv
    python3 lay_du_lieu.py --ma FPT HPG MWG VNINDEX --tu 2025-01-01 --thu-muc du_lieu
    python3 lay_du_lieu.py --ma ^GSPC --nguon yfinance --tu 2025-01-01 --ra du_lieu/SP500.csv

Không bịa dữ liệu: nếu không tải được, script báo lỗi và thoát với mã khác 0.
"""
import argparse
import csv
import datetime as dt
import os
import sys

COT = ["time", "open", "high", "low", "close", "volume"]


def lay_vnstock(ma, tu, den, nguon_con):
    try:
        import vnstock  # noqa: F401
    except ImportError:
        raise RuntimeError("Chưa cài vnstock: pip install -U vnstock")
    loi = []
    # API vnstock 3.x
    try:
        from vnstock import Quote
        df = Quote(symbol=ma, source=nguon_con).history(start=tu, end=den, interval="1D")
        return df
    except Exception as e:  # thử API khác
        loi.append(f"Quote: {e}")
    try:
        from vnstock import Vnstock
        df = Vnstock().stock(symbol=ma, source=nguon_con).quote.history(start=tu, end=den, interval="1D")
        return df
    except Exception as e:
        loi.append(f"Vnstock().stock: {e}")
    raise RuntimeError("Không lấy được dữ liệu từ vnstock (" + " | ".join(loi) + "). Kiểm tra mạng/tài liệu vnstock hiện hành.")


def lay_yfinance(ma, tu, den):
    try:
        import yfinance as yf
    except ImportError:
        raise RuntimeError("Chưa cài yfinance: pip install -U yfinance")
    df = yf.download(ma, start=tu, end=den, interval="1d", auto_adjust=True, progress=False)
    if df is None or df.empty:
        raise RuntimeError("yfinance không trả dữ liệu (mã sai hoặc mạng bị chặn)")
    if hasattr(df.columns, "levels") and len(getattr(df.columns, "levels", [])) > 1:
        df.columns = df.columns.get_level_values(0)
    df = df.reset_index().rename(columns={"Date": "time", "Open": "open", "High": "high",
                                          "Low": "low", "Close": "close", "Volume": "volume"})
    return df


def ghi_csv(df, duong_dan):
    cols = {c.lower(): c for c in df.columns}
    thieu = [c for c in COT if c not in cols]
    if thieu:
        raise RuntimeError(f"Dữ liệu thiếu cột {thieu}; có {list(df.columns)}")
    os.makedirs(os.path.dirname(os.path.abspath(duong_dan)), exist_ok=True)
    with open(duong_dan, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(COT)
        n = 0
        for _, r in df.iterrows():
            t = r[cols["time"]]
            t = t.strftime("%Y-%m-%d") if hasattr(t, "strftime") else str(t)[:10]
            w.writerow([t] + [r[cols[c]] for c in COT[1:]])
            n += 1
    return n


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--ma", nargs="+", required=True, help="Mã cổ phiếu/chỉ số")
    p.add_argument("--tu", default=(dt.date.today() - dt.timedelta(days=500)).isoformat())
    p.add_argument("--den", default=dt.date.today().isoformat())
    p.add_argument("--nguon", default="vnstock", choices=["vnstock", "yfinance"])
    p.add_argument("--nguon-con", default="VCI", help="Nguồn con của vnstock: VCI, TCBS, MSN…")
    p.add_argument("--ra", help="File CSV đầu ra (khi chỉ có một mã)")
    p.add_argument("--thu-muc", default="du_lieu", help="Thư mục đầu ra khi nhiều mã")
    a = p.parse_args()

    loi = 0
    for ma in a.ma:
        ra = a.ra if a.ra and len(a.ma) == 1 else os.path.join(a.thu_muc, ma.replace("^", "").replace("=", "_") + ".csv")
        try:
            df = lay_yfinance(ma, a.tu, a.den) if a.nguon == "yfinance" else lay_vnstock(ma.upper(), a.tu, a.den, a.nguon_con)
            n = ghi_csv(df, ra)
            print(f"[ok] {ma}: {n} phiên → {ra}")
        except Exception as e:
            print(f"[lỗi] {ma}: {e}", file=sys.stderr)
            loi += 1
    sys.exit(1 if loi else 0)


if __name__ == "__main__":
    main()
