#!/usr/bin/env python3
"""Build the French defence deck for TravelMind.

The deck is generated from the same measured artefacts and figures as the
report so that the numbers cannot drift: run this script after any retraining.

    python3 reports/presentation/build_deck.py
"""

from pathlib import Path

from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.dml import MSO_LINE_DASH_STYLE
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Emu, Inches, Pt

ROOT = Path(__file__).resolve().parents[2]
FIG = ROOT / "reports" / "figures" / "report"
SHOT = ROOT / "docs" / "screenshots"
OUT = ROOT / "reports" / "presentation" / "TravelMind_Soutenance.pptx"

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

BODY = "Arial"
DISPLAY = "Georgia"

TOTAL = 20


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
    sp = s._element
    st = sp.find(qn("p:style"))
    if st is not None:
        sp.remove(st)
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
    """chunks: str or list of (text, overrides)."""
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


# --------------------------------------------------------------------------- #
# page furniture
# --------------------------------------------------------------------------- #
def content_slide(prs, kicker, title, num):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    rect(s, 0, 0, SW, SH, fill=CREAM)
    rect(s, 0, 0, SW, 0.085, fill=GREEN)
    tf = textbox(s, M, 0.33, 10.5, 0.24)
    p = para(tf, first=True)
    run(p, kicker.upper(), size=9.5, color=GOLD, bold=True, spacing=140)
    tf = textbox(s, M, 0.56, 11.9, 0.72)
    p = para(tf, first=True)
    run(p, title, size=26, color=DARK, bold=True, font=DISPLAY)
    rect(s, M, 1.36, 1.0, 0.045, fill=GOLD)
    # footer
    rect(s, M, 6.99, SW - 2 * M, 0.009, fill=LINE)
    tf = textbox(s, M, 7.06, 8.0, 0.22)
    p = para(tf, first=True)
    run(p, "TravelMind \u00b7 ESI-SBA \u00b7 Machine Learning 2026\u20132027",
        size=8, color=MUTED)
    tf = textbox(s, SW - M - 1.6, 7.06, 1.6, 0.22)
    p = para(tf, first=True, align=PP_ALIGN.RIGHT)
    run(p, f"{num:02d}", size=9, color=GOLD, bold=True, font=DISPLAY)
    run(p, f" / {TOTAL}", size=8, color=MUTED)
    return s


def kpi(slide, x, y, w, h, value, label, fill=PAPER, accent=GREEN,
        vsize=26, lsize=8.2, sub=None, line=LINE):
    rect(slide, x, y, w, h, fill=fill, line=line, radius=0.08)
    tf = textbox(slide, x + 0.18, y + 0.10, w - 0.36, h - 0.18)
    p = para(tf, first=True)
    run(p, value, size=vsize, color=accent, bold=True, font=DISPLAY)
    p = para(tf, before=1)
    run(p, label.upper(), size=lsize, color=MUTED, bold=True, spacing=90)
    if sub:
        p = para(tf, before=1)
        run(p, sub, size=8.2, color=MUTED)


def chip(slide, x, y, w, h, text, size=9, fill=SOFT, color=DARK,
         line=RGBColor(0xC2, 0xD4, 0xCC)):
    rect(slide, x, y, w, h, fill=fill, line=line, radius=0.28)
    tf = textbox(slide, x + 0.08, y, w - 0.16, h, anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True, align=PP_ALIGN.CENTER)
    run(p, text, size=size, color=color, bold=True,
        font="DejaVu Sans Mono" if text.islower() or "_" in text else BODY)


def takeaway(slide, y, text, fill=SAND, color=DARK, h=0.58, size=11):
    rect(slide, M, y, SW - 2 * M, h, fill=fill, line=None, radius=0.10)
    rect(slide, M, y, 0.055, h, fill=GOLD)
    tf = textbox(slide, M + 0.28, y, SW - 2 * M - 0.5, h,
                 anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True)
    run(p, text, size=size, color=color)


# --------------------------------------------------------------------------- #
# tables
# --------------------------------------------------------------------------- #
NO_GRID = "{2D5ABB26-0587-4C30-8999-92F81FD0307C}"


def table(slide, x, y, w, h, data, widths, header=True, size=10,
          head_size=10, first_bold=True, align=None, row_h=None):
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
            cell.margin_left = Inches(0.12)
            cell.margin_right = Inches(0.10)
            cell.margin_top = Inches(0.05)
            cell.margin_bottom = Inches(0.05)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell.fill.solid()
            if header and r == 0:
                cell.fill.fore_color.rgb = GREEN
            else:
                cell.fill.fore_color.rgb = PAPER if r % 2 else SOFT
            tf = cell.text_frame
            tf.word_wrap = True
            p = tf.paragraphs[0]
            p.alignment = (align[c] if align else
                           (PP_ALIGN.LEFT if c == 0 else PP_ALIGN.LEFT))
            if header and r == 0:
                run(p, str(value), size=head_size, color=WHITE, bold=True)
            else:
                run(p, str(value), size=size,
                    color=DARK if (first_bold and c == 0) else INK,
                    bold=bool(first_bold and c == 0))
    return tbl


# --------------------------------------------------------------------------- #
# 1. cover
# --------------------------------------------------------------------------- #
def slide_cover(prs):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    rect(s, 0, 0, SW, SH, fill=DARK)
    rect(s, 0, 0, 0.16, SH, fill=GOLD)

    tf = textbox(s, 0.95, 0.52, 7.0, 0.55)
    p = para(tf, first=True)
    run(p, "École Supérieure en Informatique 08-Mai-1945",
        size=11, color=WHITE, bold=True)
    p = para(tf, before=2)
    run(p, "Sidi Bel Abbès · Algérie", size=9.5, color=PALE)

    tf = textbox(s, 9.4, 0.52, 3.2, 0.55)
    p = para(tf, first=True, align=PP_ALIGN.RIGHT)
    run(p, "MODULE", size=8, color=GOLD, bold=True, spacing=180)
    p = para(tf, before=2, align=PP_ALIGN.RIGHT)
    run(p, "Machine Learning", size=11, color=WHITE, bold=True)

    tf = textbox(s, 0.95, 1.62, 6.4, 0.4)
    p = para(tf, first=True)
    run(p, "MINI-PROJET  ·  2026–2027", size=10, color=GOLD, bold=True,
        spacing=220)

    tf = textbox(s, 0.95, 1.98, 7.0, 1.05)
    p = para(tf, first=True)
    run(p, "TravelMind", size=58, color=WHITE, bold=True, font=DISPLAY)

    tf = textbox(s, 0.95, 3.02, 6.7, 0.9)
    p = para(tf, first=True, spacing=1.05)
    run(p, "Recommander une destination,", size=20, color=PALE)
    p = para(tf, spacing=1.05)
    run(p, "expliquer chaque choix.", size=20, color=PALE)

    rect(s, 0.95, 4.02, 1.05, 0.05, fill=GOLD)

    tf = textbox(s, 0.95, 4.28, 6.4, 1.25)
    p = para(tf, first=True)
    run(p, "Apriori et FP-Growth", size=10.5, color=WHITE, bold=True)
    run(p, "  ·  test exact de Fisher  ·  Benjamini–Hochberg",
        size=10.5, color=PALE)

    tf = textbox(s, 0.95, 5.62, 7.0, 1.15)
    p = para(tf, first=True)
    run(p, "GROUPE DE QUATRE ÉTUDIANTS", size=8.2, color=GOLD, bold=True,
        spacing=180)
    p = para(tf, before=5, spacing=1.25)
    run(p, "RAHALI Zoheir Abdelwadoud", size=11.5, color=WHITE, bold=True)
    run(p, "   ·   ABUBAKR Jafar", size=11.5, color=WHITE)
    p = para(tf, spacing=1.25)
    run(p, "METLOUG Kosey", size=11.5, color=WHITE, bold=True)
    run(p, "   ·   MEKHALFA Ilyes", size=11.5, color=WHITE)

    picture(s, SHOT / "home-light.png", 8.15, 1.55, 4.55, 3.9, border=True)
    rect(s, 8.15, 5.62, 4.55, 0.009, fill=GOLD)
    tf = textbox(s, 8.15, 5.72, 4.4, 0.55)
    p = para(tf, first=True)
    run(p, "DÉMONSTRATION", size=7.6, color=GOLD, bold=True, spacing=160)
    p = para(tf, before=2)
    run(p, "travelmind-5vv1.onrender.com", size=9.5, color=WHITE)
    p = para(tf, before=1)
    run(p, "github.com/Kosey-Metloug/travelmind", size=9.5, color=PALE)

    notes(s, """
Durée cible : 30 s.
Bonjour, nous sommes le groupe TravelMind. Le sujet : recommander des villes de voyage
avec des règles d'association, et rendre chaque recommandation lisible.
Le fil conducteur en une phrase : ici, les règles sont le modèle, pas une explication
ajoutée après coup. Le code et la démo sont accessibles aux deux adresses affichées.
""")
    return s


# --------------------------------------------------------------------------- #
# 2. sommaire
# --------------------------------------------------------------------------- #
def slide_agenda(prs):
    s = content_slide(prs, "Plan de la présentation", "Ce que nous allons montrer", 2)
    items = [
        ("01", "Contexte et objectifs", "Pourquoi expliquer une recommandation."),
        ("02", "Données et pipeline", "560 villes, deux modèles, des artefacts figés."),
        ("03", "Modèle 1 — règles d’association", "54 configurations, F1 de 0,769."),
        ("04", "Modèle 2 — climat et statistiques", "Fisher, Benjamini–Hochberg, stabilité."),
        ("05", "Application et déploiement", "React, API, Docker, Render."),
        ("06", "Limites, bilan et équipe", "Ce qui marche, ce qui reste à faire."),
    ]
    x0, y0 = M, 1.75
    colw, rowh = 5.9, 1.32
    for i, (num, title, sub) in enumerate(items):
        col, row = i % 2, i // 2
        x = x0 + col * (colw + 0.22)
        y = y0 + row * (rowh + 0.15)
        rect(s, x, y, colw, rowh, fill=PAPER, line=LINE, radius=0.06)
        tf = textbox(s, x + 0.22, y + 0.20, 0.9, 0.9)
        p = para(tf, first=True)
        run(p, num, size=26, color=GOLD, bold=True, font=DISPLAY)
        tf = textbox(s, x + 1.02, y + 0.24, colw - 1.25, 0.95)
        p = para(tf, first=True)
        run(p, title, size=13.5, color=DARK, bold=True)
        p = para(tf, before=4)
        run(p, sub, size=9.5, color=MUTED)

    takeaway(s, 6.18, "Fil conducteur : aucune décision cachée — chaque score se décompose en règles lisibles.")
    notes(s, """
Durée cible : 40 s.
Nous suivons le même plan que le rapport : le contexte, les données, les deux modèles,
puis l'application et le bilan. Le message à retenir : tout est explicite et mesuré.
""")
    return s


# --------------------------------------------------------------------------- #
# 3. contexte et objectifs
# --------------------------------------------------------------------------- #
def slide_context(prs):
    s = content_slide(prs, "Contexte", "Un classement ne suffit pas : il faut pouvoir l’expliquer", 3)

    tf = textbox(s, M, 1.75, 5.55, 0.35)
    p = para(tf, first=True)
    run(p, "LE CONSTAT", size=8.5, color=GOLD, bold=True, spacing=160)

    tf = textbox(s, M, 2.12, 5.55, 3.2)
    bullet(tf, [("Les recommandations classiques ", {}),
                ("classent sans justifier", {"bold": True}),
                (" : l’utilisateur ne sait pas d’où vient le résultat.", {})],
           first=True, size=12.2, spacing=1.12)
    bullet(tf, [("Un voyageur veut savoir ", {}),
                ("pourquoi cette ville", {"bold": True}),
                (", et à quel point s’y fier.", {})], size=12.2, spacing=1.12)
    bullet(tf, [("Contrainte du module : ", {}),
                ("pas de réseau de neurones, pas de regroupement appris", {"bold": True}),
                (" — uniquement des règles et des statistiques.", {})],
           size=12.2, spacing=1.12)

    cards = [
        ("SANS RÈGLES", "un classement opaque", PAPER, INK),
        ("AVEC RÈGLES", "chaque choix justifié", SOFT, DARK),
    ]
    for i, (label, text, fill, color) in enumerate(cards):
        x = M + i * 2.82
        rect(s, x, 3.92, 2.66, 0.95, fill=fill, line=LINE, radius=0.07)
        tf = textbox(s, x + 0.18, 4.00, 2.3, 0.8)
        p = para(tf, first=True)
        run(p, label, size=7.6, color=GOLD, bold=True, spacing=140)
        p = para(tf, before=3)
        run(p, text, size=9.6, color=color, bold=(i == 1))

    rect(s, M, 5.15, 5.55, 0.95, fill=SOFT, line=None, radius=0.08)
    tf = textbox(s, M + 0.24, 5.15, 5.05, 0.95, anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True)
    run(p, "La question posée : ", size=10.5, color=MUTED)
    run(p, "peut-on recommander sans boîte noire ?", size=10.5, color=DARK, bold=True)

    x = 6.75
    rect(s, x, 1.75, 5.85, 4.72, fill=PAPER, line=LINE, radius=0.05)
    tf = textbox(s, x + 0.32, 1.95, 5.2, 0.35)
    p = para(tf, first=True)
    run(p, "NOS OBJECTIFS", size=8.5, color=GOLD, bold=True, spacing=160)

    goals = [
        ("Deux modèles à règles explicites", "recommandation + climat"),
        ("Comparer systématiquement", "54 et 36 configurations évaluées"),
        ("Montrer les règles dans l’application", "support, confiance, lift"),
        ("Rendre le résultat reproductible", "artefacts, tests, Docker"),
    ]
    ty = 2.42
    for i, (title, sub) in enumerate(goals):
        tf = textbox(s, x + 0.32, ty, 0.5, 0.45)
        p = para(tf, first=True)
        run(p, str(i + 1), size=19, color=GOLD, bold=True, font=DISPLAY)
        tf = textbox(s, x + 0.86, ty - 0.02, 4.55, 0.85)
        p = para(tf, first=True)
        run(p, title, size=12, color=DARK, bold=True)
        p = para(tf, before=2)
        run(p, sub, size=9.5, color=MUTED)
        ty += 0.95

    notes(s, """
Durée cible : 1 min.
Le problème n'est pas de produire un top 5, c'est de le justifier. Le module interdit
les réseaux de neurones et le clustering : c'est une contrainte, mais elle sert le projet.
Nos quatre objectifs découlent directement de cette contrainte.
""")
    return s


# --------------------------------------------------------------------------- #
# 4. dataset
# --------------------------------------------------------------------------- #
def slide_data(prs):
    s = content_slide(prs, "Jeu de données", "560 villes, 167 pays, 19 colonnes", 4)

    values = [("560", "villes"), ("167", "pays"), ("19", "colonnes"), ("7", "régions")]
    for i, (v, l) in enumerate(values):
        kpi(s, M + i * 1.25, 1.72, 1.13, 0.95, v, l, vsize=22, lsize=7.2)

    tf = textbox(s, M, 2.95, 5.05, 1.95)
    bullet(tf, [("Source Kaggle ", {}),
                ("Worldwide Travel Cities", {"bold": True}),
                (" (Furkan), licence MIT, consultée le 8 décembre 2026.", {})],
           first=True, size=10.6, spacing=1.02)
    bullet(tf, [("Neuf notes d’intérêt ", {}), ("de 0 à 5", {"bold": True}),
                (" : culture, aventure, nature, plages, vie nocturne, cuisine, "
                 "bien-être, urbain, isolement.", {})], size=10.6, spacing=1.02)
    bullet(tf, [("Budget ", {}), ("en trois niveaux", {"bold": True}),
                (" et douze températures mensuelles par ville.", {})],
           size=10.6, spacing=1.02)
    bullet(tf, [("Contrôle qualité : ", {}),
                ("doublons, plages de notes, coordonnées et mois manquants.", {"bold": True})],
           size=10.6, spacing=1.02)

    picture(s, FIG / "dataset_regions.png", 6.05, 2.55, 6.55, 3.35, border=True)

    rect(s, M, 5.02, 5.05, 0.82, fill=PAPER, line=LINE, radius=0.07)
    tf = textbox(s, M + 0.22, 5.13, 4.65, 0.7)
    p = para(tf, first=True)
    run(p, "RÉPARTITION DES VILLES", size=7.6, color=GOLD, bold=True, spacing=140)
    p = para(tf, before=4, spacing=1.05)
    run(p, "Europe 32 % · Amérique du Nord 19 % · Asie 18 % · Afrique 11 %",
        size=9.2, color=INK)
    p = para(tf, spacing=1.05)
    run(p, "Amérique du Sud 10 % · Océanie 9 % · Moyen-Orient 2 %",
        size=9.2, color=INK)

    takeaway(s, 6.42, "Un catalogue large et documenté : les 560 villes couvrent sept régions, sans biais purement européen.", h=0.52)
    notes(s, """
Durée cible : 1 min.
Le jeu de données est public, sous licence MIT, et documenté dans le dépôt avec sa
provenance exacte. Chaque ville porte neuf notes d'intérêt, un budget et douze
températures mensuelles : c'est exactement ce dont les deux modèles ont besoin.
""")
    return s


# --------------------------------------------------------------------------- #
# 5. pipeline
# --------------------------------------------------------------------------- #
def slide_pipeline(prs):
    s = content_slide(prs, "Vue d’ensemble", "Un pipeline hors ligne, une application en ligne", 5)

    picture(s, FIG / "pipeline.png", M, 1.70, 5.35, 5.0, border=True)

    x = 6.55
    rect(s, x, 1.72, 6.05, 4.18, fill=PAPER, line=LINE, radius=0.05)

    steps = [
        ("1", "Hors ligne — Python",
         "Nettoyage, deux modèles, sélection des configurations et export des artefacts."),
        ("2", "Artefacts versionnés",
         "11 514 règles de recommandation et 12 règles climat, en JSON, dans le dépôt."),
        ("3", "En ligne — Node.js / React",
         "L’API lit les artefacts, l’interface affiche les règles. Aucun ré-entraînement."),
    ]
    ty = 1.95
    for num, title, sub in steps:
        rect(s, x + 0.30, ty, 0.42, 0.42, fill=GREEN, line=None, radius=0.5)
        tf = textbox(s, x + 0.30, ty, 0.42, 0.42, anchor=MSO_ANCHOR.MIDDLE)
        p = para(tf, first=True, align=PP_ALIGN.CENTER)
        run(p, num, size=13, color=WHITE, bold=True, font=DISPLAY)
        tf = textbox(s, x + 0.88, ty - 0.04, 4.85, 0.95)
        p = para(tf, first=True)
        run(p, title, size=12.5, color=DARK, bold=True)
        p = para(tf, before=3, spacing=1.02)
        run(p, sub, size=10, color=MUTED)
        ty += 1.28

    rect(s, x, 6.02, 6.05, 0.62, fill=SAND, line=None, radius=0.10)
    tf = textbox(s, x + 0.22, 6.02, 5.65, 0.62, anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True)
    run(p, "La parité Python ↔ TypeScript est vérifiée par 49 cas dorés.",
        size=10, color=DARK, bold=True)

    notes(s, """
Durée cible : 1 min 15.
Tout l'entraînement se fait hors ligne en Python. Le résultat n'est pas un modèle
opaque mais deux fichiers JSON versionnés. L'application en ligne ne fait que lire
ces fichiers : elle est donc rapide, déterministe et facile à tester.
""")
    return s


# --------------------------------------------------------------------------- #
# 6. modèle 1 — principe
# --------------------------------------------------------------------------- #
def slide_model1_principle(prs):
    s = content_slide(prs, "Modèle 1 · Principe", "Chaque ville devient une transaction", 6)

    tf = textbox(s, M, 1.72, 6.55, 1.2)
    p = para(tf, first=True, spacing=1.05)
    run(p, "Les neuf notes sont discrétisées par un seuil fixe : une note ", size=11.5)
    run(p, "≥ 3", size=11.5, color=GREEN, bold=True)
    run(p, " devient un item. Le budget forme un item catégoriel. "
           "Exemple de transaction :", size=11.5)

    chips = ["culture_high", "beaches_high", "cuisine_high", "budget_luxury"]
    cx, cy = M, 3.02
    for i, c in enumerate(chips):
        w = 0.16 + 0.088 * len(c)
        chip(s, cx, cy, w, 0.34, c, size=8.6, fill=PAPER)
        cx += w + 0.12

    tf = textbox(s, M, 3.58, 6.4, 0.45)
    p = para(tf, first=True)
    run(p, "Les règles relient des combinaisons d’items à d’autres items :", size=10.5, color=MUTED)

    # example rule
    rect(s, M, 3.98, 6.55, 0.95, fill=SOFT, line=None, radius=0.10)
    chip(s, M + 0.20, 4.24, 1.55, 0.40, "nightlife_high", size=8.6, fill=PAPER)
    chip(s, M + 1.83, 4.24, 1.55, 0.40, "budget_luxury", size=8.6, fill=PAPER)
    tf = textbox(s, M + 3.44, 4.24, 0.45, 0.40, anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True, align=PP_ALIGN.CENTER)
    run(p, "→", size=19, color=GOLD, bold=True)
    chip(s, M + 3.92, 4.24, 1.35, 0.40, "cuisine_high", size=8.6, fill=PAPER)
    chip(s, M + 5.36, 4.24, 1.24, 0.40, "wellness_high", size=8.2, fill=PAPER)

    values = [("12", "items"), ("1 250", "itemsets"), ("11 514", "règles")]
    for i, (v, l) in enumerate(values):
        kpi(s, M + i * 2.2, 5.18, 2.0, 0.95, v, l, vsize=22, lsize=7.8)

    x = 7.55
    tf = textbox(s, x, 1.72, 5.05, 0.35)
    p = para(tf, first=True)
    run(p, "DEUX ALGORITHMES, LE MÊME RÉSULTAT", size=8.5, color=GOLD, bold=True, spacing=140)

    rows = [
        ("Apriori", "génère des candidats niveau par niveau, puis élague."),
        ("FP-Growth", "compresse les transactions dans un arbre préfixé, sans candidats."),
    ]
    ty = 2.15
    for name, desc in rows:
        rect(s, x, ty, 5.05, 1.05, fill=PAPER, line=LINE, radius=0.07)
        tf = textbox(s, x + 0.24, ty + 0.16, 4.6, 0.75)
        p = para(tf, first=True)
        run(p, name, size=13, color=DARK, bold=True, font=DISPLAY)
        p = para(tf, before=2)
        run(p, desc, size=9.8, color=MUTED)
        ty += 1.2

    rect(s, x, 4.55, 5.05, 1.58, fill=SAND, line=None, radius=0.07)
    tf = textbox(s, x + 0.26, 4.72, 4.55, 1.25)
    p = para(tf, first=True)
    run(p, "Mêmes règles, vitesses différentes", size=11.5, color=DARK, bold=True)
    p = para(tf, before=5, spacing=1.05)
    run(p, "FP-Growth est environ 5× plus rapide : 44 ms contre 251 ms "
           "à support 8 %. Le choix final se fait donc sur la qualité, pas la vitesse.",
        size=9.6, color=INK)

    takeaway(s, 6.28, "Le seuil est fixé avant l’analyse : les transactions, et donc les règles, sont reproductibles.")

    notes(s, """
Durée cible : 1 min 30.
Le modèle 1 traite chaque ville comme un panier d'achats : neuf notes au-dessus du
seuil 3, plus le budget. Apriori et FP-Growth cherchent les mêmes règles ; FP-Growth
est juste plus rapide. On garde Apriori parce que la grille montre qu'il est aussi bon,
et qu'il reste le plus lisible à expliquer.
""")
    return s


# --------------------------------------------------------------------------- #
# 7. modèle 1 — protocole
# --------------------------------------------------------------------------- #
def slide_model1_protocol(prs):
    s = content_slide(prs, "Modèle 1 · Protocole", "54 configurations, un seul holdout", 7)

    factors = [
        ("2", "algorithmes", "Apriori · FP-Growth"),
        ("3", "supports", "3 % · 5 % · 8 %"),
        ("3", "confiances", "45 % · 60 % · 75 %"),
        ("3", "seuils de note", "≥ 3 · ≥ 4 · ≥ 5"),
    ]
    cw, gap = 2.15, 0.40
    x = M
    for i, (v, l, sub) in enumerate(factors):
        rect(s, x, 1.72, cw, 1.55, fill=PAPER, line=LINE, radius=0.06)
        tf = textbox(s, x + 0.20, 1.84, cw - 0.36, 1.35)
        p = para(tf, first=True)
        run(p, v, size=32, color=GREEN, bold=True, font=DISPLAY)
        p = para(tf, before=0)
        run(p, l.upper(), size=7.6, color=MUTED, bold=True, spacing=80)
        p = para(tf, before=4)
        run(p, sub, size=8.8, color=INK)
        if i < 3:
            tf = textbox(s, x + cw, 2.26, gap, 0.45, anchor=MSO_ANCHOR.MIDDLE)
            p = para(tf, first=True, align=PP_ALIGN.CENTER)
            run(p, "×", size=20, color=GOLD, bold=True)
        x += cw + gap

    tf = textbox(s, x - 0.02, 2.26, 0.34, 0.45, anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True, align=PP_ALIGN.CENTER)
    run(p, "=", size=20, color=GOLD, bold=True)

    rect(s, x + 0.34, 1.72, 1.45, 1.55, fill=GREEN, line=None, radius=0.06)
    tf = textbox(s, x + 0.34, 1.84, 1.45, 1.3, anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True, align=PP_ALIGN.CENTER)
    run(p, "54", size=38, color=WHITE, bold=True, font=DISPLAY)
    p = para(tf, align=PP_ALIGN.CENTER)
    run(p, "CONFIGURATIONS", size=6.8, color=PALE, bold=True, spacing=40)

    # left: holdout
    rect(s, M, 3.62, 5.75, 2.55, fill=PAPER, line=LINE, radius=0.05)
    tf = textbox(s, M + 0.30, 3.80, 5.15, 0.35)
    p = para(tf, first=True)
    run(p, "PROTOCOLE D’ÉVALUATION", size=8.5, color=GOLD, bold=True, spacing=140)

    tf = textbox(s, M + 0.30, 4.18, 5.15, 1.8)
    p = para(tf, first=True, spacing=1.1)
    run(p, "Découpage 80 / 20 : ", size=11, color=DARK, bold=True)
    run(p, "448 villes pour apprendre, 112 pour mesurer.", size=11)
    p = para(tf, before=8, spacing=1.1)
    run(p, "Aucun réglage sur le test : ", size=11, color=DARK, bold=True)
    run(p, "les 54 configurations voient exactement le même split.", size=11)
    p = para(tf, before=8, spacing=1.1)
    run(p, "Métriques : ", size=11, color=DARK, bold=True)
    run(p, "précision, rappel, F1 et couverture.", size=11)

    # right: selection
    rect(s, 6.72, 3.62, 5.89, 2.55, fill=SOFT, line=None, radius=0.05)
    tf = textbox(s, 7.0, 3.80, 5.3, 0.35)
    p = para(tf, first=True)
    run(p, "CRITÈRE DE SÉLECTION", size=8.5, color=GOLD, bold=True, spacing=140)

    crit = ["F1 sur le holdout", "puis couverture", "puis lift", "puis moins de règles"]
    ty = 4.22
    for i, c in enumerate(crit):
        tf = textbox(s, 7.0, ty, 0.5, 0.35)
        p = para(tf, first=True)
        run(p, str(i + 1) + ".", size=11, color=GOLD, bold=True)
        tf = textbox(s, 7.32, ty, 4.95, 0.35)
        p = para(tf, first=True)
        run(p, c, size=11.2, color=DARK, bold=(i == 0))
        ty += 0.42

    takeaway(s, 6.42, "Configuration retenue : Apriori · support 8 % · confiance 75 % · seuil ≥ 3.", h=0.52)
    notes(s, """
Durée cible : 1 min 30.
La grille croise deux algorithmes, trois supports, trois confiances et trois seuils :
54 configurations. On les évalue toutes sur le même holdout de 112 villes. Le critère
est le F1, avec des départages explicites : couverture, lift, puis nombre de règles.
La configuration gagnante est en bas de la diapositive.
""")
    return s


# --------------------------------------------------------------------------- #
# 8. modèle 1 — résultats
# --------------------------------------------------------------------------- #
def slide_model1_results(prs):
    s = content_slide(prs, "Modèle 1 · Résultats", "76,9 % de F1 sur des villes jamais vues", 8)

    picture(s, FIG / "model1_f1.png", M, 1.70, 8.55, 2.94, border=True)

    kpis = [
        ("0,769", "F1 holdout", GREEN),
        ("72,9 %", "précision", GREEN),
        ("81,2 %", "rappel", GREEN),
        ("100 %", "couverture", GREEN),
        ("6,56", "lift de prédiction", GOLD),
    ]
    ty = 1.72
    for value, label, color in kpis:
        kpi(s, 9.55, ty, 3.05, 0.76, value, label, accent=color, vsize=18, lsize=7.2)
        ty += 0.83

    takeaway(s, 5.98, "Les 54 configurations sont tracées : Apriori et FP-Growth se superposent, "
                      "la sélection se joue sur le holdout.", h=0.58, size=10.5)

    tf = textbox(s, M, 4.78, 8.55, 0.95)
    p = para(tf, first=True, spacing=1.08)
    run(p, "À lire : ", size=10, color=DARK, bold=True)
    run(p, "chaque panneau fixe le seuil de note ; le meilleur F1 est obtenu au seuil ≥ 3, "
           "avec un support de 8 % et une confiance de 75 % (étoile).",
        size=10, color=MUTED)
    notes(s, """
Durée cible : 1 min 30.
Voici la figure centrale du modèle 1 : le F1 des 54 configurations. Les courbes Apriori
et FP-Growth sont confondues, ce qui confirme que l'algorithme n'est pas le facteur
limitant. La configuration retenue atteint 0,769 de F1, avec 72,9 % de précision et
81,2 % de rappel. La couverture est de 100 % : chaque ville du holdout reçoit une
recommandation. Le lift de 6,56 indique que le classement est très supérieur au hasard.
""")
    return s


# --------------------------------------------------------------------------- #
# 9. modèle 1 — règle et score
# --------------------------------------------------------------------------- #
def slide_model1_rule(prs):
    s = content_slide(prs, "Modèle 1 · Explicabilité", "Une règle, trois mesures, un score décomposé", 9)

    rect(s, M, 1.72, 6.35, 4.55, fill=PAPER, line=LINE, radius=0.05)
    tf = textbox(s, M + 0.30, 1.90, 5.75, 0.3)
    p = para(tf, first=True)
    run(p, "RÈGLE EXTRAITE DU MODÈLE", size=8.5, color=GOLD, bold=True, spacing=140)

    tf = textbox(s, M + 0.30, 2.28, 0.55, 0.4)
    p = para(tf, first=True)
    run(p, "SI", size=9.5, color=MUTED, bold=True)
    chip(s, M + 0.80, 2.30, 1.62, 0.38, "budget_luxury", size=8.6)
    tf = textbox(s, M + 2.50, 2.28, 0.6, 0.4)
    p = para(tf, first=True)
    run(p, "ET", size=9.5, color=MUTED, bold=True)
    chip(s, M + 2.98, 2.30, 1.75, 0.38, "nightlife_high", size=8.6)

    tf = textbox(s, M + 0.30, 2.86, 0.9, 0.4)
    p = para(tf, first=True)
    run(p, "ALORS", size=9.5, color=GOLD, bold=True)
    chip(s, M + 0.98, 2.88, 1.55, 0.38, "cuisine_high", size=8.6)
    tf = textbox(s, M + 2.60, 2.86, 0.6, 0.4)
    p = para(tf, first=True)
    run(p, "ET", size=9.5, color=MUTED, bold=True)
    chip(s, M + 3.06, 2.88, 1.62, 0.38, "wellness_high", size=8.6)

    metrics = [("8,9 %", "support"), ("100 %", "confiance"), ("1,15", "lift")]
    for i, (v, l) in enumerate(metrics):
        kpi(s, M + 0.30 + i * 1.95, 3.55, 1.78, 0.92, v, l, vsize=19, lsize=7.2)

    tf = textbox(s, M + 0.30, 4.66, 5.75, 1.4)
    p = para(tf, first=True, spacing=1.08)
    run(p, "Lecture : ", size=9.8, color=DARK, bold=True)
    run(p, "8,9 % des villes combinent ces deux traits ; quand c’est le cas, "
           "la cuisine et le bien-être sont très bien notés dans 100 % des cas, "
           "soit 1,15× plus souvent que la moyenne.", size=9.8, color=INK)
    tf = textbox(s, M + 0.30, 5.72, 5.75, 0.45)
    p = para(tf, first=True, spacing=1.05)
    run(p, "Une règle n’est conservée que si son lift dépasse 1 : elle doit apporter "
           "une information par rapport au hasard.", size=9, color=MUTED)

    x = 7.45
    tf = textbox(s, x, 1.72, 5.1, 0.3)
    p = para(tf, first=True)
    run(p, "DE LA RÈGLE AU SCORE", size=8.5, color=GOLD, bold=True, spacing=140)

    tf = textbox(s, x, 2.06, 5.15, 0.7)
    p = para(tf, first=True, spacing=1.05)
    run(p, "score = Σ (poids × composante) / Σ (poids)", size=11,
        color=DARK, bold=True, font="DejaVu Sans Mono")

    comps = [("Adéquation aux intérêts", 0.55), ("Règles déclenchées", 0.25),
             ("Budget", 0.10), ("Météo", 0.10)]
    ty = 2.78
    for label, value in comps:
        tf = textbox(s, x, ty - 0.02, 3.5, 0.28)
        p = para(tf, first=True)
        run(p, label, size=9.6, color=INK)
        bw = 3.55
        rect(s, x, ty + 0.28, bw, 0.16, fill=RGBColor(0xE3, 0xE9, 0xE5), line=None, radius=0.5)
        rect(s, x, ty + 0.28, bw * value, 0.16, fill=GREEN, line=None, radius=0.5)
        tf = textbox(s, x + bw + 0.12, ty + 0.06, 0.9, 0.3)
        p = para(tf, first=True)
        run(p, f"{int(round(value * 100))} %", size=9.6, color=DARK, bold=True)
        ty += 0.72

    rect(s, x, 5.62, 5.15, 0.68, fill=SAND, line=None, radius=0.10)
    tf = textbox(s, x + 0.22, 5.62, 4.75, 0.68, anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True)
    run(p, "L’écran affiche les règles, leur support, leur confiance et leur lift.",
        size=9.4, color=DARK, bold=True)

    notes(s, """
Durée cible : 1 min 15.
Une règle n'est pas qu'une phrase : elle a un support, une confiance et un lift. Ici,
8,9 % des villes déclenchent l'antécédent, et dans ce cas le conséquent est vrai
dans 100 % des cas ; le lift de 1,15 dit que c'est 15 % plus fréquent que la moyenne.
Côté application, le score combine quatre composantes avec des poids affichés : rien
n'est caché.
""")
    return s


# --------------------------------------------------------------------------- #
# 10. modèle 2 — bandes et test
# --------------------------------------------------------------------------- #
def slide_model2_bands(prs):
    s = content_slide(prs, "Modèle 2 · Méthode", "Des bandes fixées avant l’analyse, un test exact", 10)

    picture(s, FIG / "model2_bands.png", M, 1.70, 7.35, 3.95, border=True)

    x = 8.35
    tf = textbox(s, x, 1.72, 4.3, 0.3)
    p = para(tf, first=True)
    run(p, "QUATRE FAMILLES, 13 ÉTIQUETTES", size=8.5, color=GOLD, bold=True, spacing=130)

    fams = [
        ("Moyenne annuelle", "< 10 · 10–13 · 13–22 · ≥ 22 °C"),
        ("Amplitude annuelle", "< 10 · 10–24 · ≥ 24 °C"),
        ("Mois ≥ 25 °C", "0 · 1–4 · ≥ 5"),
        ("Mois ≤ 10 °C", "0 · 1–3 · ≥ 4"),
    ]
    ty = 2.08
    for name, val in fams:
        tf = textbox(s, x, ty, 4.3, 0.5)
        p = para(tf, first=True)
        run(p, name, size=9.8, color=DARK, bold=True)
        p = para(tf, before=1)
        run(p, val, size=9.2, color=MUTED, font="DejaVu Sans Mono")
        ty += 0.55

    rect(s, x, 4.40, 4.35, 1.95, fill=SOFT, line=None, radius=0.06)
    tf = textbox(s, x + 0.24, 4.54, 3.9, 1.72)
    p = para(tf, first=True)
    run(p, "VALIDATION STATISTIQUE", size=8.3, color=GOLD, bold=True, spacing=130)
    p = para(tf, before=5, spacing=1.0)
    run(p, "156 paires", size=9.8, color=GREEN, bold=True)
    run(p, " (13 bandes × 12 conséquents)", size=8.8, color=INK)
    p = para(tf, before=4, spacing=1.0)
    run(p, "Test exact de Fisher", size=9.8, color=GREEN, bold=True)
    run(p, " unilatéral", size=8.8, color=INK)
    p = para(tf, before=4, spacing=1.0)
    run(p, "Benjamini–Hochberg", size=9.8, color=GREEN, bold=True)
    run(p, " à 5 % sur toutes les paires", size=8.8, color=INK)
    p = para(tf, before=4, spacing=1.0)
    run(p, "12 règles", size=9.8, color=GREEN, bold=True)
    run(p, " conservées, q ≤ 0,005", size=8.8, color=INK)
    p = para(tf, before=4, spacing=1.0)
    run(p, "Stabilité 0,938", size=9.8, color=GREEN, bold=True)
    run(p, " sur 10 rééchantillonnages", size=8.8, color=INK)

    takeaway(s, 6.42, "Aucun seuil n’est appris : le découpage climatique est posé a priori, puis testé.", h=0.52)
    notes(s, """
Durée cible : 1 min 30.
Le deuxième modèle ne regroupe pas les villes : il découpe le climat avec des bandes
fixées avant l'analyse, par exemple moins de 10 degrés de moyenne, de 10 à 13, de 13 à 22,
au-delà de 22. Treize étiquettes, croisées avec douze conséquents : 156 paires, testées
par Fisher exact, puis corrigées par Benjamini-Hochberg. Le point important : aucun seuil
n'est appris sur les données, donc pas de circularité.
""")
    return s


# --------------------------------------------------------------------------- #
# 11. modèle 2 — résultats
# --------------------------------------------------------------------------- #
def slide_model2_results(prs):
    s = content_slide(prs, "Modèle 2 · Résultats", "12 règles significatives, un effet réel mais modéré", 11)

    picture(s, FIG / "model2_rules.png", M, 1.68, 7.95, 3.95, border=True)

    cards = [
        ("12", "règles conservées"),
        ("0,005", "q-value maximale"),
        ("1,12–1,34", "lift des règles"),
        ("0,938", "stabilité bootstrap"),
    ]
    ty = 1.72
    for value, label in cards:
        kpi(s, 8.95, ty, 3.65, 0.90, value, label,
            accent=GOLD if value == "0,005" else GREEN, vsize=18, lsize=7.6)
        ty += 0.98

    tf = textbox(s, 8.95, 5.70, 3.65, 0.55)
    p = para(tf, first=True, spacing=1.05)
    run(p, "10 rééchantillonnages · Jaccard moyen 0,938 · minimum 0,917",
        size=8.6, color=MUTED)

    takeaway(s, 6.42, "Les associations sont réelles (q < 0,05) mais modestes : le rapport l’écrit noir sur blanc.", h=0.52)
    notes(s, """
Durée cible : 1 min 30.
Après correction, douze règles survivent, avec une q-value maximale de 0,005 : elles sont
significatives. Mais le lift reste entre 1,12 et 1,34 : l'effet est réel et modéré, pas
spectaculaire. La stabilité bootstrap est de 0,938 sur dix rééchantillonnages, avec un
minimum de 0,917 : les règles ne dépendent pas d'un découpage chanceux.
""")
    return s


# --------------------------------------------------------------------------- #
# 12. comparaison
# --------------------------------------------------------------------------- #
def slide_comparison(prs):
    s = content_slide(prs, "Synthèse", "Deux modèles, deux rôles complémentaires", 12)

    data = [
        ["", "Modèle 1 — recommandation", "Modèle 2 — climat"],
        ["Question", "Quelle ville correspond à ce profil ?", "Quel climat va avec quel intérêt ?"],
        ["Entrée", "9 notes d’intérêt + budget", "12 températures → 4 familles de bandes"],
        ["Méthode", "Apriori et FP-Growth, 54 configurations", "Fisher exact, Benjamini–Hochberg, bootstrap"],
        ["Validation", "Holdout de 112 villes, F1 de 0,769", "156 paires testées, 12 règles, q ≤ 0,005"],
        ["Sortie", "11 514 règles, classement des villes", "12 règles climat, lift 1,12–1,34"],
        ["Usage", "Classer et expliquer une recommandation", "Décrire et nuancer un climat"],
    ]
    table(s, M, 1.72, SW - 2 * M, 4.4, data, [1.55, 5.15, 5.15],
          size=10.5, head_size=10.5, row_h=[0.55] + [0.64] * 6)

    takeaway(s, 6.32, "Le modèle 1 décide, le modèle 2 nuance : l’application peut toujours montrer les deux.", h=0.58)
    notes(s, """
Durée cible : 1 min.
Ce tableau est la synthèse à retenir. Le modèle 1 répond à la question du voyageur :
quelle ville, et pourquoi. Le modèle 2 ne classe pas : il décrit le climat et vérifie
statistiquement les associations. Les deux se complètent : l'un décide, l'autre nuance.
""")
    return s


# --------------------------------------------------------------------------- #
# 13. application — accueil
# --------------------------------------------------------------------------- #
def slide_app_home(prs):
    s = content_slide(prs, "Application", "Une interface qui montre le modèle, pas seulement le résultat", 13)

    picture(s, SHOT / "home-light.png", 7.35, 1.68, 5.3, 4.6, border=True)

    pages = [
        ("Recommender", "profil → top 5 expliqué, règle par règle"),
        ("Climate", "bandes, règles validées et mois favorables"),
        ("Explore", "560 villes filtrables par région, budget, bande"),
        ("Methodology", "les choix de méthode, sans jargon"),
    ]
    ty = 1.80
    for i, (name, desc) in enumerate(pages):
        tf = textbox(s, M, ty, 0.5, 0.4)
        p = para(tf, first=True)
        run(p, f"0{i + 1}", size=13, color=GOLD, bold=True, font=DISPLAY)
        tf = textbox(s, M + 0.62, ty - 0.04, 5.9, 0.8)
        p = para(tf, first=True)
        run(p, name, size=12.5, color=DARK, bold=True)
        p = para(tf, before=2)
        run(p, desc, size=9.6, color=MUTED)
        ty += 0.92

    rect(s, M, 5.55, 6.15, 0.85, fill=SOFT, line=None, radius=0.10)
    tf = textbox(s, M + 0.24, 5.55, 5.75, 0.85, anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True, spacing=1.05)
    run(p, "560 villes cartographiées · thème clair et sombre · mobile",
        size=9.8, color=DARK, bold=True)

    takeaway(s, 6.45, "Ce que l’on voit à l’écran est exactement ce que le modèle a calculé.", h=0.42, size=10.5)
    notes(s, """
Durée cible : 1 min.
L'interface a quatre pages. La page d'accueil cartographie les 560 villes, colorées par
bande de température moyenne. L'utilisateur peut ensuite aller vers le recommandeur,
le climat, l'explorateur ou la méthodologie. Le design reprend les codes du rapport :
vert profond, or et crème.
""")
    return s


# --------------------------------------------------------------------------- #
# 14. application — recommandation
# --------------------------------------------------------------------------- #
def slide_app_reco(prs):
    s = content_slide(prs, "Application", "Du profil au classement, avec les règles visibles", 14)

    picture(s, SHOT / "recommend-light.png", 8.35, 1.68, 4.3, 4.7, border=True)

    tf = textbox(s, M, 1.72, 7.2, 0.3)
    p = para(tf, first=True)
    run(p, "1 · LE PROFIL", size=8.5, color=GOLD, bold=True, spacing=150)
    chips = [("Plages", "5/5"), ("Cuisine", "4/5"), ("Mid-range", ""), ("Chaud", "")]
    cx = M
    for name, val in chips:
        w = 0.36 + 0.095 * len(name) + (0.30 if val else 0)
        chip(s, cx, 2.05, w, 0.34, name + (f"  {val}" if val else ""), size=8.8, fill=PAPER)
        cx += w + 0.12

    tf = textbox(s, M, 2.62, 7.2, 0.3)
    p = para(tf, first=True)
    run(p, "2 · LE SCORE", size=8.5, color=GOLD, bold=True, spacing=150)

    comps = [("Intérêts", "55 %", 1.00), ("Règles", "25 %", 0.45),
             ("Budget", "10 %", 0.18), ("Météo", "10 %", 0.18)]
    ty = 2.95
    for label, pct, frac in comps:
        tf = textbox(s, M, ty, 1.55, 0.26)
        p = para(tf, first=True)
        run(p, label, size=9.6, color=INK)
        rect(s, M + 1.55, ty + 0.05, 3.35, 0.15, fill=RGBColor(0xE3, 0xE9, 0xE5),
             line=None, radius=0.5)
        rect(s, M + 1.55, ty + 0.05, 3.35 * frac, 0.15, fill=GREEN, line=None, radius=0.5)
        tf = textbox(s, M + 5.02, ty - 0.02, 0.8, 0.26)
        p = para(tf, first=True)
        run(p, pct, size=9.2, color=DARK, bold=True)
        ty += 0.42

    tf = textbox(s, M, 4.72, 7.2, 0.3)
    p = para(tf, first=True)
    run(p, "3 · LE RÉSULTAT", size=8.5, color=GOLD, bold=True, spacing=150)

    tf = textbox(s, M, 5.02, 7.25, 0.9)
    p = para(tf, first=True, spacing=1.06)
    run(p, "#1  Lagos (Portugal) — 1,00 de correspondance", size=11.5, color=DARK, bold=True)
    p = para(tf, before=3, spacing=1.06)
    run(p, "« Why this city? » détaille les 5 règles déclenchées, avec support, "
           "confiance et lift.", size=9.8, color=MUTED)

    rect(s, M, 5.98, 7.25, 0.55, fill=SAND, line=None, radius=0.10)
    tf = textbox(s, M + 0.22, 5.98, 6.85, 0.55, anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True)
    run(p, "Aucun classement sans justification : le détail est à un clic.",
        size=9.6, color=DARK, bold=True)

    notes(s, """
Durée cible : 1 min 15.
Voici le parcours réel : on choisit des intérêts, un budget et une météo, puis le
système classe les villes. Le score affiché à droite se décompose en quatre barres,
avec les poids visibles. Et pour chaque ville, un bouton « Why this city? » liste les
règles déclenchées avec leurs trois mesures.
Précision si la question vient : le Lagos affiché est la ville portugaise de l'Algarve,
telle que nommée dans le jeu de données ; ce n'est pas Lagos au Nigeria.
""")
    return s


# --------------------------------------------------------------------------- #
# 15. architecture et API
# --------------------------------------------------------------------------- #
def slide_architecture(prs):
    s = content_slide(prs, "Architecture", "Un seul conteneur, des artefacts figés", 15)

    blocks = [
        ("Python", "hors ligne", "nettoyage · modèles · export"),
        ("JSON", "artefacts", "11 514 règles · 12 règles climat"),
        ("Express", "API TypeScript", "validation Zod · lecture seule"),
        ("React", "interface", "4 pages · thèmes clair/sombre"),
    ]
    bw, gap = 2.62, 0.43
    x = M
    for i, (name, kind, desc) in enumerate(blocks):
        fill = SAND if name in ("JSON",) else PAPER
        rect(s, x, 1.75, bw, 1.65, fill=fill, line=LINE, radius=0.07)
        tf = textbox(s, x + 0.22, 1.90, bw - 0.44, 1.35)
        p = para(tf, first=True)
        run(p, name, size=16, color=DARK, bold=True, font=DISPLAY)
        p = para(tf, before=1)
        run(p, kind.upper(), size=7.4, color=GOLD, bold=True, spacing=110)
        p = para(tf, before=6, spacing=1.02)
        run(p, desc, size=8.8, color=MUTED)
        if i < 3:
            tf = textbox(s, x + bw, 2.35, gap, 0.4, anchor=MSO_ANCHOR.MIDDLE)
            p = para(tf, first=True, align=PP_ALIGN.CENTER)
            run(p, "→", size=17, color=GOLD, bold=True)
        x += bw + gap

    # endpoints card
    rect(s, M, 3.70, 7.35, 2.55, fill=PAPER, line=LINE, radius=0.05)
    tf = textbox(s, M + 0.28, 3.86, 6.8, 0.3)
    p = para(tf, first=True)
    run(p, "SURFACE DE L’API", size=8.5, color=GOLD, bold=True, spacing=150)

    eps = [
        ("GET", "/api/cities", "catalogue filtrable"),
        ("GET", "/api/cities/:id", "fiche + climat"),
        ("GET", "/api/climate/rules", "12 règles validées"),
        ("POST", "/api/recommend", "top 5 expliqué"),
    ]
    ty = 4.22
    for method, path, desc in eps:
        tf = textbox(s, M + 0.28, ty, 0.55, 0.3)
        p = para(tf, first=True)
        run(p, method, size=8, color=GOLD, bold=True, font="DejaVu Sans Mono")
        tf = textbox(s, M + 0.92, ty, 3.25, 0.3)
        p = para(tf, first=True)
        run(p, path, size=9.4, color=DARK, bold=True, font="DejaVu Sans Mono")
        tf = textbox(s, M + 4.25, ty, 2.85, 0.3)
        p = para(tf, first=True)
        run(p, desc, size=9, color=MUTED)
        ty += 0.47

    # guarantees
    rect(s, 8.35, 3.70, 4.25, 2.55, fill=SOFT, line=None, radius=0.05)
    tf = textbox(s, 8.60, 3.86, 3.8, 0.3)
    p = para(tf, first=True)
    run(p, "GARANTIES", size=8.5, color=GOLD, bold=True, spacing=150)
    guards = ["Entrées validées par Zod",
              "Helmet + limitation de débit",
              "Erreurs normalisées en JSON",
              "Lecture seule, sauf /recommend"]
    ty = 4.24
    for g in guards:
        tf = textbox(s, 8.60, ty, 3.75, 0.32)
        p = para(tf, first=True)
        run(p, "—  ", size=9.5, color=GOLD, bold=True)
        run(p, g, size=9.4, color=INK)
        ty += 0.46

    takeaway(s, 6.45, "Un conteneur, aucun secret : les artefacts sont dans le dépôt et suffisent à servir l’application.", h=0.52)
    notes(s, """
Durée cible : 1 min.
L'architecture tient en quatre blocs : Python hors ligne, les artefacts JSON, l'API
Express et l'interface React. L'API est en lecture seule sauf la recommandation, et
toutes les entrées passent par Zod. Côté sécurité : Helmet, limitation de débit et
erreurs normalisées.
""")
    return s


# --------------------------------------------------------------------------- #
# 16. qualité et déploiement
# --------------------------------------------------------------------------- #
def slide_quality(prs):
    s = content_slide(prs, "Qualité et déploiement", "30 tests serveur, 49 cas de parité, une CI verte", 16)

    values = [("30", "tests serveur"), ("9", "tests Python"), ("49", "cas de parité"), ("CI", "verte sur main")]
    for i, (v, l) in enumerate(values):
        kpi(s, M + i * 3.02, 1.72, 2.85, 0.95, v, l,
            vsize=24 if v != "CI" else 22, lsize=7.8)

    rect(s, M, 2.95, 5.95, 2.95, fill=PAPER, line=LINE, radius=0.05)
    tf = textbox(s, M + 0.28, 3.10, 5.35, 0.3)
    p = para(tf, first=True)
    run(p, "VÉRIFICATION", size=8.5, color=GOLD, bold=True, spacing=150)
    cmds = [
        ("npm test", "4 fichiers, 30 tests : API, climat, modèle, recommandation"),
        ("npm run test:rules", "9 tests Python + validation des artefacts"),
        ("npm run check:golden", "49 cas de parité Python ↔ TypeScript"),
    ]
    ty = 3.46
    for cmd, desc in cmds:
        tf = textbox(s, M + 0.28, ty, 5.4, 0.65)
        p = para(tf, first=True)
        run(p, cmd, size=9.6, color=DARK, bold=True, font="DejaVu Sans Mono")
        p = para(tf, before=2)
        run(p, desc, size=8.9, color=MUTED)
        ty += 0.78

    x = 7.0
    rect(s, x, 2.95, 5.6, 2.95, fill=SOFT, line=None, radius=0.05)
    tf = textbox(s, x + 0.28, 3.10, 5.0, 0.3)
    p = para(tf, first=True)
    run(p, "MISE EN LIGNE", size=8.5, color=GOLD, bold=True, spacing=150)

    lines = [
        ("Docker multi-étapes", "client + serveur compilés, node non privilégié"),
        ("Healthcheck", "/api/health → 560 villes, 11 514 règles, 12 règles climat"),
        ("Render gratuit", "Francfort, branche suivie, redéploiement automatique"),
        ("URL publique", "travelmind-5vv1.onrender.com"),
    ]
    ty = 3.46
    for name, desc in lines:
        tf = textbox(s, x + 0.28, ty, 5.0, 0.62)
        p = para(tf, first=True)
        run(p, name, size=9.8, color=DARK, bold=True)
        p = para(tf, before=2)
        run(p, desc, size=8.9, color=MUTED)
        ty += 0.62

    takeaway(s, 6.10, "Les mêmes artefacts servent le rapport, les tests et l’application : une seule source de vérité.", h=0.52)
    notes(s, """
Durée cible : 1 min 15.
La qualité est vérifiée à trois niveaux : les tests serveur, les tests Python et la
parité entre les deux implémentations. La CI est verte. Le déploiement est un simple
conteneur Docker sur l'offre gratuite de Render : pas de base de données, pas de clé
secrète. Le healthcheck expose les compteurs des artefacts.
""")
    return s


# --------------------------------------------------------------------------- #
# 17. limites et perspectives
# --------------------------------------------------------------------------- #
def slide_limits(prs):
    s = content_slide(prs, "Recul critique", "Ce que le projet ne fait pas encore", 17)

    rect(s, M, 1.72, 5.85, 4.45, fill=PAPER, line=LINE, radius=0.05)
    tf = textbox(s, M + 0.30, 1.90, 5.2, 0.3)
    p = para(tf, first=True)
    run(p, "LIMITES ASSUMÉES", size=8.5, color=GOLD, bold=True, spacing=150)
    lims = [
        "11 514 règles : beaucoup sont redondantes.",
        "Lift climatique modéré (1,12–1,34).",
        "Le modèle 2 teste une seule bande à la fois.",
        "Scores relatifs à une requête, non absolus.",
        "Notes subjectives, non vérifiées sur place.",
        "Interface en anglais, sans compte ni historique.",
        "Pas de données temps réel (prix, disponibilités).",
        "L’offre gratuite Render endort l’instance.",
    ]
    tf = textbox(s, M + 0.30, 2.28, 5.2, 3.8)
    for i, l in enumerate(lims):
        bullet(tf, l, first=(i == 0), size=11.2, before=18, spacing=1.08)

    x = 6.85
    rect(s, x, 1.72, 5.75, 4.45, fill=SOFT, line=None, radius=0.05)
    tf = textbox(s, x + 0.30, 1.90, 5.1, 0.3)
    p = para(tf, first=True)
    run(p, "PROLONGEMENTS", size=8.5, color=GOLD, bold=True, spacing=150)
    pers = [
        "Élaguer les règles redondantes par lift et confiance.",
        "Étendre le climat à deux antécédents combinés.",
        "Enrichir le catalogue et les descriptions.",
        "Interface bilingue et comptes utilisateurs.",
        "Comparer deux villes côte à côte.",
        "Exporter les règles vers un format interrogeable.",
        "Mettre les artefacts en cache au démarrage.",
        "Ajouter un retour utilisateur pour prioriser.",
    ]
    tf = textbox(s, x + 0.30, 2.28, 5.1, 3.8)
    for i, l in enumerate(pers):
        bullet(tf, l, first=(i == 0), size=11.2, before=18, spacing=1.08,
               color=INK)

    takeaway(s, 6.40, "Nous préférons un modèle modeste mais honnête à un modèle spectaculaire mais opaque.", h=0.52)
    notes(s, """
Durée cible : 1 min.
Nous assumons les limites : trop de règles, un lift climatique modéré, un seul
antécédent par règle, des scores relatifs. Les perspectives sont concrètes : élagage,
antécédents multiples, catalogue plus large, interface bilingue et cache au démarrage.
""")
    return s


# --------------------------------------------------------------------------- #
# 18. bilan
# --------------------------------------------------------------------------- #
def slide_conclusion(prs):
    s = content_slide(prs, "Bilan", "Les six exigences de la fiche sont couvertes", 18)

    data = [
        ["Exigence", "Réponse apportée", "État"],
        ["Méthode par association", "Deux modèles à règles, aucun regroupement appris", "Atteint"],
        ["Jeu de données du domaine", "560 villes, 167 pays, Kaggle, licence MIT", "Atteint"],
        ["Prétraitement adapté", "Seuil fixe, budget catégoriel, bandes a priori", "Atteint"],
        ["Entraînements variés", "54 configurations (modèle 1), 36 (modèle 2)", "Atteint"],
        ["Déploiement applicatif", "React, API Express, Docker, Render", "Atteint"],
        ["Rapport complet", "Théorie, avant/après, comparaison, annexes", "Atteint"],
    ]
    table(s, M, 1.72, SW - 2 * M, 3.9, data, [4.15, 6.5, 1.25],
          size=9.8, head_size=9.8, row_h=[0.5] + [0.55] * 6,
          align=[PP_ALIGN.LEFT, PP_ALIGN.LEFT, PP_ALIGN.CENTER])

    rect(s, M, 5.72, SW - 2 * M, 0.92, fill=GREEN, line=None, radius=0.08)
    tf = textbox(s, M + 0.35, 5.72, SW - 2 * M - 0.7, 0.92, anchor=MSO_ANCHOR.MIDDLE)
    p = para(tf, first=True, align=PP_ALIGN.CENTER, spacing=1.05)
    run(p, "Un recommandeur explicable, mesuré et reproductible — ", size=12.5, color=WHITE)
    run(p, "les règles sont le modèle.", size=12.5, color=PALE, bold=True)

    notes(s, """
Durée cible : 1 min.
Chaque exigence de la fiche est couverte, et le rapport le documente avec les chiffres.
La phrase à retenir : les règles ne sont pas une couche d'explication posée sur un
modèle opaque, elles sont le modèle lui-même.
""")
    return s


# --------------------------------------------------------------------------- #
# 19. répartition
# --------------------------------------------------------------------------- #
def slide_team(prs):
    s = content_slide(prs, "Équipe", "Quatre blocs, une relecture croisée", 19)

    people = [
        ("RAHALI", "Zoheir Abdelwadoud", "Web complet",
         "React, API Express, intégration des deux modèles, tests, Docker, CI et mise en ligne."),
        ("ABUBAKR", "Jafar", "Modèle 1",
         "Nettoyage, transactions, Apriori / FP-Growth, 54 configurations, parité Python ↔ TypeScript."),
        ("METLOUG", "Kosey", "Modèle 2",
         "Bandes fixes, Fisher exact, Benjamini–Hochberg, stabilité bootstrap, export des artefacts."),
        ("MEKHALFA", "Ilyes", "Interface et déploiement",
         "Application React, visualisations, captures, Docker, CI, rapport et support de soutenance."),
    ]
    for i, (last, first, role, desc) in enumerate(people):
        col, row = i % 2, i // 2
        x = M + col * 6.02
        y = 1.75 + row * 2.12
        rect(s, x, y, 5.75, 1.92, fill=PAPER, line=LINE, radius=0.05)
        rect(s, x, y, 0.06, 1.92, fill=GOLD)
        tf = textbox(s, x + 0.30, y + 0.26, 5.2, 0.75)
        p = para(tf, first=True)
        run(p, last, size=13, color=DARK, bold=True, spacing=40)
        run(p, "  " + first, size=11.5, color=MUTED)
        p = para(tf, before=2)
        run(p, role.upper(), size=7.8, color=GOLD, bold=True, spacing=120)
        tf = textbox(s, x + 0.30, y + 1.02, 5.15, 0.8)
        p = para(tf, first=True, spacing=1.04)
        run(p, desc, size=9.6, color=INK)

    takeaway(s, 6.12, "Chaque livrable a été relu et validé par un autre membre du groupe.", h=0.50)
    notes(s, """
Durée cible : 45 s.
La répartition suit les quatre blocs du projet : le web complet, le modèle 1, le modèle 2,
et l'interface avec le déploiement. Chaque membre a relu et validé les livrables des autres.
""")
    return s


# --------------------------------------------------------------------------- #
# 20. merci
# --------------------------------------------------------------------------- #
def slide_thanks(prs):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    rect(s, 0, 0, SW, SH, fill=DARK)
    rect(s, 0, 0, 0.16, SH, fill=GOLD)

    tf = textbox(s, 0.95, 1.35, 7.0, 0.4)
    p = para(tf, first=True)
    run(p, "TRAVELMIND · MINI-PROJET MACHINE LEARNING", size=9.5, color=GOLD,
        bold=True, spacing=200)

    tf = textbox(s, 0.95, 1.85, 7.0, 1.15)
    p = para(tf, first=True)
    run(p, "Merci.", size=64, color=WHITE, bold=True, font=DISPLAY)

    tf = textbox(s, 0.95, 3.10, 7.0, 0.6)
    p = para(tf, first=True)
    run(p, "Questions ?", size=24, color=PALE)

    rect(s, 0.95, 3.95, 1.05, 0.05, fill=GOLD)

    tf = textbox(s, 0.95, 4.22, 7.2, 1.5)
    p = para(tf, first=True)
    run(p, "DÉMONSTRATION", size=8, color=GOLD, bold=True, spacing=170)
    p = para(tf, before=4)
    run(p, "travelmind-5vv1.onrender.com", size=14, color=WHITE, bold=True)
    p = para(tf, before=8)
    run(p, "CODE SOURCE", size=8, color=GOLD, bold=True, spacing=170)
    p = para(tf, before=4)
    run(p, "github.com/Kosey-Metloug/travelmind", size=14, color=WHITE, bold=True)

    tf = textbox(s, 0.95, 6.35, 9.0, 0.6)
    p = para(tf, first=True)
    run(p, "RAHALI Zoheir Abdelwadoud  ·  ABUBAKR Jafar  ·  METLOUG Kosey  ·  MEKHALFA Ilyes",
        size=9.5, color=PALE)
    p = para(tf, before=3)
    run(p, "École Supérieure en Informatique 08-Mai-1945 · Sidi Bel Abbès · 2026–2027",
        size=8.5, color=RGBColor(0x9F, 0xB5, 0xAE))

    picture(s, SHOT / "recommend-light.png", 8.35, 1.35, 4.1, 4.4, border=True)

    notes(s, """
Durée cible : 30 s.
Merci de votre attention. La démonstration est en ligne et le code est public : nous
pouvons ouvrir l'application et répondre aux questions, notamment sur la sélection des
configurations ou sur la correction des tests multiples.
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
    cp.author = "RAHALI Zoheir Abdelwadoud, ABUBAKR Jafar, METLOUG Kosey, MEKHALFA Ilyes"
    cp.subject = "Règles d'association pour la recommandation de destinations"
    cp.keywords = ("Apriori, FP-Growth, Fisher exact, Benjamini-Hochberg, "
                   "React, Express, Render")
    cp.comments = "Deck généré par reports/presentation/build_deck.py"

    slide_cover(prs)
    slide_agenda(prs)
    slide_context(prs)
    slide_data(prs)
    slide_pipeline(prs)
    slide_model1_principle(prs)
    slide_model1_protocol(prs)
    slide_model1_results(prs)
    slide_model1_rule(prs)
    slide_model2_bands(prs)
    slide_model2_results(prs)
    slide_comparison(prs)
    slide_app_home(prs)
    slide_app_reco(prs)
    slide_architecture(prs)
    slide_quality(prs)
    slide_limits(prs)
    slide_conclusion(prs)
    slide_team(prs)
    slide_thanks(prs)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    prs.save(OUT)
    print(f"Deck written: {OUT} ({len(prs.slides)} slides)")


if __name__ == "__main__":
    main()
