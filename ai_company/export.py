"""Xuất kết quả của các phòng ban ra Word (.docx), PDF và trang HTML (artifact).

    python -m ai_company.export outputs/<session_id>
    python -m ai_company.export outputs/<session_id> --formats docx,pdf
    python -m ai_company.export docs/gioi_thieu.md          # xuất một tệp

Với mỗi tệp .md trong thư mục:
  <thư mục>/_xuat_ban/word/<tên>.docx
  <thư mục>/_xuat_ban/pdf/<tên>.pdf
  <thư mục>/_xuat_ban/index.html   (một trang HTML tự chứa: mọi báo cáo + bảng .csv, có mục lục)
`run.py` tự gọi bước này sau mỗi lượt làm việc.

PDF: dùng LibreOffice (chuyển từ .docx, giữ định dạng tốt nhất) nếu máy có `soffice`; nếu không thì
dùng fpdf2 với một phông Unicode (Arial / DejaVu / Liberation...) để hiển thị đúng tiếng Việt.
Đặt AI_COMPANY_PDF_FONT=/đường/dẫn/phông.ttf nếu không tìm thấy phông.
"""

from __future__ import annotations

import argparse
import csv
import html
import os
import re
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime
from pathlib import Path

from markdown_it import MarkdownIt

FORMATS = ("docx", "pdf", "html")
EXPORT_DIRNAME = "_xuat_ban"


def _md() -> MarkdownIt:
    return MarkdownIt("commonmark", {"html": False}).enable("table").enable("strikethrough")


def title_of(md_text: str, fallback: str) -> str:
    m = re.search(r"^#\s+(.+)$", md_text, re.M)
    return m.group(1).strip() if m else fallback.replace("_", " ")


# ---------------------------------------------------------------------------
# Word (.docx)
# ---------------------------------------------------------------------------

def to_docx(md_text: str, out: Path) -> None:
    from docx import Document
    from docx.enum.table import WD_TABLE_ALIGNMENT
    from docx.oxml.ns import qn
    from docx.shared import Pt, RGBColor

    doc = Document()
    normal = doc.styles["Normal"]
    normal.font.name = "Arial"
    normal.font.size = Pt(11)
    normal.element.rPr.rFonts.set(qn("w:eastAsia"), "Arial")
    for name in ("Heading 1", "Heading 2", "Heading 3", "Heading 4", "Title"):
        st = doc.styles[name]
        st.font.name = "Arial"
        st.font.color.rgb = RGBColor(0x1F, 0x3A, 0x5F)

    def add_inline(par, children) -> None:
        bold = italic = strike = False
        link = None
        for tok in children or []:
            t = tok.type
            if t == "strong_open":
                bold = True
            elif t == "strong_close":
                bold = False
            elif t == "em_open":
                italic = True
            elif t == "em_close":
                italic = False
            elif t == "s_open":
                strike = True
            elif t == "s_close":
                strike = False
            elif t == "link_open":
                link = tok.attrs.get("href")
            elif t == "link_close":
                if link:
                    par.add_run(f" ({link})").font.size = Pt(9)
                link = None
            elif t in ("softbreak", "hardbreak"):
                par.add_run().add_break()
            elif t in ("text", "code_inline"):
                run = par.add_run(tok.content)
                run.bold, run.italic, run.font.strike = bold, italic, strike
                if t == "code_inline":
                    run.font.name = "Consolas"
                    run.font.size = Pt(10)

    tokens = _md().parse(md_text)
    list_stack: list[str] = []  # "bullet" | "ordered"
    quote = 0
    i = 0
    while i < len(tokens):
        tok = tokens[i]
        t = tok.type
        if t == "heading_open":
            level = int(tok.tag[1])
            par = doc.add_heading(level=min(level, 4))
            add_inline(par, tokens[i + 1].children)
            i += 3
            continue
        if t == "bullet_list_open":
            list_stack.append("bullet")
        elif t == "ordered_list_open":
            list_stack.append("ordered")
        elif t in ("bullet_list_close", "ordered_list_close"):
            list_stack.pop()
        elif t == "blockquote_open":
            quote += 1
        elif t == "blockquote_close":
            quote -= 1
        elif t == "paragraph_open":
            inline = tokens[i + 1]
            if list_stack:
                depth = min(len(list_stack), 3)
                kind = "List Bullet" if list_stack[-1] == "bullet" else "List Number"
                style = kind if depth == 1 else f"{kind} {depth}"
                par = doc.add_paragraph(style=style)
            else:
                par = doc.add_paragraph()
            if quote:
                par.style = doc.styles["Intense Quote"]
            add_inline(par, inline.children)
            i += 3
            continue
        elif t in ("fence", "code_block"):
            par = doc.add_paragraph()
            run = par.add_run(tok.content.rstrip("\n"))
            run.font.name = "Consolas"
            run.font.size = Pt(9.5)
        elif t == "hr":
            doc.add_paragraph("─" * 40)
        elif t == "table_open":
            rows: list[list[list]] = []
            header_rows = 0
            in_head = False
            j = i + 1
            while tokens[j].type != "table_close":
                tt = tokens[j].type
                if tt == "thead_open":
                    in_head = True
                elif tt == "thead_close":
                    in_head = False
                elif tt == "tr_open":
                    rows.append([])
                    header_rows += in_head
                elif tt == "inline":
                    rows[-1].append(tokens[j].children)
                j += 1
            ncols = max((len(r) for r in rows), default=0)
            if ncols:
                table = doc.add_table(rows=len(rows), cols=ncols)
                table.style = "Light Grid Accent 1"
                table.alignment = WD_TABLE_ALIGNMENT.CENTER
                for r, row in enumerate(rows):
                    for c, children in enumerate(row):
                        cell_par = table.cell(r, c).paragraphs[0]
                        add_inline(cell_par, children)
                        for run in cell_par.runs:
                            run.font.size = Pt(9.5)
                            if r < header_rows:
                                run.bold = True
                doc.add_paragraph()
            i = j + 1
            continue
        i += 1

    out.parent.mkdir(parents=True, exist_ok=True)
    doc.save(out)


# ---------------------------------------------------------------------------
# PDF
# ---------------------------------------------------------------------------

FONT_CANDIDATES = [
    # (thường, đậm)
    ("C:/Windows/Fonts/arial.ttf", "C:/Windows/Fonts/arialbd.ttf"),
    ("/System/Library/Fonts/Supplemental/Arial.ttf", "/System/Library/Fonts/Supplemental/Arial Bold.ttf"),
    ("/Library/Fonts/Arial.ttf", "/Library/Fonts/Arial Bold.ttf"),
    ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
    ("/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
     "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"),
    ("/usr/share/fonts/TTF/DejaVuSans.ttf", "/usr/share/fonts/TTF/DejaVuSans-Bold.ttf"),
]


def _find_font() -> tuple[str, str] | None:
    env = os.environ.get("AI_COMPANY_PDF_FONT")
    if env and Path(env).exists():
        bold = os.environ.get("AI_COMPANY_PDF_FONT_BOLD", env)
        return env, bold if Path(bold).exists() else env
    for regular, bold in FONT_CANDIDATES:
        if Path(regular).exists():
            return regular, bold if Path(bold).exists() else regular
    return None


def _soffice() -> str | None:
    for name in ("soffice", "libreoffice"):
        if path := shutil.which(name):
            return path
    mac = "/Applications/LibreOffice.app/Contents/MacOS/soffice"
    return mac if Path(mac).exists() else None


def docx_to_pdf_libreoffice(docx: Path, out: Path) -> bool:
    soffice = _soffice()
    if not soffice:
        return False
    with tempfile.TemporaryDirectory() as tmp:
        try:
            subprocess.run(
                [soffice, "--headless", "--convert-to", "pdf", "--outdir", tmp, str(docx)],
                check=True, capture_output=True, timeout=180,
            )
        except (subprocess.SubprocessError, OSError):
            return False
        produced = Path(tmp) / (docx.stem + ".pdf")
        if not produced.exists():
            return False
        out.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(produced), out)
    return True


def to_pdf_fpdf(md_text: str, out: Path, title: str) -> bool:
    from fpdf import FPDF
    from fpdf.fonts import FontFace, TextStyle

    font = _find_font()
    if not font:
        print("  ! Không tìm thấy phông Unicode cho PDF; đặt AI_COMPANY_PDF_FONT=<tệp .ttf>.", file=sys.stderr)
        return False
    pdf = FPDF(format="A4")
    pdf.set_margins(18, 18, 18)
    pdf.set_auto_page_break(True, 18)
    pdf.add_font("vn", "", font[0])
    pdf.add_font("vn", "B", font[1])
    pdf.add_font("vn", "I", font[0])
    pdf.add_font("vn", "BI", font[1])
    pdf.set_title(title)
    pdf.add_page()
    pdf.set_font("vn", size=10.5)
    body = _md().render(md_text)
    body = re.sub(r"<(/?)strong>", r"<\1b>", body)
    body = re.sub(r"<(/?)em>", r"<\1i>", body)
    blue = (31, 58, 95)
    styles = {
        "code": FontFace(family="vn", color=(90, 90, 90)),
        "pre": TextStyle(font_family="vn", font_size_pt=9.5, color=(60, 60, 60), t_margin=4, b_margin=4),
        "h1": TextStyle(font_family="vn", font_style="B", font_size_pt=18, color=blue, t_margin=2, b_margin=4),
        "h2": TextStyle(font_family="vn", font_style="B", font_size_pt=14, color=blue, t_margin=6, b_margin=3),
        "h3": TextStyle(font_family="vn", font_style="B", font_size_pt=12, color=blue, t_margin=4, b_margin=2),
    }
    pdf.write_html(body, font_family="vn", table_line_separators=True, tag_styles=styles,
                   li_prefix_color=blue)
    out.parent.mkdir(parents=True, exist_ok=True)
    pdf.output(str(out))
    return True


# ---------------------------------------------------------------------------
# HTML (artifact): một trang tự chứa gom mọi báo cáo
# ---------------------------------------------------------------------------

PAGE_CSS = """
:root{color-scheme:light dark;--ink:light-dark(#1d2433,#e7eaf0);--muted:light-dark(#5b6478,#a3abbb);
--line:light-dark(#e3e7ee,#2b3242);--bg:light-dark(#f6f7fb,#121620);--card:light-dark(#fff,#1a1f2b);
--accent:light-dark(#1f5fae,#7fb0ff);--accent-soft:light-dark(#e8f0fb,#1f2a3d)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;overflow-x:clip;font:15px/1.65 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:var(--ink);background:var(--bg)}
header{padding:28px 32px 20px;border-bottom:1px solid var(--line);background:var(--card)}
header h1{margin:0 0 4px;font-size:24px}
header p{margin:0;color:var(--muted)}
.layout{display:grid;grid-template-columns:260px 1fr;gap:24px;max-width:1280px;margin:0 auto;padding:24px}
nav{position:sticky;top:16px;align-self:start;max-height:calc(100vh - 32px);overflow:auto}
nav h2{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:16px 0 6px}
nav a{display:block;padding:6px 10px;border-radius:8px;color:var(--ink);text-decoration:none;font-size:14px}
nav a:hover{background:var(--accent-soft);color:var(--accent)}
article{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:28px 34px;margin-bottom:24px;overflow-x:auto}
article .tag{display:inline-block;font-size:12px;color:var(--accent);background:var(--accent-soft);padding:2px 10px;border-radius:99px;margin-bottom:6px}
h1,h2,h3,h4{line-height:1.3}
article h1{font-size:22px;margin-top:4px}
article h2{font-size:18px;border-bottom:1px solid var(--line);padding-bottom:4px;margin-top:28px}
table{border-collapse:collapse;width:100%;margin:14px 0;font-size:14px}
th,td{border:1px solid var(--line);padding:7px 10px;text-align:left;vertical-align:top}
th{background:var(--accent-soft)}
td.num{text-align:right;font-variant-numeric:tabular-nums}
code{background:var(--accent-soft);padding:1px 5px;border-radius:4px;font-size:13px}
pre{background:var(--bg);border:1px solid var(--line);padding:12px;border-radius:8px;overflow:auto}
pre code{background:none;padding:0}
blockquote{margin:12px 0;padding:6px 16px;border-left:4px solid var(--accent);color:var(--muted)}
@media (max-width:860px){.layout{grid-template-columns:1fr}nav{position:static;max-height:none}}
@media print{nav,header p{display:none}.layout{display:block;padding:0}article{border:none;break-after:page}}
"""

DEPT_LABELS = {
    "kinh_doanh": "Kinh doanh", "marketing": "Marketing", "ke_toan": "Kế toán", "tai_chinh": "Tài chính",
    "hanh_chinh": "Hành chính", "nhan_su": "Nhân sự", "dao_tao": "Đào tạo", "cong_nghe": "Công nghệ",
    "phap_che": "Pháp chế", "mua_hang": "Mua hàng", "cham_soc_khach_hang": "Chăm sóc khách hàng",
    "san_xuat": "Sản xuất", "rnd": "R&D", "qc": "QC", "kho_van": "Kho vận", "xuat_nhap_khau": "Xuất nhập khẩu",
    "du_an": "Dự án", "dau_tu": "Đầu tư", "thuong_mai_dien_tu": "Thương mại điện tử",
    "quan_he_co_dong": "Quan hệ cổ đông",
}


def _dept_of(rel: Path) -> str:
    return DEPT_LABELS.get(rel.parts[0], "Tổng hợp") if len(rel.parts) > 1 else "Tổng hợp"


def _csv_to_html(path: Path, max_rows: int = 300) -> str:
    with path.open(encoding="utf-8-sig", newline="") as f:
        rows = list(csv.reader(f))
    if not rows:
        return "<p><em>(tệp trống)</em></p>"
    num = re.compile(r"^-?[\d.,]+%?$")
    head = "".join(f"<th>{html.escape(c)}</th>" for c in rows[0])
    body = []
    for r in rows[1 : max_rows + 1]:
        cells = "".join(
            f'<td class="num">{html.escape(c)}</td>' if num.match(c.strip()) else f"<td>{html.escape(c)}</td>"
            for c in r
        )
        body.append(f"<tr>{cells}</tr>")
    more = f"<p><em>… còn {len(rows) - 1 - max_rows} dòng</em></p>" if len(rows) - 1 > max_rows else ""
    return f"<table><thead><tr>{head}</tr></thead><tbody>{''.join(body)}</tbody></table>{more}"


def build_html(root: Path, md_files: list[Path], csv_files: list[Path], title: str) -> str:
    md = _md()
    items = []  # (sort_key, dept, anchor, label, body_html)
    for p in md_files:
        rel = p.relative_to(root)
        text = p.read_text(encoding="utf-8")
        label = title_of(text, p.stem)
        first = 0 if p.name.upper().startswith("BAO_CAO_TONG_HOP") else 1
        items.append(((first, str(rel)), _dept_of(rel), label, str(rel), md.render(text)))
    for p in csv_files:
        rel = p.relative_to(root)
        items.append(((2, str(rel)), _dept_of(rel), p.stem.replace("_", " "), str(rel),
                      f"<h1>{html.escape(p.stem.replace('_', ' '))}</h1>{_csv_to_html(p)}"))
    items.sort(key=lambda x: x[0])

    nav, arts = [], []
    current = None
    for n, (_, dept, label, rel, body) in enumerate(items):
        anchor = f"doc-{n}"
        if dept != current:
            nav.append(f"<h2>{html.escape(dept)}</h2>")
            current = dept
        nav.append(f'<a href="#{anchor}">{html.escape(label)}</a>')
        arts.append(
            f'<article id="{anchor}"><span class="tag">{html.escape(dept)} · {html.escape(rel)}</span>{body}</article>'
        )
    stamp = datetime.now().strftime("%d/%m/%Y %H:%M")
    return (
        '<!DOCTYPE html>\n<html lang="vi"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width, initial-scale=1">'
        f"<title>{html.escape(title)}</title>"
        '<meta name="claude:search" content="Trang báo cáo tổng hợp của công ty AI: các tài liệu và bảng số liệu '
        'do các phòng ban AI soạn, xếp theo phòng ban với mục lục bên trái. Đọc, tra cứu và in báo cáo; '
        'giống một bộ hồ sơ báo cáo nội bộ doanh nghiệp.">'
        f"<style>{PAGE_CSS}</style></head><body>"
        f"<header><h1>{html.escape(title)}</h1><p>{len(md_files)} tài liệu, {len(csv_files)} bảng số liệu · "
        f"xuất lúc {stamp}</p></header>"
        f'<div class="layout"><nav>{"".join(nav)}</nav><main>{"".join(arts)}</main></div></body></html>'
    )


# ---------------------------------------------------------------------------

def _stale(src: Path, dst: Path) -> bool:
    return not dst.exists() or dst.stat().st_mtime < src.stat().st_mtime


def export(path: Path, formats: tuple[str, ...] = FORMATS, title: str | None = None, quiet: bool = False) -> Path:
    """Xuất một thư mục (hoặc một tệp .md). Trả về thư mục chứa kết quả."""
    path = path.resolve()
    if path.is_file():
        root, md_files, csv_files = path.parent, [path], []
    else:
        root = path
        md_files = sorted(p for p in root.rglob("*.md") if EXPORT_DIRNAME not in p.parts)
        csv_files = sorted(p for p in root.rglob("*.csv") if EXPORT_DIRNAME not in p.parts)
    out_root = root / EXPORT_DIRNAME
    done = {"docx": 0, "pdf": 0}

    for p in md_files:
        rel = p.relative_to(root).with_suffix("")
        text = p.read_text(encoding="utf-8")
        docx_path = out_root / "word" / rel.with_suffix(".docx")
        pdf_path = out_root / "pdf" / rel.with_suffix(".pdf")
        if ("docx" in formats or "pdf" in formats) and _stale(p, docx_path):
            to_docx(text, docx_path)
            done["docx"] += 1
        if "pdf" in formats and _stale(p, pdf_path):
            ok = docx_to_pdf_libreoffice(docx_path, pdf_path) or to_pdf_fpdf(text, pdf_path, title_of(text, p.stem))
            done["pdf"] += ok
        if "docx" not in formats and docx_path.exists():
            docx_path.unlink()

    if "html" in formats and (md_files or csv_files):
        page_title = title or ("Báo cáo công ty AI" if path.is_dir() else title_of(md_files[0].read_text("utf-8"), path.stem))
        (out_root).mkdir(parents=True, exist_ok=True)
        (out_root / "index.html").write_text(build_html(root, md_files, csv_files, page_title), encoding="utf-8")

    if not quiet:
        print(f"Đã xuất: {done['docx']} Word, {done['pdf']} PDF"
              + (", 1 trang HTML (index.html)" if "html" in formats else "") + f" → {out_root}")
    return out_root


def main() -> None:
    ap = argparse.ArgumentParser(description="Xuất báo cáo .md ra Word, PDF, HTML")
    ap.add_argument("path", type=Path, help="Thư mục kết quả (outputs/<session_id>) hoặc một tệp .md")
    ap.add_argument("--formats", default=",".join(FORMATS), help="docx,pdf,html (mặc định: cả ba)")
    ap.add_argument("--title", help="Tiêu đề trang HTML")
    args = ap.parse_args()
    formats = tuple(f.strip() for f in args.formats.split(",") if f.strip() in FORMATS)
    export(args.path, formats, args.title)


if __name__ == "__main__":
    main()
