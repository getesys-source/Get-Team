#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build the Bproo Team user manual (DOCX), then export it to PDF."""

from pathlib import Path
import re

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK, WD_TAB_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
IMAGES = DOCS / "images"
OUT_DOCX = DOCS / "Notice-Bproo-Team.docx"

NAVY = "0B1020"
NAVY_2 = "11182B"
VIOLET = "7C3AED"
VIOLET_LIGHT = "8B5CF6"
LILAC = "EDE9FE"
LILAC_2 = "F7F5FF"
GREY = "5D6474"
GREY_LIGHT = "8E95A8"
BORDER = "DAD6EA"
WHITE = "FFFFFF"
GREEN = "047857"

BODY_FONT = "Segoe UI"
MONO_FONT = "Consolas"

FIG_COUNTER = 0


# ── Low-level OOXML helpers ────────────────────────────────────────────────


def shade(cell, hex_color):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_color)
    tc_pr.append(shd)


def cell_margins(cell, top=100, bottom=100, left=140, right=140):
    tc_pr = cell._tc.get_or_add_tcPr()
    mar = OxmlElement("w:tcMar")
    for side, value in (("top", top), ("bottom", bottom), ("start", left), ("end", right)):
        node = OxmlElement(f"w:{side}")
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")
        mar.append(node)
    tc_pr.append(mar)


def cell_borders(cell, color=BORDER, size=4, sides=("top", "left", "bottom", "right")):
    tc_pr = cell._tc.get_or_add_tcPr()
    borders = OxmlElement("w:tcBorders")
    for side in sides:
        edge = OxmlElement(f"w:{side}")
        edge.set(qn("w:val"), "single")
        edge.set(qn("w:sz"), str(size))
        edge.set(qn("w:space"), "0")
        edge.set(qn("w:color"), color)
        borders.append(edge)
    tc_pr.append(borders)


def paragraph_bottom_border(paragraph, color=VIOLET, size=12, space=4):
    p_pr = paragraph._p.get_or_add_pPr()
    p_bdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), str(size))
    bottom.set(qn("w:space"), str(space))
    bottom.set(qn("w:color"), color)
    p_bdr.append(bottom)
    p_pr.append(p_bdr)


def add_field(paragraph, instruction, placeholder="1"):
    fld = OxmlElement("w:fldSimple")
    fld.set(qn("w:instr"), instruction)
    run = OxmlElement("w:r")
    r_pr = OxmlElement("w:rPr")
    size = OxmlElement("w:sz")
    size.set(qn("w:val"), "16")
    r_pr.append(size)
    run.append(r_pr)
    text = OxmlElement("w:t")
    text.text = placeholder
    run.append(text)
    fld.append(run)
    paragraph._p.append(fld)


def set_repeat_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    header = OxmlElement("w:tblHeader")
    header.set(qn("w:val"), "true")
    tr_pr.append(header)


def keep_row_together(row):
    tr_pr = row._tr.get_or_add_trPr()
    cant_split = OxmlElement("w:cantSplit")
    cant_split.set(qn("w:val"), "true")
    tr_pr.append(cant_split)


def set_col_width(cell, width_cm):
    cell.width = Cm(width_cm)
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_w = tc_pr.find(qn("w:tcW"))
    if tc_w is None:
        tc_w = OxmlElement("w:tcW")
        tc_pr.append(tc_w)
    tc_w.set(qn("w:w"), str(int(width_cm * 567)))
    tc_w.set(qn("w:type"), "dxa")


def page_break(doc):
    doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)


# ── High-level document helpers ───────────────────────────────────────────


def style_document(doc):
    section = doc.sections[0]
    section.page_width = Cm(21)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(2.0)
    section.bottom_margin = Cm(1.9)
    section.left_margin = Cm(2.0)
    section.right_margin = Cm(2.0)
    section.header_distance = Cm(0.9)
    section.footer_distance = Cm(0.8)
    section.different_first_page_header_footer = True

    normal = doc.styles["Normal"]
    normal.font.name = BODY_FONT
    normal.font.size = Pt(10.5)
    normal.font.color.rgb = RGBColor(0x2A, 0x2D, 0x3A)
    normal.paragraph_format.space_after = Pt(5)
    normal.paragraph_format.line_spacing = 1.12

    h1 = doc.styles["Heading 1"]
    h1.font.name = BODY_FONT
    h1.font.size = Pt(18)
    h1.font.bold = True
    h1.font.color.rgb = RGBColor(0x0B, 0x10, 0x20)
    h1.paragraph_format.space_before = Pt(14)
    h1.paragraph_format.space_after = Pt(7)
    h1.paragraph_format.keep_with_next = True

    h2 = doc.styles["Heading 2"]
    h2.font.name = BODY_FONT
    h2.font.size = Pt(12.5)
    h2.font.bold = True
    h2.font.color.rgb = RGBColor(0x5B, 0x21, 0xB6)
    h2.paragraph_format.space_before = Pt(11)
    h2.paragraph_format.space_after = Pt(4)
    h2.paragraph_format.keep_with_next = True

    h3 = doc.styles["Heading 3"]
    h3.font.name = BODY_FONT
    h3.font.size = Pt(10.5)
    h3.font.bold = True
    h3.font.color.rgb = RGBColor(0x1E, 0x25, 0x3D)
    h3.paragraph_format.space_before = Pt(8)
    h3.paragraph_format.space_after = Pt(3)
    h3.paragraph_format.keep_with_next = True

    for style_name in ("List Bullet", "List Number"):
        style = doc.styles[style_name]
        style.font.name = BODY_FONT
        style.font.size = Pt(10.5)
        style.paragraph_format.space_after = Pt(3)


def add_header_footer(doc):
    section = doc.sections[0]

    header = section.header
    p = header.paragraphs[0]
    p.text = ""
    p.paragraph_format.tab_stops.add_tab_stop(Cm(17), WD_TAB_ALIGNMENT.RIGHT)
    left = p.add_run("BPROO TEAM   /   NOTICE D’UTILISATION")
    left.font.name = BODY_FONT
    left.font.size = Pt(8)
    left.font.bold = True
    left.font.color.rgb = RGBColor(0x7C, 0x3A, 0xED)
    right = p.add_run("\tVersion 1.0")
    right.font.name = BODY_FONT
    right.font.size = Pt(8)
    right.font.color.rgb = RGBColor(0x7A, 0x80, 0x92)
    paragraph_bottom_border(p, color=BORDER, size=4, space=2)

    footer = section.footer
    fp = footer.paragraphs[0]
    fp.text = ""
    fp.paragraph_format.tab_stops.add_tab_stop(Cm(17), WD_TAB_ALIGNMENT.RIGHT)
    left = fp.add_run("Bproo Studio  ·  Documentation interne")
    left.font.name = BODY_FONT
    left.font.size = Pt(8)
    left.font.color.rgb = RGBColor(0x7A, 0x80, 0x92)
    page = fp.add_run("\tPage ")
    page.font.name = BODY_FONT
    page.font.size = Pt(8)
    page.font.color.rgb = RGBColor(0x7A, 0x80, 0x92)
    add_field(fp, "PAGE")
    suffix = fp.add_run(" / ")
    suffix.font.name = BODY_FONT
    suffix.font.size = Pt(8)
    suffix.font.color.rgb = RGBColor(0x7A, 0x80, 0x92)
    add_field(fp, "NUMPAGES")


def rich(paragraph, text, size=None, color=None):
    """Add simple **bold**, `code` and *italic* inline formatting."""
    pattern = re.compile(r"(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)")
    parts = pattern.split(text)
    for part in parts:
        if not part:
            continue
        if part.startswith("**") and part.endswith("**"):
            run = paragraph.add_run(part[2:-2])
            run.bold = True
        elif part.startswith("`") and part.endswith("`"):
            run = paragraph.add_run(part[1:-1])
            run.font.name = MONO_FONT
            run.font.size = Pt((size or 10.5) - 0.8)
            run.font.color.rgb = RGBColor(0x5B, 0x21, 0xB6)
        elif part.startswith("*") and part.endswith("*"):
            run = paragraph.add_run(part[1:-1])
            run.italic = True
        else:
            run = paragraph.add_run(part)
        if size:
            run.font.size = Pt(size)
        if color:
            run.font.color.rgb = RGBColor.from_string(color)


def body(doc, text, space_after=5, italic=False, size=None):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(space_after)
    rich(p, text, size=size)
    if italic:
        for run in p.runs:
            run.italic = True
    return p


def lead(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(9)
    rich(p, text, size=11.2, color="3B4256")
    for run in p.runs:
        run.italic = True
    return p


def h1(doc, number, title):
    p = doc.add_paragraph(style="Heading 1")
    run = p.add_run(f"{number}. " if number else "")
    run.font.color.rgb = RGBColor(0x7C, 0x3A, 0xED)
    p.add_run(title)
    paragraph_bottom_border(p, color="E6E0F7", size=6, space=3)
    return p


def h2(doc, title):
    return doc.add_paragraph(title, style="Heading 2")


def bullet(doc, text, level=0):
    p = doc.add_paragraph(style="List Bullet")
    p.paragraph_format.left_indent = Cm(0.65 + level * 0.55)
    p.paragraph_format.first_line_indent = Cm(-0.35)
    rich(p, text)
    return p


def numbered(doc, items):
    for index, item in enumerate(items, start=1):
        p = doc.add_paragraph()
        p.paragraph_format.left_indent = Cm(0.8)
        p.paragraph_format.first_line_indent = Cm(-0.8)
        p.paragraph_format.space_after = Pt(4)
        run = p.add_run(f"{index}.  ")
        run.bold = True
        run.font.color.rgb = RGBColor(0x7C, 0x3A, 0xED)
        rich(p, item)


def callout(doc, title, text, tone="violet"):
    fill = LILAC_2 if tone == "violet" else "ECFDF5"
    accent = VIOLET if tone == "violet" else GREEN
    table = doc.add_table(rows=1, cols=1)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    cell = table.cell(0, 0)
    set_col_width(cell, 17)
    shade(cell, fill)
    cell_margins(cell, top=170, bottom=170, left=220, right=220)
    # A single border set: thick violet left edge, no visible outline elsewhere.
    tc_pr = cell._tc.get_or_add_tcPr()
    borders = OxmlElement("w:tcBorders")
    for side in ("top", "left", "bottom", "right"):
        edge = OxmlElement(f"w:{side}")
        edge.set(qn("w:val"), "single")
        edge.set(qn("w:sz"), "30" if side == "left" else "4")
        edge.set(qn("w:space"), "0")
        edge.set(qn("w:color"), accent if side == "left" else fill)
        borders.append(edge)
    tc_pr.append(borders)

    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(3)
    r = p.add_run(title.upper())
    r.bold = True
    r.font.size = Pt(8.5)
    r.font.color.rgb = RGBColor.from_string(accent)
    p2 = cell.add_paragraph()
    p2.paragraph_format.space_after = Pt(0)
    rich(p2, text, size=9.8)
    doc.add_paragraph().paragraph_format.space_after = Pt(0)


def table(doc, headers, rows, widths, font_size=9.3, header_fill=NAVY):
    table_obj = doc.add_table(rows=1, cols=len(headers))
    table_obj.alignment = WD_TABLE_ALIGNMENT.CENTER
    table_obj.autofit = False
    table_obj.style = "Table Grid"
    header = table_obj.rows[0]
    set_repeat_header(header)
    for index, text in enumerate(headers):
        cell = header.cells[index]
        set_col_width(cell, widths[index])
        shade(cell, header_fill)
        cell_margins(cell, top=80, bottom=80, left=110, right=110)
        cell_borders(cell, color=header_fill, size=4)
        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        run = p.add_run(text)
        run.bold = True
        run.font.size = Pt(font_size)
        run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)

    for r_index, row in enumerate(rows):
        cells = table_obj.add_row().cells
        for c_index, text in enumerate(row):
            cell = cells[c_index]
            set_col_width(cell, widths[c_index])
            cell_margins(cell, top=70, bottom=70, left=110, right=110)
            cell_borders(cell, color=BORDER, size=4)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.TOP
            if r_index % 2 == 0:
                shade(cell, "FBF9FF")
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.05
            rich(p, str(text), size=font_size)
    doc.add_paragraph().paragraph_format.space_after = Pt(0)
    return table_obj


def figure(doc, filename, width_cm, caption):
    global FIG_COUNTER
    FIG_COUNTER += 1
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(str(IMAGES / filename), width=Cm(width_cm))
    cap = doc.add_paragraph()
    cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cap.paragraph_format.space_after = Pt(8)
    run = cap.add_run(f"Figure {FIG_COUNTER} — {caption}")
    run.font.size = Pt(8.5)
    run.italic = True
    run.font.color.rgb = RGBColor(0x6B, 0x72, 0x84)


def part_banner(doc, kicker, title, subtitle, page_break_before=True):
    if page_break_before:
        page_break(doc)
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(8)
    p.paragraph_format.space_after = Pt(2)
    run = p.add_run(kicker.upper())
    run.bold = True
    run.font.size = Pt(9)
    run.font.color.rgb = RGBColor(0x7C, 0x3A, 0xED)

    t = doc.add_paragraph()
    t.paragraph_format.space_after = Pt(2)
    tr = t.add_run(title)
    tr.bold = True
    tr.font.size = Pt(28)
    tr.font.color.rgb = RGBColor(0x0B, 0x10, 0x20)

    s = doc.add_paragraph()
    s.paragraph_format.space_after = Pt(10)
    sr = s.add_run(subtitle)
    sr.font.size = Pt(12)
    sr.font.color.rgb = RGBColor(0x5D, 0x64, 0x74)
    paragraph_bottom_border(s, color="E6E0F7", size=10, space=6)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)


# ── Document content ──────────────────────────────────────────────────────


def cover(doc):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_after = Pt(8)
    p.add_run().add_picture(str(IMAGES / "cover-hero.png"), width=Cm(17))

    kicker = doc.add_paragraph()
    kicker.paragraph_format.space_before = Pt(8)
    kicker.paragraph_format.space_after = Pt(2)
    kr = kicker.add_run("GUIDE DU DÉBUTANT  ·  VERSION 1.0")
    kr.font.size = Pt(9)
    kr.bold = True
    kr.font.color.rgb = RGBColor(0x7C, 0x3A, 0xED)

    title = doc.add_paragraph()
    title.paragraph_format.space_after = Pt(4)
    tr = title.add_run("Notice d’utilisation\net de fonctionnement")
    tr.bold = True
    tr.font.size = Pt(29)
    tr.font.color.rgb = RGBColor(0x0B, 0x10, 0x20)

    subtitle = doc.add_paragraph()
    subtitle.paragraph_format.space_after = Pt(12)
    sr = subtitle.add_run("Bproo Team, la messagerie d’équipe expliquée pas à pas")
    sr.font.size = Pt(14)
    sr.font.color.rgb = RGBColor(0x5B, 0x21, 0xB6)

    intro = doc.add_paragraph()
    intro.paragraph_format.space_after = Pt(14)
    ir = intro.add_run(
        "Vous n’avez jamais utilisé Slack, Teams ou un outil de messagerie d’équipe ? "
        "Ce document est fait pour vous. Il explique à quoi sert l’application, comment "
        "elle fonctionne, puis chaque geste du quotidien, sans jargon inutile."
    )
    ir.font.size = Pt(10.8)
    ir.font.color.rgb = RGBColor(0x4A, 0x50, 0x62)

    meta = doc.add_table(rows=0, cols=2)
    meta.autofit = False
    meta.alignment = WD_TABLE_ALIGNMENT.LEFT
    entries = [
        ("Application", "Bproo Team — messagerie d’équipe locale"),
        ("Version", "1.0  ·  26 novembre 2026"),
        ("Public", "Toute personne découvrant l’outil"),
        ("Adresse", "http://127.0.0.1:4173/"),
        ("Auteur", "Bproo Studio"),
    ]
    for label, value in entries:
        cells = meta.add_row().cells
        set_col_width(cells[0], 3.4)
        set_col_width(cells[1], 12.6)
        p_label = cells[0].paragraphs[0]
        p_label.paragraph_format.space_after = Pt(2)
        r = p_label.add_run(label.upper())
        r.font.size = Pt(7.8)
        r.bold = True
        r.font.color.rgb = RGBColor(0x8E, 0x95, 0xA8)
        p_value = cells[1].paragraphs[0]
        p_value.paragraph_format.space_after = Pt(2)
        r = p_value.add_run(value)
        r.font.size = Pt(9.4)
        r.font.color.rgb = RGBColor(0x1E, 0x25, 0x3D)
        cell_borders(cells[0], color=WHITE, size=0)
        cell_borders(cells[1], color=WHITE, size=0)

    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_before = Pt(16)
    note = doc.add_paragraph()
    nr = note.add_run(
        "Document de démonstration. Les personnes, messages et fichiers sont fictifs. "
        "Les données restent sur cet ordinateur."
    )
    nr.font.size = Pt(8.5)
    nr.italic = True
    nr.font.color.rgb = RGBColor(0x8E, 0x95, 0xA8)


def welcome_and_toc(doc):
    page_break(doc)
    h1(doc, None, "Bienvenue dans Bproo Team")
    lead(
        doc,
        "Imaginez un bureau partagé : des salles de réunion pour parler d’un projet, "
        "des bureaux individuels pour discuter en privé, un mur d’affichage pour les "
        "réponses et une armoire commune pour les documents. Bproo Team réunit ces "
        "quatre idées dans une seule page web.",
    )
    body(
        doc,
        "Cette notice est volontairement progressive. Lisez d’abord les premiers pas, "
        "puis utilisez les chapitres comme une référence quand vous avez besoin d’une "
        "action précise. Tous les termes techniques sont définis dans le glossaire, à la fin.",
    )

    h2(doc, "À qui s’adresse ce document ?")
    bullet(doc, "À une personne qui n’a jamais utilisé une messagerie d’équipe.")
    bullet(doc, "À une personne qui doit simplement lire, écrire, partager un fichier ou répondre dans un fil.")
    bullet(doc, "À la personne qui démarre ou administre l’application sur ce poste.")

    h2(doc, "Ce que vous allez apprendre")
    bullet(doc, "Ce qu’est un canal, un message direct, un fil et un fichier partagé.")
    bullet(doc, "Comment ouvrir l’application et reconnaître les zones de l’écran.")
    bullet(doc, "Comment envoyer un message, répondre dans un fil, joindre un document.")
    bullet(doc, "Comment retrouver une conversation ou un fichier.")
    bullet(doc, "Comment arrêter, relancer, sauvegarder ou réinitialiser la démonstration.")
    bullet(doc, "Que faire lorsque quelque chose ne fonctionne pas.")

    h2(doc, "Sommaire")
    toc = [
        ("Partie 1", "Mode de fonctionnement"),
        ("1", "Qu’est-ce que Bproo Team ?"),
        ("2", "Les huit notions à connaître"),
        ("3", "Démarrer et ouvrir l’application"),
        ("4", "Reconnaître les zones de l’écran"),
        ("5", "Comment les données circulent"),
        ("Partie 2", "Notice d’utilisation"),
        ("6", "Travailler avec les canaux"),
        ("7", "Utiliser les messages directs"),
        ("8", "Envoyer un message et partager un fichier"),
        ("9", "Répondre dans un fil de discussion"),
        ("10", "Retrouver et utiliser les fichiers"),
        ("11", "Rechercher dans tout l’espace"),
        ("12", "Non-lus, activité, aide et profil"),
        ("13", "Utiliser Bproo Team sur mobile"),
        ("Partie 3", "Administration et dépannage"),
        ("14", "Arrêter, relancer, sauvegarder, réinitialiser"),
        ("15", "Problèmes fréquents et solutions"),
        ("16", "Limites de cette version"),
        ("Annexes", "Raccourcis, glossaire, parcours express"),
    ]
    for number, label in toc:
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.left_indent = Cm(0.2)
        if number.startswith("Partie") or number == "Annexes":
            r = p.add_run(f"{number.upper()}   ")
            r.bold = True
            r.font.size = Pt(8.8)
            r.font.color.rgb = RGBColor(0x7C, 0x3A, 0xED)
        else:
            r = p.add_run(f"{number:>2}   ")
            r.bold = True
            r.font.size = Pt(8.8)
            r.font.color.rgb = RGBColor(0x8E, 0x95, 0xA8)
        r = p.add_run(label)
        r.font.size = Pt(10)
        if number.startswith("Partie") or number == "Annexes":
            r.bold = True


def quick_start(doc):
    h1(doc, None, "Vos premiers pas en 5 minutes")
    body(
        doc,
        "Si vous ne lisez qu’une page, lisez celle-ci. Elle vous fait faire le tour "
        "complet de l’application, sans explication technique.",
    )
    numbered(
        doc,
        [
            "Ouvrez votre navigateur et allez à l’adresse **http://127.0.0.1:4173/**.",
            "L’application s’ouvre sur le canal **#projet-orion**. La colonne de gauche liste les canaux et les messages directs.",
            "Lisez les messages au centre. Le bloc **Bienvenue dans #projet-orion** présente le sujet du canal.",
            "Sous le message de Sofia, cliquez sur **4 réponses**. Le **fil de discussion** s’ouvre à droite.",
            "Tapez une réponse dans **Répondre à Sofia…**, puis appuyez sur **Entrée**. La réponse apparaît immédiatement dans le fil.",
            "Cliquez sur le trombone du message principal, choisissez une image ou un PDF, puis envoyez le message. Le fichier apparaît dans la conversation.",
            "Cliquez sur l’onglet **Fichiers** au-dessus de la conversation : vous y retrouvez les documents du canal. Le dossier du rail gauche ouvre, lui, la bibliothèque complète.",
            "Pour créer un canal, cliquez sur **+** à droite du mot **Canaux**, donnez-lui un nom, puis validez.",
        ],
    )
    callout(
        doc,
        "Le réflexe à retenir",
        "On lit dans un canal, on répond dans un fil pour ne pas encombrer le canal, "
        "et on retrouve les pièces jointes dans **Fichiers**. C’est le trio de base de Bproo Team.",
    )
    body(
        doc,
        "Si un élément de cette page ne correspond pas à votre écran, vérifiez que le "
        "serveur est bien démarré (chapitre 3) et que la fenêtre est assez large. "
        "Sur téléphone, la colonne de gauche est rangée dans un menu.",
    )


def part_one(doc):
    part_banner(
        doc,
        "Partie 1",
        "Mode de fonctionnement",
        "Comprendre l’outil avant de cliquer : objets, vocabulaire, démarrage et architecture.",
    )

    h1(doc, 1, "Qu’est-ce que Bproo Team ?")
    lead(
        doc,
        "Bproo Team est une application web de messagerie d’équipe. Elle permet à un "
        "groupe de personnes de travailler ensemble dans un espace commun, organisé "
        "par sujets, avec des conversations privées et des fichiers partagés.",
    )
    body(
        doc,
        "L’application ressemble à un « bureau numérique ». Chaque **canal** est une "
        "salle consacrée à un sujet : un projet, une équipe, une annonce. Chaque "
        "**message direct** est un bureau privé entre deux personnes. Dans une salle, "
        "on peut ouvrir un **fil** pour discuter d’un message précis sans mélanger la "
        "conversation générale. Enfin, l’**onglet Fichiers** joue le rôle d’une armoire "
        "commune où l’on retrouve les documents partagés.",
    )
    body(
        doc,
        "Bproo Team est une application **locale** : elle tourne sur cet ordinateur et "
        "n’envoie pas les messages vers un service extérieur. Les données sont "
        "conservées dans des fichiers du dossier de l’application. C’est ce qui permet "
        "de l’utiliser sans compte, sans mot de passe et sans connexion Internet.",
    )

    h2(doc, "À quoi cela sert concrètement ?")
    table(
        doc,
        ["Besoin", "Réponse dans Bproo Team", "Exemple"],
        [
            ("Annoncer une information à toute l’équipe", "Publier dans un canal public", "#général, #marketing"),
            ("Suivre un projet sans mélanger les sujets", "Créer un canal dédié", "#projet-orion"),
            ("Parler à une seule personne", "Ouvrir un message direct", "Conversation avec Léa"),
            ("Détailler une réponse sans polluer le canal", "Répondre dans un fil", "4 réponses sous un message"),
            ("Retrouver un document", "Ouvrir l’onglet Fichiers", "Brief PDF, planning CSV, moodboard"),
            ("Retrouver une information ancienne", "Utiliser la recherche globale", "Rechercher « moodboard »"),
        ],
        [5.2, 6.2, 5.4],
    )
    callout(
        doc,
        "Ce que Bproo Team n’est pas",
        "Ce n’est ni un réseau social public, ni une messagerie personnelle, ni un outil "
        "de visioconférence. C’est un espace de travail fermé, pensé pour une équipe et "
        "pour ses documents.",
    )

    h1(doc, 2, "Les huit notions à connaître")
    lead(
        doc,
        "Huit mots suffisent pour utiliser 90 % de l’application. Lisez-les une fois ; "
        "ils reviennent ensuite dans chaque chapitre.",
    )
    table(
        doc,
        ["Mot", "Définition simple", "À quoi le reconnaître"],
        [
            ("Espace de travail", "Le contenant global : une entreprise ou une équipe.", "Le nom « Bproo Team » en haut à gauche."),
            ("Canal", "Une salle de discussion autour d’un sujet. Le symbole # le précède.", "Une ligne dans la section « Canaux »."),
            ("Message direct", "Une conversation privée entre vous et une autre personne.", "Une ligne avec un avatar dans « Messages directs »."),
            ("Message", "Une publication dans un canal ou une conversation privée.", "Un avatar, un nom, une heure et un texte."),
            ("Fil", "Une discussion attachée à un message précis.", "Le panneau « Fil de discussion » à droite."),
            ("Fichier", "Un document, une image ou un tableur partagé dans un message.", "Une carte avec un nom et une taille."),
            ("Réaction", "Un emoji ajouté à un message pour réagir rapidement.", "Une petite pastille avec un emoji et un nombre."),
            ("Non-lu", "Un message que vous n’avez pas encore consulté.", "Un petit badge violet avec un nombre."),
        ],
        [4.1, 7.4, 5.3],
        font_size=9.1,
    )

    h2(doc, "Trois objets, trois usages")
    body(
        doc,
        "**Le canal** est public par défaut : tous les membres de l’espace peuvent le "
        "voir. **Le message direct** est privé : seules les deux personnes concernées "
        "voient la conversation. **Le fil** n’est pas un objet séparé : il appartient "
        "toujours à un message parent. C’est pour cela qu’on parle de « réponses dans "
        "le fil » et non de « nouveau message ».",
    )
    body(
        doc,
        "Un fichier n’est pas stocké « dans le vide » : il est toujours rattaché au "
        "message qui l’a partagé, et donc à un canal ou à un message direct. L’onglet "
        "Fichiers ne fait que rassembler ces pièces jointes dans une vue pratique.",
    )
    callout(
        doc,
        "Repère visuel",
        "Un **#** devant un nom = canal. Un **avatar** devant un nom = message direct. "
        "Un panneau qui s’ouvre à droite = fil. Une carte avec un trombone = fichier.",
    )

    h1(doc, 3, "Démarrer et ouvrir l’application")
    lead(
        doc,
        "L’application est déjà installée et, dans cette démonstration, déjà lancée. "
        "Vous n’avez rien à installer dans le navigateur.",
    )
    h2(doc, "Ouvrir l’application")
    numbered(
        doc,
        [
            "Ouvrez **Google Chrome**, **Microsoft Edge** ou **Mozilla Firefox**.",
            "Dans la barre d’adresse, tapez **http://127.0.0.1:4173/** puis appuyez sur Entrée.",
            "La page Bproo Team doit s’afficher avec le canal **#projet-orion** et les messages d’exemple.",
        ],
    )
    body(
        doc,
        "L’adresse `127.0.0.1` signifie « cet ordinateur ». Elle ne fonctionne donc que "
        "sur la machine où le serveur est démarré. Si vous ouvrez l’adresse depuis un "
        "autre ordinateur, elle ne répondra pas : ce n’est pas une panne, c’est le "
        "fonctionnement prévu de cette version locale.",
    )

    h2(doc, "Si l’application ne s’ouvre pas")
    body(
        doc,
        "Le serveur est un petit programme Node.js. Il doit rester démarré dans une "
        "fenêtre de terminal pendant toute l’utilisation. Si la fenêtre a été fermée, "
        "l’adresse ne répond plus.",
    )
    numbered(
        doc,
        [
            "Ouvrez le menu Démarrer, tapez **PowerShell**, puis ouvrez **Windows PowerShell**.",
            "Tapez `cd D:\\documents\\deepseek-harness\\default-workspace\\bproo-team` et appuyez sur Entrée.",
            "Tapez `npm start` et appuyez sur Entrée.",
            "Attendez le message qui affiche **http://127.0.0.1:4173**. Laissez cette fenêtre ouverte.",
            "Revenez dans le navigateur et rechargez la page avec **F5**.",
        ],
    )
    callout(
        doc,
        "Ne fermez pas le terminal",
        "Fermer la fenêtre du terminal arrête le serveur et donc l’application. "
        "Réduisez-la si elle vous gêne, mais ne la fermez pas pendant que vous travaillez.",
    )
    h2(doc, "Ce qu’il faut savoir avant la première utilisation")
    bullet(doc, "Il n’y a **ni inscription ni mot de passe** : la démonstration s’ouvre directement sur le compte de Nora Lefèvre.")
    bullet(doc, "Les personnes, messages et fichiers sont **fictifs** et fournis pour comprendre l’outil.")
    bullet(doc, "Les données restent **sur cet ordinateur**, dans le dossier de l’application.")
    bullet(doc, "Une connexion Internet n’est pas nécessaire ; seuls les liens externes que vous saisiriez vous-même en auraient besoin.")


def part_one_screen(doc):
    h1(doc, 4, "Reconnaître les zones de l’écran")
    lead(
        doc,
        "L’écran est organisé en sept zones. Vous n’avez pas besoin de les mémoriser : "
        "revenez à cette page tant que vous cherchez un bouton.",
    )
    figure(
        doc,
        "01-vue-ensemble.png",
        16.6,
        "Vue d’ensemble de Bproo Team avec un fil de discussion ouvert à droite.",
    )
    table(
        doc,
        ["Repère", "Zone", "Ce qu’on y trouve", "Ce qu’on y fait"],
        [
            ("A", "Rail d’application", "Logo, Messagerie, Fichiers, Activité, Aide, avatar.", "Changer de vue ou ouvrir l’aide."),
            ("B", "Barre latérale", "Recherche, canaux, messages directs, invitation, profil.", "Choisir une conversation ou créer un canal."),
            ("C", "En-tête de conversation", "Nom du canal, sujet, membres, recherche, informations.", "Comprendre où l’on se trouve."),
            ("D", "Onglets", "Messages et Fichiers, avec le nombre de fichiers.", "Basculer entre la discussion et les documents."),
            ("E", "Conversation", "Messages, pièces jointes, réactions, compteurs de réponses.", "Lire et agir sur les messages."),
            ("F", "Composeur", "Zone de texte, trombone, emoji, mention, bouton Envoyer.", "Écrire et envoyer un message."),
            ("G", "Fil de discussion", "Message parent, réponses, composeur de réponse.", "Approfondir un sujet sans quitter le canal."),
        ],
        [1.5, 4.2, 6.3, 5.0],
        font_size=8.6,
    )

    h2(doc, "La barre latérale en détail")
    body(
        doc,
        "La partie gauche est votre plan de travail. Elle reste visible pendant que vous "
        "lisez un canal. Les **canaux** sont numérotés par un badge violet lorsqu’ils "
        "contiennent des messages non lus. Les **messages directs** affichent un petit "
        "point de présence : vert pour en ligne, orange pour absent, gris pour hors ligne.",
    )
    body(
        doc,
        "En bas de la barre latérale, vous voyez votre profil : **Nora Lefèvre**, votre "
        "rôle et votre statut. Le bouton **Inviter un coéquipier** copie le lien de "
        "l’application dans le presse-papiers. Dans cette version locale, ce lien ne "
        "permet pas encore d’inviter une personne sur un autre ordinateur ; il sert "
        "surtout à retrouver l’adresse rapidement.",
    )
    callout(
        doc,
        "Le saviez-vous ?",
        "Le badge **9+** sur l’icône Activité n’est pas une erreur : il indique le nombre "
        "total de messages non lus. Ouvrir une conversation remet son compteur à zéro.",
    )

    h2(doc, "Les trois commandes à ne pas confondre")
    table(
        doc,
        ["Commande", "Où", "Effet"],
        [
            ("+ à côté de « Canaux »", "Barre latérale", "Ouvre la fenêtre de création d’un canal."),
            ("+ à côté de « Messages directs »", "Barre latérale", "Ouvre la liste des collègues pour démarrer une conversation privée."),
            ("Trombone", "Composeur", "Ouvre le sélecteur de fichiers pour joindre un document au message en cours."),
        ],
        [6.1, 4.0, 6.9],
        font_size=9.2,
    )


def part_one_architecture(doc):
    h1(doc, 5, "Comment les données circulent")
    lead(
        doc,
        "Cette section explique le fonctionnement sans vous demander de coder. Elle "
        "vous aide à comprendre pourquoi l’application est instantanée, où sont vos "
        "données et ce qui se passe quand vous fermez la fenêtre.",
    )
    body(
        doc,
        "Bproo Team fonctionne avec trois éléments : votre **navigateur** (la partie "
        "visible), le **serveur local** (le programme qui reçoit les actions et les "
        "enregistre) et le **stockage** (les fichiers sur le disque). Le navigateur "
        "n’est pas l’endroit où les données sont conservées : il affiche ce que le "
        "serveur lui donne.",
    )
    table(
        doc,
        ["Élément", "Rôle", "Où il se trouve"],
        [
            ("Navigateur", "Affiche l’interface et envoie vos actions.", "Chrome, Edge ou Firefox."),
            ("Serveur Node.js / Express", "Reçoit les messages, applique les règles et répond à l’interface.", "Fenêtre PowerShell, fichier server.js."),
            ("Socket.IO", "Prévient les autres fenêtres ouvertes qu’un message vient d’arriver.", "Intégré au serveur et au navigateur."),
            ("Stockage JSON", "Conserve les canaux, messages, fichiers et réponses.", "data/store.json."),
            ("Dossier uploads", "Conserve les fichiers que vous téléversez.", "uploads/ dans le dossier de l’application."),
        ],
        [4.1, 7.5, 5.4],
        font_size=9.1,
    )
    h2(doc, "Que se passe-t-il quand vous envoyez un message ?")
    numbered(
        doc,
        [
            "Vous tapez le texte et appuyez sur **Entrée**.",
            "Le navigateur envoie le message au serveur local.",
            "Le serveur vérifie que la conversation existe, puis enregistre le message dans `data/store.json`.",
            "Le serveur prévient toutes les fenêtres ouvertes grâce à Socket.IO.",
            "Chaque fenêtre affiche le nouveau message sans rechargement manuel.",
        ],
    )
    body(
        doc,
        "C’est pour cette raison que deux onglets ouverts sur le même ordinateur restent "
        "synchronisés. En revanche, cette synchronisation ne fonctionne pas entre deux "
        "ordinateurs différents, puisque le serveur n’écoute que sur cet ordinateur.",
    )
    callout(
        doc,
        "Conséquence pratique",
        "Si vous fermez le navigateur, rien n’est perdu : les messages sont déjà dans "
        "`data/store.json`. Si vous fermez le terminal, l’application s’arrête, mais les "
        "données restent sur le disque. Il suffit de relancer le serveur.",
    )


def part_two(doc):
    part_banner(
        doc,
        "Partie 2",
        "Notice d’utilisation",
        "Chaque geste du quotidien, expliqué pas à pas avec le résultat attendu.",
    )

    h1(doc, 6, "Travailler avec les canaux")
    lead(
        doc,
        "Un canal est une salle de discussion autour d’un sujet. On y entre pour lire, "
        "poser une question, partager un fichier ou suivre un projet.",
    )
    h2(doc, "Ouvrir un canal")
    numbered(
        doc,
        [
            "Dans la barre latérale, repérez la section **Canaux**.",
            "Cliquez sur le nom du canal souhaité, par exemple **#projet-orion**.",
            "Le nom du canal apparaît en haut, avec son sujet et ses membres. Les messages s’affichent au centre.",
            "Le canal actif est surligné en violet dans la liste.",
        ],
    )
    body(
        doc,
        "Le badge violet à droite d’un canal indique le nombre de messages non lus. "
        "Lorsque vous ouvrez le canal, ces messages sont considérés comme lus. Le badge "
        "disparaît alors de la liste.",
    )

    h2(doc, "Créer un canal")
    numbered(
        doc,
        [
            "Cliquez sur le **+** à droite du titre **Canaux**.",
            "La fenêtre **Créer un canal** s’ouvre.",
            "Saisissez un nom simple, en minuscules, sans espaces ni accents : par exemple `veille-marche`. Le nom est automatiquement mis en forme.",
            "Ajoutez une description courte : elle apparaîtra sous le nom du canal et aidera l’équipe à comprendre son objectif.",
            "Laissez le bouton **Canal privé** désactivé pour un canal visible par l’équipe, ou activez-le pour un canal réservé.",
            "Cliquez sur **Créer le canal**.",
        ],
    )
    body(
        doc,
        "Le nouveau canal apparaît immédiatement dans la liste, s’ouvre et affiche un "
        "message système qui rappelle sa création. Un message de bienvenue présente son "
        "objectif et le nombre de membres.",
    )
    figure(
        doc,
        "03-creer-canal.png",
        15.8,
        "La fenêtre de création d’un canal : nom, description et option privée.",
    )
    callout(
        doc,
        "À savoir dans cette version",
        "Un nouveau canal inclut automatiquement Nora et Sofia. Il n’existe pas encore "
        "d’écran pour ajouter ou retirer des membres après la création. Cette limite est "
        "volontaire : elle garde la démonstration simple et sans gestion de comptes.",
    )

    h2(doc, "Canal public ou canal privé ?")
    table(
        doc,
        ["Type", "Qui peut le voir ?", "Quand l’utiliser ?"],
        [
            ("Public", "Les membres de l’espace de travail.", "Annonces, projets transverses, vie d’équipe."),
            ("Privé", "Uniquement les personnes invitées.", "Sujets confidentiels, préparation d’un lancement, RH."),
        ],
        [3.5, 6.2, 7.3],
        font_size=9.3,
    )
    body(
        doc,
        "Le cadenas affiché à côté du nom confirme qu’un canal est privé. Dans cette "
        "démonstration, le statut est surtout visuel : il n’y a pas encore de contrôle "
        "d’accès par compte utilisateur.",
    )

    h1(doc, 7, "Utiliser les messages directs")
    lead(
        doc,
        "Le message direct est une conversation privée entre vous et une autre personne. "
        "Il ne s’affiche pas dans les canaux et ne crée pas de bruit pour le reste de l’équipe.",
    )
    h2(doc, "Ouvrir une conversation existante")
    numbered(
        doc,
        [
            "Dans la section **Messages directs**, cliquez sur une personne, par exemple **Léa Moreau**.",
            "La conversation s’ouvre avec son avatar, son rôle et son statut.",
            "L’onglet **Fichiers** affiche uniquement les documents échangés avec cette personne.",
            "Le composeur indique **Message à Léa** : vous savez immédiatement que vous êtes en privé.",
        ],
    )
    figure(
        doc,
        "05-message-direct.png",
        15.8,
        "Une conversation directe : en-tête, messages privés, fichier partagé et composeur.",
    )
    h2(doc, "Démarrer une nouvelle conversation")
    numbered(
        doc,
        [
            "Cliquez sur le **+** à droite de **Messages directs**, ou sur le crayon en haut de la barre latérale.",
            "La fenêtre **Nouveau message direct** affiche la liste des collègues.",
            "Utilisez le champ de recherche pour filtrer par nom, rôle ou équipe.",
            "Cliquez sur la personne souhaitée. La conversation s’ouvre immédiatement.",
        ],
    )
    body(
        doc,
        "Si une conversation existe déjà avec cette personne, l’application la rouvre au "
        "lieu d’en créer une deuxième. C’est le comportement attendu : un seul historique "
        "par personne.",
    )
    callout(
        doc,
        "Différence essentielle",
        "Un canal rassemble plusieurs personnes autour d’un sujet ; un message direct "
        "rassemble deux personnes autour d’une relation de travail. Le contenu et les "
        "fichiers ne sont pas partagés entre les deux.",
    )

    h1(doc, 8, "Envoyer un message et partager un fichier")
    lead(
        doc,
        "Le composeur se trouve en bas de la conversation. Il permet d’écrire du texte, "
        "d’ajouter des emojis, de mentionner quelqu’un et de joindre jusqu’à cinq fichiers.",
    )
    h2(doc, "Écrire et envoyer")
    numbered(
        doc,
        [
            "Cliquez dans la zone **Message dans #projet-orion** (ou **Message à Léa**).",
            "Tapez votre texte.",
            "Appuyez sur **Entrée** pour envoyer.",
            "Pour revenir à la ligne sans envoyer, utilisez **Maj + Entrée**.",
        ],
    )
    body(
        doc,
        "Le bouton violet avec une flèche fait la même chose que la touche Entrée. Il "
        "reste grisé tant que le message est vide et qu’aucun fichier n’est joint.",
    )
    h2(doc, "Mettre en forme le texte")
    table(
        doc,
        ["Pour obtenir…", "Tapez…", "Exemple"],
        [
            ("du texte en gras", "`**texte**`", "**important**"),
            ("du code ou un identifiant", "`` `texte` ``", "`preprod.bproo.app`"),
            ("un lien cliquable", "l’adresse complète", "https://example.com"),
            ("une mention", "@ suivi du prénom", "@Malik"),
        ],
        [5.5, 5.6, 5.9],
        font_size=9.4,
    )
    body(
        doc,
        "Une mention ne notifie pas encore la personne dans cette version : elle met son "
        "prénom en évidence pour attirer l’attention à la lecture. Les liens s’ouvrent "
        "dans un nouvel onglet du navigateur.",
    )
    h2(doc, "Ajouter un emoji ou une réaction")
    numbered(
        doc,
        [
            "Pour insérer un emoji dans votre texte, cliquez sur le visage souriant dans la barre d’outils du composeur.",
            "Choisissez un emoji dans la grille.",
            "Pour réagir à un message existant, survolez-le puis cliquez sur le visage souriant dans sa barre d’actions.",
            "Choisissez un emoji. La réaction apparaît sous le message avec un compteur.",
            "Cliquez sur une réaction existante pour l’ajouter ou la retirer.",
        ],
    )
    h2(doc, "Joindre un fichier")
    numbered(
        doc,
        [
            "Cliquez sur le **trombone** dans le composeur.",
            "Choisissez un ou plusieurs fichiers sur votre ordinateur.",
            "Les fichiers apparaissent dans une zone de préparation au-dessus du message. Vous pouvez encore les retirer avec le **×**.",
            "Ajoutez un texte si nécessaire, puis cliquez sur **Envoyer**.",
            "Le fichier apparaît dans la conversation, sous forme d’image ou de carte de document.",
        ],
    )
    body(
        doc,
        "Vous pouvez aussi glisser-déposer des fichiers directement sur la zone du "
        "composeur. Le dépôt ajoute les fichiers à la préparation ; il ne les envoie pas "
        "automatiquement. Il faut toujours confirmer avec le bouton Envoyer.",
    )
    h2(doc, "Règles et limites des fichiers")
    table(
        doc,
        ["Règle", "Valeur"],
        [
            ("Nombre de fichiers par message", "5 maximum"),
            ("Taille maximale par fichier", "10 Mo"),
            ("Taille maximale du message texte", "8 000 caractères"),
            ("Formats refusés", "Exécutables et scripts : .exe, .msi, .bat, .cmd, .ps1, .scr, .com, .jar, .vbs, .js, .html, .htm"),
            ("Formats courants acceptés", "Images, PDF, Word, Excel, CSV, Markdown, texte, archives ZIP…"),
            ("Stockage", "Dossier uploads/ de l’application"),
        ],
        [7.0, 10.0],
        font_size=9.2,
    )
    callout(
        doc,
        "Si l’envoi échoue",
        "Vérifiez d’abord la taille (10 Mo), le nombre (5) et le format. Un message "
        "d’erreur apparaît en bas à droite de l’écran et indique généralement la cause.",
        tone="green",
    )

    h1(doc, 9, "Répondre dans un fil de discussion")
    lead(
        doc,
        "Un fil sert à approfondir un message sans multiplier les messages dans le canal. "
        "Le canal garde une vue lisible ; le détail reste attaché au message d’origine.",
    )
    h2(doc, "Ouvrir un fil")
    numbered(
        doc,
        [
            "Repérez un message qui affiche **N réponses** sous son contenu, par exemple **4 réponses**.",
            "Cliquez sur ce compteur.",
            "Le panneau **Fil de discussion** s’ouvre à droite. Le message parent y est répété, suivi des réponses.",
            "Le compteur du message principal et le titre du panneau se mettent à jour automatiquement.",
        ],
    )
    h2(doc, "Répondre dans le fil")
    numbered(
        doc,
        [
            "Cliquez dans la zone **Répondre à Sofia…** en bas du panneau de droite.",
            "Tapez votre réponse.",
            "Appuyez sur **Entrée** ou cliquez sur la flèche violette.",
            "La réponse apparaît dans le panneau, sous les précédentes. Le nombre de réponses du message principal augmente.",
        ],
    )
    figure(
        doc,
        "01-vue-ensemble.png",
        14.8,
        "Le fil s’ouvre à droite du canal ; le message parent reste visible.",
    )
    h2(doc, "Fermer le fil")
    bullet(doc, "Cliquez sur le **×** en haut à droite du panneau.")
    bullet(doc, "Ou cliquez sur l’onglet **Fil** dans la barre des onglets.")
    bullet(doc, "Sur mobile, le fil occupe presque tout l’écran ; utilisez le **×** pour revenir au canal.")
    callout(
        doc,
        "Bonne pratique",
        "Utilisez le fil pour les questions de détail, les décisions et les échanges qui "
        "doivent rester liés à un message. Utilisez le canal pour une information "
        "nouvelle destinée à toute l’équipe.",
    )


def part_two_files(doc):
    h1(doc, 10, "Retrouver et utiliser les fichiers")
    lead(
        doc,
        "Bproo Team propose deux points d’entrée vers les fichiers : l’onglet **Fichiers** "
        "d’une conversation et la **bibliothèque globale** du rail gauche.",
    )
    h2(doc, "Les deux vues de fichiers")
    table(
        doc,
        ["Vue", "Comment l’ouvrir", "Ce qu’elle montre"],
        [
            ("Fichiers d’une conversation", "Ouvrir un canal ou un message direct, puis cliquer sur l’onglet **Fichiers**.", "Uniquement les fichiers de cette conversation, messages et fils compris."),
            ("Bibliothèque globale", "Cliquer sur l’icône dossier dans le rail gauche.", "Tous les fichiers de l’espace, avec un filtre par canal."),
        ],
        [5.2, 7.2, 4.6],
        font_size=9.1,
    )
    figure(
        doc,
        "04-fichiers.png",
        16.6,
        "La bibliothèque globale : statistiques, recherche, filtres, conversation et actions.",
    )
    h2(doc, "Lire le tableau des fichiers")
    bullet(doc, "**Fichier** : nom, type et taille. Une vignette remplace l’icône pour les images.")
    bullet(doc, "**Conversation** : canal ou message direct d’où provient le fichier.")
    bullet(doc, "**Partagé par** : la personne qui a envoyé le fichier.")
    bullet(doc, "**Date** : le jour du partage.")
    bullet(doc, "**Actions** : le bouton carré ouvre l’aperçu ; la flèche télécharge le fichier.")
    body(
        doc,
        "Les boutons **Tous**, **Images**, **PDF**, **Documents** et **Tableurs** filtrent "
        "la liste. Le menu à droite limite l’affichage à un canal ou à un message direct. "
        "Le champ de recherche cherche dans le nom du fichier et dans le nom de la conversation.",
    )
    h2(doc, "Ouvrir un aperçu")
    numbered(
        doc,
        [
            "Cliquez sur le nom du fichier ou sur l’icône d’aperçu à droite.",
            "Une fenêtre s’ouvre avec le nom, le type, la taille et l’auteur du fichier.",
            "Pour une image, l’aperçu s’affiche directement.",
            "Pour un PDF, le document s’affiche dans un lecteur intégré.",
            "Pour un fichier texte, CSV ou Markdown, le contenu s’affiche en texte.",
            "Pour les autres formats, une fiche propose le téléchargement.",
        ],
    )
    body(
        doc,
        "Le bouton **Télécharger** en haut à droite enregistre le fichier sur votre "
        "ordinateur. Il est aussi possible de cliquer sur la flèche de téléchargement "
        "directement dans la liste, sans ouvrir l’aperçu.",
    )
    callout(
        doc,
        "Un fichier de fil reste un fichier du canal",
        "Si vous joignez un document dans une réponse de fil, il apparaît aussi dans "
        "l’onglet Fichiers du canal et dans la bibliothèque globale. C’est normal : "
        "l’onglet Fichiers rassemble les messages et les fils.",
    )
    h2(doc, "Partager un fichier depuis la vue Fichiers")
    numbered(
        doc,
        [
            "Cliquez sur **Partager un fichier** en haut à droite.",
            "L’application revient à la conversation active et ouvre le sélecteur de fichiers.",
            "Choisissez le fichier, ajoutez un message, puis envoyez.",
        ],
    )
    body(
        doc,
        "Dans cette version, il n’est pas possible de supprimer un fichier depuis "
        "l’interface. Pour repartir d’une base propre, utilisez la procédure de "
        "réinitialisation du chapitre 14.",
    )

    h1(doc, 11, "Rechercher dans tout l’espace")
    lead(
        doc,
        "La recherche globale retrouve un message, un canal, une personne ou un nom de "
        "fichier, sans savoir dans quelle conversation il se trouve.",
    )
    h2(doc, "Ouvrir la recherche")
    bullet(doc, "Cliquez sur le champ **Rechercher** en haut de la barre latérale.")
    bullet(doc, "Ou appuyez sur la touche **/** lorsque vous n’êtes pas en train d’écrire.")
    bullet(doc, "Ou utilisez **Ctrl + K** (Windows) ou **Cmd + K** (Mac).")
    h2(doc, "Lire les résultats")
    body(
        doc,
        "Les résultats sont regroupés en **Conversations**, **Messages** et **Fichiers**. "
        "Chaque ligne indique le contexte : canal ou message direct, extrait du message, "
        "nom du fichier. Le terme recherché est surligné.",
    )
    numbered(
        doc,
        [
            "Tapez un mot dans le champ de recherche, par exemple `moodboard`.",
            "Utilisez les flèches **↑** et **↓** pour parcourir les résultats.",
            "Appuyez sur **Entrée** ou cliquez sur un résultat.",
            "Pour un message, l’application ouvre la conversation et fait défiler jusqu’au message concerné.",
            "Pour un fichier, elle ouvre la bibliothèque puis l’aperçu du fichier.",
        ],
    )
    body(
        doc,
        "La recherche porte sur le texte des messages, les noms de canaux, les noms des "
        "personnes et les noms de fichiers. Elle ne lit pas le contenu des PDF, des "
        "images ou des tableurs : pour retrouver une information à l’intérieur d’un "
        "document, ouvrez son aperçu ou téléchargez-le.",
    )
    callout(
        doc,
        "Astuce",
        "La recherche est particulièrement utile pour retrouver une décision ancienne : "
        "cherchez un mot du message, puis ouvrez le fil associé pour retrouver le contexte.",
    )

    h1(doc, 12, "Non-lus, activité, aide et profil")
    lead(
        doc,
        "Ces petits repères vous aident à savoir ce qui s’est passé et à retrouver votre chemin.",
    )
    h2(doc, "Les messages non lus")
    body(
        doc,
        "Un badge violet avec un nombre apparaît à droite d’un canal ou d’un message "
        "direct. Il additionne les messages et les réponses arrivés depuis votre dernière "
        "ouverture. Ouvrir la conversation remet le compteur à zéro. L’icône Activité "
        "affiche le total de l’espace, avec un plafond visuel **9+**.",
    )
    h2(doc, "Le panneau Activité")
    numbered(
        doc,
        [
            "Cliquez sur l’icône en forme de signal dans le rail gauche.",
            "Le panneau **Activité** liste les derniers messages et réponses de l’espace.",
            "Cliquez sur une ligne pour ouvrir la conversation correspondante.",
            "Cliquez sur le **×** ou en dehors du panneau pour le fermer.",
        ],
    )
    h2(doc, "L’aide et le profil")
    bullet(doc, "L’icône **?** rappelle les raccourcis essentiels : Entrée, Maj + Entrée, / et Échap.")
    bullet(doc, "Le menu de l’espace, en haut de la barre latérale, affiche le nom de l’équipe et le plan.")
    bullet(doc, "Le bouton **Inviter un coéquipier** copie le lien de l’application.")
    bullet(doc, "Votre profil en bas de la barre latérale indique votre nom, votre rôle et votre statut.")
    body(
        doc,
        "Cette version ne propose pas encore d’écran de préférences, de changement de "
        "statut ou de gestion de compte. Les informations affichées viennent des données "
        "de démonstration.",
    )

    h1(doc, 13, "Utiliser Bproo Team sur mobile")
    lead(
        doc,
        "Sur un écran étroit, l’interface se simplifie : la barre latérale devient un "
        "menu latéral et le fil de discussion s’affiche en plein écran.",
    )
    numbered(
        doc,
        [
            "Ouvrez la même adresse dans le navigateur de votre téléphone, sur le même réseau local.",
            "La conversation occupe l’écran. Le bouton avec une bulle, à gauche du nom du canal, ouvre la navigation.",
            "Choisissez un canal ou un message direct dans le menu.",
            "Le bouton **×** en haut du menu, ou un appui sur le fond assombri, referme la navigation.",
            "Pour répondre dans un fil, ouvrez-le : il prend tout l’écran. Fermez-le avec le **×**.",
        ],
    )
    figure(
        doc,
        "06-mobile.png",
        7.6,
        "Vue mobile : le contenu reste lisible, le composeur reste accessible en bas.",
    )
    callout(
        doc,
        "Accès depuis un téléphone",
        "Le serveur écoute uniquement sur `127.0.0.1`. En l’état, l’adresse fonctionne "
        "sur l’ordinateur où le serveur tourne, pas depuis un autre appareil. Pour un "
        "usage multi-appareils, il faudrait modifier la configuration réseau et ajouter "
        "une authentification, ce qui sort du cadre de cette démonstration.",
    )


def part_three(doc):
    part_banner(
        doc,
        "Partie 3",
        "Administration et dépannage",
        "Relancer, sauvegarder, réinitialiser et comprendre les limites de la démonstration.",
    )

    h1(doc, 14, "Arrêter, relancer, sauvegarder, réinitialiser")
    lead(
        doc,
        "Bproo Team est volontairement simple à administrer : un dossier, un fichier de "
        "données et un dossier de fichiers. Aucune base de données ni aucun service "
        "externe n’est nécessaire.",
    )
    h2(doc, "Arrêter proprement")
    numbered(
        doc,
        [
            "Revenez dans la fenêtre PowerShell qui exécute `npm start`.",
            "Appuyez sur **Ctrl + C**.",
            "Si le système demande confirmation, tapez **O** puis Entrée.",
            "Le navigateur peut rester ouvert : la page ne pourra simplement plus envoyer de messages.",
        ],
    )
    h2(doc, "Relancer")
    numbered(
        doc,
        [
            "Ouvrez PowerShell.",
            "Tapez `cd D:\\documents\\deepseek-harness\\default-workspace\\bproo-team` puis Entrée.",
            "Tapez `npm start` puis Entrée.",
            "Attendez l’adresse affichée, puis ouvrez **http://127.0.0.1:4173/** dans le navigateur.",
        ],
    )
    body(
        doc,
        "Le serveur recharge automatiquement les données existantes. Les messages, "
        "fichiers et canaux créés avant l’arrêt sont conservés.",
    )
    h2(doc, "Où sont les données ?")
    table(
        doc,
        ["Élément", "Chemin", "Remarque"],
        [
            ("Messages, canaux, réponses", "bproo-team/data/store.json", "Fichier JSON lisible ; à sauvegarder."),
            ("Fichiers téléversés", "bproo-team/uploads/", "Copie physique des pièces jointes."),
            ("Fichiers d’exemple", "bproo-team/public/sample-files/", "PDF, SVG, CSV, XLSX et Markdown de démonstration."),
            ("Code du serveur", "bproo-team/server.js", "À ne modifier que si vous savez ce que vous faites."),
            ("Interface", "bproo-team/public/", "HTML, CSS, JavaScript et images."),
        ],
        [5.2, 7.0, 4.8],
        font_size=8.8,
    )
    h2(doc, "Sauvegarder")
    numbered(
        doc,
        [
            "Arrêtez le serveur avec **Ctrl + C**.",
            "Copiez le dossier `bproo-team` complet vers un disque de sauvegarde.",
            "Pour restaurer, replacez le dossier au même endroit et relancez `npm start`.",
        ],
    )
    body(
        doc,
        "Si vous ne copiez que `store.json`, les messages seront restaurés mais les "
        "fichiers téléversés manqueront. Copiez toujours `data/` et `uploads/` ensemble.",
    )
    h2(doc, "Réinitialiser les données de démonstration")
    callout(
        doc,
        "Opération destructive",
        "Cette procédure efface les messages, canaux et fichiers que vous avez ajoutés. "
        "Elle ne touche pas aux fichiers d’exemple du dossier public/sample-files. "
        "Faites une sauvegarde avant si vous voulez conserver votre travail.",
    )
    numbered(
        doc,
        [
            "Arrêtez le serveur avec **Ctrl + C**.",
            "Dans le dossier `bproo-team`, supprimez le fichier `data/store.json`.",
            "Facultativement, videz le dossier `uploads/` des fichiers que vous avez ajoutés.",
            "Relancez `npm start`. L’application recrée automatiquement les données d’exemple.",
        ],
    )
    body(
        doc,
        "Le nouveau jeu de données contient 7 personnes, 6 canaux, 4 messages directs, "
        "28 messages et les fichiers d’exemple. L’application s’ouvre à nouveau sur "
        "#projet-orion.",
    )


def troubleshooting(doc):
    h1(doc, 15, "Problèmes fréquents et solutions")
    lead(
        doc,
        "La plupart des incidents viennent d’un serveur arrêté, d’une adresse incorrecte "
        "ou d’un fichier trop lourd. Utilisez ce tableau avant de modifier quoi que ce soit.",
    )
    table(
        doc,
        ["Symptôme", "Cause probable", "Solution"],
        [
            ("La page reste blanche ou affiche « site inaccessible ».", "Le serveur n’est pas démarré, ou la fenêtre PowerShell a été fermée.", "Relancez `npm start` dans le dossier `bproo-team`, puis rechargez la page."),
            ("Le message « Le serveur ne répond pas » apparaît.", "Le serveur a été arrêté pendant l’utilisation.", "Relancez le serveur et rechargez la page. Les données déjà enregistrées sont conservées."),
            ("Le port 4173 est déjà utilisé.", "Une autre instance de Bproo Team tourne déjà.", "Ouvrez l’instance existante à l’adresse habituelle, ou arrêtez l’autre terminal avec Ctrl + C."),
            ("Un fichier ne s’ajoute pas.", "Fichier de plus de 10 Mo, plus de 5 fichiers, ou format bloqué.", "Réduisez la taille ou le nombre, choisissez un format courant, puis réessayez."),
            ("Le bouton Envoyer reste grisé.", "Le message est vide et aucun fichier n’est joint.", "Tapez du texte ou ajoutez un fichier."),
            ("Un fichier a disparu de la liste.", "Le fichier a peut-être été supprimé du dossier uploads, ou les données ont été réinitialisées.", "Vérifiez `uploads/` et `data/store.json`. Restaurez votre sauvegarde si nécessaire."),
            ("Les messages ne se mettent pas à jour dans un autre onglet.", "La synchronisation Socket.IO est interrompue ou l’onglet est hors ligne.", "Rechargez l’onglet. Vérifiez que le serveur tourne toujours."),
            ("Impossible d’ouvrir l’adresse depuis un autre appareil.", "Le serveur écoute uniquement sur 127.0.0.1.", "C’est attendu. Utilisez l’application sur l’ordinateur qui héberge le serveur."),
            ("Les données ont été perdues après un redémarrage.", "Le fichier `data/store.json` a été supprimé ou déplacé.", "Restaurez la sauvegarde de `data/` et `uploads/`, puis relancez."),
            ("Le texte contient des caractères étranges.", "Le fichier a été ouvert ou enregistré dans un mauvais encodage.", "Utilisez UTF-8 pour les fichiers texte et ne modifiez pas `app.js` avec un éditeur ANSI."),
        ],
        [5.2, 5.5, 6.3],
        font_size=8.7,
    )
    h2(doc, "Vérifier rapidement que tout va bien")
    numbered(
        doc,
        [
            "Ouvrez **http://127.0.0.1:4173/api/health** dans le navigateur.",
            "Vous devez voir un petit texte JSON avec `\"ok\": true` et `\"app\": \"Bproo Team\"`.",
            "Si cette adresse ne répond pas, le problème vient du serveur, pas de l’interface.",
        ],
    )
    callout(
        doc,
        "Ne modifiez pas les données à la main",
        "Le fichier `store.json` est lisible, mais une erreur de syntaxe peut empêcher "
        "l’application de démarrer. Pour une modification importante, préférez une "
        "sauvegarde et un retour à la démonstration.",
    )


def limitations(doc):
    h1(doc, 16, "Limites de cette version")
    lead(
        doc,
        "Bproo Team est une démonstration locale complète pour découvrir le fonctionnement "
        "d’une messagerie d’équipe. Certaines fonctions d’un produit de production ne sont "
        "pas encore présentes ; voici la liste honnête.",
    )
    table(
        doc,
        ["Fonction absente", "Conséquence", "Contournement dans la démonstration"],
        [
            ("Comptes et mots de passe", "Tout le monde utilise le profil de Nora.", "Utiliser l’application comme un poste de démonstration."),
            ("Gestion des membres d’un canal", "Un nouveau canal contient Nora et Sofia.", "Créer le canal, puis considérer les membres comme définis dans les données."),
            ("Suppression ou modification d’un message", "Un message envoyé reste dans l’historique.", "Réinitialiser les données pour repartir de zéro."),
            ("Suppression ou renommage d’un canal", "Le canal reste dans la liste.", "Réinitialiser ou modifier les données avec précaution."),
            ("Notifications système", "Aucune alerte Windows ou mobile.", "Garder l’onglet ouvert et surveiller les badges."),
            ("Recherche dans le contenu des fichiers", "Seuls les noms de fichiers sont cherchés.", "Ouvrir l’aperçu ou télécharger le document."),
            ("Accès multi-ordinateurs", "L’adresse ne fonctionne que sur ce poste.", "Utiliser l’application sur la machine serveur."),
            ("Chiffrement et authentification réseau", "Le serveur est prévu pour un usage local.", "Ne pas exposer le port à Internet."),
        ],
        [5.4, 5.5, 6.1],
        font_size=8.8,
    )
    callout(
        doc,
        "Ce qui fonctionne déjà",
        "Canaux, messages directs, création de canal, messages, réactions, fils, "
        "téléversement, aperçu, téléchargement, recherche, compteurs de non-lus, "
        "synchronisation entre onglets et affichage mobile.",
        tone="green",
    )
    h2(doc, "Sécurité et confidentialité")
    body(
        doc,
        "L’application n’ouvre aucun compte distant et n’envoie pas les messages à un "
        "service tiers. Elle écoute sur `127.0.0.1`, ce qui la rend accessible uniquement "
        "depuis cet ordinateur. En revanche, elle ne fournit ni chiffrement, ni "
        "authentification, ni gestion fine des droits : elle ne doit pas être exposée "
        "directement à Internet.",
    )
    body(
        doc,
        "Les fichiers envoyés sont stockés en clair dans `uploads/`. Si vous utilisez "
        "des documents sensibles, protégez le dossier par les droits Windows et "
        "sauvegardez-le sur un support maîtrisé.",
    )


def annexes(doc):
    part_banner(
        doc,
        "Annexes",
        "Aide-mémoire",
        "Raccourcis, glossaire et parcours de prise en main en une page.",
    )
    h1(doc, None, "Raccourcis et gestes essentiels")
    table(
        doc,
        ["Action", "Raccourci ou geste", "Résultat"],
        [
            ("Envoyer un message", "Entrée", "Envoie le contenu du composeur."),
            ("Nouvelle ligne sans envoyer", "Maj + Entrée", "Ajoute un retour à la ligne."),
            ("Ouvrir la recherche", "/", "Ouvre la recherche globale."),
            ("Ouvrir la recherche (variante)", "Ctrl + K ou Cmd + K", "Ouvre la recherche globale."),
            ("Fermer une fenêtre, un fil ou un menu", "Échap", "Ferme l’élément ouvert."),
            ("Ouvrir un fil", "Cliquer sur « N réponses » ou sur l’icône de réponse", "Affiche le panneau de droite."),
            ("Réagir", "Survoler le message, puis visage souriant", "Ouvre la grille d’emojis."),
            ("Joindre un fichier", "Trombone", "Ouvre le sélecteur de fichiers."),
            ("Aperçu d’un fichier", "Cliquer sur son nom", "Ouvre la fenêtre d’aperçu."),
            ("Télécharger", "Flèche vers le bas", "Enregistre le fichier sur le disque."),
        ],
        [6.2, 6.0, 4.8],
        font_size=8.9,
    )

    h1(doc, None, "Glossaire")
    table(
        doc,
        ["Terme", "Définition"],
        [
            ("Aperçu", "Fenêtre qui montre un fichier sans le télécharger."),
            ("Avatar", "Petit cercle ou carré avec les initiales d’une personne."),
            ("Canal", "Espace de discussion autour d’un sujet, précédé de #."),
            ("Composeur", "Zone en bas de la conversation où l’on écrit et joint des fichiers."),
            ("Fil", "Ensemble des réponses attachées à un message parent."),
            ("Fichier", "Document, image, tableur ou archive partagé dans un message."),
            ("Mention", "Prénom précédé de @, mis en évidence dans un message."),
            ("Message direct", "Conversation privée entre deux personnes."),
            ("Non-lu", "Message arrivé depuis la dernière ouverture de la conversation."),
            ("Réaction", "Emoji ajouté à un message avec un compteur."),
            ("Serveur local", "Programme qui fait fonctionner l’application sur cet ordinateur."),
            ("Socket.IO", "Mécanisme qui met à jour les fenêtres en temps réel."),
        ],
        [4.2, 12.8],
        font_size=9.0,
    )

    h1(doc, None, "Parcours de prise en main en 10 minutes")
    numbered(
        doc,
        [
            "Ouvrir l’application et lire le message de bienvenue du canal #projet-orion.",
            "Ouvrir le fil du message de Sofia et lire les quatre réponses.",
            "Écrire une réponse dans le fil, puis la relire.",
            "Revenir au canal et ouvrir l’onglet Fichiers.",
            "Ouvrir l’aperçu du brief PDF, puis le refermer.",
            "Revenir à la conversation et envoyer un message avec une image.",
            "Cliquer sur l’icône dossier du rail pour voir la bibliothèque globale.",
            "Utiliser la recherche avec le mot « moodboard ».",
            "Créer un canal nommé `veille-marche` avec une description.",
            "Ouvrir un message direct avec Léa et envoyer un bonjour.",
        ],
    )
    callout(
        doc,
        "Vous êtes autonome",
        "Si vous savez faire ces dix actions, vous savez utiliser l’essentiel de Bproo Team. "
        "Le reste de la notice sert de référence pour les cas particuliers.",
        tone="green",
    )
    closing = doc.add_paragraph()
    closing.paragraph_format.space_before = Pt(20)
    closing.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = closing.add_run("Bproo Team  ·  Notice d’utilisation et de fonctionnement  ·  Version 1.0")
    r.font.size = Pt(8.5)
    r.italic = True
    r.font.color.rgb = RGBColor(0x8E, 0x95, 0xA8)


def build():
    doc = Document()
    style_document(doc)
    add_header_footer(doc)
    cover(doc)
    welcome_and_toc(doc)
    quick_start(doc)
    part_one(doc)
    part_one_screen(doc)
    part_one_architecture(doc)
    part_two(doc)
    part_two_files(doc)
    part_three(doc)
    troubleshooting(doc)
    limitations(doc)
    annexes(doc)

    # Document properties
    props = doc.core_properties
    props.title = "Bproo Team — Notice d’utilisation et de fonctionnement"
    props.subject = "Guide du débutant pour la messagerie d’équipe Bproo Team"
    props.author = "Bproo Studio"
    props.keywords = "Bproo Team, messagerie, canaux, fils, fichiers, notice"
    props.comments = "Documentation de démonstration — version 1.0"
    props.category = "Documentation utilisateur"

    doc.save(OUT_DOCX)
    print("DOCX written:", OUT_DOCX, OUT_DOCX.stat().st_size)


if __name__ == "__main__":
    build()
