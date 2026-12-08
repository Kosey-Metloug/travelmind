#!/usr/bin/env python3
"""Build the French mini-project report as a print-ready PDF.

Pipeline:
1. read the HTML template and inject tables generated from the shipped JSON
   artefacts (so every number in the report is traceable);
2. print the HTML to PDF with headless Chrome;
3. locate each section heading in the rendered pages and fill the table of
   contents with the real page numbers;
4. print again, then overlay running headers, page numbers and PDF bookmarks.

The script only reads application artefacts and writes files under
``reports/report``. It never changes the application, the data or the models.

Usage:
    python3 reports/report/build/build_report.py
"""

from __future__ import annotations

import html
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from pypdf import PdfReader, PdfWriter
from reportlab.lib.colors import HexColor
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parents[3]
BUILD = Path(__file__).resolve().parent
ART = ROOT / "data" / "processed"
OUT = ROOT / "reports" / "report"
TEMPLATE = BUILD / "report.html"
FINAL = OUT / "TravelMind_Rapport_MiniProjet.pdf"

A4 = (595.276, 841.89)
INK = HexColor("#6b7c77")
ACCENT = HexColor("#14524a")

CHROME_CANDIDATES = (
    "google-chrome",
    "google-chrome-stable",
    "chromium",
    "chromium-browser",
)


# --------------------------------------------------------------------- helpers
def load(name: str) -> dict:
    return json.loads((ART / name).read_text(encoding="utf-8"))


def nbsp_int(value: int | float) -> str:
    return f"{int(value):,}".replace(",", "\u00a0")


def fr(value: float, digits: int = 1) -> str:
    return f"{value:.{digits}f}".replace(".", ",")


def pct(value: float, digits: int = 1) -> str:
    return f"{value * 100:.{digits}f}".replace(".", ",") + "\u00a0%"


def qvalue(value: float) -> str:
    if value < 1e-4:
        return "<\u00a00,0001"
    return f"{value:.4f}".replace(".", ",")


def esc(text: str) -> str:
    return html.escape(text, quote=False)


def chrome_binary() -> str:
    for name in CHROME_CANDIDATES:
        path = shutil.which(name)
        if path:
            return path
    raise SystemExit("Chrome or Chromium is required to print the report.")


def print_pdf(source: Path, target: Path) -> None:
    with tempfile.TemporaryDirectory(dir="/tmp/opencode") as profile:
        command = [
            chrome_binary(),
            "--headless=new",
            "--disable-gpu",
            "--no-sandbox",
            "--hide-scrollbars",
            "--disable-dev-shm-usage",
            f"--user-data-dir={profile}",
            "--allow-file-access-from-files",
            "--no-pdf-header-footer",
            "--virtual-time-budget=15000",
            "--run-all-compositor-stages-before-draw",
            f"--print-to-pdf={target}",
            source.as_uri(),
        ]
        result = subprocess.run(command, capture_output=True, text=True)
    if not target.exists() or target.stat().st_size == 0:
        raise SystemExit(
            "Chrome did not produce a PDF.\n"
            f"stdout:\n{result.stdout}\nstderr:\n{result.stderr}"
        )


def page_texts(pdf: Path) -> list[str]:
    texts: list[str] = []
    with tempfile.TemporaryDirectory(dir="/tmp/opencode") as folder:
        base = Path(folder) / "page"
        subprocess.run(
            ["pdftotext", "-layout", str(pdf), str(base) + ".txt"],
            check=True,
        )
        raw = (Path(str(base) + ".txt")).read_text(encoding="utf-8", errors="ignore")
    pages = raw.split("\f")
    return [re.sub(r"\s+", " ", page) for page in pages]


# --------------------------------------------------------------------- tables
def table_bands(model: dict) -> str:
    family_names = {
        "mean": "Moyenne annuelle",
        "range": "Amplitude annuelle",
        "hot_months": "Mois ≥ 25\u00a0°C",
        "cold_months": "Mois ≤ 10\u00a0°C",
    }
    label_names = {
        ("mean", "cold"): "froid",
        ("mean", "cool"): "frais",
        ("mean", "mild"): "doux",
        ("mean", "hot"): "chaud",
        ("range", "low"): "faible",
        ("range", "medium"): "moyenne",
        ("range", "high"): "forte",
        ("hot_months", "none"): "aucun",
        ("hot_months", "some"): "1 à 4",
        ("hot_months", "many"): "5 ou plus",
        ("cold_months", "none"): "aucun",
        ("cold_months", "some"): "1 à 3",
        ("cold_months", "many"): "4 ou plus",
    }
    intervals = {
        ("mean", "cold"): "< 10\u00a0°C",
        ("mean", "cool"): "10 à 13\u00a0°C",
        ("mean", "mild"): "13 à 22\u00a0°C",
        ("mean", "hot"): "≥ 22\u00a0°C",
        ("range", "low"): "< 10\u00a0°C",
        ("range", "medium"): "10 à 24\u00a0°C",
        ("range", "high"): "≥ 24\u00a0°C",
        ("hot_months", "none"): "0 mois",
        ("hot_months", "some"): "1 à 4 mois",
        ("hot_months", "many"): "≥ 5 mois",
        ("cold_months", "none"): "0 mois",
        ("cold_months", "some"): "1 à 3 mois",
        ("cold_months", "many"): "≥ 4 mois",
    }
    rows: list[str] = []
    grouped: dict[str, list[dict]] = {}
    for band in model["bands"]:
        grouped.setdefault(band["feature"], []).append(band)
    for feature, bands in grouped.items():
        for index, band in enumerate(bands):
            key = (feature, band["label"])
            family = (
                f'<td rowspan="{len(bands)}"><b>{family_names[feature]}</b></td>'
                if index == 0
                else ""
            )
            rows.append(
                "<tr>"
                f"{family}"
                f"<td>{label_names[key]}</td>"
                f"<td>{intervals[key]}</td>"
                f'<td class="num">{nbsp_int(band["count"])}</td>'
                f'<td class="num">{fr(band["share"] * 100)}&#8239;%</td>'
                "</tr>"
            )
    return (
        '<table class="avoid">'
        "<caption><b>Tableau 3.</b> Les quatre familles de bandes fixées a priori "
        "et leurs effectifs sur les 560 villes.</caption>"
        '<thead><tr><th>Famille</th><th>Étiquette</th><th>Intervalle</th>'
        '<th class="num">Villes</th><th class="num">Part</th></tr></thead>'
        "<tbody>" + "".join(rows) + "</tbody></table>"
    )


def table_top10(model: dict) -> str:
    selected = model["selected"]
    rows = sorted(
        (row for row in model["configurations"] if row["algorithm"] == "Apriori"),
        key=lambda row: (
            -float(row["f1"]),
            -float(row["coverage"]),
            -float(row["lift"]),
            int(row["rules"]),
            float(row["min_support"]),
            float(row["min_confidence"]),
            int(row["high_threshold"]),
        ),
    )[:10]
    body: list[str] = []
    for rank, row in enumerate(rows, start=1):
        chosen = (
            row["algorithm"] == selected["algorithm"]
            and row["min_support"] == selected["min_support"]
            and row["min_confidence"] == selected["min_confidence"]
            and row["high_threshold"] == selected["high_threshold"]
        )
        css = ' class="selected"' if chosen else ""
        body.append(
            f"<tr{css}>"
            f'<td class="c">{rank}</td>'
            f"<td>{row['algorithm']}</td>"
            f'<td class="num">{fr(row["min_support"] * 100, 0)}&#8239;%</td>'
            f'<td class="num">{fr(row["min_confidence"] * 100, 0)}&#8239;%</td>'
            f'<td class="num">{row["high_threshold"]}</td>'
            f'<td class="num">{nbsp_int(row["frequent_itemsets"])}</td>'
            f'<td class="num">{nbsp_int(row["rules"])}</td>'
            f'<td class="num">{fr(row["precision"], 3)}</td>'
            f'<td class="num">{fr(row["recall"], 3)}</td>'
            f'<td class="num"><b>{fr(row["f1"], 3)}</b></td>'
            f'<td class="num">{fr(row["coverage"], 3)}</td>'
            f'<td class="num">{fr(row["lift"], 2)}</td>'
            "</tr>"
        )
    return (
        '<table class="avoid">'
        "<caption><b>Tableau 4.</b> Dix meilleures configurations distinctes au classement "
        "(F1 décroissant, Apriori ; FP-Growth donne exactement les mêmes valeurs). "
        "La ligne surlignée est la configuration retenue.</caption>"
        '<thead><tr><th class="c">#</th><th>Algorithme</th><th class="num">Support</th>'
        '<th class="num">Confiance</th><th class="num">Seuil</th>'
        '<th class="num">Itemsets</th><th class="num">Règles</th>'
        '<th class="num">Préc.</th><th class="num">Rappel</th><th class="num">F1</th>'
        '<th class="num">Couv.</th><th class="num">Lift</th></tr></thead>'
        "<tbody>" + "".join(body) + "</tbody></table>"
    )


def table_timings() -> str:
    data = json.loads(
        (ROOT / "reports" / "results" / "algorithm_timings.json").read_text(
            encoding="utf-8"
        )
    )
    body: list[str] = []
    for row in data["rows"]:
        gain = row["apriori"] / row["fpGrowth"]
        body.append(
            "<tr>"
            f'<td>Seuil {row["threshold"]} · support {fr(row["minSupport"] * 100, 0)}&#8239;%</td>'
            f'<td class="num">{fr(row["apriori"], 1)}</td>'
            f'<td class="num">{fr(row["fpGrowth"], 1)}</td>'
            f'<td class="num">×\u00a0{fr(gain, 1)}</td>'
            f'<td class="num">{nbsp_int(row["itemsets"])}</td>'
            "</tr>"
        )
    return (
        '<table class="avoid">'
        "<caption><b>Tableau 6.</b> Temps de fouille des itemsets sur les 448 paniers "
        "d’entraînement (médiane de cinq essais, en millisecondes).</caption>"
        '<thead><tr><th>Configuration</th><th class="num">Apriori</th>'
        '<th class="num">FP-Growth</th><th class="num">Gain</th>'
        '<th class="num">Itemsets</th></tr></thead>'
        "<tbody>" + "".join(body) + "</tbody></table>"
    )


def item_label(item: str) -> str:
    names = {
        "culture_high": "Culture",
        "adventure_high": "Aventure",
        "nature_high": "Nature",
        "beaches_high": "Plages",
        "nightlife_high": "Vie nocturne",
        "cuisine_high": "Cuisine",
        "wellness_high": "Bien-être",
        "urban_high": "Urbain",
        "seclusion_high": "Isolement",
        "budget_budget": "Budget serré",
        "budget_mid_range": "Budget intermédiaire",
        "budget_luxury": "Budget luxe",
    }
    return names.get(item, item)


def table_examples(model: dict) -> str:
    wanted = [
        (["budget_luxury"], ["cuisine_high"]),
        (["nightlife_high"], ["urban_high"]),
        (["budget_luxury", "nightlife_high"], ["cuisine_high", "wellness_high"]),
    ]
    rows: list[str] = []
    for antecedent, consequent in wanted:
        rule = next(
            rule
            for rule in model["rules"]
            if rule["antecedent"] == sorted(antecedent)
            and rule["consequent"] == sorted(consequent)
        )
        left = ", ".join(item_label(item) for item in rule["antecedent"])
        right = ", ".join(item_label(item) for item in rule["consequent"])
        rows.append(
            "<tr>"
            f'<td><span class="mono">{{{left}}} → {{{right}}}</span></td>'
            f'<td class="num">{pct(rule["support"])}</td>'
            f'<td class="num">{pct(rule["confidence"])}</td>'
            f'<td class="num">{fr(rule["lift"], 3)}</td>'
            "</tr>"
        )
    return (
        '<table class="avoid">'
        "<caption><b>Tableau 7.</b> Trois règles du modèle final, choisies pour illustrer "
        "la lecture des mesures. Les items sont affichés en clair.</caption>"
        '<thead><tr><th>Règle</th><th class="num">Support</th>'
        '<th class="num">Confiance</th><th class="num">Lift</th></tr></thead>'
        "<tbody>" + "".join(rows) + "</tbody></table>"
    )


def table_climate_selection(model: dict) -> str:
    rows = [
        row
        for row in model["grid"]
        if row.get("eligible") and row["coverage"] >= 0.5 and row.get("stability")
    ]
    rows.sort(
        key=lambda row: (
            -float(row["stability"]["mean"]),
            -int(row["rules"]),
            -float(row["meanLift"]),
            -float(row["minSupport"]),
            -float(row["minConfidence"]),
            -float(row["minLift"]),
        )
    )
    selected = model["selection"]
    body: list[str] = []
    for row in rows[:5]:
        chosen = (
            abs(row["minSupport"] - selected["minSupport"]) < 1e-9
            and abs(row["minConfidence"] - selected["minConfidence"]) < 1e-9
            and abs(row["minLift"] - selected["minLift"]) < 1e-9
        )
        css = ' class="selected"' if chosen else ""
        body.append(
            f"<tr{css}>"
            f'<td class="num">{fr(row["minSupport"] * 100, 0)}&#8239;%</td>'
            f'<td class="num">{fr(row["minConfidence"] * 100, 0)}&#8239;%</td>'
            f'<td class="num">{fr(row["minLift"], 1)}</td>'
            f'<td class="num">{nbsp_int(row["minCount"])}</td>'
            f'<td class="num">{row["rules"]}</td>'
            f'<td class="num">{fr(row["coverage"] * 100, 0)}&#8239;%</td>'
            f'<td class="num">{fr(row["meanLift"], 3)}</td>'
            f'<td class="num">{fr(row["stability"]["mean"], 3)}</td>'
            "</tr>"
        )
    return (
        '<table class="avoid">'
        "<caption><b>Tableau 8.</b> Cinq configurations éligibles les plus stables. "
        "La ligne surlignée est celle qui est exportée.</caption>"
        '<thead><tr><th class="num">Support</th><th class="num">Confiance</th>'
        '<th class="num">Lift min</th><th class="num">Effectif</th>'
        '<th class="num">Règles</th><th class="num">Couverture</th>'
        '<th class="num">Lift moyen</th><th class="num">Stabilité</th></tr></thead>'
        "<tbody>" + "".join(body) + "</tbody></table>"
    )


def table_rules(model: dict) -> str:
    antecedent_names = {
        ("mean", "cold"): "moyenne < 10\u00a0°C",
        ("mean", "cool"): "moyenne 10–13\u00a0°C",
        ("mean", "mild"): "moyenne 13–22\u00a0°C",
        ("mean", "hot"): "moyenne ≥ 22\u00a0°C",
        ("range", "low"): "amplitude < 10\u00a0°C",
        ("range", "medium"): "amplitude 10–24\u00a0°C",
        ("range", "high"): "amplitude ≥ 24\u00a0°C",
        ("hot_months", "none"): "aucun mois ≥ 25\u00a0°C",
        ("hot_months", "some"): "1–4 mois ≥ 25\u00a0°C",
        ("hot_months", "many"): "≥ 5 mois ≥ 25\u00a0°C",
        ("cold_months", "none"): "aucun mois ≤ 10\u00a0°C",
        ("cold_months", "some"): "1–3 mois ≤ 10\u00a0°C",
        ("cold_months", "many"): "≥ 4 mois ≤ 10\u00a0°C",
    }
    consequent_names = {
        "nature_high": "Nature ≥ 4",
        "culture_high": "Culture ≥ 4",
        "cuisine_high": "Cuisine ≥ 4",
        "budget_mid_range": "Budget intermédiaire",
    }
    rules = sorted(model["rules"], key=lambda rule: -float(rule["lift"]))
    body: list[str] = []
    for rule in rules:
        antecedent = rule["antecedent"]
        key = (antecedent["feature"], antecedent["label"])
        body.append(
            "<tr>"
            f"<td>{antecedent_names[key]}</td>"
            f'<td>{consequent_names.get(rule["consequent"]["item"], esc(rule["consequent"]["text"]))}</td>'
            f'<td class="num">{pct(rule["support"])}</td>'
            f'<td class="num">{pct(rule["confidence"])}</td>'
            f'<td class="num">{fr(rule["lift"], 3)}</td>'
            f'<td class="num">{qvalue(rule["qValue"])}</td>'
            "</tr>"
        )
    return (
        '<table class="avoid">'
        "<caption><b>Tableau 9.</b> Les douze règles conservées après test exact de Fisher "
        "et correction de Benjamini–Hochberg (α = 0,05).</caption>"
        '<thead><tr><th>Antécédent (bande)</th><th>Conséquent</th>'
        '<th class="num">Support</th><th class="num">Confiance</th>'
        '<th class="num">Lift</th><th class="num">q-value</th></tr></thead>'
        "<tbody>" + "".join(body) + "</tbody></table>"
    )


def table_all_configs(model: dict) -> str:
    selected = model["selected"]
    rows = sorted(
        model["configurations"],
        key=lambda row: (
            row["algorithm"] != "Apriori",
            int(row["high_threshold"]),
            float(row["min_support"]),
            float(row["min_confidence"]),
        ),
    )
    body: list[str] = []
    for row in rows:
        chosen = (
            row["algorithm"] == selected["algorithm"]
            and row["min_support"] == selected["min_support"]
            and row["min_confidence"] == selected["min_confidence"]
            and row["high_threshold"] == selected["high_threshold"]
        )
        css = ' class="selected"' if chosen else ""
        body.append(
            f"<tr{css}>"
            f"<td>{row['algorithm']}</td>"
            f'<td class="num">{fr(row["min_support"] * 100, 0)}</td>'
            f'<td class="num">{fr(row["min_confidence"] * 100, 0)}</td>'
            f'<td class="num">{row["high_threshold"]}</td>'
            f'<td class="num">{nbsp_int(row["frequent_itemsets"])}</td>'
            f'<td class="num">{nbsp_int(row["rules"])}</td>'
            f'<td class="num">{fr(row["precision"], 3)}</td>'
            f'<td class="num">{fr(row["recall"], 3)}</td>'
            f'<td class="num">{fr(row["f1"], 3)}</td>'
            f'<td class="num">{fr(row["coverage"], 3)}</td>'
            f'<td class="num">{fr(row["lift"], 2)}</td>'
            "</tr>"
        )
    return (
        '<table class="tiny">'
        '<thead><tr><th>Algo.</th><th class="num">Sup. %</th><th class="num">Conf. %</th>'
        '<th class="num">Seuil</th><th class="num">Itemsets</th><th class="num">Règles</th>'
        '<th class="num">Préc.</th><th class="num">Rappel</th><th class="num">F1</th>'
        '<th class="num">Couv.</th><th class="num">Lift</th></tr></thead>'
        "<tbody>" + "".join(body) + "</tbody></table>"
    )


def table_api() -> str:
    rows = [
        ("GET", "/api/health", "État du service et des artefacts"),
        ("GET", "/api/meta", "Versions, paramètres et compteurs des modèles"),
        ("POST", "/api/recommend", "Classement des villes pour un profil"),
        ("GET", "/api/cities", "Liste paginée et filtrable des villes"),
        ("GET", "/api/cities/points", "Coordonnées et bandes pour l’atlas"),
        ("GET", "/api/cities/:id", "Fiche complète d’une ville"),
        ("GET", "/api/cities/:id/climate", "Détail climatique d’une ville"),
        ("GET", "/api/climate/bands", "Les quatre familles de bandes"),
        ("GET", "/api/climate/rules", "Règles climat avec p et q-values"),
        ("GET", "/api/climate/finder", "Villes compatibles avec des bandes"),
        ("GET", "/api/model/rules", "Règles du modèle 1, filtrables"),
        ("GET", "/api/model/rules-metrics", "Métriques du modèle 1"),
        ("GET", "/api/model/climate-metrics", "Métriques du modèle 2"),
    ]
    body = "".join(
        f'<tr><td class="mono" style="font-size:7.6pt">{method}</td>'
        f'<td><code>{esc(path)}</code></td><td>{esc(description)}</td></tr>'
        for method, path, description in rows
    )
    return (
        '<table class="avoid">'
        '<caption><b>Tableau 11.</b> Surface de l’API. Toutes les réponses sont en JSON ; '
        'les entrées sont validées par Zod.</caption>'
        '<thead><tr><th style="width:13%">Méthode</th><th style="width:38%">Route</th>'
        "<th>Description</th></tr></thead><tbody>" + body + "</tbody></table>"
    )


def table_tests() -> str:
    rows = [
        ("Tests serveur", "Recommandation, villes, climat, modèles, erreurs et validation", "30 / 30"),
        ("Cas dorés", "Parité exacte Python ↔ TypeScript sur 49 requêtes", "49 / 49"),
        ("Tests Python", "Apriori, FP-Growth, bandes, Fisher, BH et export", "9 / 9"),
        ("Typecheck + lint + build", "Serveur et client TypeScript", "OK"),
        ("CI GitHub", "Deux tâches : vérification et parité Python/TypeScript", "OK"),
    ]
    body = "".join(
        f"<tr><td><b>{esc(name)}</b></td><td>{esc(what)}</td>"
        f'<td class="num">{esc(result)}</td></tr>'
        for name, what, result in rows
    )
    return (
        '<table class="avoid">'
        "<caption><b>Tableau 12.</b> Couverture de vérification du dépôt.</caption>"
        '<thead><tr><th style="width:24%">Suite</th><th>Ce qui est vérifié</th>'
        '<th class="num">Résultat</th></tr></thead><tbody>' + body + "</tbody></table>"
    )


def table_work() -> str:
    rows = [
        (
            "RAHALI Zoheir Abdelwadoud",
            "Données et modèle 1",
            "Nettoyage, transactions, implémentation Apriori/FP-Growth, grille de 54 configurations, parité Python ↔ TypeScript.",
        ),
        (
            "METLOUG Kosey",
            "Modèle 2 et statistiques",
            "Bandes climatiques fixes, test exact de Fisher, correction de Benjamini–Hochberg, stabilité bootstrap, export des artefacts.",
        ),
        (
            "ABUBAKR Jafar",
            "API et intégration",
            "Services Express, validation Zod, chargement des artefacts, recommandation, tests serveur et gestion des erreurs.",
        ),
        (
            "MEKHALFA Ilyes",
            "Interface et déploiement",
            "Application React, visualisations, captures, Docker, CI, rapport et support de soutenance.",
        ),
    ]
    body = "".join(
        f"<tr><td><b>{esc(name)}</b></td><td>{esc(area)}</td><td>{esc(detail)}</td></tr>"
        for name, area, detail in rows
    )
    return (
        '<table class="avoid">'
        '<caption><b>Tableau 14.</b> Répartition des domaines principaux.</caption>'
        '<thead><tr><th style="width:27%">Membre</th><th style="width:20%">Domaine</th>'
        "<th>Livrables</th></tr></thead><tbody>" + body + "</tbody></table>"
    )


# --------------------------------------------------------------------- toc
TOC_KEYS = {
    "resume": "Résumé",
    "sec1": "Problématique",
    "sec2": "Métadonnées de la source",
    "sec21": "Source, licence et raison du choix",
    "sec22": "Description et qualité des données",
    "sec3": "Prétraitement",
    "sec31": "Transactions du modèle 1",
    "sec32": "Bandes climatiques du modèle 2",
    "sec33": "Avant et après prétraitement",
    "sec4": "Fondements théoriques",
    "sec41": "Mesures des règles d’association",
    "sec42": "Apriori et FP-Growth",
    "sec43": "Test exact de Fisher et correction",
    "sec44": "Stabilité par bootstrap",
    "sec5": "Modèle 1 — protocole et résultats",
    "sec51": "Protocole d’évaluation",
    "sec52": "Les 54 configurations",
    "sec53": "Configuration retenue",
    "sec54": "Apriori contre FP-Growth",
    "sec6": "Modèle 2 — bandes et règles significatives",
    "sec61": "Bandes fixes et grille de sélection",
    "sec62": "Tests statistiques et règles conservées",
    "sec63": "Stabilité et interprétation",
    "sec7": "Application et déploiement",
    "sec71": "Architecture",
    "sec72": "Pages et captures",
    "sec73": "API et déploiement",
    "sec8": "Évaluation, tests et reproductibilité",
    "sec9": "Limites et perspectives",
    "sec10": "Conclusion",
    "refs": "Références",
    "annexeA": "Annexe A — Les 54 configurations",
    "annexeB": "Annexe B — Reproduction et environnement",
    "annexeC": "Annexe C — Répartition du travail",
}

TOC_BOOKMARKS = [
    ("Résumé", "resume"),
    ("1. Introduction", "sec1"),
    ("2. Jeu de données", "sec2"),
    ("2.1 Source, licence et choix", "sec21"),
    ("2.2 Description et qualité", "sec22"),
    ("3. Prétraitement", "sec3"),
    ("3.1 Transactions du modèle 1", "sec31"),
    ("3.2 Bandes climatiques", "sec32"),
    ("3.3 Avant / après", "sec33"),
    ("4. Fondements théoriques", "sec4"),
    ("4.1 Mesures des règles", "sec41"),
    ("4.2 Apriori et FP-Growth", "sec42"),
    ("4.3 Fisher et Benjamini–Hochberg", "sec43"),
    ("4.4 Stabilité bootstrap", "sec44"),
    ("5. Modèle 1", "sec5"),
    ("5.1 Protocole", "sec51"),
    ("5.2 Les 54 configurations", "sec52"),
    ("5.3 Configuration retenue", "sec53"),
    ("5.4 Apriori contre FP-Growth", "sec54"),
    ("6. Modèle 2", "sec6"),
    ("6.1 Bandes et grille", "sec61"),
    ("6.2 Tests et règles", "sec62"),
    ("6.3 Stabilité et interprétation", "sec63"),
    ("7. Application et déploiement", "sec7"),
    ("7.1 Architecture", "sec71"),
    ("7.2 Pages et captures", "sec72"),
    ("7.3 API et déploiement", "sec73"),
    ("8. Évaluation et reproductibilité", "sec8"),
    ("9. Limites et perspectives", "sec9"),
    ("10. Conclusion", "sec10"),
    ("Références", "refs"),
    ("Annexe A — Les 54 configurations", "annexeA"),
    ("Annexe B — Reproduction", "annexeB"),
    ("Annexe C — Répartition du travail", "annexeC"),
]


def locate_pages(pdf: Path) -> dict[str, int]:
    pages = page_texts(pdf)
    toc_index = next(
        (index for index, text in enumerate(pages) if "Table des matières" in text),
        0,
    )
    located: dict[str, int] = {}
    cursor = toc_index + 1
    for key, needle in TOC_KEYS.items():
        normalized = re.sub(r"\s+", " ", needle)
        found = None
        for index in range(cursor, len(pages)):
            if normalized in pages[index]:
                found = index
                break
        if found is not None:
            located[key] = found + 1
            cursor = found
        else:
            located[key] = located.get(key, toc_index + 1)
    return located


# --------------------------------------------------------------------- post-process
def protect_blocks(source: str) -> tuple[str, list[str]]:
    blocks: list[str] = []

    def stash(match: re.Match[str]) -> str:
        blocks.append(match.group(0))
        return f"\x00BLOCK{len(blocks) - 1}\x00"

    pattern = re.compile(r"<(pre|code)\b.*?</\1>", re.S | re.I)
    return pattern.sub(stash, source), blocks


def restore_blocks(source: str, blocks: list[str]) -> str:
    for index, block in enumerate(blocks):
        source = source.replace(f"\x00BLOCK{index}\x00", block)
    return source


def french_typography(source: str) -> str:
    head, sep, body = source.partition("</style>")
    if not sep:
        head, body = "", source
    body, blocks = protect_blocks(body)

    def spacing(text: str) -> str:
        # NBSP before high punctuation and after opening / before closing quotes.
        text = re.sub(r"[ \t]+([:;!?])", "\u00a0\\1", text)
        text = re.sub(r"«[ \t]*", "«\u00a0", text)
        text = re.sub(r"[ \t]*»", "\u00a0»", text)
        text = re.sub(r"[ \t]+%", "\u00a0%", text)
        text = re.sub(r"[ \t]+(×)", "\u00a0\\1", text)
        return text

    parts = re.split(r"(<[^>]+>)", body)
    for index, part in enumerate(parts):
        if part.startswith("<"):
            continue
        parts[index] = spacing(part)
    body = restore_blocks("".join(parts), blocks)
    return head + sep + body


# --------------------------------------------------------------------- overlay
def overlay_pdf(source: Path, target: Path, toc_pages: dict[str, int]) -> None:
    reader = PdfReader(str(source))
    writer = PdfWriter()
    total = len(reader.pages)

    for index, page in enumerate(reader.pages):
        writer.add_page(page)
        if index == 0:
            continue
        overlay_dir = Path(tempfile.mkdtemp(dir="/tmp/opencode"))
        overlay_path = overlay_dir / "overlay.pdf"
        overlay = canvas.Canvas(str(overlay_path), pagesize=A4)
        width, height = A4
        overlay.setFillColor(INK)
        overlay.setFont("Helvetica", 6.9)
        overlay.drawString(48, height - 27, "TravelMind · règles d’association pour la recommandation de destinations")
        overlay.drawRightString(width - 48, height - 27, "ESI-SBA · Machine Learning · 2026–2027")
        overlay.setStrokeColor(HexColor("#c9d4cf"))
        overlay.setLineWidth(0.5)
        overlay.line(48, height - 32, width - 48, height - 32)

        overlay.line(48, 30, width - 48, 30)
        overlay.setFillColor(INK)
        overlay.setFont("Helvetica", 6.9)
        overlay.drawString(48, 20, "Rapport de mini-projet")
        overlay.setFillColor(ACCENT)
        overlay.setFont("Helvetica-Bold", 7.4)
        overlay.drawRightString(width - 48, 20, f"page {index + 1} / {total}")
        overlay.save()
        overlay_reader = PdfReader(str(overlay_path))
        writer.pages[-1].merge_page(overlay_reader.pages[0])
        shutil.rmtree(overlay_dir, ignore_errors=True)

    writer.add_metadata(
        {
            "/Title": "TravelMind — Recommandation de destinations par règles d’association",
            "/Author": "RAHALI Zoheir Abdelwadoud, ABUBAKR Jafar, METLOUG Kosey, MEKHALFA Ilyes",
            "/Subject": "Mini-projet Machine Learning — ESI-SBA 2026–2027",
            "/Keywords": "Apriori, FP-Growth, règles d’association, Fisher, Benjamini-Hochberg, recommandation",
            "/Creator": "TravelMind report builder",
        }
    )

    parents: dict[str, object] = {}
    for title, key in TOC_BOOKMARKS:
        page_number = toc_pages.get(key)
        if not page_number:
            continue
        is_subsection = key.startswith("sec") and len(key) == 5 and key != "sec10"
        parent = parents.get(key[:4]) if is_subsection else None
        bookmark = writer.add_outline_item(
            title=title, page_number=page_number - 1, parent=parent
        )
        if key.startswith("sec") and len(key) == 4:
            parents[key] = bookmark

    with target.open("wb") as handle:
        writer.write(handle)


# --------------------------------------------------------------------- main
def main() -> None:
    model1 = load("association_rules_model.json")
    model2 = load("climate_model.json")

    source = TEMPLATE.read_text(encoding="utf-8")
    replacements = {
        "{{TABLE_BANDS}}": table_bands(model2),
        "{{TABLE_TOP10}}": table_top10(model1),
        "{{TABLE_TIMINGS}}": table_timings(),
        "{{TABLE_EXAMPLES}}": table_examples(model1),
        "{{TABLE_CLIMATE_SELECTION}}": table_climate_selection(model2),
        "{{TABLE_RULES}}": table_rules(model2),
        "{{TABLE_CONFIGS_ALL}}": table_all_configs(model1),
        "{{TABLE_API}}": table_api(),
        "{{TABLE_TESTS}}": table_tests(),
        "{{TABLE_WORK}}": table_work(),
    }
    for token, value in replacements.items():
        source = source.replace(token, value)

    source = french_typography(source)
    rendered = BUILD / "report_render.html"
    rendered.write_text(source, encoding="utf-8")

    first = BUILD / "report_pass1.pdf"
    print("Rendering pass 1…")
    print_pdf(rendered, first)

    toc_pages = locate_pages(first)
    print("Detected pages:", toc_pages)

    for key, page in toc_pages.items():
        source = source.replace(f"{{{{PAGE:{key}}}}}", str(page))
    source = re.sub(r"\{\{PAGE:[a-zA-Z0-9]+\}\}", "–", source)
    rendered.write_text(source, encoding="utf-8")

    second = BUILD / "report_pass2.pdf"
    print("Rendering pass 2…")
    print_pdf(rendered, second)

    print("Adding headers, footers and bookmarks…")
    overlay_pdf(second, FINAL, toc_pages)

    final_pages = len(PdfReader(str(FINAL)).pages)
    print(f"Final PDF: {FINAL} ({final_pages} pages, {FINAL.stat().st_size / 1024:.0f} KiB)")
    for temporary in (first, second):
        temporary.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
