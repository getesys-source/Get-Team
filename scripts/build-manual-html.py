#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Convert the generated Bproo Team DOCX into a print-ready HTML, then PDF."""

from pathlib import Path
import base64
import html
import mimetypes
import re

from docx import Document
from docx.oxml.ns import qn

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
DOCX = DOCS / "Notice-Bproo-Team.docx"
HTML_OUT = DOCS / "Notice-Bproo-Team.html"


def escape(value):
    return html.escape(value or "", quote=False)


def rich_paragraph(paragraph):
    parts = []
    for run in paragraph.runs:
        text = run.text
        if not text:
            continue
        text = escape(text).replace("\n", "<br>")
        bold = bool(run.bold)
        italic = bool(run.italic)
        is_code = (run.font.name or "").lower() in {"consolas", "courier new"}
        if is_code:
            text = f"<code>{text}</code>"
        if italic:
            text = f"<em>{text}</em>"
        if bold:
            text = f"<strong>{text}</strong>"
        parts.append(text)
    if not parts:
        return ""
    return "".join(parts)


def image_html(paragraph):
    blips = paragraph._p.xpath(".//a:blip")
    images = []
    for blip in blips:
        r_id = blip.get(qn("r:embed"))
        if not r_id:
            continue
        part = paragraph.part.related_parts[r_id]
        blob = part.blob
        content_type = mimetypes.guess_type(part.partname)[0] or "image/png"
        data = base64.b64encode(blob).decode("ascii")
        images.append(f'<img src="data:{content_type};base64,{data}" alt="" />')
    if not images:
        return ""
    return '<div class="figure">' + "".join(images) + "</div>"


def table_html(table):
    rows = table.rows
    if not rows:
        return ""
    ncols = len(table.columns)

    if len(rows) == 1 and ncols == 1:
        cell = rows[0].cells[0]
        paragraphs = [p for p in cell.paragraphs if p.text.strip() or image_html(p)]
        title = paragraphs[0].text.strip() if paragraphs else ""
        body_parts = []
        for p in paragraphs[1:]:
            body_parts.append(f"<p>{rich_paragraph(p)}</p>")
        if not body_parts and len(paragraphs) == 1:
            body_parts.append(f"<p>{rich_paragraph(paragraphs[0])}</p>")
            title = ""
        title_html = f'<div class="callout-title">{escape(title)}</div>' if title else ""
        return f'<div class="callout">{title_html}{"".join(body_parts)}</div>'

    # Cover metadata table: two columns, no header row.
    if ncols == 2 and rows and rows[0].cells[0].text.strip().upper() in {
        "APPLICATION", "VERSION", "PUBLIC", "ADRESSE", "AUTEUR"
    }:
        body = []
        for row in rows:
            label = escape(row.cells[0].text.strip())
            value = escape(row.cells[1].text.strip())
            body.append(f'<div class="meta-row"><div class="meta-label">{label}</div><div class="meta-value">{value}</div></div>')
        return '<div class="meta-table">' + "".join(body) + "</div>"

    # Colgroup from widths if available
    colgroup = ""
    try:
        widths = [cell.width.cm if cell.width else 0 for cell in rows[0].cells]
        total = sum(widths) or ncols
        if total > 0:
            colgroup = "<colgroup>" + "".join(
                f'<col style="width:{max(0.05, w / total) * 100:.1f}%">' for w in widths
            ) + "</colgroup>"
    except Exception:
        colgroup = ""

    header_html = ""
    start = 0
    if len(rows) > 1:
        head_cells = []
        for cell in rows[0].cells:
            head_cells.append(f"<th>{rich_paragraph(cell.paragraphs[0])}</th>")
        header_html = "<thead><tr>" + "".join(head_cells) + "</tr></thead>"
        start = 1

    body_rows = []
    for row in rows[start:]:
        cells = []
        for cell in row.cells:
            paragraphs = [rich_paragraph(p) for p in cell.paragraphs if p.text.strip()]
            content = "<br>".join(paragraphs) if paragraphs else escape(cell.text.strip())
            cells.append(f"<td>{content}</td>")
        body_rows.append("<tr>" + "".join(cells) + "</tr>")

    return (
        '<table class="data-table">'
        + colgroup
        + header_html
        + "<tbody>"
        + "".join(body_rows)
        + "</tbody></table>"
    )


def paragraph_html(paragraph):
    text = paragraph.text.strip()
    style_name = paragraph.style.name if paragraph.style else "Normal"

    if not text and not image_html(paragraph):
        return ""

    image = image_html(paragraph)
    if image:
        return image

    # Page breaks
    if paragraph._p.xpath(".//w:br[@w:type='page']"):
        return '<div class="page-break"></div>'

    # Cover copy
    if text.upper().startswith("GUIDE DU DÉBUTANT"):
        return f'<div class="cover-kicker">{escape(text)}</div>'
    if text.startswith("Notice d’utilisation"):
        return f'<div class="cover-title">{escape(text).replace(chr(10), "<br>")}</div>'
    if text.startswith("Bproo Team, la messagerie"):
        return f'<div class="cover-subtitle">{escape(text)}</div>'
    if text.startswith("Vous n’avez jamais utilisé"):
        return f'<div class="cover-intro">{escape(text)}</div>'
    if text.startswith("Document de démonstration"):
        return f'<div class="cover-note">{escape(text)}</div>'

    # Part banners
    first_run = paragraph.runs[0] if paragraph.runs else None
    size = first_run.font.size.pt if first_run and first_run.font.size else None
    if style_name == "Normal" and text.upper() == text and len(text) < 16 and (size or 0) <= 10:
        return f'<div class="part-kicker">{escape(text)}</div>'
    if style_name == "Normal" and size and size >= 24:
        return f'<h1 class="part-title">{escape(text)}</h1>'
    if style_name == "Normal" and size and 11 <= size <= 13 and len(text) > 30:
        return f'<p class="part-subtitle">{escape(text)}</p>'

    if style_name.startswith("Heading 1"):
        return f'<h1>{rich_paragraph(paragraph)}</h1>'
    if style_name.startswith("Heading 2"):
        return f'<h2>{rich_paragraph(paragraph)}</h2>'
    if style_name.startswith("Heading 3"):
        return f'<h3>{rich_paragraph(paragraph)}</h3>'
    if style_name == "List Bullet":
        return f'<div class="bullet"><span>•</span><div>{rich_paragraph(paragraph)}</div></div>'
    if text.startswith("Figure ") and "—" in text:
        return f'<div class="figure-caption">{escape(text)}</div>'

    return f'<p>{rich_paragraph(paragraph)}</p>'


def build_html():
    document = Document(DOCX)
    body = document.element.body
    blocks = []
    in_cover = True
    blocks.append('<section class="cover">')

    for child in body.iterchildren():
        tag = child.tag.split("}")[-1]
        if tag == "p":
            from docx.text.paragraph import Paragraph
            paragraph = Paragraph(child, document)
            if paragraph._p.xpath(".//w:br[@w:type='page']"):
                if in_cover:
                    blocks.append("</section>")
                    in_cover = False
                blocks.append('<div class="page-break"></div>')
                continue
            rendered = paragraph_html(paragraph)
            if rendered:
                blocks.append(rendered)
        elif tag == "tbl":
            from docx.table import Table
            table = Table(child, document)
            blocks.append(table_html(table))

    if in_cover:
        blocks.append("</section>")

    content = "\n".join(blocks)
    css = """
    @page {
      size: A4;
      margin: 17mm 17mm 16mm 17mm;
    }
    * { box-sizing: border-box; }
    html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body {
      margin: 0;
      color: #2a2d3a;
      font-family: "Segoe UI", "Helvetica Neue", Arial, sans-serif;
      font-size: 10.3pt;
      line-height: 1.46;
      background: #ffffff;
    }
    .cover img { width: 100%; display: block; border-radius: 3mm; margin: 0 0 8mm; }
    .cover-kicker { color: #7c3aed; font-size: 8.5pt; font-weight: 700; letter-spacing: 0.12em; margin: 0 0 2mm; }
    .cover-title { color: #0b1020; font-size: 28pt; line-height: 1.08; font-weight: 750; letter-spacing: -0.02em; margin: 0 0 3mm; }
    .cover-subtitle { color: #5b21b6; font-size: 13.5pt; margin: 0 0 7mm; }
    .cover-intro { color: #4a5062; font-size: 10.5pt; max-width: 160mm; margin: 0 0 8mm; }
    .cover-note { color: #8e95a8; font-size: 8pt; font-style: italic; margin-top: 10mm; }
    .meta-table { margin: 0 0 4mm; }
    .meta-row { display: flex; gap: 8mm; border-bottom: 0.2mm solid #efeaf8; padding: 1.5mm 0; }
    .meta-label { width: 30mm; color: #8e95a8; font-size: 7.2pt; font-weight: 700; letter-spacing: 0.1em; }
    .meta-value { color: #1e253d; font-size: 9.2pt; }
    .page-break { page-break-before: always; }
    h1 { color: #0b1020; font-size: 18pt; font-weight: 750; letter-spacing: -0.015em; margin: 6mm 0 3mm; padding-bottom: 1.5mm; border-bottom: 0.6mm solid #e6e0f7; break-after: avoid; }
    h2 { color: #5b21b6; font-size: 12.3pt; font-weight: 700; margin: 5mm 0 1.8mm; break-after: avoid; }
    h3 { color: #1e253d; font-size: 10.5pt; font-weight: 700; margin: 3.5mm 0 1.5mm; break-after: avoid; }
    p { margin: 0 0 2.5mm; orphans: 2; widows: 2; }
    strong { color: #111827; font-weight: 700; }
    code { font-family: Consolas, monospace; color: #5b21b6; background: #f4f0ff; padding: 0 0.6mm; border-radius: 0.8mm; font-size: 9.2pt; }
    .bullet { display: flex; gap: 2.2mm; margin: 0 0 1.6mm 1mm; padding-left: 2mm; }
    .bullet > span { color: #7c3aed; font-weight: 700; line-height: 1.3; }
    .callout { background: #f7f5ff; border-left: 1mm solid #7c3aed; padding: 3mm 4mm 2.5mm; margin: 3mm 0 4mm; break-inside: avoid; }
    .callout-title { color: #7c3aed; font-size: 8pt; font-weight: 750; letter-spacing: 0.1em; margin-bottom: 1.5mm; }
    .callout p { margin: 0 0 1.2mm; font-size: 9.5pt; }
    .figure { break-inside: avoid; margin: 3mm 0 1.5mm; text-align: center; }
    .figure img { max-width: 100%; max-height: 118mm; border: 0.2mm solid #e3def1; border-radius: 2.5mm; }
    .figure-caption { color: #6b7284; font-size: 8pt; font-style: italic; text-align: center; margin: 0 0 4mm; }
    table.data-table { width: 100%; border-collapse: collapse; margin: 2mm 0 4mm; font-size: 8.8pt; line-height: 1.35; }
    table.data-table th { background: #0b1020; color: #ffffff; text-align: left; font-weight: 700; padding: 2mm 2.2mm; border: 0.2mm solid #0b1020; }
    table.data-table th strong, table.data-table th em, table.data-table th code { color: #ffffff; }
    table.data-table th code { background: rgba(255, 255, 255, 0.12); }
    table.data-table td { padding: 1.8mm 2.2mm; border: 0.2mm solid #dad6ea; vertical-align: top; }
    table.data-table tbody tr:nth-child(even) td { background: #fbf9ff; }
    table.data-table tr { break-inside: avoid; }
    .part-kicker { color: #7c3aed; font-size: 8.2pt; font-weight: 750; letter-spacing: 0.14em; margin: 0 0 1mm; }
    .part-title { color: #0b1020; font-size: 27pt; font-weight: 750; letter-spacing: -0.03em; margin: 0 0 1mm; border: 0; padding: 0; }
    .part-subtitle { color: #5d6474; font-size: 11.5pt; margin: 0 0 5mm; padding-bottom: 3mm; border-bottom: 0.5mm solid #e6e0f7; }
    """
    full = f"""<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>Bproo Team — Notice d’utilisation et de fonctionnement</title>
<style>{css}</style>
</head>
<body>
{content}
</body>
</html>"""
    HTML_OUT.write_text(full, encoding="utf-8")
    print("HTML written:", HTML_OUT, HTML_OUT.stat().st_size)


if __name__ == "__main__":
    build_html()
