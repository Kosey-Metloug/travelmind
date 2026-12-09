#!/usr/bin/env python3
"""Generate the figures used by the mini-project report.

Only reads shipped artefacts and writes new PNG files under
``reports/figures/report``. It never touches the application or the model files.
"""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

import pandas as pd

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.lines import Line2D

ROOT = Path(__file__).resolve().parents[3]
ART = ROOT / "data" / "processed"
OUT = ROOT / "reports" / "figures" / "report"
OUT.mkdir(parents=True, exist_ok=True)

TEAL = "#155e55"
TEAL_LIGHT = "#4f9188"
AMBER = "#c98a2e"
BLUE = "#2e7c9b"
RED = "#c0563f"
GREY = "#6b7280"
GRID = "#d8e0dd"

plt.rcParams.update(
    {
        "font.family": "DejaVu Sans",
        "font.size": 9,
        "axes.titlesize": 10.5,
        "axes.titleweight": "bold",
        "axes.labelsize": 9,
        "axes.edgecolor": "#9aa8a3",
        "axes.linewidth": 0.8,
        "axes.grid": True,
        "grid.color": GRID,
        "grid.linewidth": 0.6,
        "grid.alpha": 0.8,
        "legend.frameon": False,
        "figure.facecolor": "white",
        "savefig.facecolor": "white",
        "savefig.dpi": 220,
        "savefig.bbox": "tight",
    }
)


def load(name: str) -> dict:
    return json.loads((ART / name).read_text(encoding="utf-8"))


def figure_model1() -> None:
    model = load("association_rules_model.json")
    configs = [row for row in model["configurations"] if row["algorithm"] == "Apriori"]
    supports = sorted({row["min_support"] for row in configs})
    confidences = sorted({row["min_confidence"] for row in configs})
    thresholds = [3, 4, 5]
    colors = [TEAL_LIGHT, BLUE, AMBER]
    markers = ["o", "s", "^"]
    styles = ["-", "--", ":"]

    fig, axes = plt.subplots(1, 3, figsize=(12.4, 4.1), sharey=True)
    for ax, threshold in zip(axes, thresholds):
        for support, color, marker, style in zip(supports, colors, markers, styles):
            rows = [
                row
                for row in configs
                if row["high_threshold"] == threshold and row["min_support"] == support
            ]
            rows.sort(key=lambda row: row["min_confidence"])
            ax.plot(
                [row["min_confidence"] for row in rows],
                [row["f1"] for row in rows],
                marker=marker,
                markersize=6,
                linewidth=1.8,
                linestyle=style,
                color=color,
                label=f"support ≥ {support:.2f}",
            )
        ax.set_title(f"Seuil de note ≥ {threshold}")
        ax.set_xlabel("Confiance minimale")
        ax.set_xticks(confidences)
        ax.set_ylim(0, 0.85)
        ax.legend(fontsize=7.4, loc="lower right")
        ax.grid(axis="x", visible=False)

    selected = model["selected"]
    axes[0].scatter(
        [selected["min_confidence"]],
        [selected["f1"]],
        marker="*",
        s=240,
        color=RED,
        edgecolor="white",
        linewidth=0.8,
        zorder=5,
    )
    axes[0].annotate(
        "configuration retenue\n(support 8 %, confiance 75 %, seuil 3)",
        xy=(selected["min_confidence"], selected["f1"]),
        xytext=(-14, -34),
        textcoords="offset points",
        ha="right",
        va="top",
        fontsize=7.2,
        color=RED,
        arrowprops={"arrowstyle": "-", "color": RED, "linewidth": 0.8},
    )
    axes[0].set_ylabel("F1 sur le holdout")
    fig.suptitle(
        "Modèle 1 — F1 des 54 configurations (Apriori ; FP-Growth donne exactement les mêmes valeurs)",
        fontsize=11,
        fontweight="bold",
        y=1.02,
    )
    fig.tight_layout()
    fig.savefig(OUT / "model1_f1.png")
    plt.close(fig)


def figure_model2_rules() -> None:
    model = load("climate_model.json")
    rules = sorted(model["rules"], key=lambda rule: rule["lift"])
    labels = []
    for rule in rules:
        antecedent = rule["antecedent"]["text"]
        consequent = rule["consequent"]["text"]
        labels.append(f"{antecedent} → {consequent}")
    lifts = [rule["lift"] for rule in rules]
    colors = [
        TEAL if rule["consequent"]["kind"] == "rating" else AMBER for rule in rules
    ]

    fig, ax = plt.subplots(figsize=(11.2, 5.6))
    bars = ax.barh(labels, lifts, color=colors, height=0.66)
    for bar, rule in zip(bars, rules):
        q = rule["qValue"]
        q_text = "q < 10⁻⁴" if q < 1e-4 else f"q = {q:.4f}"
        ax.text(
            bar.get_width() + 0.006,
            bar.get_y() + bar.get_height() / 2,
            f"{rule['confidence']:.2f} · {q_text}",
            va="center",
            fontsize=7.2,
            color="#374151",
        )
    ax.axvline(1.0, color=GREY, linewidth=0.9, linestyle="--")
    ax.set_xlim(1.0, 1.47)
    ax.set_xlabel("Lift (confiance observée / prévalence du conséquent)")
    ax.set_title("Modèle 2 — les 12 règles conservées après correction de Benjamini–Hochberg")
    ax.grid(axis="y", visible=False)
    handles = [
        Line2D([0], [0], color=TEAL, lw=7, label="conséquent = intérêt"),
        Line2D([0], [0], color=AMBER, lw=7, label="conséquent = budget"),
        Line2D([0], [0], color=GREY, lw=1, ls="--", label="lift = 1 (indépendance)"),
    ]
    ax.legend(handles=handles, loc="lower right", fontsize=7.5)
    fig.tight_layout()
    fig.savefig(OUT / "model2_rules.png")
    plt.close(fig)


def figure_model2_bands() -> None:
    model = load("climate_model.json")
    features = ["mean", "range", "hot_months", "cold_months"]
    titles = {
        "mean": "Température moyenne annuelle",
        "range": "Amplitude annuelle",
        "hot_months": "Mois ≥ 25 °C",
        "cold_months": "Mois ≤ 10 °C",
    }
    palette = {
        "mean": [BLUE, TEAL_LIGHT, AMBER, RED],
        "range": [BLUE, TEAL_LIGHT, RED],
        "hot_months": [TEAL_LIGHT, AMBER, RED],
        "cold_months": [TEAL_LIGHT, AMBER, RED],
    }

    fig, axes = plt.subplots(4, 1, figsize=(10.6, 5.6))
    for ax, feature in zip(axes, features):
        bands = [band for band in model["bands"] if band["feature"] == feature]
        left = 0
        for band, color in zip(bands, palette[feature]):
            ax.barh(
                [0],
                [band["count"]],
                left=left,
                color=color,
                edgecolor="white",
                height=0.55,
            )
            ax.text(
                left + band["count"] / 2,
                0,
                f"{band['label']}\n{band['count']}",
                ha="center",
                va="center",
                fontsize=7.2,
                color="white",
                fontweight="bold",
            )
            left += band["count"]
        ax.set_xlim(0, model["dataset"]["cities"])
        ax.set_yticks([])
        ax.set_ylabel(titles[feature], rotation=0, ha="right", va="center", fontsize=8)
        ax.set_xlabel("")
        ax.grid(axis="y", visible=False)
        ax.set_axisbelow(True)
    axes[-1].set_xlabel("Nombre de villes (total = 560)")
    fig.suptitle(
        "Modèle 2 — répartition des 560 villes dans les bandes a priori",
        fontsize=11,
        fontweight="bold",
        y=1.01,
    )
    fig.tight_layout()
    fig.savefig(OUT / "model2_bands.png")
    plt.close(fig)


def figure_dataset_regions() -> None:
    frame = pd.read_csv(ROOT / "data" / "raw" / "Worldwide_Travel_Cities.csv")
    counts = frame["region"].value_counts()
    labels = {
        "europe": "Europe",
        "north_america": "Amérique du Nord",
        "asia": "Asie",
        "africa": "Afrique",
        "south_america": "Amérique du Sud",
        "oceania": "Océanie",
        "middle_east": "Moyen-Orient",
    }
    names = [labels.get(region, region) for region in counts.index][::-1]
    values = list(counts.values)[::-1]

    fig, ax = plt.subplots(figsize=(8.6, 3.5))
    bars = ax.barh(names, values, color=TEAL, height=0.62)
    for bar, value in zip(bars, values):
        ax.text(
            bar.get_width() + 3,
            bar.get_y() + bar.get_height() / 2,
            f"{value}  ({value / len(frame) * 100:.1f} %)",
            va="center",
            fontsize=8,
            color="#374151",
        )
    ax.set_xlim(0, max(values) * 1.28)
    ax.set_xlabel("Nombre de villes")
    ax.set_title("Les 560 villes par région")
    ax.grid(axis="y", visible=False)
    fig.tight_layout()
    fig.savefig(OUT / "dataset_regions.png")
    plt.close(fig)


def figure_model1_timings() -> None:
    data = json.loads(
        (ROOT / "reports" / "results" / "algorithm_timings.json").read_text(
            encoding="utf-8"
        )
    )
    rows = data["rows"]
    labels = [
        f"seuil {row['threshold']} · support {row['minSupport']:.0%}" for row in rows
    ]
    positions = list(range(len(rows)))
    width = 0.38
    apriori = [row["apriori"] for row in rows]
    fp = [row["fpGrowth"] for row in rows]

    fig, ax = plt.subplots(figsize=(9.2, 3.6))
    left = [position - width / 2 for position in positions]
    right = [position + width / 2 for position in positions]
    bars_a = ax.bar(left, apriori, width, color=AMBER, label="Apriori")
    bars_f = ax.bar(right, fp, width, color=TEAL, label="FP-Growth")
    for bars in (bars_a, bars_f):
        for bar in bars:
            ax.text(
                bar.get_x() + bar.get_width() / 2,
                bar.get_height() + 8,
                f"{bar.get_height():.0f}",
                ha="center",
                va="bottom",
                fontsize=7.6,
                color="#374151",
            )
    ax.set_xticks(positions, labels)
    ax.set_ylabel("Temps de fouille (ms)")
    ax.set_title("Découverte des itemsets : Apriori vs FP-Growth (médiane de 5 essais)")
    ax.set_ylim(0, max(apriori) * 1.18)
    ax.legend(fontsize=8, loc="upper right")
    ax.grid(axis="x", visible=False)
    fig.tight_layout()
    fig.savefig(OUT / "model1_timings.png")
    plt.close(fig)


def figure_pipeline() -> None:
    dot = r"""
digraph pipeline {
  graph [rankdir=TB, fontname="DejaVu Sans", fontsize=10, bgcolor="white", pad=0.3, nodesep=0.35, ranksep=0.38, newrank=true];
  node [shape=box, style="rounded,filled", fontname="DejaVu Sans", fontsize=9.5, color="#b9c8c2", fillcolor="#f7faf8", penwidth=1.1, margin="0.16,0.1"];
  edge [color="#6b7c77", arrowsize=0.65, penwidth=1.0];

  subgraph cluster_offline {
    label="Hors ligne — Python";
    fontname="DejaVu Sans"; fontsize=11; fontcolor="#155e55"; style="rounded,dashed"; color="#9db8b0";
    raw [label="CSV brut\n560 villes × 19 colonnes", fillcolor="#e8f1ee"];
    prep [label="Prétraitement\nnettoyage · notes · budget\n12 températures → 4 bandes", fillcolor="#e8f1ee"];
    m1 [label="Modèle 1\nApriori / FP-Growth\n54 configurations", fillcolor="#dcebe6"];
    m2 [label="Modèle 2\nbandes fixes · Fisher exact\nBenjamini–Hochberg · bootstrap", fillcolor="#f6ead8"];
    a1 [label="association_rules_model.json\n11 514 règles", fillcolor="#ffffff"];
    a2 [label="climate_model.json\n12 règles", fillcolor="#ffffff"];
    par [label="Parité Python ↔ TypeScript\n49 cas dorés", fillcolor="#f6ead8"];
    { rank=same; m1; m2; }
    { rank=same; a1; par; a2; }
    raw -> prep;
    prep -> m1;
    prep -> m2;
    m1 -> a1;
    m2 -> a2;
    m1 -> par [style=dashed, label="référence"];
  }

  subgraph cluster_online {
    label="En ligne — Node.js / React";
    fontname="DejaVu Sans"; fontsize=11; fontcolor="#155e55"; style="rounded,dashed"; color="#9db8b0";
    api [label="API Express\nTypeScript", fillcolor="#e8f1ee"];
    app [label="Application React\n/recommend · /climate · /explore", fillcolor="#e8f1ee"];
    api -> app [label="JSON"];
  }

  a1 -> api;
  a2 -> api;
  par -> api [style=dashed, label="tests"];
}
"""
    dot_path = OUT / "pipeline.dot"
    dot_path.write_text(dot, encoding="utf-8")
    subprocess.run(
        ["dot", "-Tpng", "-Gdpi=220", str(dot_path), "-o", str(OUT / "pipeline.png")],
        check=True,
    )
    dot_path.unlink()


def main() -> None:
    figure_dataset_regions()
    figure_model1()
    figure_model1_timings()
    figure_model2_rules()
    figure_model2_bands()
    figure_pipeline()
    for name in [
        "dataset_regions.png",
        "model1_f1.png",
        "model1_timings.png",
        "model2_rules.png",
        "model2_bands.png",
        "pipeline.png",
    ]:
        path = OUT / name
        print(f"{name}: {path.stat().st_size / 1024:.1f} KiB")


if __name__ == "__main__":
    main()
