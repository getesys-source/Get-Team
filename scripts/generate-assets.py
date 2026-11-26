#!/usr/bin/env python3
# Génère les fichiers d'exemple de Bproo Team (sans dépendance réseau).
from pathlib import Path
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "sample-files"
OUT.mkdir(parents=True, exist_ok=True)


def pdf_escape(text: str) -> bytes:
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)").encode("cp1252", "replace")


class Pdf:
    def __init__(self):
        self.objects = []

    def add(self, body: bytes) -> int:
        self.objects.append(body)
        return len(self.objects)

    def stream(self, commands: bytes) -> bytes:
        return b"<< /Length %d >>\nstream\n" % len(commands) + commands + b"\nendstream"

    def write(self, path: Path):
        out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
        offsets = [0]
        for index, body in enumerate(self.objects, start=1):
            offsets.append(len(out))
            out += b"%d 0 obj\n" % index + body + b"\nendobj\n"
        xref = len(out)
        out += b"xref\n0 %d\n" % (len(self.objects) + 1)
        out += b"0000000000 65535 f \n"
        for offset in offsets[1:]:
            out += b"%010d 00000 n \n" % offset
        out += b"trailer\n<< /Size %d /Root 1 0 R /Info 9 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(self.objects) + 1, xref)
        path.write_bytes(out)


def make_brief_pdf():
    content_cover = b"""
0.027 0.043 0.086 rg
0 0 595 842 re f
0.545 0.361 0.965 rg
0 0 595 10 re f
0.784 0.714 0.996 rg
54 716 86 4 re f
BT
/F2 11 Tf
0.784 0.714 0.996 rg
54 756 Td
(BPROO STUDIO  /  DOCUMENT DE TRAVAIL) Tj
ET
BT
/F2 34 Tf
1 1 1 rg
54 650 Td
(Lancement Orion) Tj
/F2 22 Tf
0 -38 Td
(Le nouvel espace de travail Bproo) Tj
ET
BT
/F1 13 Tf
0.75 0.76 0.83 rg
54 560 Td
(Un brief clair pour une equipe alignee.) Tj
0 -23 Td
(Objectif : faire de Bproo Team le point de depart) Tj
0 -19 Td
(des equipes qui veulent avancer ensemble.) Tj
ET
0.043 0.063 0.121 rg
54 300 487 150 re f
0.545 0.361 0.965 rg
54 300 6 150 re f
BT
/F2 12 Tf
0.784 0.714 0.996 rg
72 406 Td
(POINT DE SITUATION) Tj
ET
BT
/F1 11 Tf
0.85 0.85 0.91 rg
72 376 Td
(J-15 avant l'annonce publique) Tj
0 -22 Td
(3 sujets a verrouiller cette semaine) Tj
0 -22 Td
(Une narration simple, un parcours de demo fluide,) Tj
0 -18 Td
(une communication interne impeccable.) Tj
ET
BT
/F1 9 Tf
0.55 0.57 0.65 rg
54 66 Td
(Bproo Team  /  Novembre 2026  /  Usage interne) Tj
ET
"""

    content_page = b"""
BT
/F2 11 Tf
0.545 0.361 0.965 rg
54 780 Td
(01  /  POSITIONNEMENT) Tj
ET
BT
/F2 24 Tf
0.06 0.08 0.14 rg
54 728 Td
(Un espace de travail qui reste simple) Tj
ET
0.90 0.91 0.94 RG
54 704 m
541 704 l S
BT
/F1 11 Tf
0.20 0.22 0.28 rg
54 660 Td
(Notre promesse tient en une phrase : Bproo Team aide les equipes) Tj
0 -20 Td
(a passer des idees aux decisions, sans ajouter de complexite.) Tj
0 -38 Td
(Nous ne vendons pas un outil de plus. Nous proposons un lieu) Tj
0 -20 Td
(ou le travail collectif devient lisible, chaleureux et efficace.) Tj
0 -38 Td
(Le lancement doit rendre cette promesse evidente en moins) Tj
0 -20 Td
(de trente secondes : un canal, un message, une reponse, un fichier.) Tj
ET
0.545 0.361 0.965 rg
54 352 4 82 re f
BT
/F2 12 Tf
0.12 0.14 0.20 rg
72 410 Td
(A retenir) Tj
ET
BT
/F1 10 Tf
0.27 0.29 0.35 rg
72 386 Td
(La narration doit rester concrete. Pas de jargon, pas de promesse) Tj
0 -17 Td
(abstraite. On montre une equipe qui avance, tout simplement.) Tj
ET
BT
/F2 11 Tf
0.545 0.361 0.965 rg
54 266 Td
(02  /  TROIS PRIORITES) Tj
ET
BT
/F2 12 Tf
0.06 0.08 0.14 rg
54 232 Td
(1. Rendre la navigation evidente) Tj
ET
BT
/F1 10 Tf
0.30 0.32 0.38 rg
54 212 Td
(Canaux, messages directs, fichiers : chaque objet a une place claire.) Tj
ET
BT
/F2 12 Tf
0.06 0.08 0.14 rg
54 178 Td
(2. Montrer la conversation dans le produit) Tj
ET
BT
/F1 10 Tf
0.30 0.32 0.38 rg
54 158 Td
(Un vrai message, un vrai fil, un vrai fichier partage.) Tj
ET
BT
/F2 12 Tf
0.06 0.08 0.14 rg
54 124 Td
(3. Garder une porte ouverte) Tj
ET
BT
/F1 10 Tf
0.30 0.32 0.38 rg
54 104 Td
(Inviter, creer un canal, retrouver une ressource en quelques secondes.) Tj
ET
BT
/F1 8.5 Tf
0.55 0.57 0.65 rg
54 44 Td
(Bproo Team  /  Brief de lancement Orion  /  page 2) Tj
ET
"""

    pdf = Pdf()
    catalog_num = pdf.add(b"<< /Type /Catalog /Pages 2 0 R >>")
    pages_num = pdf.add(b"<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>")
    page1_num = pdf.add(b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 7 0 R >>")
    page2_num = pdf.add(b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 8 0 R >>")
    pdf.add(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")
    pdf.add(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>")
    pdf.add(pdf.stream(content_cover))
    pdf.add(pdf.stream(content_page))
    pdf.add(b"<< /Title (Brief de lancement Orion) /Author (Bproo Studio) /Creator (Bproo Team) >>")
    pdf.write(OUT / "Brief-lancement-Orion.pdf")


def make_moodboard():
    svg = r'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#070B16"/>
      <stop offset="0.55" stop-color="#0C1222"/>
      <stop offset="1" stop-color="#121129"/>
    </linearGradient>
    <linearGradient id="violet" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#A78BFA"/>
      <stop offset="1" stop-color="#6D28D9"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#8B5CF6" stop-opacity="0.42"/>
      <stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/>
    </radialGradient>
    <filter id="soft" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="38"/>
    </filter>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M40 0H0V40" fill="none" stroke="#A78BFA" stroke-opacity="0.055"/>
    </pattern>
    <style>
      text { font-family: "Segoe UI", "Helvetica Neue", Arial, sans-serif; }
      .label { font-size: 12px; letter-spacing: 3px; font-weight: 700; }
      .small { font-size: 12px; fill: #8B93A9; }
      .title { font-size: 92px; font-weight: 800; letter-spacing: -5px; fill: #F5F2FF; }
      .sub { font-size: 20px; fill: #C4B5FD; letter-spacing: 0.4px; }
      .meta { font-size: 12px; fill: #69728A; letter-spacing: 1.5px; }
      .swatch-label { font-size: 11px; fill: #A6AEC2; letter-spacing: 1px; }
    </style>
  </defs>

  <rect width="1200" height="800" fill="url(#bg)"/>
  <rect width="1200" height="800" fill="url(#grid)"/>
  <circle cx="930" cy="185" r="250" fill="url(#glow)" filter="url(#soft)"/>
  <circle cx="1080" cy="620" r="200" fill="#4C1D95" opacity="0.22" filter="url(#soft)"/>

  <g opacity="0.95">
    <rect x="58" y="54" width="1084" height="1" fill="#A78BFA" fill-opacity="0.16"/>
    <text x="58" y="92" class="label" fill="#C4B5FD">BPROO STUDIO  /  DIRECTION ARTISTIQUE</text>
    <text x="1142" y="92" text-anchor="end" class="meta">ORION  /  2026</text>
  </g>

  <g>
    <text x="58" y="280" class="title">ORION</text>
    <text x="62" y="326" class="sub">Un espace de travail qui reste simple.</text>
    <text x="62" y="362" class="small" fill="#8B93A9">Identité · produit · lancement</text>
  </g>

  <g transform="translate(790 230)">
    <rect x="0" y="0" width="300" height="300" rx="64" fill="url(#violet)" opacity="0.16"/>
    <rect x="24" y="24" width="252" height="252" rx="52" fill="#0B1020" stroke="#A78BFA" stroke-opacity="0.35"/>
    <path d="M112 92h53c29 0 47 14 47 39 0 14-7 25-18 32 15 7 23 19 23 36 0 29-19 44-51 44h-54V92zm36 28v32h19c11 0 18-7 18-17s-7-15-18-15h-19zm0 59v34h22c11 0 18-7 18-17s-7-17-18-17h-22z" fill="#F5F2FF"/>
    <circle cx="216" cy="96" r="13" fill="#C4B5FD"/>
    <text x="150" y="276" text-anchor="middle" class="label" fill="#C4B5FD" font-size="10">BPROO MARK</text>
  </g>

  <g transform="translate(58 470)">
    <text x="0" y="0" class="label" fill="#69728A">PALETTE FONDAMENTALE</text>
    <g transform="translate(0 26)">
      <rect width="132" height="86" rx="14" fill="#070B16" stroke="#A78BFA" stroke-opacity="0.16"/>
      <rect y="86" width="132" height="0.5" fill="#A78BFA" opacity="0.2"/>
      <text x="14" y="110" class="swatch-label">BLEU NUIT</text>
      <text x="14" y="128" class="meta">#070B16</text>
    </g>
    <g transform="translate(146 26)">
      <rect width="132" height="86" rx="14" fill="#0D1424" stroke="#A78BFA" stroke-opacity="0.16"/>
      <text x="14" y="110" class="swatch-label">SURFACE</text>
      <text x="14" y="128" class="meta">#0D1424</text>
    </g>
    <g transform="translate(292 26)">
      <rect width="132" height="86" rx="14" fill="#8B5CF6"/>
      <text x="14" y="110" class="swatch-label" fill="#F5F2FF">VIOLET BPROO</text>
      <text x="14" y="128" class="meta" fill="#EDE9FE">#8B5CF6</text>
    </g>
    <g transform="translate(438 26)">
      <rect width="132" height="86" rx="14" fill="#C4B5FD"/>
      <text x="14" y="110" class="swatch-label" fill="#1D1633">LILAS</text>
      <text x="14" y="128" class="meta" fill="#3B2D63">#C4B5FD</text>
    </g>
    <g transform="translate(584 26)">
      <rect width="132" height="86" rx="14" fill="#F472B6"/>
      <text x="14" y="110" class="swatch-label" fill="#2A0B19">ACCENT CHAUD</text>
      <text x="14" y="128" class="meta" fill="#4A1730">#F472B6</text>
    </g>
    <g transform="translate(730 26)">
      <rect width="132" height="86" rx="14" fill="#34D399"/>
      <text x="14" y="110" class="swatch-label" fill="#06281E">SUCCÈS</text>
      <text x="14" y="128" class="meta" fill="#0E4938">#34D399</text>
    </g>
  </g>

  <g transform="translate(58 700)">
    <line x1="0" y1="0" x2="1084" y2="0" stroke="#A78BFA" stroke-opacity="0.16"/>
    <text x="0" y="34" class="meta">MOTS-CLÉS  ·  CLAIR  ·  CHALEUREUX  ·  PRÉCIS  ·  HUMAIN</text>
    <text x="1084" y="34" text-anchor="end" class="meta">MOODBOARD 01  /  BPROO TEAM</text>
  </g>

  <g opacity="0.5">
    <circle cx="852" cy="598" r="2" fill="#C4B5FD"/>
    <circle cx="900" cy="626" r="2" fill="#C4B5FD"/>
    <circle cx="950" cy="590" r="2" fill="#C4B5FD"/>
    <path d="M852 598 L900 626 L950 590" stroke="#C4B5FD" stroke-width="1" fill="none" stroke-opacity="0.25"/>
  </g>
</svg>'''
    (OUT / "Moodboard-Orion.svg").write_text(svg, encoding="utf-8")


def make_logo():
    svg = r'''<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#A78BFA"/>
      <stop offset="1" stop-color="#6D28D9"/>
    </linearGradient>
    <filter id="s" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#4C1D95" flood-opacity="0.5"/>
    </filter>
  </defs>
  <rect width="512" height="512" rx="128" fill="#070B16"/>
  <rect x="88" y="88" width="336" height="336" rx="96" fill="url(#g)" filter="url(#s)"/>
  <path d="M190 150h70c42 0 68 20 68 54 0 19-9 34-24 44 20 9 31 26 31 50 0 40-26 60-69 60h-76V150zm47 38v44h26c15 0 25-9 25-23s-10-21-25-21h-26zm0 81v48h30c16 0 26-9 26-24s-10-24-26-24h-30z" fill="#F8F7FF"/>
  <circle cx="338" cy="156" r="18" fill="#DDD6FE"/>
</svg>'''
    (OUT / "Bproo-mark.svg").write_text(svg, encoding="utf-8")


def make_csv():
    content = """Tâche;Responsable;Début;Fin;Statut;Priorité
Finaliser la narration de la landing;Nora;02/11/2026;04/11/2026;En cours;Haute
Intégrer la nouvelle palette;Malik;03/11/2026;05/11/2026;En cours;Haute
Valider le moodboard final;Léa;02/11/2026;03/11/2026;Terminé;Haute
Préparer le parcours de démo;Malik;04/11/2026;07/11/2026;À faire;Haute
Rédiger la newsletter de lancement;Thomas;05/11/2026;08/11/2026;À faire;Moyenne
Relire le brief Orion;Sofia;02/11/2026;04/11/2026;En cours;Moyenne
Préparer les visuels sociaux;Léa;06/11/2026;09/11/2026;À faire;Moyenne
Organiser le webinar;Thomas;07/11/2026;12/11/2026;À faire;Basse
Mettre à jour la page carrières;Hugo;10/11/2026;12/11/2026;À faire;Basse
"""
    (OUT / "Planning-lancement-Q4.csv").write_text(content, encoding="utf-8-sig")


def make_markdown():
    content = """# Atelier design — compte-rendu

**Date :** lundi 3 novembre 2026  
**Participants :** Léa, Nora, Malik, Hugo, Sofia  
**Durée :** 1 h 30

## Objectif

Aligner l'équipe sur la direction artistique du lancement Orion et identifier
les trois pistes à présenter à la revue de vendredi.

## Ce qui ressort

1. **La simplicité est notre signature.** L'interface doit se comprendre sans
   tutoriel. Une action principale par écran.
2. **Le violet doit rester un accent.** Il guide l'attention ; il ne remplace
   pas la profondeur du bleu nuit.
3. **Les fichiers sont des objets de premier plan.** Ils doivent être visibles
   dans la conversation et retrouvables dans une bibliothèque commune.

## Décisions

- Retenir la variante 2 du logo pour les petits formats.
- Conserver le contraste actuel pour respecter les critères d'accessibilité.
- Tester une page de contenu plus éditoriale avant la fin du mois.

## Prochaines étapes

| Sujet | Responsable | Échéance |
| --- | --- | --- |
| Finaliser le moodboard | Léa | 5 novembre |
| Intégrer les tokens de couleur | Malik | 6 novembre |
| Rédiger la narration de la landing | Nora | 7 novembre |
| Préparer la revue finale | Sofia | 8 novembre |

> « On ne cherche pas à impressionner. On cherche à donner envie de travailler
> ensemble. » — Nora

"""
    (OUT / "Compte-rendu-atelier-design.md").write_text(content, encoding="utf-8")


def make_xlsx():
    wb = Workbook()
    ws = wb.active
    ws.title = "Budget"
    ws.sheet_view.showGridLines = False

    violet = "8B5CF6"
    deep = "0B1020"
    lilac = "EDE9FE"
    soft = "F5F3FF"
    muted = "6B7280"

    ws.merge_cells("A1:F1")
    ws["A1"] = "BUDGET CAMPAGNE — LANCEMENT ORION"
    ws["A1"].font = Font(name="Segoe UI", size=18, bold=True, color="FFFFFF")
    ws["A1"].fill = PatternFill("solid", fgColor=deep)
    ws["A1"].alignment = Alignment(vertical="center")
    ws.row_dimensions[1].height = 44

    ws.merge_cells("A2:F2")
    ws["A2"] = "Bproo Studio · Novembre 2026 · Enveloppe validée : 18 000 €"
    ws["A2"].font = Font(name="Segoe UI", size=10, color=lilac)
    ws["A2"].fill = PatternFill("solid", fgColor=deep)
    ws.row_dimensions[2].height = 24

    headers = ["Poste", "Responsable", "Budget prévu", "Dépensé", "Restant", "Statut"]
    for col, header in enumerate(headers, start=1):
        cell = ws.cell(row=4, column=col, value=header)
        cell.font = Font(name="Segoe UI", size=10, bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor=violet)
        cell.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[4].height = 28

    rows = [
        ("Site & landing", "Malik", 3200, 1450, "En cours"),
        ("Production vidéo", "Léa", 4800, 2100, "En cours"),
        ("Webinar", "Thomas", 6000, 0, "Planifié"),
        ("Partenariats", "Sofia", 4000, 1200, "En cours"),
        ("Social & display", "Thomas", 2400, 800, "Planifié"),
        ("Imprévus", "Sofia", 1600, 0, "Réserve"),
    ]

    for index, (poste, owner, budget, spent, status) in enumerate(rows, start=5):
        ws.cell(row=index, column=1, value=poste)
        ws.cell(row=index, column=2, value=owner)
        ws.cell(row=index, column=3, value=budget).number_format = '#,##0 €'
        ws.cell(row=index, column=4, value=spent).number_format = '#,##0 €'
        ws.cell(row=index, column=5, value=f"=C{index}-D{index}").number_format = '#,##0 €'
        ws.cell(row=index, column=6, value=status)
        fill = soft if index % 2 == 0 else "FFFFFF"
        for col in range(1, 7):
            cell = ws.cell(row=index, column=col)
            cell.fill = PatternFill("solid", fgColor=fill)
            cell.font = Font(name="Segoe UI", size=10, color="1F2937")
            cell.border = Border(bottom=Side(style="thin", color="EDE9FE"))
            if col in (3, 4, 5):
                cell.alignment = Alignment(horizontal="right")
        ws.row_dimensions[index].height = 24

    total_row = 5 + len(rows)
    ws.cell(row=total_row, column=1, value="TOTAL")
    ws.cell(row=total_row, column=3, value=f"=SUM(C5:C{total_row-1})").number_format = '#,##0 €'
    ws.cell(row=total_row, column=4, value=f"=SUM(D5:D{total_row-1})").number_format = '#,##0 €'
    ws.cell(row=total_row, column=5, value=f"=SUM(E5:E{total_row-1})").number_format = '#,##0 €'
    for col in range(1, 7):
        cell = ws.cell(row=total_row, column=col)
        cell.font = Font(name="Segoe UI", size=11, bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="4C1D95")
        cell.alignment = Alignment(horizontal="right" if col > 1 else "left")
    ws.row_dimensions[total_row].height = 30

    widths = [26, 16, 16, 14, 14, 14]
    for index, width in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(index)].width = width

    ws.freeze_panes = "A5"

    notes = wb.create_sheet("Hypothèses")
    notes.sheet_view.showGridLines = False
    notes["A1"] = "Hypothèses de travail"
    notes["A1"].font = Font(name="Segoe UI", size=18, bold=True, color="0B1020")
    hypotheses = [
        ("Taux de conversion landing", "3,5 %"),
        ("Participants webinar visés", "420"),
        ("Coût par lead cible", "18 €"),
        ("Partenariats confirmés", "3"),
        ("Marge de sécurité budget", "1 600 €"),
    ]
    for index, (label, value) in enumerate(hypotheses, start=3):
        notes.cell(row=index, column=1, value=label).font = Font(name="Segoe UI", size=11, color="374151")
        cell = notes.cell(row=index, column=2, value=value)
        cell.font = Font(name="Segoe UI", size=11, bold=True, color="6D28D9")
        cell.fill = PatternFill("solid", fgColor="F5F3FF")
    notes.column_dimensions["A"].width = 34
    notes.column_dimensions["B"].width = 16

    wb.save(OUT / "Budget-campagne-Bproo.xlsx")


if __name__ == "__main__":
    make_brief_pdf()
    make_moodboard()
    make_logo()
    make_csv()
    make_markdown()
    make_xlsx()
    for path in sorted(OUT.iterdir()):
        print(f"{path.name}: {path.stat().st_size} octets")
