#!/usr/bin/env python3
"""Figures specific to the defence deck (French, report palette).

    python3 reports/presentation/make_deck_figures.py
"""

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "reports" / "figures" / "deck"
OUT.mkdir(parents=True, exist_ok=True)

GREEN = "#14524A"
DARK = "#0F3D37"
GOLD = "#B8791F"
WHITE = "#FFFFFF"
INK = "#1B2522"
MUTED = "#5C6B66"
LINE = "#DAE3DE"
SOFT = "#ECF2EE"
PALE = "#C9D5CF"

plt.rcParams.update({
    "font.family": "DejaVu Sans",
    "font.size": 9,
    "axes.edgecolor": "#C9D5CF",
    "axes.labelcolor": MUTED,
    "xtick.color": MUTED,
    "ytick.color": MUTED,
    "axes.titlecolor": DARK,
    "figure.facecolor": WHITE,
    "axes.facecolor": WHITE,
})


def preprocessing() -> None:
    ratings = [280, 815, 1915, 1454, 576]
    budgets = [145, 339, 76]
    budget_labels = ["Serré", "Moyen", "Luxe"]
    items = [
        ("Cuisine", 550), ("Culture", 540), ("Nature", 523),
        ("Bien-être", 492), ("Aventure", 454), ("Urbain", 415),
        ("Nocturne", 406), ("Isolement", 345),
        ("Budget moyen", 339), ("Plages", 220),
        ("Budget serré", 145), ("Budget luxe", 76),
    ]

    fig, axes = plt.subplots(
        1, 3, figsize=(12.6, 3.45),
        gridspec_kw={"width_ratios": [1.0, 0.86, 1.55]},
    )
    fig.subplots_adjust(left=0.052, right=0.992, top=0.845, bottom=0.165,
                        wspace=0.42)

    ax = axes[0]
    colors = [PALE, PALE, GREEN, GREEN, GREEN]
    bars = ax.bar([1, 2, 3, 4, 5], ratings, color=colors, width=0.68,
                  zorder=3)
    for rect, value in zip(bars, ratings):
        ax.text(rect.get_x() + rect.get_width() / 2, value + 45,
                f"{value:,}".replace(",", " "), ha="center", va="bottom",
                fontsize=8.0, color=INK)
    ax.axvline(2.5, color=GOLD, linestyle=(0, (3, 2)), linewidth=1.1,
               zorder=2)
    ax.text(3.42, 2040, "seuil ≥ 3", color=GOLD, fontsize=8.2,
            fontweight="bold",
            bbox=dict(facecolor=WHITE, edgecolor="none", pad=1.2))
    ax.set_title("Avant — 5 040 notes brutes", fontsize=10.4, pad=7)
    ax.set_xlabel("Note d'intérêt (1 à 5)", fontsize=8.7)
    ax.set_ylabel("Nombre de notes", fontsize=8.7)
    ax.set_xticks([1, 2, 3, 4, 5])
    ax.set_ylim(0, 2200)
    ax.tick_params(labelsize=8.3)
    ax.grid(axis="y", color=LINE, linewidth=0.7, zorder=0)
    ax.set_axisbelow(True)

    ax = axes[1]
    bars = ax.bar(budget_labels, budgets,
                  color=[PALE, GREEN, GOLD], width=0.62, zorder=3)
    for rect, value in zip(bars, budgets):
        ax.text(rect.get_x() + rect.get_width() / 2, value + 8,
                f"{value}", ha="center", va="bottom", fontsize=8.2,
                color=INK)
    ax.set_title("Avant — 560 budgets", fontsize=10.4, pad=7)
    ax.set_ylabel("Villes", fontsize=8.7)
    ax.set_ylim(0, 390)
    ax.tick_params(labelsize=8.3)
    ax.grid(axis="y", color=LINE, linewidth=0.7, zorder=0)
    ax.set_axisbelow(True)

    ax = axes[2]
    labels = [name for name, _ in items]
    values = [value for _, value in items]
    positions = np.arange(len(items))
    colors = [GREEN] * 9 + [GOLD] * 3
    bars = ax.barh(positions, values, color=colors, height=0.64, zorder=3)
    ax.set_yticks(positions)
    ax.set_yticklabels(labels, fontsize=8.3)
    ax.invert_yaxis()
    for rect, value in zip(bars, values):
        ax.text(value + 8, rect.get_y() + rect.get_height() / 2,
                f"{value}", va="center", fontsize=7.8, color=INK)
    ax.set_title("Après — 12 items binaires", fontsize=10.4, pad=7)
    ax.set_xlabel("Villes contenant l'item (sur 560)", fontsize=8.7)
    ax.set_xlim(0, 610)
    ax.tick_params(axis="x", labelsize=8.1)
    ax.grid(axis="x", color=LINE, linewidth=0.7, zorder=0)
    ax.set_axisbelow(True)

    for ax in axes:
        for side in ("top", "right"):
            ax.spines[side].set_visible(False)
        ax.spines["left"].set_color("#C9D5CF")
        ax.spines["bottom"].set_color("#C9D5CF")

    path = OUT / "preprocessing_before_after.png"
    fig.savefig(path, dpi=220, facecolor=WHITE)
    plt.close(fig)
    print(f"Figure written: {path}")


if __name__ == "__main__":
    preprocessing()
