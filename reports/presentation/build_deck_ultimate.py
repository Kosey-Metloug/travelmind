#!/usr/bin/env python3
"""Build the ultimate French defence deck for TravelMind.

The deck is generated from the same measured artefacts, figures and screenshots
as the report, so the numbers cannot drift. The previous deck
(``TravelMind_Soutenance.pptx``) is left untouched.

    python3 reports/presentation/build_deck_ultimate.py
"""

from pathlib import Path

from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Inches, Pt

ROOT = Path(__file__).resolve().parents[2]
FIG = ROOT / "reports" / "figures" / "report"
DECKFIG = ROOT / "reports" / "figures" / "deck"
SHOT = ROOT / "docs" / "screenshots"
OUT = ROOT / "reports" / "presentation" / "TravelMind_Soutenance_Ultime.pptx"

SW, SH = 13.333, 7.5
M = 0.72

GREEN = RGBColor(0x14, 0x52, 0x4A)
DARK = RGBColor(0x0F, 0x3D, 0x37)
GOLD = RGBColor(0xB8, 0x79, 0x1F)
CREAM = RGBColor(0xFB, 0xF8, 0xF0)
PAPER = RGBColor(0xFF, 0xFF, 0xFF)
INK = RGBColor(0x1B, 0x25, 0x22)
MUTED = RGBColor(0x5C, 0x6B, 0x66)
LINE = RGBColor(0xDA, 0xE3, 0xDE)
SOFT = RGBColor(0xEC, 0xF2, 0xEE)
SAND = RGBColor(0xF5, 0xEC, 0xDA)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
PALE = RGBColor(0xE9, 0xE2, 0xD2)
PALE2 = RGBColor(0x9F, 0xB5, 0xAE)
BAR = RGBColor(0xE3, 0xE9, 0xE5)

BODY = "Arial"
DISPLAY = "Georgia"
MONO = "DejaVu Sans Mono"

TOTAL = 23


# --------------------------------------------------------------------------- #
# primitives
# --------------------------------------------------------------------------- #
def rect(slide, x, y, w, h, fill=None, line=None, width=0.8, radius=None,
         dash=None, shape=None):
    if shape is None:
        shape = MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE
    s = slide.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
    if radius is not None and shape == MSO_SHAPE.ROUNDED_RECTANGLE:
        s.adjustments[0] = radius
    if fill is None:
        s.fill.background()
    else:
        s.fill.solid()
        s.fill.fore_color.rgb = fill
    if line is None:
        s.line.fill.background()
    else:
        s.line.color.rgb = line
        s.line.width = Pt(width)
        if dash:
            s.line.dash_style = dash
    s.shadow.inherit = False
    st = s._element.find(qn("p:style"))
    if st is not None:
        s._element.remove(st)
    return s


def textbox(slide, x, y, w, h, anchor=MSO_ANCHOR.TOP):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = 0
    tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = anchor
    return tf


def para(tf, first=False, align=PP_ALIGN.LEFT, before=0, after=0, spacing=None):
    p = tf.paragraphs[0] if first else tf.add_paragraph()
    p.alignment = align
    p.space_before = Pt(before)
    p.space_after = Pt(after)
    if spacing:
        p.line_spacing = spacing
    return p


def run(p, text, size=12, color=INK, bold=False, italic=False, font=BODY,
        spacing=None):
    r = p.add_run()
    r.text = text
    f = r.font
    f.size = Pt(size)
    f.bold = bold
    f.italic = italic
    f.name = font
    f.color.rgb = color
    if spacing:
        f._rPr.set("spc", str(int(spacing)))
    return r


def hang(p, mar=0.26):
    pPr = p._p.get_or_add_pPr()
    pPr.set("marL", str(int(Inches(mar))))
    pPr.set("indent", str(int(-Inches(mar))))


def bullet(tf, chunks, first=False, size=12, before=5, after=0, spacing=1.0,
           color=INK):
    p = para(tf, first=first, before=before, after=after, spacing=spacing)
    hang(p)
    run(p, "\u2014  ", size=size, color=GOLD, bold=True)
    if isinstance(chunks, str):
        chunks = [(chunks, {})]
    for text, over in chunks:
        run(p, text, size=over.get("size", size),
            color=over.get("color", color),
            bold=over.get("bold", False),
            italic=over.get("italic", False),
            font=over.get("font", BODY))
    return p


def picture(slide, path, x, y, w, h, border=False):
    path = Path(path)
    iw, ih = Image.open(path).size
    scale = min(w / iw, h / ih)
    pw, ph = iw * scale, ih * scale
    px, py = x + (w - pw) / 2, y + (h - ph) / 2
    slide.shapes.add_picture(str(path), Inches(px), Inches(py),
                             Inches(pw), Inches(ph))
    if border:
        rect(slide, px, py, pw, ph, fill=None, line=LINE, width=0.75)
    return px, py, pw, ph


def notes(slide, text):
    slide.notes_slide.notes_text_frame.text = text.strip()


def label(slide, x, y, w, text, size=8.5, color=GOLD):
    tf = textbox(slide, x, y, w, 0.26)
    p = para(tf, first=True)
    run(p, text.upper(), size=size, color=color, bold=True, spacing=140)


def source(slide, x, y, w, text):
    tf = textbox(slide, x, y, w, 0.22)
    p = para(tf, first=True)
    run(p, text, size=7.2, color=MUTED, italic=True)


# --------------------------------------------------------------------------- #
# page furniture
# --------------------------------------------------------------------------- #
def content_slide(prs, section, title, num, fiche):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    rect(s, 0, 0, SW, SH, fill=CREAM)
    rect(s, 0, 0, SW, 0.085, fill=GREEN)
    label(s, M, 0.33, 10.5, section)
    tf = textbox(s, M, 0.56, 11.9, 0.72)
    p = para(tf, first=True)
    run(p, title, size=26, color=DARK, bold=True, font=DISPLAY)
    rect(s, M, 1.36, 1.0, 0.045, fill=GOLD)

    rect(s, M, 6.99, SW - 2 * M, 0.009, fill=LINE)
    tf = textbox(s, M, 7.06, 4.4, 0.22)
    p = para(tf, first=True)
    run(p, "TravelMind · ESI-SBA · Machine Learning 2026–2027",
        size=8, color=MUTED)
    tf = textbox(s, 4.55, 7.06, 4.2, 0.22)
    p = para(tf, first=True, align=PP_ALIGN.CENTER)
    run(p, f"Cahier des charges · point {fiche}", size=7.6, color=GOLD,
        bold=True)
    tf = textbox(s, SW - M - 1.6, 7.06, 1.6, 0.22)
    p = para(tf, first=True, align=PP_ALIGN.RIGHT)
    run(p, f"{num:02d}", size=9, color=GOLD, bold=True, font=DISPLAY)
    run(p, f" / {TOTAL}", size=8, color=MUTED)
    return s


def kpi(slide, x, y, w, h, value, text, fill=PAPER, accent=GREEN,
        vsize=24, lsize=7.8, sub=None, line=LINE):
    rect(slide, x, y, w, h, fill=fill, line=line, radius=0.07)
    tf = textbox(slide, x + 0.16, y + 0.08, w - 0.32, h - 0.14)
    p = para(tf, first=True)
    run(p, value, size=vsize, color=accent, bold=True, font=DISPLAY)
    p = para(tf, before=1)
    run(p, text.upper(), size=lsize, color=MUTED, bold=True, spacing=80)
    if sub:
        p = para(tf, before=1)
        run(p, sub, size=7.8, color=MUTED)


def chip(slide, x, y, w, h, text, size=8.8, fill=SOFT, color=DARK,
         line=RGBColor(0xC2, 0xD4, 0xCC), mono=None):
    rect(slide, x, y, w, h, fill=fill, line=line, radius=0.28)
    tf = textbox(slide, x + 0.06, y, w - 0.12, h, anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True, align=PP_ALIGN.CENTER)
    if mono is None:
        mono = ("_" in text) or (text[:1].islower() and " " not in text)
    run(p, text, size=size, color=color, bold=True,
        font=MONO if mono else BODY)


def takeaway(slide, y, text, fill=SAND, color=DARK, h=0.54, size=10.8):
    rect(slide, M, y, SW - 2 * M, h, fill=fill, line=None, radius=0.10)
    rect(slide, M, y, 0.055, h, fill=GOLD)
    tf = textbox(slide, M + 0.28, y, SW - 2 * M - 0.5, h,
                 anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True)
    run(p, text, size=size, color=color)


def check_pill(slide, x, y, w, h, text, size=9):
    rect(slide, x, y, w, h, fill=SOFT, line=None, radius=0.28)
    tf = textbox(slide, x + 0.10, y, w - 0.20, h, anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True)
    run(p, "\u2713  ", size=size + 1, color=GREEN, bold=True)
    run(p, text, size=size, color=DARK, bold=True)


# --------------------------------------------------------------------------- #
# tables
# --------------------------------------------------------------------------- #
NO_GRID = "{2D5ABB26-0587-4C30-8999-92F81FD0307C}"


def table(slide, x, y, w, h, data, widths, header=True, size=10,
          head_size=10, first_bold=True, align=None, row_h=None,
          accent_col=None, accent_color=GREEN):
    rows, cols = len(data), len(data[0])
    shape = slide.shapes.add_table(rows, cols, Inches(x), Inches(y),
                                   Inches(w), Inches(h))
    tbl = shape.table
    tbl_pr = tbl._tbl.tblPr
    for el in tbl_pr.findall(qn("a:tableStyleId")):
        tbl_pr.remove(el)
    el = tbl_pr.makeelement(qn("a:tableStyleId"), {})
    el.text = NO_GRID
    tbl_pr.append(el)
    tbl_pr.set("firstRow", "0")
    tbl_pr.set("bandRow", "0")

    for i, cw in enumerate(widths):
        tbl.columns[i].width = Inches(cw)
    if row_h:
        for i, rh in enumerate(row_h):
            tbl.rows[i].height = Inches(rh)

    for r, row in enumerate(data):
        for c, value in enumerate(row):
            cell = tbl.cell(r, c)
            cell.margin_left = Inches(0.10)
            cell.margin_right = Inches(0.09)
            cell.margin_top = Inches(0.04)
            cell.margin_bottom = Inches(0.04)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell.fill.solid()
            if header and r == 0:
                cell.fill.fore_color.rgb = GREEN
            else:
                cell.fill.fore_color.rgb = PAPER if r % 2 else SOFT
            tf = cell.text_frame
            tf.word_wrap = True
            p = tf.paragraphs[0]
            p.alignment = (align[c] if align else PP_ALIGN.LEFT)
            if header and r == 0:
                run(p, str(value), size=head_size, color=WHITE, bold=True)
            elif accent_col is not None and c == accent_col:
                run(p, str(value), size=size, color=accent_color, bold=True)
            else:
                run(p, str(value), size=size,
                    color=DARK if (first_bold and c == 0) else INK,
                    bold=bool(first_bold and c == 0))
    return tbl


def compliance_table(slide, x, y, w, data, row_h=0.45):
    widths = [0.45, 0.42, 3.65, 5.05, 2.33]
    rows = len(data)
    shape = slide.shapes.add_table(rows, 5, Inches(x), Inches(y),
                                   Inches(w), Inches(row_h * rows))
    tbl = shape.table
    tbl_pr = tbl._tbl.tblPr
    for el in tbl_pr.findall(qn("a:tableStyleId")):
        tbl_pr.remove(el)
    el = tbl_pr.makeelement(qn("a:tableStyleId"), {})
    el.text = NO_GRID
    tbl_pr.append(el)
    tbl_pr.set("firstRow", "0")
    tbl_pr.set("bandRow", "0")
    for i, cw in enumerate(widths):
        tbl.columns[i].width = Inches(cw)
    for i in range(rows):
        tbl.rows[i].height = Inches(row_h)
    for r, row in enumerate(data):
        for c, value in enumerate(row):
            cell = tbl.cell(r, c)
            cell.margin_left = Inches(0.08)
            cell.margin_right = Inches(0.08)
            cell.margin_top = Inches(0.03)
            cell.margin_bottom = Inches(0.03)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell.fill.solid()
            if r == 0:
                cell.fill.fore_color.rgb = GREEN
            else:
                cell.fill.fore_color.rgb = PAPER if r % 2 else SOFT
            tf = cell.text_frame
            tf.word_wrap = True
            p = tf.paragraphs[0]
            p.alignment = PP_ALIGN.CENTER if c < 2 else PP_ALIGN.LEFT
            if r == 0:
                run(p, str(value), size=8.6, color=WHITE, bold=True)
            elif c == 0:
                run(p, str(value), size=13, color=GREEN, bold=True)
            elif c == 1:
                run(p, str(value), size=9.6, color=GOLD, bold=True,
                    font=DISPLAY)
            elif c == 2:
                run(p, str(value), size=8.9, color=DARK, bold=True)
            else:
                run(p, str(value), size=8.9, color=INK)
    return tbl


# --------------------------------------------------------------------------- #
# 1. cover
# --------------------------------------------------------------------------- #
def slide_cover(prs):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    rect(s, 0, 0, SW, SH, fill=DARK)
    rect(s, 0, 0, 0.16, SH, fill=GOLD)

    tf = textbox(s, 0.95, 0.50, 7.2, 0.55)
    p = para(tf, first=True)
    run(p, "École Supérieure en Informatique 08-Mai-1945",
        size=11, color=WHITE, bold=True)
    p = para(tf, before=2)
    run(p, "Sidi Bel Abbès · Algérie", size=9.5, color=PALE)

    tf = textbox(s, 9.35, 0.50, 3.25, 0.55)
    p = para(tf, first=True, align=PP_ALIGN.RIGHT)
    run(p, "MODULE", size=8, color=GOLD, bold=True, spacing=180)
    p = para(tf, before=2, align=PP_ALIGN.RIGHT)
    run(p, "Machine Learning", size=11, color=WHITE, bold=True)

    tf = textbox(s, 0.95, 1.45, 7.0, 0.35)
    p = para(tf, first=True)
    run(p, "MINI-PROJET  ·  2026–2027", size=10, color=GOLD, bold=True,
        spacing=220)

    tf = textbox(s, 0.95, 1.78, 7.0, 1.02)
    p = para(tf, first=True)
    run(p, "TravelMind", size=58, color=WHITE, bold=True, font=DISPLAY)

    tf = textbox(s, 0.95, 2.82, 7.0, 0.88)
    p = para(tf, first=True, spacing=1.04)
    run(p, "Recommander une destination,", size=20, color=PALE)
    p = para(tf, spacing=1.04)
    run(p, "expliquer chaque choix.", size=20, color=PALE)

    rect(s, 0.95, 3.82, 1.05, 0.05, fill=GOLD)

    tf = textbox(s, 0.95, 4.05, 6.8, 0.95)
    p = para(tf, first=True)
    run(p, "Apprentissage non supervisé", size=11, color=WHITE, bold=True)
    run(p, "  ·  règles d'association", size=11, color=PALE)
    p = para(tf, before=4)
    run(p, "Apriori / FP-Growth  ·  test exact de Fisher  ·  "
           "Benjamini–Hochberg", size=10, color=PALE)

    tf = textbox(s, 0.95, 5.36, 7.0, 1.25)
    p = para(tf, first=True)
    run(p, "GROUPE DE QUATRE ÉTUDIANTS", size=8.2, color=GOLD, bold=True,
        spacing=180)
    p = para(tf, before=5, spacing=1.22)
    run(p, "RAHALI Zoheir Abdelwadoud", size=11.5, color=WHITE, bold=True)
    run(p, "   ·   ABUBAKR Jafar", size=11.5, color=WHITE)
    p = para(tf, spacing=1.22)
    run(p, "METLOUG Kosey", size=11.5, color=WHITE, bold=True)
    run(p, "   ·   MEKHALFA Ilyes", size=11.5, color=WHITE)

    picture(s, SHOT / "home-light.png", 8.18, 1.50, 4.45, 3.72, border=True)
    rect(s, 8.18, 5.36, 4.45, 0.009, fill=GOLD)
    tf = textbox(s, 8.18, 5.46, 4.4, 1.06)
    p = para(tf, first=True)
    run(p, "DÉMONSTRATION", size=7.6, color=GOLD, bold=True, spacing=160)
    p = para(tf, before=2)
    run(p, "travelmind-5vv1.onrender.com", size=9.5, color=WHITE)
    p = para(tf, before=6)
    run(p, "CODE SOURCE", size=7.6, color=GOLD, bold=True, spacing=160)
    p = para(tf, before=2)
    run(p, "github.com/Kosey-Metloug/travelmind", size=9.5, color=PALE)

    notes(s, """
Durée cible : 30 s.
Bonjour, nous sommes le groupe TravelMind. Notre sujet : recommander des villes de
voyage avec des règles d'association, et rendre chaque recommandation lisible.
Le fil conducteur : ici, les règles sont le modèle, pas une explication ajoutée
après coup. Nous allons aussi montrer, point par point, que le cahier des charges
est couvert. Le code et la démo sont accessibles aux deux adresses affichées.
""")
    return s


# --------------------------------------------------------------------------- #
# 2. compliance / roadmap
# --------------------------------------------------------------------------- #
def slide_compliance(prs):
    s = content_slide(prs, "Conformité au cahier des charges · 8/8",
                      "Huit exigences, huit réponses vérifiables", 2, "tous")

    data = [
        ["", "#", "Exigence de la fiche", "Réponse TravelMind", "Où le vérifier"],
        ["\u2713", "1", "Application ML non supervisée (association)",
         "Règles d'association, aucune étiquette",
         "Rapport §4–5 · slides 7–10"],
        ["\u2713", "2", "Jeu de données du domaine",
         "560 villes, 167 pays, Kaggle MIT",
         "Rapport §2 · slide 4"],
        ["\u2713", "3", "Prétraitement adapté",
         "Seuil ≥ 3, budget, bandes a priori",
         "Rapport §3.3 · slide 5"],
        ["\u2713", "4", "Entraînements multiples",
         "54 configurations M1 + 36 configurations M2",
         "Rapport §5.2, §6.1"],
        ["\u2713", "5", "Déploiement + nouveaux échantillons",
         "Profil → top 5, API, application Render",
         "Rapport §7 · slides 15–18"],
        ["\u2713", "6", "Rapport complet (théorie, comparaison, critères)",
         "29 pages, 10 figures, 14 tableaux",
         "Rapport PDF · Moodle"],
        ["\u2713", "7", "Dépôt Moodle par un seul membre",
         "Groupe de 4, un seul déposant",
         "Slide 22 · Moodle"],
        ["\u2713", "8", "Soutenance : PPTX, code Jupyter, application",
         "Ce deck, 4 notebooks, application en ligne",
         "Slides 19 et 23"],
    ]
    compliance_table(s, M, 1.70, SW - 2 * M, data, row_h=0.455)

    takeaway(s, 6.16,
             "Chaque point est traité, mesuré et localisé : le rapport et la "
             "démonstration font foi.", h=0.50)

    notes(s, """
Durée cible : 45 s.
Cette diapositive est la feuille de route. La fiche demande huit choses : un modèle
non supervisé, un jeu de données, un prétraitement, plusieurs entraînements, un
déploiement, un rapport complet, un dépôt Moodle par un seul membre, et une
soutenance avec PPTX, code Jupyter et application.
Les huit lignes sont vertes, et la dernière colonne dit où vérifier chaque point.
Nous allons maintenant dérouler les preuves.
""")
    return s


# --------------------------------------------------------------------------- #
# 3. context
# --------------------------------------------------------------------------- #
def slide_context(prs):
    s = content_slide(prs, "01 · Contexte",
                      "Un classement ne suffit pas : il faut pouvoir l’expliquer",
                      3, "1")

    label(s, M, 1.72, 5.4, "Le constat")
    tf = textbox(s, M, 2.08, 5.45, 1.95)
    bullet(tf, [("Les recommandations classiques ", {}),
                ("classent sans justifier", {"bold": True}),
                (" : l’utilisateur ne sait pas d’où vient le résultat.", {})],
           first=True, size=11.4, spacing=1.08)
    bullet(tf, [("Un voyageur veut savoir ", {}),
                ("pourquoi cette ville", {"bold": True}),
                (", et à quel point s’y fier.", {})],
           size=11.4, spacing=1.08)
    bullet(tf, [("Contrainte du module : ", {}),
                ("pas de réseau de neurones, pas de regroupement appris",
                 {"bold": True}),
                (" — uniquement des règles et des statistiques.", {})],
           size=11.4, spacing=1.08)

    rect(s, M, 4.02, 5.45, 0.92, fill=SOFT, line=None, radius=0.08)
    rect(s, M, 4.02, 0.055, 0.92, fill=GREEN)
    tf = textbox(s, M + 0.25, 4.13, 5.0, 0.72)
    p = para(tf, first=True)
    run(p, "NON SUPERVISÉ", size=7.8, color=GREEN, bold=True, spacing=140)
    p = para(tf, before=3, spacing=1.02)
    run(p, "Aucune étiquette, aucune variable cible : le modèle découvre "
           "des cooccurrences.", size=9.4, color=INK)

    rect(s, M, 5.18, 5.45, 0.86, fill=PAPER, line=LINE, radius=0.08)
    tf = textbox(s, M + 0.24, 5.28, 5.0, 0.66)
    p = para(tf, first=True)
    run(p, "La question posée : ", size=10.2, color=MUTED)
    run(p, "peut-on recommander sans boîte noire ?", size=10.2, color=DARK,
        bold=True)

    x = 6.62
    rect(s, x, 1.72, 5.99, 4.32, fill=PAPER, line=LINE, radius=0.05)
    label(s, x + 0.30, 1.88, 4.8, "Nos objectifs")
    goals = [
        ("Un modèle non supervisé", "Règles d’association, aucune étiquette."),
        ("Deux grilles d’entraînement", "54 configurations M1 + 36 configurations M2."),
        ("Une application qui prédit", "Profil utilisateur → top 5 expliqué."),
        ("Une preuve reproductible", "Rapport, tests, notebooks, URL publique."),
    ]
    ty = 2.28
    for i, (title, sub) in enumerate(goals):
        tf = textbox(s, x + 0.30, ty - 0.03, 0.45, 0.45)
        p = para(tf, first=True)
        run(p, str(i + 1), size=18, color=GOLD, bold=True, font=DISPLAY)
        tf = textbox(s, x + 0.78, ty - 0.03, 4.85, 0.83)
        p = para(tf, first=True)
        run(p, title, size=11.8, color=DARK, bold=True)
        p = para(tf, before=2)
        run(p, sub, size=9.4, color=MUTED)
        ty += 0.90

    takeaway(s, 6.28,
             "Fil conducteur : aucune décision cachée — chaque score se "
             "décompose en règles lisibles.", h=0.50)

    notes(s, """
Durée cible : 45 s.
Le problème n'est pas de produire un top 5, c'est de le justifier. Le module
interdit les réseaux de neurones et le clustering : c'est une contrainte, mais
elle sert le projet. Notre premier choix est donc un apprentissage non supervisé
par règles d'association : aucune étiquette, aucune variable cible.
Les quatre objectifs découlent de cette contrainte.
""")
    return s


# --------------------------------------------------------------------------- #
# 4. dataset
# --------------------------------------------------------------------------- #
def slide_data(prs):
    s = content_slide(prs, "02 · Données",
                      "560 villes, 167 pays, 19 colonnes", 4, "2")

    values = [("560", "villes"), ("167", "pays"), ("19", "colonnes"),
              ("9", "notes d’intérêt")]
    for i, (v, l) in enumerate(values):
        kpi(s, M + i * 1.30, 1.72, 1.20, 0.92, v, l, vsize=21, lsize=6.8)

    tf = textbox(s, M, 2.92, 5.15, 1.55)
    bullet(tf, [("Source Kaggle ", {}),
                ("Worldwide Travel Cities", {"bold": True}),
                (" (Furkan), licence MIT, consultée le 8 décembre 2026.", {})],
           first=True, size=10.2, spacing=1.02)
    bullet(tf, [("Neuf notes de 0 à 5 ", {}),
                ("(culture, aventure, nature, plages, vie nocturne, cuisine, "
                 "bien-être, urbain, isolement).", {})],
           size=10.2, spacing=1.02)
    bullet(tf, [("Budget en trois niveaux ", {}),
                ("et douze températures mensuelles par ville.", {})],
           size=10.2, spacing=1.02)

    check_pill(s, M, 4.52, 1.48, 0.34, "0 doublon", size=8.4)
    check_pill(s, M + 1.56, 4.52, 1.62, 0.34, "0 manquant", size=8.4)
    check_pill(s, M + 3.26, 4.52, 1.62, 0.34, "560 × 19", size=8.4)

    rect(s, M, 5.06, 5.15, 0.92, fill=PAPER, line=LINE, radius=0.07)
    tf = textbox(s, M + 0.20, 5.16, 4.75, 0.72)
    p = para(tf, first=True)
    run(p, "SEPT RÉGIONS", size=7.4, color=GOLD, bold=True, spacing=130)
    p = para(tf, before=3, spacing=1.0)
    run(p, "Europe 32 % · Amérique du Nord 19 % · Asie 18 % · Afrique 11 %",
        size=8.6, color=INK)
    p = para(tf, spacing=1.0)
    run(p, "Amérique du Sud 10 % · Océanie 9 % · Moyen-Orient 2 %",
        size=8.6, color=INK)

    rect(s, 5.92, 2.36, 6.68, 3.60, fill=PAPER, line=LINE, radius=0.04)
    picture(s, FIG / "dataset_regions.png", 6.02, 2.46, 6.48, 3.40)
    source(s, 6.02, 5.98, 6.4,
           "Figure 1 du rapport — 560 villes réparties en sept régions.")

    takeaway(s, 6.42,
             "Un catalogue large et documenté : sept régions, aucune valeur "
             "manquante, une licence claire.", h=0.50)

    notes(s, """
Durée cible : 45 s.
Le jeu de données est public, sous licence MIT, et documenté dans le dépôt avec
sa provenance exacte. Chaque ville porte neuf notes d'intérêt, un budget et douze
températures mensuelles : c'est exactement ce dont les deux modèles ont besoin.
Contrôle qualité : 560 lignes, 19 colonnes, zéro doublon, zéro valeur manquante.
La répartition couvre sept régions ; l'Europe domine mais n'écrase pas le reste.
""")
    return s


# --------------------------------------------------------------------------- #
# 5. preprocessing before / after
# --------------------------------------------------------------------------- #
def slide_preprocessing(prs):
    s = content_slide(prs, "02 · Données",
                      "Du CSV brut aux transactions : ce qui change", 5, "3")

    rect(s, M, 1.68, SW - 2 * M, 3.26, fill=PAPER, line=LINE, radius=0.04)
    picture(s, DECKFIG / "preprocessing_before_after.png",
            M + 0.10, 1.74, SW - 2 * M - 0.20, 3.12)
    source(s, M + 0.18, 4.72, 7.0,
           "Figure générée depuis le CSV brut — 560 villes, 5 040 notes, "
           "560 budgets.")

    cards = [
        ("5 040 → 9", "notes → items binaires", "seuil ≥ 3"),
        ("560 → 3", "budgets → items", "serré · moyen · luxe"),
        ("3 à 10", "items par panier", "moyenne 8,04"),
    ]
    cw, gap = 3.85, 0.18
    for i, (value, text, sub) in enumerate(cards):
        x = M + i * (cw + gap)
        rect(s, x, 5.12, cw, 0.82, fill=PAPER, line=LINE, radius=0.07)
        tf = textbox(s, x + 0.20, 5.20, cw - 0.36, 0.68)
        p = para(tf, first=True)
        run(p, value, size=15.5, color=GREEN, bold=True, font=DISPLAY)
        run(p, "  " + text, size=9.2, color=DARK, bold=True)
        p = para(tf, before=2)
        run(p, sub, size=8.6, color=MUTED)

    takeaway(s, 6.20,
             "Seuil 3 et bandes climatiques fixés avant l’analyse : aucun seuil "
             "appris, aucune fuite de données.", h=0.52)

    notes(s, """
Durée cible : 1 min 15.
Voici la transformation, avec les vrais effectifs. Avant : 5 040 notes brutes
entre 1 et 5, et 560 budgets. Après : neuf items binaires au seuil 3, trois items
de budget, donc douze items par ville. Les paniers contiennent de 3 à 10 items,
8,04 en moyenne.
Le point méthodologique : le seuil 3 et les bandes climatiques sont fixés avant
l'analyse. Le split 448/112 est fait avant la fouille des règles : aucune fuite.
""")
    return s


# --------------------------------------------------------------------------- #
# 6. pipeline
# --------------------------------------------------------------------------- #
def slide_pipeline(prs):
    s = content_slide(prs, "03 · Méthode",
                      "Un pipeline hors ligne, une application en ligne", 6,
                      "4–5")

    label(s, 0.72, 1.60, 4.0, "Hors ligne · Python")
    label(s, 8.45, 1.60, 4.0, "En ligne · Node / React")

    # blocks
    rect(s, 0.72, 1.95, 2.05, 1.25, fill=PAPER, line=LINE, radius=0.06)
    tf = textbox(s, 0.90, 2.08, 1.72, 1.0)
    p = para(tf, first=True)
    run(p, "CSV brut", size=14, color=DARK, bold=True, font=DISPLAY)
    p = para(tf, before=2)
    run(p, "560 × 19", size=8.6, color=GOLD, bold=True, spacing=80)
    p = para(tf, before=4)
    run(p, "notes, budget,\ntempératures", size=8.6, color=MUTED)

    rect(s, 3.10, 1.78, 2.45, 1.06, fill=SOFT, line=None, radius=0.06)
    tf = textbox(s, 3.28, 1.90, 2.12, 0.84)
    p = para(tf, first=True)
    run(p, "Modèle 1", size=13, color=DARK, bold=True, font=DISPLAY)
    p = para(tf, before=1)
    run(p, "54 CONFIGURATIONS", size=7.2, color=GOLD, bold=True, spacing=90)
    p = para(tf, before=3)
    run(p, "Apriori / FP-Growth", size=8.6, color=MUTED)

    rect(s, 3.10, 3.05, 2.45, 1.06, fill=SOFT, line=None, radius=0.06)
    tf = textbox(s, 3.28, 3.17, 2.12, 0.84)
    p = para(tf, first=True)
    run(p, "Modèle 2", size=13, color=DARK, bold=True, font=DISPLAY)
    p = para(tf, before=1)
    run(p, "36 CONFIGURATIONS", size=7.2, color=GOLD, bold=True, spacing=90)
    p = para(tf, before=3)
    run(p, "Fisher · Benjamini–Hochberg", size=8.6, color=MUTED)

    rect(s, 5.92, 1.95, 2.10, 1.25, fill=PAPER, line=LINE, radius=0.06)
    tf = textbox(s, 6.09, 2.08, 1.78, 1.0)
    p = para(tf, first=True)
    run(p, "JSON", size=14, color=DARK, bold=True, font=DISPLAY)
    p = para(tf, before=2)
    run(p, "ARTEFACTS", size=7.2, color=GOLD, bold=True, spacing=100)
    p = para(tf, before=4)
    run(p, "11 514 règles\n+ 12 règles climat", size=8.6, color=MUTED)

    rect(s, 8.48, 1.95, 4.12, 1.25, fill=GREEN, line=None, radius=0.06)
    tf = textbox(s, 8.68, 2.08, 3.72, 1.0)
    p = para(tf, first=True)
    run(p, "API + interface", size=14, color=WHITE, bold=True, font=DISPLAY)
    p = para(tf, before=2)
    run(p, "EXPRESS · REACT", size=7.2, color=PALE, bold=True, spacing=100)
    p = para(tf, before=4)
    run(p, "4 pages · lecture des artefacts", size=8.6, color=PALE)

    # arrows
    for x, y in [(2.78, 2.40), (5.55, 2.40)]:
        tf = textbox(s, x, y, 0.30, 0.40, anchor=MSO_ANCHOR.MIDDLE)
        p = para(tf, first=True, align=PP_ALIGN.CENTER)
        run(p, "→", size=18, color=GOLD, bold=True)

    # parity pill
    chip(s, 5.92, 3.55, 2.28, 0.34, "49 cas de parité", size=8.2,
         fill=SAND, color=DARK)

    proofs = [
        ("Aucun ré-entraînement", "L’API lit les artefacts."),
        ("Artefacts versionnés", "Les JSON sont dans le dépôt."),
        ("Même logique", "Python et TypeScript comparés."),
    ]
    cw, gap = 3.85, 0.18
    for i, (title, sub) in enumerate(proofs):
        x = M + i * (cw + gap)
        rect(s, x, 4.55, cw, 0.95, fill=PAPER, line=LINE, radius=0.07)
        tf = textbox(s, x + 0.22, 4.68, cw - 0.40, 0.72)
        p = para(tf, first=True)
        run(p, title, size=10.6, color=DARK, bold=True)
        p = para(tf, before=2)
        run(p, sub, size=9.0, color=MUTED)

    takeaway(s, 5.78,
             "Le modèle est entraîné une fois, versionné, puis servi à "
             "l’identique : le résultat en ligne est déterministe.", h=0.52)

    notes(s, """
Durée cible : 45 s.
Tout l'entraînement se fait hors ligne en Python. Le résultat n'est pas un modèle
opaque mais deux fichiers JSON versionnés : 11 514 règles de recommandation et
12 règles climat. L'application en ligne ne fait que lire ces fichiers : elle est
donc rapide, déterministe et facile à tester.
La parité entre l'implémentation Python et l'implémentation TypeScript est
vérifiée par 49 cas dorés. C'est ce qui garantit que la démo ne raconte pas autre
chose que le rapport.
""")
    return s


# --------------------------------------------------------------------------- #
# 7. model 1 principle
# --------------------------------------------------------------------------- #
def slide_model1_principle(prs):
    s = content_slide(prs, "04 · Modèle 1",
                      "Chaque ville devient une transaction", 7, "1 · 4")

    tf = textbox(s, M, 1.72, 6.45, 0.82)
    p = para(tf, first=True, spacing=1.05)
    run(p, "Les neuf notes sont discrétisées par un seuil fixe : une note ",
        size=11)
    run(p, "≥ 3", size=11, color=GREEN, bold=True)
    run(p, " devient un item. Le budget forme un item catégoriel. "
           "Exemple de transaction :", size=11)

    chips = ["culture_high", "beaches_high", "cuisine_high", "budget_luxury"]
    cx, cy = M, 2.62
    for c in chips:
        w = 0.18 + 0.090 * len(c)
        chip(s, cx, cy, w, 0.34, c, size=8.4, fill=PAPER)
        cx += w + 0.10

    tf = textbox(s, M, 3.16, 6.4, 0.30)
    p = para(tf, first=True)
    run(p, "Une règle relie deux combinaisons d’items à d’autres items :",
        size=9.8, color=MUTED)

    rect(s, M, 3.50, 6.55, 0.88, fill=SOFT, line=None, radius=0.09)
    chip(s, M + 0.18, 3.74, 1.52, 0.38, "nightlife_high", size=8.4,
         fill=PAPER)
    chip(s, M + 1.80, 3.74, 1.52, 0.38, "budget_luxury", size=8.4,
         fill=PAPER)
    tf = textbox(s, M + 3.40, 3.74, 0.42, 0.38, anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True, align=PP_ALIGN.CENTER)
    run(p, "→", size=18, color=GOLD, bold=True)
    chip(s, M + 3.86, 3.74, 1.32, 0.38, "cuisine_high", size=8.4, fill=PAPER)
    chip(s, M + 5.26, 3.74, 1.18, 0.38, "wellness_high", size=8.0,
         fill=PAPER)

    values = [("12", "items"), ("1 250", "itemsets"), ("11 514", "règles")]
    for i, (v, l) in enumerate(values):
        kpi(s, M + i * 2.18, 4.62, 2.02, 0.92, v, l, vsize=21, lsize=7.4)

    x = 7.52
    label(s, x, 1.72, 5.0, "Trois mesures")
    formulas = [
        ("Support", "n(X∪Y) / n", "fréquence de la règle"),
        ("Confiance", "n(X∪Y) / n(X)", "fiabilité de la règle"),
        ("Lift", "confiance / support(Y)", "apport par rapport au hasard"),
    ]
    ty = 2.05
    for name, formula, reading in formulas:
        rect(s, x, ty, 5.08, 0.78, fill=PAPER, line=LINE, radius=0.06)
        tf = textbox(s, x + 0.20, ty + 0.10, 4.70, 0.60)
        p = para(tf, first=True)
        run(p, name.upper(), size=7.2, color=GOLD, bold=True, spacing=120)
        run(p, "   " + formula, size=10.4, color=DARK, bold=True, font=MONO)
        p = para(tf, before=2)
        run(p, reading, size=8.6, color=MUTED)
        ty += 0.88

    rect(s, x, 4.74, 5.08, 1.24, fill=GREEN, line=None, radius=0.07)
    tf = textbox(s, x + 0.24, 4.86, 4.62, 1.02)
    p = para(tf, first=True)
    run(p, "Apriori vs FP-Growth", size=11, color=WHITE, bold=True)
    p = para(tf, before=4, spacing=1.04)
    run(p, "Mêmes règles, mais FP-Growth est 2,5 à 5,7× plus rapide "
           "(44 ms contre 251 ms à support 8 %).", size=9.2, color=PALE)

    takeaway(s, 6.18,
             "Un seuil fixe, des transactions binaires : les règles sont "
             "reproductibles et vérifiables à la main.", h=0.52)

    notes(s, """
Durée cible : 1 min 30.
Le modèle 1 traite chaque ville comme un panier : neuf notes au-dessus du seuil 3,
plus le budget. Trois mesures caractérisent une règle : le support, c'est sa
fréquence ; la confiance, sa fiabilité ; le lift, son apport par rapport au
hasard.
Apriori et FP-Growth cherchent les mêmes règles. FP-Growth est 2,5 à 5,7 fois plus
rapide, mais la grille montre qu'Apriori est aussi bon. On garde Apriori parce
qu'il est plus simple à expliquer et que la vitesse n'est pas le facteur limitant.
""")
    return s


# --------------------------------------------------------------------------- #
# 8. model 1 protocol
# --------------------------------------------------------------------------- #
def slide_model1_protocol(prs):
    s = content_slide(prs, "04 · Modèle 1",
                      "54 configurations, un seul holdout", 8, "4")

    factors = [
        ("2", "algorithmes", "Apriori · FP-Growth"),
        ("3", "supports", "3 % · 5 % · 8 %"),
        ("3", "confiances", "45 % · 60 % · 75 %"),
        ("3", "seuils de note", "≥ 3 · ≥ 4 · ≥ 5"),
    ]
    cw, gap = 2.05, 0.35
    x = M
    for i, (v, l, sub) in enumerate(factors):
        rect(s, x, 1.72, cw, 1.50, fill=PAPER, line=LINE, radius=0.06)
        tf = textbox(s, x + 0.18, 1.84, cw - 0.32, 1.30)
        p = para(tf, first=True)
        run(p, v, size=32, color=GREEN, bold=True, font=DISPLAY)
        p = para(tf, before=0)
        run(p, l.upper(), size=7.4, color=MUTED, bold=True, spacing=80)
        p = para(tf, before=3)
        run(p, sub, size=8.6, color=INK)
        if i < 3:
            tf = textbox(s, x + cw, 2.24, gap, 0.44,
                         anchor=MSO_ANCHOR.MIDDLE)
            p = para(tf, first=True, align=PP_ALIGN.CENTER)
            run(p, "×", size=19, color=GOLD, bold=True)
        x += cw + gap

    tf = textbox(s, x - 0.02, 2.24, 0.34, 0.44, anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True, align=PP_ALIGN.CENTER)
    run(p, "=", size=19, color=GOLD, bold=True)

    rect(s, x + 0.32, 1.72, 1.45, 1.50, fill=GREEN, line=None, radius=0.06)
    tf = textbox(s, x + 0.32, 1.84, 1.45, 1.26, anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True, align=PP_ALIGN.CENTER)
    run(p, "54", size=38, color=WHITE, bold=True, font=DISPLAY)
    p = para(tf, align=PP_ALIGN.CENTER)
    run(p, "CONFIGURATIONS", size=6.6, color=PALE, bold=True, spacing=40)

    rect(s, M, 3.55, 5.78, 2.45, fill=PAPER, line=LINE, radius=0.05)
    label(s, M + 0.28, 3.72, 5.0, "Protocole d’évaluation")
    tf = textbox(s, M + 0.28, 4.08, 5.18, 1.78)
    p = para(tf, first=True, spacing=1.1)
    run(p, "Découpage 80 / 20 : ", size=10.6, color=DARK, bold=True)
    run(p, "448 villes pour apprendre, 112 pour mesurer.", size=10.6)
    p = para(tf, before=7, spacing=1.1)
    run(p, "Aucun réglage sur le test : ", size=10.6, color=DARK, bold=True)
    run(p, "les 54 configurations voient exactement le même split.", size=10.6)
    p = para(tf, before=7, spacing=1.1)
    run(p, "Métriques : ", size=10.6, color=DARK, bold=True)
    run(p, "précision, rappel, F1 et couverture.", size=10.6)

    rect(s, 6.70, 3.55, 5.90, 2.45, fill=SOFT, line=None, radius=0.05)
    label(s, 6.98, 3.72, 5.2, "Critère de sélection")
    crit = ["F1 sur le holdout", "puis couverture", "puis lift",
            "puis moins de règles"]
    ty = 4.10
    for i, c in enumerate(crit):
        tf = textbox(s, 6.98, ty, 0.45, 0.34)
        p = para(tf, first=True)
        run(p, str(i + 1) + ".", size=10.6, color=GOLD, bold=True)
        tf = textbox(s, 7.30, ty, 5.0, 0.34)
        p = para(tf, first=True)
        run(p, c, size=10.8, color=DARK, bold=(i == 0))
        ty += 0.42

    takeaway(s, 6.22,
             "Configuration retenue : Apriori · support 8 % · confiance 75 % "
             "· seuil ≥ 3.", h=0.50)

    notes(s, """
Durée cible : 1 min 15.
La grille croise deux algorithmes, trois supports, trois confiances et trois
seuils : 54 configurations. On les évalue toutes sur le même holdout de
112 villes. Le critère est le F1, avec des départages explicites : couverture,
lift, puis nombre de règles.
La configuration gagnante est en bas : Apriori, support 8 %, confiance 75 %,
seuil 3. Aucun réglage n'a été fait sur le test.
""")
    return s


# --------------------------------------------------------------------------- #
# 9. model 1 results
# --------------------------------------------------------------------------- #
def slide_model1_results(prs):
    s = content_slide(prs, "04 · Modèle 1",
                      "76,9 % de F1 sur des villes jamais vues", 9, "4 · 6")

    picture(s, FIG / "model1_f1.png", M, 1.68, 8.55, 3.22, border=True)

    kpis = [
        ("0,769", "F1 holdout", GREEN),
        ("72,9 %", "précision", GREEN),
        ("81,2 %", "rappel", GREEN),
        ("100 %", "couverture", GREEN),
        ("6,56", "lift de prédiction", GOLD),
    ]
    ty = 1.72
    for value, text, color in kpis:
        kpi(s, 9.55, ty, 3.05, 0.76, value, text, accent=color, vsize=18,
            lsize=7.0)
        ty += 0.81

    tf = textbox(s, M, 5.02, 8.45, 0.86)
    p = para(tf, first=True, spacing=1.06)
    run(p, "À lire : ", size=9.6, color=DARK, bold=True)
    run(p, "chaque panneau fixe le seuil de note ; le meilleur F1 est obtenu "
           "au seuil ≥ 3, avec un support de 8 % et une confiance de 75 % "
           "(étoile).", size=9.6, color=MUTED)

    takeaway(s, 5.98,
             "Les 54 configurations sont tracées : Apriori et FP-Growth se "
             "superposent, la sélection se joue sur le holdout.", h=0.54,
             size=10.4)

    notes(s, """
Durée cible : 1 min 30.
Voici la figure centrale du modèle 1 : le F1 des 54 configurations. Les courbes
Apriori et FP-Growth sont confondues, ce qui confirme que l'algorithme n'est pas
le facteur limitant. La configuration retenue atteint 0,769 de F1, avec 72,9 % de
précision et 81,2 % de rappel. La couverture est de 100 % : chaque ville du
holdout reçoit une recommandation. Le lift de 6,56 indique un classement très
supérieur au hasard.
""")
    return s


# --------------------------------------------------------------------------- #
# 10. model 1 rule and score
# --------------------------------------------------------------------------- #
def slide_model1_rule(prs):
    s = content_slide(prs, "04 · Modèle 1",
                      "Une règle, trois mesures, un score décomposé", 10, "6")

    rect(s, M, 1.72, 6.35, 4.52, fill=PAPER, line=LINE, radius=0.05)
    label(s, M + 0.30, 1.88, 5.7, "Règle extraite du modèle")

    tf = textbox(s, M + 0.30, 2.24, 0.55, 0.38)
    p = para(tf, first=True)
    run(p, "SI", size=9.2, color=MUTED, bold=True)
    chip(s, M + 0.78, 2.26, 1.58, 0.36, "budget_luxury", size=8.4)
    tf = textbox(s, M + 2.44, 2.24, 0.56, 0.38)
    p = para(tf, first=True)
    run(p, "ET", size=9.2, color=MUTED, bold=True)
    chip(s, M + 2.92, 2.26, 1.66, 0.36, "nightlife_high", size=8.4)

    tf = textbox(s, M + 0.30, 2.80, 0.90, 0.38)
    p = para(tf, first=True)
    run(p, "ALORS", size=9.2, color=GOLD, bold=True)
    chip(s, M + 0.96, 2.82, 1.50, 0.36, "cuisine_high", size=8.4)
    tf = textbox(s, M + 2.52, 2.80, 0.56, 0.38)
    p = para(tf, first=True)
    run(p, "ET", size=9.2, color=MUTED, bold=True)
    chip(s, M + 2.98, 2.82, 1.58, 0.36, "wellness_high", size=8.0)

    metrics = [("8,9 %", "support"), ("100 %", "confiance"), ("1,15", "lift")]
    for i, (v, l) in enumerate(metrics):
        kpi(s, M + 0.30 + i * 1.93, 3.46, 1.75, 0.88, v, l, vsize=18,
            lsize=7.0)

    tf = textbox(s, M + 0.30, 4.56, 5.75, 1.10)
    p = para(tf, first=True, spacing=1.06)
    run(p, "Lecture : ", size=9.6, color=DARK, bold=True)
    run(p, "8,9 % des villes combinent ces deux traits ; quand c’est le cas, "
           "la cuisine et le bien-être sont très bien notés dans 100 % des "
           "cas, soit 1,15× plus souvent que la moyenne.", size=9.6, color=INK)

    tf = textbox(s, M + 0.30, 5.72, 5.75, 0.40)
    p = para(tf, first=True)
    run(p, "Une règle n’est conservée que si son lift dépasse 1 : elle doit "
           "apporter une information.", size=8.8, color=MUTED)

    x = 7.45
    label(s, x, 1.72, 5.0, "De la règle au score")
    tf = textbox(s, x, 2.06, 5.15, 0.32)
    p = para(tf, first=True)
    run(p, "score = Σ (poids × composante) / Σ (poids)", size=10.6,
        color=DARK, bold=True, font=MONO)

    comps = [("Adéquation aux intérêts", 0.55), ("Règles déclenchées", 0.25),
             ("Budget", 0.10), ("Météo", 0.10)]
    ty = 2.62
    for text, value in comps:
        tf = textbox(s, x, ty, 3.4, 0.26)
        p = para(tf, first=True)
        run(p, text, size=9.4, color=INK)
        bw = 3.45
        rect(s, x, ty + 0.26, bw, 0.15, fill=BAR, line=None, radius=0.5)
        rect(s, x, ty + 0.26, bw * value, 0.15, fill=GREEN, line=None,
             radius=0.5)
        tf = textbox(s, x + bw + 0.12, ty + 0.03, 0.9, 0.28)
        p = para(tf, first=True)
        run(p, f"{int(round(value * 100))} %", size=9.4, color=DARK,
            bold=True)
        ty += 0.70

    rect(s, x, 5.48, 5.15, 0.70, fill=SAND, line=None, radius=0.09)
    tf = textbox(s, x + 0.22, 5.48, 4.75, 0.70, anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True, spacing=1.02)
    run(p, "L’écran affiche les règles, leur support, leur confiance et leur "
           "lift.", size=9.2, color=DARK, bold=True)

    takeaway(s, 6.34,
             "Le score n’est pas une boîte noire : il est la somme de quatre "
             "composantes et des règles déclenchées.", h=0.46, size=10.4)

    notes(s, """
Durée cible : 1 min 15.
Une règle n'est pas qu'une phrase : elle a un support, une confiance et un lift.
Ici, 8,9 % des villes déclenchent l'antécédent, et dans ce cas le conséquent est
vrai dans 100 % des cas ; le lift de 1,15 dit que c'est 15 % plus fréquent que la
moyenne.
Côté application, le score combine quatre composantes avec des poids affichés :
intérêts, règles, budget, météo. Rien n'est caché.
""")
    return s


# --------------------------------------------------------------------------- #
# 11. model 2 method and grid
# --------------------------------------------------------------------------- #
def slide_model2_method(prs):
    s = content_slide(prs, "05 · Modèle 2",
                      "Des bandes fixes, 36 configurations, un test exact", 11,
                      "1 · 4")

    picture(s, FIG / "model2_bands.png", M, 1.68, 7.20, 3.72, border=True)
    source(s, M + 0.10, 5.44, 7.0,
           "Figure 5 du rapport — 13 étiquettes, aucune bande vide.")

    x = 8.08
    rect(s, x, 1.72, 4.52, 1.12, fill=PAPER, line=LINE, radius=0.06)
    tf = textbox(s, x + 0.22, 1.82, 4.08, 0.92)
    p = para(tf, first=True)
    run(p, "GRILLE", size=7.4, color=GOLD, bold=True, spacing=130)
    p = para(tf, before=3, spacing=1.0)
    run(p, "4 supports × 3 confiances × 3 lifts", size=9.0, color=INK)
    p = para(tf, before=2)
    run(p, "= 36 configurations", size=10.6, color=GREEN, bold=True)

    rect(s, x, 2.96, 4.52, 1.30, fill=SOFT, line=None, radius=0.06)
    tf = textbox(s, x + 0.22, 3.06, 4.08, 1.10)
    p = para(tf, first=True)
    run(p, "SÉLECTION", size=7.4, color=GOLD, bold=True, spacing=130)
    p = para(tf, before=3, spacing=1.0)
    run(p, "Éligible si ≥ 8 règles et ≥ 50 % des villes couvertes.",
        size=8.8, color=INK)
    p = para(tf, before=3, spacing=1.0)
    run(p, "Puis stabilité > nombre de règles > lift moyen.", size=8.8,
        color=INK)

    rect(s, x, 4.38, 4.52, 1.02, fill=PAPER, line=LINE, radius=0.06)
    tf = textbox(s, x + 0.22, 4.48, 4.08, 0.84)
    p = para(tf, first=True)
    run(p, "VALIDATION", size=7.4, color=GOLD, bold=True, spacing=130)
    p = para(tf, before=3, spacing=1.0)
    run(p, "156 paires · Fisher exact · BH à 5 %", size=9.0, color=INK)

    takeaway(s, 6.10,
             "Configuration retenue : support 15 %, confiance 60 %, lift min "
             "1,1 → 12 règles, 100 % des villes couvertes.", h=0.54)

    notes(s, """
Durée cible : 1 min 15.
Le deuxième modèle ne regroupe pas les villes : il découpe le climat avec des
bandes fixées avant l'analyse. Treize étiquettes, aucune bande vide.
La grille varie quatre supports, trois confiances et trois lifts : 36
configurations. Une configuration est éligible si elle produit au moins 8 règles
et couvre au moins 50 % des villes ; on maximise ensuite la stabilité, puis le
nombre de règles, puis le lift moyen.
La validation croise 13 bandes et 12 conséquents : 156 paires, test exact de
Fisher, correction de Benjamini-Hochberg à 5 %.
""")
    return s


# --------------------------------------------------------------------------- #
# 12. model 2 results
# --------------------------------------------------------------------------- #
def slide_model2_results(prs):
    s = content_slide(prs, "05 · Modèle 2",
                      "12 règles significatives, un effet réel mais modéré", 12,
                      "4 · 6")

    picture(s, FIG / "model2_rules.png", M, 1.68, 7.95, 3.92, border=True)

    cards = [
        ("12", "règles conservées"),
        ("0,005", "q-value maximale"),
        ("1,12–1,34", "lift des règles"),
        ("0,938", "stabilité bootstrap"),
    ]
    ty = 1.72
    for value, text in cards:
        kpi(s, 8.95, ty, 3.65, 0.88, value, text,
            accent=GOLD if value == "0,005" else GREEN, vsize=18, lsize=7.4)
        ty += 0.95

    tf = textbox(s, 8.95, 5.58, 3.65, 0.55)
    p = para(tf, first=True, spacing=1.04)
    run(p, "10 rééchantillonnages · Jaccard moyen 0,938 · minimum 0,917",
        size=8.4, color=MUTED)

    takeaway(s, 6.18,
             "Les associations sont réelles (q < 0,05) mais modestes : le "
             "rapport l’écrit noir sur blanc.", h=0.52)

    notes(s, """
Durée cible : 1 min 30.
Après correction, douze règles survivent, avec une q-value maximale de 0,005 :
elles sont significatives. Mais le lift reste entre 1,12 et 1,34 : l'effet est
réel et modéré, pas spectaculaire. La stabilité bootstrap est de 0,938 sur dix
rééchantillonnages, avec un minimum de 0,917 : les règles ne dépendent pas d'un
découpage chanceux.
""")
    return s


# --------------------------------------------------------------------------- #
# 13. comparison
# --------------------------------------------------------------------------- #
def slide_comparison(prs):
    s = content_slide(prs, "06 · Synthèse",
                      "Deux modèles, deux rôles complémentaires", 13, "6")

    data = [
        ["", "Modèle 1 — recommandation", "Modèle 2 — climat"],
        ["Question", "Quelle ville correspond à ce profil ?",
         "Quel climat va avec quel intérêt ?"],
        ["Entrée", "9 notes d’intérêt + budget",
         "12 températures → 4 familles de bandes"],
        ["Méthode", "Apriori et FP-Growth, 54 configurations",
         "Fisher exact, Benjamini–Hochberg, bootstrap"],
        ["Validation", "Holdout de 112 villes, F1 de 0,769",
         "156 paires testées, 12 règles, q ≤ 0,005"],
        ["Sortie", "11 514 règles, classement des villes",
         "12 règles climat, lift 1,12–1,34"],
        ["Usage", "Classer et expliquer une recommandation",
         "Décrire et nuancer un climat"],
    ]
    table(s, M, 1.72, SW - 2 * M, 4.35, data, [1.55, 5.15, 5.15],
          size=10.2, head_size=10.2, row_h=[0.55] + [0.62] * 6)

    takeaway(s, 6.24,
             "Le modèle 1 décide, le modèle 2 nuance : l’application peut "
             "toujours montrer les deux.", h=0.50)

    notes(s, """
Durée cible : 1 min.
Ce tableau est la synthèse à retenir. Le modèle 1 répond à la question du
voyageur : quelle ville, et pourquoi. Le modèle 2 ne classe pas : il décrit le
climat et vérifie statistiquement les associations. Les deux se complètent :
l'un décide, l'autre nuance.
""")
    return s


# --------------------------------------------------------------------------- #
# 14. best model and criteria
# --------------------------------------------------------------------------- #
def slide_best_model(prs):
    s = content_slide(prs, "06 · Synthèse",
                      "Le modèle retenu, et pourquoi", 14, "6")

    # model 1
    rect(s, M, 1.72, 5.90, 4.35, fill=PAPER, line=LINE, radius=0.05)
    rect(s, M, 1.72, 5.90, 0.075, fill=GREEN)
    tf = textbox(s, M + 0.30, 1.94, 3.3, 0.62)
    p = para(tf, first=True)
    run(p, "M1", size=26, color=GREEN, bold=True, font=DISPLAY)
    run(p, "  modèle déployé", size=8.2, color=GOLD, bold=True, spacing=90)
    tf = textbox(s, M + 4.30, 1.94, 1.32, 0.56)
    p = para(tf, first=True, align=PP_ALIGN.RIGHT)
    run(p, "0,769", size=22, color=GREEN, bold=True, font=DISPLAY)

    tf = textbox(s, M + 0.30, 2.56, 5.25, 0.34)
    p = para(tf, first=True)
    run(p, "Prédire et classer", size=13, color=DARK, bold=True)

    tf = textbox(s, M + 0.30, 3.00, 5.25, 1.55)
    bullet(tf, "F1 de 0,769 sur 112 villes jamais vues.", first=True,
           size=9.8, before=0, spacing=1.05)
    bullet(tf, "Couverture 100 %, lift de prédiction 6,56.", size=9.8,
           spacing=1.05)
    bullet(tf, "11 514 règles, score décomposé en quatre composantes.",
           size=9.8, spacing=1.05)

    rect(s, M + 0.30, 4.58, 5.28, 0.86, fill=SOFT, line=None, radius=0.07)
    tf = textbox(s, M + 0.48, 4.68, 4.95, 0.68)
    p = para(tf, first=True)
    run(p, "CRITÈRES DE SÉLECTION", size=7.2, color=GOLD, bold=True,
        spacing=120)
    p = para(tf, before=3)
    run(p, "F1 > couverture > lift > moins de règles", size=9.2, color=INK)

    tf = textbox(s, M + 0.30, 5.56, 5.25, 0.30)
    p = para(tf, first=True)
    run(p, "Déployé sur Render : profil → top 5 expliqué.", size=8.7,
        color=MUTED)

    # model 2
    x = 6.75
    rect(s, x, 1.72, 5.85, 4.35, fill=SOFT, line=None, radius=0.05)
    rect(s, x, 1.72, 5.85, 0.075, fill=GOLD)
    tf = textbox(s, x + 0.30, 1.94, 3.3, 0.62)
    p = para(tf, first=True)
    run(p, "M2", size=26, color=GOLD, bold=True, font=DISPLAY)
    run(p, "  module d’analyse", size=8.2, color=GOLD, bold=True, spacing=90)
    tf = textbox(s, x + 4.20, 1.94, 1.35, 0.56)
    p = para(tf, first=True, align=PP_ALIGN.RIGHT)
    run(p, "12", size=22, color=GOLD, bold=True, font=DISPLAY)

    tf = textbox(s, x + 0.30, 2.56, 5.20, 0.34)
    p = para(tf, first=True)
    run(p, "Décrire et valider", size=13, color=DARK, bold=True)

    tf = textbox(s, x + 0.30, 3.00, 5.20, 1.55)
    bullet(tf, "156 paires testées, 12 règles à q ≤ 0,005.", first=True,
           size=9.8, before=0, spacing=1.05)
    bullet(tf, "Lift de 1,12 à 1,34, stabilité 0,938.", size=9.8,
           spacing=1.05)
    bullet(tf, "Ne classe pas les villes : il éclaire le climat.", size=9.8,
           spacing=1.05)

    rect(s, x + 0.30, 4.58, 5.25, 0.86, fill=PAPER, line=LINE, radius=0.07)
    tf = textbox(s, x + 0.48, 4.68, 4.90, 0.68)
    p = para(tf, first=True)
    run(p, "CRITÈRES DE SÉLECTION", size=7.2, color=GOLD, bold=True,
        spacing=120)
    p = para(tf, before=3)
    run(p, "Éligibilité > stabilité > nb règles > lift moyen", size=9.2,
        color=INK)

    tf = textbox(s, x + 0.30, 5.56, 5.20, 0.30)
    p = para(tf, first=True)
    run(p, "Sert la page Climate : règles, bandes, mois favorables.",
        size=8.7, color=MUTED)

    takeaway(s, 6.22,
             "Le meilleur modèle est celui qui répond à la question posée : "
             "M1 prédit, M2 éclaire.", h=0.50)

    notes(s, """
Durée cible : 1 min 15.
C'est la diapositive qui répond au point « meilleur modèle et critères ».
Le modèle déployé pour la prédiction est le modèle 1 : il est le seul à classer
des villes, avec un F1 de 0,769, une couverture de 100 % et un lift de 6,56.
Ses critères de sélection sont hiérarchisés : F1, puis couverture, puis lift,
puis compacité.
Le modèle 2 n'est pas un concurrent : il ne classe pas les villes. C'est un
module d'analyse qui valide 12 associations climat-intérêt. On le conserve pour
la page Climate. Si la question est « pourquoi ne pas déployer M2 ? », la réponse
est : parce qu'il ne produit pas de prédiction de ville.
""")
    return s


# --------------------------------------------------------------------------- #
# 15. application home
# --------------------------------------------------------------------------- #
def slide_app_home(prs):
    s = content_slide(prs, "07 · Application",
                      "Une interface qui montre le modèle, pas seulement le "
                      "résultat", 15, "5")

    picture(s, SHOT / "home-light.png", 7.35, 1.68, 5.28, 4.55, border=True)

    pages = [
        ("Recommender", "profil → top 5 expliqué, règle par règle"),
        ("Climate", "bandes, règles validées et mois favorables"),
        ("Explore", "560 villes filtrables par région, budget, bande"),
        ("Methodology", "les choix de méthode, sans jargon"),
    ]
    ty = 1.80
    for i, (name, desc) in enumerate(pages):
        tf = textbox(s, M, ty, 0.50, 0.40)
        p = para(tf, first=True)
        run(p, f"0{i + 1}", size=13, color=GOLD, bold=True, font=DISPLAY)
        tf = textbox(s, M + 0.60, ty - 0.04, 5.90, 0.80)
        p = para(tf, first=True)
        run(p, name, size=12.5, color=DARK, bold=True)
        p = para(tf, before=2)
        run(p, desc, size=9.6, color=MUTED)
        ty += 0.90

    rect(s, M, 5.48, 6.15, 0.82, fill=SOFT, line=None, radius=0.09)
    tf = textbox(s, M + 0.24, 5.48, 5.75, 0.82, anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True, spacing=1.04)
    run(p, "560 villes cartographiées · thème clair et sombre · mobile",
        size=9.6, color=DARK, bold=True)

    takeaway(s, 6.36,
             "Ce que l’on voit à l’écran est exactement ce que le modèle a "
             "calculé.", h=0.46, size=10.4)

    notes(s, """
Durée cible : 45 s.
L'interface a quatre pages. La page d'accueil cartographie les 560 villes,
colorées par bande de température moyenne. L'utilisateur peut ensuite aller vers
le recommandeur, le climat, l'explorateur ou la méthodologie. Le design reprend
les codes du rapport : vert profond, or et crème.
C'est la page que nous ouvrons en démonstration.
""")
    return s


# --------------------------------------------------------------------------- #
# 16. application recommendation
# --------------------------------------------------------------------------- #
def slide_app_reco(prs):
    s = content_slide(prs, "07 · Application",
                      "Du profil au classement, avec les règles visibles", 16,
                      "5")

    picture(s, SHOT / "recommend-light.png", 8.35, 1.68, 4.28, 4.55,
            border=True)

    label(s, M, 1.72, 4.2, "1 · Le profil")
    chip(s, 5.55, 1.66, 1.95, 0.32, "POST /api/recommend", size=7.6,
         fill=SOFT, color=DARK)

    chips = [("Plages", "5/5"), ("Cuisine", "4/5"), ("Mid-range", ""),
             ("Chaud", "")]
    cx = M
    for name, val in chips:
        w = 0.34 + 0.098 * len(name) + (0.30 if val else 0)
        chip(s, cx, 2.03, w, 0.34, name + (f"  {val}" if val else ""),
             size=8.6, fill=PAPER)
        cx += w + 0.10

    label(s, M, 2.58, 4.0, "2 · Le score")
    comps = [("Intérêts", "55 %", 0.55), ("Règles", "25 %", 0.25),
             ("Budget", "10 %", 0.10), ("Météo", "10 %", 0.10)]
    ty = 2.90
    for text, pct, frac in comps:
        tf = textbox(s, M, ty, 1.45, 0.26)
        p = para(tf, first=True)
        run(p, text, size=9.4, color=INK)
        rect(s, M + 1.50, ty + 0.05, 3.35, 0.15, fill=BAR, line=None,
             radius=0.5)
        rect(s, M + 1.50, ty + 0.05, 3.35 * frac, 0.15, fill=GREEN,
             line=None, radius=0.5)
        tf = textbox(s, M + 4.97, ty - 0.02, 0.80, 0.26)
        p = para(tf, first=True)
        run(p, pct, size=9.0, color=DARK, bold=True)
        ty += 0.40

    label(s, M, 4.62, 4.0, "3 · Le résultat")
    tf = textbox(s, M, 4.94, 7.15, 0.92)
    p = para(tf, first=True, spacing=1.04)
    run(p, "#1  Lagos (Portugal) — 1,00 de correspondance", size=11.4,
        color=DARK, bold=True)
    p = para(tf, before=3, spacing=1.04)
    run(p, "« Why this city? » détaille les 5 règles déclenchées, avec "
           "support, confiance et lift.", size=9.6, color=MUTED)

    rect(s, M, 6.02, 7.18, 0.52, fill=SAND, line=None, radius=0.09)
    tf = textbox(s, M + 0.22, 6.02, 6.78, 0.52, anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True)
    run(p, "Aucun classement sans justification : le détail est à un clic.",
        size=9.4, color=DARK, bold=True)

    notes(s, """
Durée cible : 1 min 15.
Voici le parcours réel : l'utilisateur choisit des intérêts, un budget et une
météo. Le système envoie un POST /api/recommend, puis classe les 560 villes.
Le score affiché se décompose en quatre barres, avec les poids visibles. Pour
chaque ville, un bouton « Why this city? » liste les règles déclenchées avec
leurs trois mesures.
Précision si la question vient : le Lagos affiché est la ville portugaise de
l'Algarve, telle que nommée dans le jeu de données ; ce n'est pas Lagos au
Nigeria.
""")
    return s


# --------------------------------------------------------------------------- #
# 17. architecture
# --------------------------------------------------------------------------- #
def slide_architecture(prs):
    s = content_slide(prs, "07 · Application",
                      "Un seul conteneur, des artefacts figés", 17, "5")

    blocks = [
        ("Python", "hors ligne", "nettoyage · modèles · export"),
        ("JSON", "artefacts", "11 514 règles · 12 règles climat"),
        ("Express", "API TypeScript", "validation Zod · lecture seule"),
        ("React", "interface", "4 pages · thèmes clair/sombre"),
    ]
    bw, gap = 2.62, 0.43
    x = M
    for i, (name, kind, desc) in enumerate(blocks):
        fill = SAND if name == "JSON" else PAPER
        rect(s, x, 1.75, bw, 1.55, fill=fill, line=LINE, radius=0.07)
        tf = textbox(s, x + 0.22, 1.90, bw - 0.44, 1.25)
        p = para(tf, first=True)
        run(p, name, size=16, color=DARK, bold=True, font=DISPLAY)
        p = para(tf, before=1)
        run(p, kind.upper(), size=7.2, color=GOLD, bold=True, spacing=100)
        p = para(tf, before=6, spacing=1.02)
        run(p, desc, size=8.8, color=MUTED)
        if i < 3:
            tf = textbox(s, x + bw, 2.32, gap, 0.40,
                         anchor=MSO_ANCHOR.MIDDLE)
            p = para(tf, first=True, align=PP_ALIGN.CENTER)
            run(p, "→", size=17, color=GOLD, bold=True)
        x += bw + gap

    rect(s, M, 3.65, 7.35, 2.55, fill=PAPER, line=LINE, radius=0.05)
    label(s, M + 0.28, 3.80, 6.8, "Surface de l’API")
    eps = [
        ("GET", "/api/cities", "catalogue filtrable"),
        ("GET", "/api/cities/:id", "fiche + climat"),
        ("GET", "/api/climate/rules", "12 règles validées"),
        ("POST", "/api/recommend", "top 5 expliqué"),
    ]
    ty = 4.16
    for method, path, desc in eps:
        tf = textbox(s, M + 0.28, ty, 0.55, 0.30)
        p = para(tf, first=True)
        run(p, method, size=8, color=GOLD, bold=True, font=MONO)
        tf = textbox(s, M + 0.92, ty, 3.15, 0.30)
        p = para(tf, first=True)
        run(p, path, size=9.4, color=DARK, bold=True, font=MONO)
        tf = textbox(s, M + 4.20, ty, 2.85, 0.30)
        p = para(tf, first=True)
        run(p, desc, size=9, color=MUTED)
        ty += 0.46

    rect(s, 8.35, 3.65, 4.25, 2.55, fill=SOFT, line=None, radius=0.05)
    label(s, 8.60, 3.80, 3.8, "Garanties")
    guards = ["Entrées validées par Zod",
              "Helmet + limitation de débit",
              "Erreurs normalisées en JSON",
              "Lecture seule, sauf /recommend"]
    ty = 4.18
    for g in guards:
        tf = textbox(s, 8.60, ty, 3.75, 0.32)
        p = para(tf, first=True)
        run(p, "—  ", size=9.4, color=GOLD, bold=True)
        run(p, g, size=9.2, color=INK)
        ty += 0.46

    takeaway(s, 6.36,
             "Un conteneur, aucun secret : les artefacts sont dans le dépôt et "
             "suffisent à servir l’application.", h=0.48, size=10.4)

    notes(s, """
Durée cible : 45 s.
L'architecture tient en quatre blocs : Python hors ligne, les artefacts JSON,
l'API Express et l'interface React. L'API est en lecture seule sauf la
recommandation, et toutes les entrées passent par Zod. Côté sécurité : Helmet,
limitation de débit et erreurs normalisées.
Aucune base de données : les artefacts versionnés sont la source de vérité.
""")
    return s


# --------------------------------------------------------------------------- #
# 18. quality and deployment
# --------------------------------------------------------------------------- #
def slide_quality(prs):
    s = content_slide(prs, "07 · Application",
                      "30 tests serveur, 49 cas de parité, une CI verte", 18,
                      "5 · 8")

    values = [("30", "tests serveur"), ("9", "tests Python"),
              ("49", "cas de parité"), ("CI", "verte sur main")]
    for i, (v, l) in enumerate(values):
        kpi(s, M + i * 3.02, 1.72, 2.85, 0.90, v, l,
            vsize=23 if v != "CI" else 21, lsize=7.4)

    rect(s, M, 2.90, 5.95, 2.95, fill=PAPER, line=LINE, radius=0.05)
    label(s, M + 0.28, 3.04, 5.3, "Vérification")
    cmds = [
        ("npm test", "4 fichiers, 30 tests : API, climat, modèle, recommandation"),
        ("npm run test:rules", "9 tests Python + validation des artefacts"),
        ("npm run check:golden", "49 cas de parité Python ↔ TypeScript"),
    ]
    ty = 3.40
    for cmd, desc in cmds:
        tf = textbox(s, M + 0.28, ty, 5.4, 0.62)
        p = para(tf, first=True)
        run(p, cmd, size=9.4, color=DARK, bold=True, font=MONO)
        p = para(tf, before=2)
        run(p, desc, size=8.7, color=MUTED)
        ty += 0.74

    x = 7.00
    rect(s, x, 2.90, 5.60, 2.95, fill=SOFT, line=None, radius=0.05)
    label(s, x + 0.28, 3.04, 5.0, "Mise en ligne")
    lines = [
        ("Docker multi-étapes", "client + serveur compilés, node non privilégié"),
        ("Healthcheck", "/api/health → 560 villes, 11 514 règles, 12 règles"),
        ("Render gratuit", "Francfort, branche suivie, redéploiement auto"),
        ("URL publique", "travelmind-5vv1.onrender.com"),
    ]
    ty = 3.40
    for name, desc in lines:
        tf = textbox(s, x + 0.28, ty, 5.0, 0.58)
        p = para(tf, first=True)
        run(p, name, size=9.6, color=DARK, bold=True)
        p = para(tf, before=2)
        run(p, desc, size=8.7, color=MUTED)
        ty += 0.58

    takeaway(s, 6.08,
             "Les mêmes artefacts servent le rapport, les tests et "
             "l’application : une seule source de vérité.", h=0.50)

    notes(s, """
Durée cible : 1 min.
La qualité est vérifiée à trois niveaux : les tests serveur, les tests Python et
la parité entre les deux implémentations. La CI est verte. Le déploiement est un
simple conteneur Docker sur l'offre gratuite de Render : pas de base de données,
pas de clé secrète. Le healthcheck expose les compteurs des artefacts.
""")
    return s


# --------------------------------------------------------------------------- #
# 19. deliverables
# --------------------------------------------------------------------------- #
def slide_deliverables(prs):
    s = content_slide(prs, "08 · Livrables",
                      "Tout est livré, tout est vérifiable", 19, "7 · 8")

    cards = [
        ("01", "RAPPORT", "29 pages", "10 figures · 14 tableaux",
         "Théorie, avant/après, comparaison, meilleur modèle, critères.",
         "Moodle · un seul déposant"),
        ("02", "SOUTENANCE", "23 slides", "PPTX · notes incluses",
         "Ce deck, avec le scénario de démonstration et les preuves.",
         "Remis au jury"),
        ("03", "CODE", "4 notebooks", "3 exécutés + 1 prototype",
         "Modèle 1, modèle 2, évaluations ; prototype d’exploration.",
         "GitHub · 30 + 9 + 49 tests"),
        ("04", "APPLICATION", "En ligne", "4 pages · API",
         "React, Express, Docker ; artefacts JSON versionnés.",
         "travelmind-5vv1.onrender.com"),
    ]
    cw, gap = 2.85, 0.16
    for i, (num, kind, value, sub, text, proof) in enumerate(cards):
        x = M + i * (cw + gap)
        rect(s, x, 1.72, cw, 3.15, fill=PAPER, line=LINE, radius=0.06)
        rect(s, x, 1.72, cw, 0.06, fill=GREEN if i < 3 else GOLD)
        tf = textbox(s, x + 0.20, 1.90, cw - 0.36, 0.30)
        p = para(tf, first=True)
        run(p, num, size=12, color=GOLD, bold=True, font=DISPLAY)
        run(p, "  " + kind, size=7.2, color=GOLD, bold=True, spacing=110)
        tf = textbox(s, x + 0.20, 2.24, cw - 0.36, 0.55)
        p = para(tf, first=True)
        run(p, value, size=18, color=DARK, bold=True, font=DISPLAY)
        p = para(tf, before=1)
        run(p, sub, size=7.8, color=MUTED, bold=True)
        tf = textbox(s, x + 0.20, 2.98, cw - 0.36, 1.10)
        p = para(tf, first=True, spacing=1.04)
        run(p, text, size=9.0, color=INK)
        tf = textbox(s, x + 0.20, 4.20, cw - 0.36, 0.50)
        p = para(tf, first=True, spacing=1.02)
        run(p, proof, size=8.0, color=GREEN, bold=True)

    rect(s, M, 5.10, SW - 2 * M, 0.92, fill=SOFT, line=None, radius=0.07)
    tf = textbox(s, M + 0.24, 5.18, 1.55, 0.72)
    p = para(tf, first=True)
    run(p, "DÉMO 3 MIN", size=8.0, color=GOLD, bold=True, spacing=130)
    p = para(tf, before=2)
    run(p, "le parcours", size=8.8, color=MUTED)

    steps = ["Accueil", "Profil", "Top 5", "Why this city", "Climate"]
    sx = 2.35
    for i, step in enumerate(steps):
        w = 1.72 if step != "Why this city" else 1.95
        chip(s, sx, 5.34, w, 0.40, step, size=8.4, fill=PAPER)
        sx += w
        if i < len(steps) - 1:
            tf = textbox(s, sx, 5.34, 0.28, 0.40, anchor=MSO_ANCHOR.MIDDLE)
            p = para(tf, first=True, align=PP_ALIGN.CENTER)
            run(p, "→", size=14, color=GOLD, bold=True)
            sx += 0.28

    takeaway(s, 6.18,
             "Rapport, deck, notebooks, application : chaque livrable est "
             "public ou déposé, et renvoie aux mêmes artefacts.", h=0.50)

    notes(s, """
Durée cible : 45 s.
Les quatre livrables sont là. Le rapport fait 29 pages, avec 10 figures et
14 tableaux ; il est déposé sur Moodle par un seul membre, comme demandé, pour
un groupe de quatre. Le deck que vous voyez contient les notes. Le code est
dans quatre notebooks Jupyter, dont trois exécutés avec leurs sorties, plus les
tests. L'application est en
ligne sur Render.
La bande du bas donne le parcours de démonstration en trois minutes.
""")
    return s


# --------------------------------------------------------------------------- #
# 20. limits and perspectives
# --------------------------------------------------------------------------- #
def slide_limits(prs):
    s = content_slide(prs, "09 · Recul critique",
                      "Ce que le projet ne fait pas encore", 20, "6")

    rect(s, M, 1.72, 5.85, 4.35, fill=PAPER, line=LINE, radius=0.05)
    label(s, M + 0.30, 1.88, 5.2, "Limites assumées")
    lims = [
        "11 514 règles : beaucoup sont redondantes.",
        "Lift climatique modéré (1,12–1,34).",
        "Le modèle 2 teste une seule bande à la fois.",
        "Scores relatifs à une requête, non absolus.",
        "Notes subjectives, non vérifiées sur place.",
        "Pas de temps réel ; Render endort l’instance.",
    ]
    tf = textbox(s, M + 0.30, 2.26, 5.2, 3.55)
    for i, l in enumerate(lims):
        bullet(tf, l, first=(i == 0), size=11.0, before=14, spacing=1.06)

    x = 6.85
    rect(s, x, 1.72, 5.75, 4.35, fill=SOFT, line=None, radius=0.05)
    label(s, x + 0.30, 1.88, 5.1, "Prolongements")
    pers = [
        "Élaguer les règles par lift et confiance.",
        "Tester deux antécédents climatiques combinés.",
        "Enrichir le catalogue et les descriptions.",
        "Interface bilingue et comptes utilisateurs.",
        "Mettre les artefacts en cache au démarrage.",
        "Ajouter un retour utilisateur pour prioriser.",
    ]
    tf = textbox(s, x + 0.30, 2.26, 5.1, 3.55)
    for i, l in enumerate(pers):
        bullet(tf, l, first=(i == 0), size=11.0, before=14, spacing=1.06,
               color=INK)

    takeaway(s, 6.24,
             "Nous préférons un modèle modeste mais honnête à un modèle "
             "spectaculaire mais opaque.", h=0.50)

    notes(s, """
Durée cible : 45 s.
Nous assumons les limites : trop de règles, un lift climatique modéré, un seul
antécédent par règle, des scores relatifs, des notes subjectives et une instance
gratuite qui s'endort.
Les perspectives sont concrètes : élagage, antécédents multiples, catalogue plus
large, interface bilingue, cache et retour utilisateur.
""")
    return s


# --------------------------------------------------------------------------- #
# 21. closing assessment
# --------------------------------------------------------------------------- #
def slide_conclusion(prs):
    s = content_slide(prs, "10 · Bilan",
                      "Huit exigences, une seule source de vérité", 21, "tous")

    rect(s, M, 1.72, 3.55, 3.92, fill=GREEN, line=None, radius=0.06)
    tf = textbox(s, M + 0.30, 1.94, 2.95, 1.55, anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True, align=PP_ALIGN.CENTER)
    run(p, "8/8", size=64, color=WHITE, bold=True, font=DISPLAY)
    p = para(tf, align=PP_ALIGN.CENTER)
    run(p, "EXIGENCES COUVERTES", size=7.4, color=PALE, bold=True,
        spacing=80)
    tf = textbox(s, M + 0.30, 4.18, 2.95, 1.10)
    p = para(tf, first=True, align=PP_ALIGN.CENTER, spacing=1.05)
    run(p, "Aucun point de la fiche", size=9.2, color=PALE)
    p = para(tf, align=PP_ALIGN.CENTER, spacing=1.05)
    run(p, "n’est laissé de côté.", size=9.2, color=PALE)

    proofs = [
        ("Modèles", "54 + 36 configurations",
         "F1 0,769 · 12 règles à q ≤ 0,005"),
        ("Application", "4 pages · API · Docker",
         "Profil → top 5 · Render"),
        ("Preuves", "29 p. · 10 fig. · 14 tab.",
         "30 + 9 + 49 tests · CI verte"),
        ("Code", "4 notebooks Jupyter", "3 exécutés · Python ↔ TypeScript"),
    ]
    x0, y0 = 4.55, 1.72
    cw, ch, gap = 3.92, 1.86, 0.16
    for i, (title, value, sub) in enumerate(proofs):
        col, row = i % 2, i // 2
        x = x0 + col * (cw + gap)
        y = y0 + row * (ch + gap)
        rect(s, x, y, cw, ch, fill=PAPER, line=LINE, radius=0.06)
        tf = textbox(s, x + 0.24, y + 0.18, cw - 0.44, 1.5)
        p = para(tf, first=True)
        run(p, title.upper(), size=7.4, color=GOLD, bold=True, spacing=120)
        p = para(tf, before=5)
        run(p, value, size=13.2, color=DARK, bold=True)
        p = para(tf, before=4, spacing=1.02)
        run(p, sub, size=9.0, color=MUTED)

    rect(s, M, 5.86, SW - 2 * M, 0.86, fill=GREEN, line=None, radius=0.08)
    tf = textbox(s, M + 0.35, 5.86, SW - 2 * M - 0.7, 0.86,
                 anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True, align=PP_ALIGN.CENTER, spacing=1.04)
    run(p, "Un recommandeur explicable, mesuré et reproductible — ",
        size=12.2, color=WHITE)
    run(p, "les règles sont le modèle.", size=12.2, color=PALE, bold=True)

    notes(s, """
Durée cible : 45 s.
Les huit exigences sont couvertes. Nous avons les deux grilles d'entraînement,
l'application qui prédit sur un profil utilisateur, et les preuves : rapport,
figures, tableaux, tests, notebooks et URL publique.
La phrase à retenir : les règles ne sont pas une couche d'explication posée sur
un modèle opaque, elles sont le modèle lui-même.
""")
    return s


# --------------------------------------------------------------------------- #
# 22. team
# --------------------------------------------------------------------------- #
def slide_team(prs):
    s = content_slide(prs, "10 · Bilan",
                      "Quatre blocs, une relecture croisée", 22, "7")

    people = [
        ("RAHALI", "Zoheir Abdelwadoud", "Web complet",
         "React, API Express, intégration des deux modèles, tests, Docker, CI "
         "et mise en ligne."),
        ("ABUBAKR", "Jafar", "Modèle 1",
         "Nettoyage, transactions, Apriori / FP-Growth, 54 configurations, "
         "parité Python ↔ TypeScript."),
        ("METLOUG", "Kosey", "Modèle 2",
         "Bandes fixes, Fisher exact, Benjamini–Hochberg, stabilité bootstrap, "
         "export des artefacts."),
        ("MEKHALFA", "Ilyes", "Interface et déploiement",
         "Application React, visualisations, captures, Docker, CI, rapport et "
         "support de soutenance."),
    ]
    for i, (last, first, role, desc) in enumerate(people):
        col, row = i % 2, i // 2
        x = M + col * 6.02
        y = 1.75 + row * 2.10
        rect(s, x, y, 5.75, 1.90, fill=PAPER, line=LINE, radius=0.05)
        rect(s, x, y, 0.06, 1.90, fill=GOLD)
        tf = textbox(s, x + 0.30, y + 0.22, 5.2, 0.72)
        p = para(tf, first=True)
        run(p, last, size=13, color=DARK, bold=True, spacing=40)
        run(p, "  " + first, size=11.5, color=MUTED)
        p = para(tf, before=2)
        run(p, role.upper(), size=7.6, color=GOLD, bold=True, spacing=120)
        tf = textbox(s, x + 0.30, y + 1.00, 5.15, 0.78)
        p = para(tf, first=True, spacing=1.03)
        run(p, desc, size=9.4, color=INK)

    takeaway(s, 6.12,
             "Groupe de 4 · rapport déposé sur Moodle par un seul membre · "
             "chaque livrable relu par un autre.", h=0.50)

    notes(s, """
Durée cible : 45 s.
La répartition suit les quatre blocs du projet : le web complet, le modèle 1,
le modèle 2, et l'interface avec le déploiement. Chaque membre a relu et validé
les livrables des autres.
Le rapport a été déposé sur Moodle par un seul membre, comme demandé, pour un
groupe de quatre.
""")
    return s


# --------------------------------------------------------------------------- #
# 23. thanks
# --------------------------------------------------------------------------- #
def slide_thanks(prs):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    rect(s, 0, 0, SW, SH, fill=DARK)
    rect(s, 0, 0, 0.16, SH, fill=GOLD)

    tf = textbox(s, 0.95, 1.20, 7.0, 0.35)
    p = para(tf, first=True)
    run(p, "TRAVELMIND · MINI-PROJET MACHINE LEARNING", size=9.5,
        color=GOLD, bold=True, spacing=200)

    tf = textbox(s, 0.95, 1.68, 7.0, 1.12)
    p = para(tf, first=True)
    run(p, "Merci.", size=64, color=WHITE, bold=True, font=DISPLAY)

    tf = textbox(s, 0.95, 2.92, 7.0, 0.55)
    p = para(tf, first=True)
    run(p, "Questions ?", size=24, color=PALE)

    rect(s, 0.95, 3.70, 1.05, 0.05, fill=GOLD)

    tf = textbox(s, 0.95, 3.98, 7.2, 1.55)
    p = para(tf, first=True)
    run(p, "DÉMONSTRATION", size=7.8, color=GOLD, bold=True, spacing=170)
    p = para(tf, before=3)
    run(p, "travelmind-5vv1.onrender.com", size=14, color=WHITE, bold=True)
    p = para(tf, before=8)
    run(p, "CODE SOURCE", size=7.8, color=GOLD, bold=True, spacing=170)
    p = para(tf, before=3)
    run(p, "github.com/Kosey-Metloug/travelmind", size=14, color=WHITE,
        bold=True)

    tf = textbox(s, 0.95, 5.82, 7.0, 0.34)
    p = para(tf, first=True)
    run(p, "Rapport 29 pages · 10 figures · 14 tableaux · 4 notebooks (3 exécutés)",
        size=8.8, color=PALE)

    tf = textbox(s, 0.95, 6.30, 9.2, 0.62)
    p = para(tf, first=True)
    run(p, "RAHALI Zoheir Abdelwadoud  ·  ABUBAKR Jafar  ·  METLOUG Kosey  ·  "
           "MEKHALFA Ilyes", size=9.5, color=PALE)
    p = para(tf, before=3)
    run(p, "École Supérieure en Informatique 08-Mai-1945 · Sidi Bel Abbès · "
           "2026–2027", size=8.4, color=PALE2)

    picture(s, SHOT / "recommend-light.png", 8.35, 1.35, 4.10, 4.40,
            border=True)

    notes(s, """
Durée cible : 30 s.
Merci de votre attention. La démonstration est en ligne et le code est public :
nous pouvons ouvrir l'application et répondre aux questions, notamment sur la
sélection des configurations, la correction des tests multiples ou la différence
entre le modèle 1 et le modèle 2.
""")
    return s


# --------------------------------------------------------------------------- #
# main
# --------------------------------------------------------------------------- #
def main():
    prs = Presentation()
    prs.slide_width = Inches(SW)
    prs.slide_height = Inches(SH)

    cp = prs.core_properties
    cp.title = "TravelMind — soutenance de mini-projet Machine Learning"
    cp.author = ("RAHALI Zoheir Abdelwadoud, ABUBAKR Jafar, METLOUG Kosey, "
                 "MEKHALFA Ilyes")
    cp.subject = ("Règles d'association pour la recommandation de destinations "
                  "— version ultime")
    cp.keywords = ("Apriori, FP-Growth, Fisher exact, Benjamini-Hochberg, "
                   "React, Express, Render")
    cp.comments = "Deck généré par reports/presentation/build_deck_ultimate.py"

    slide_cover(prs)
    slide_compliance(prs)
    slide_context(prs)
    slide_data(prs)
    slide_preprocessing(prs)
    slide_pipeline(prs)
    slide_model1_principle(prs)
    slide_model1_protocol(prs)
    slide_model1_results(prs)
    slide_model1_rule(prs)
    slide_model2_method(prs)
    slide_model2_results(prs)
    slide_comparison(prs)
    slide_best_model(prs)
    slide_app_home(prs)
    slide_app_reco(prs)
    slide_architecture(prs)
    slide_quality(prs)
    slide_deliverables(prs)
    slide_limits(prs)
    slide_conclusion(prs)
    slide_team(prs)
    slide_thanks(prs)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    prs.save(OUT)
    print(f"Deck written: {OUT} ({len(prs.slides)} slides)")


if __name__ == "__main__":
    main()






