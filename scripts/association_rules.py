#!/usr/bin/env python3
"""Train, evaluate, and report an association-rule model for city traits."""
from __future__ import annotations

import csv
import itertools
import json
import math
import random
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterable, Mapping, Sequence

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw" / "Worldwide_Travel_Cities.csv"
MODEL_PATH = ROOT / "data" / "processed" / "association_rules_model.json"
REPORT_DIR = ROOT / "reports" / "report"
PRESENTATION_DIR = ROOT / "reports" / "presentation"
FIGURE_DIR = ROOT / "reports" / "figures" / "rules"
RESULT_DIR = ROOT / "reports" / "results"

RATINGS = (
    "culture",
    "adventure",
    "nature",
    "beaches",
    "nightlife",
    "cuisine",
    "wellness",
    "urban",
    "seclusion",
)
BUDGET_ITEMS = {
    "Budget": "budget_budget",
    "Mid-range": "budget_mid_range",
    "Luxury": "budget_luxury",
}
ALGORITHMS = ("Apriori", "FP-Growth")
MIN_SUPPORTS = (0.03, 0.05, 0.08)
MIN_CONFIDENCES = (0.45, 0.60, 0.75)
HIGH_THRESHOLDS = (3, 4, 5)
HOLDOUT_FRACTION = 0.20
RANDOM_SEED = 42

Basket = frozenset[str]
Itemset = frozenset[str]
ItemsetCounts = dict[Itemset, int]


def load_rows(path: Path = RAW) -> list[dict[str, str]]:
    with path.open(newline="", encoding="utf-8-sig") as file:
        rows = list(csv.DictReader(file))
    if not rows:
        raise ValueError(f"No city records found in {path}")
    required = {"city", "budget_level", *RATINGS}
    missing = required - set(rows[0])
    if missing:
        raise ValueError(f"Dataset is missing required columns: {sorted(missing)}")
    return rows


def build_baskets(rows: Iterable[Mapping[str, str]], high_threshold: int) -> list[Basket]:
    if not 1 <= high_threshold <= 5:
        raise ValueError("high_threshold must be an integer from 1 to 5")

    baskets: list[Basket] = []
    for row in rows:
        budget = row.get("budget_level", "")
        if budget not in BUDGET_ITEMS:
            raise ValueError(f"Unknown budget level for {row.get('city', 'city')}: {budget!r}")
        items = {BUDGET_ITEMS[budget]}
        for rating in RATINGS:
            try:
                value = int(row[rating])
            except (KeyError, TypeError, ValueError) as error:
                raise ValueError(f"Invalid rating {rating!r} for {row.get('city', 'city')}") from error
            if not 1 <= value <= 5:
                raise ValueError(f"Rating {rating!r} must be from 1 to 5")
            if value >= high_threshold:
                items.add(f"{rating}_high")
        baskets.append(frozenset(items))
    return baskets


def _minimum_count(min_support: float, basket_count: int) -> int:
    if not 0 < min_support <= 1:
        raise ValueError("min_support must be in (0, 1]")
    return max(1, math.ceil(min_support * basket_count - 1e-12))


def apriori(baskets: Sequence[Basket], min_support: float) -> ItemsetCounts:
    minimum = _minimum_count(min_support, len(baskets))
    item_counts = Counter(item for basket in baskets for item in basket)
    previous = {
        frozenset((item,)): count
        for item, count in item_counts.items()
        if count >= minimum
    }
    found: ItemsetCounts = dict(previous)
    size = 2
    while previous:
        previous_tuples = {tuple(sorted(itemset)) for itemset in previous}
        candidates: set[Itemset] = set()
        ordered_previous = sorted(previous_tuples)
        for left_index, left in enumerate(ordered_previous):
            for right in ordered_previous[left_index + 1 :]:
                if left[: size - 2] != right[: size - 2]:
                    continue
                candidate = frozenset((*left, right[-1]))
                if len(candidate) == size and all(
                    frozenset(subset) in previous
                    for subset in itertools.combinations(candidate, size - 1)
                ):
                    candidates.add(candidate)
        if not candidates:
            break
        counts = {
            candidate: sum(candidate.issubset(basket) for basket in baskets)
            for candidate in candidates
        }
        previous = {itemset: count for itemset, count in counts.items() if count >= minimum}
        found.update(previous)
        size += 1
    return found


@dataclass
class _FPNode:
    item: str | None
    count: int
    parent: _FPNode | None
    children: dict[str, _FPNode] = field(default_factory=dict)


@dataclass
class _FPTree:
    root: _FPNode
    headers: dict[str, list[_FPNode]]
    frequencies: dict[str, int]


def _build_fp_tree(
    weighted_baskets: Iterable[tuple[Sequence[str], int]],
    minimum: int,
) -> _FPTree | None:
    materialized = [(tuple(items), weight) for items, weight in weighted_baskets if weight > 0]
    frequencies: Counter[str] = Counter()
    for items, weight in materialized:
        frequencies.update({item: weight for item in items})
    frequencies = Counter(
        {
            item: count
            for item, count in frequencies.items()
            if count >= minimum
        }
    )
    if not frequencies:
        return None

    order = {item: index for index, (item, _) in enumerate(
        sorted(frequencies.items(), key=lambda pair: (-pair[1], pair[0]))
    )}
    root = _FPNode(None, 0, None)
    headers: dict[str, list[_FPNode]] = {item: [] for item in frequencies}
    for items, weight in materialized:
        filtered = sorted((item for item in items if item in frequencies), key=order.__getitem__)
        node = root
        for item in filtered:
            child = node.children.get(item)
            if child is None:
                child = _FPNode(item, 0, node)
                node.children[item] = child
                headers[item].append(child)
            child.count += weight
            node = child
    return _FPTree(root, headers, dict(frequencies))


def fp_growth(baskets: Sequence[Basket], min_support: float) -> ItemsetCounts:
    minimum = _minimum_count(min_support, len(baskets))
    tree = _build_fp_tree(((tuple(basket), 1) for basket in baskets), minimum)
    found: ItemsetCounts = {}

    def mine(current: _FPTree, suffix: Itemset) -> None:
        for item in sorted(current.headers, key=lambda value: (current.frequencies[value], value)):
            pattern = suffix | {item}
            support_count = sum(node.count for node in current.headers[item])
            found[pattern] = support_count
            conditional_baskets: list[tuple[Sequence[str], int]] = []
            for node in current.headers[item]:
                path: list[str] = []
                parent = node.parent
                while parent is not None and parent.item is not None:
                    path.append(parent.item)
                    parent = parent.parent
                if path:
                    conditional_baskets.append((path, node.count))
            conditional_tree = _build_fp_tree(conditional_baskets, minimum)
            if conditional_tree is not None:
                mine(conditional_tree, pattern)

    if tree is not None:
        mine(tree, frozenset())
    return found


def generate_rules(
    itemsets: Mapping[Itemset, int],
    basket_count: int,
    min_confidence: float,
) -> list[dict[str, object]]:
    if not 0 <= min_confidence <= 1:
        raise ValueError("min_confidence must be in [0, 1]")
    rules: list[dict[str, object]] = []
    for combined, combined_count in itemsets.items():
        if len(combined) < 2:
            continue
        items = tuple(sorted(combined))
        combined_support = combined_count / basket_count
        for antecedent_size in range(1, len(items)):
            for antecedent_tuple in itertools.combinations(items, antecedent_size):
                antecedent = frozenset(antecedent_tuple)
                consequent = combined - antecedent
                antecedent_count = itemsets.get(antecedent)
                consequent_count = itemsets.get(consequent)
                if not antecedent_count or not consequent_count:
                    continue
                confidence = combined_count / antecedent_count
                if confidence < min_confidence:
                    continue
                consequent_support = consequent_count / basket_count
                rules.append(
                    {
                        "antecedent": sorted(antecedent),
                        "consequent": sorted(consequent),
                        "support": combined_support,
                        "confidence": confidence,
                        "lift": confidence / consequent_support,
                    }
                )
    rules.sort(
        key=lambda rule: (
            -float(rule["confidence"]),
            -float(rule["lift"]),
            -float(rule["support"]),
            tuple(rule["antecedent"]),  # type: ignore[arg-type]
            tuple(rule["consequent"]),  # type: ignore[arg-type]
        )
    )
    return rules


def suggest_traits(
    known_traits: Iterable[str],
    rules: Sequence[Mapping[str, object]],
    limit: int = 5,
) -> list[dict[str, object]]:
    """Return consequent traits from rules whose antecedents match the known traits."""
    if limit < 1:
        raise ValueError("limit must be positive")
    known = set(known_traits)
    suggestions: dict[str, dict[str, object]] = {}
    for rule in rules:
        antecedent = set(rule["antecedent"])  # type: ignore[arg-type]
        if not antecedent or not antecedent.issubset(known):
            continue
        for item in rule["consequent"]:  # type: ignore[union-attr]
            candidate = {
                "trait": item,
                "support": rule["support"],
                "confidence": rule["confidence"],
                "lift": rule["lift"],
            }
            current = suggestions.get(item)
            if current is None or (
                float(candidate["confidence"]) * float(candidate["lift"]),
                float(candidate["confidence"]),
            ) > (
                float(current["confidence"]) * float(current["lift"]),
                float(current["confidence"]),
            ):
                suggestions[item] = candidate
    return sorted(
        suggestions.values(),
        key=lambda item: (
            -float(item["confidence"]) * float(item["lift"]),
            -float(item["confidence"]),
            str(item["trait"]),
        ),
    )[:limit]


def _evaluate_rules(
    baskets: Sequence[Basket],
    rules: Sequence[Mapping[str, object]],
) -> dict[str, float]:
    true_positive = false_positive = false_negative = 0
    triggered = 0
    prediction_baseline_sum = 0.0
    prediction_count = 0
    hidden_baskets: list[tuple[set[str], set[str]]] = []
    rng = random.Random(RANDOM_SEED + 1)
    for basket in baskets:
        items = sorted(basket)
        rng.shuffle(items)
        hidden_count = max(1, math.ceil(len(items) * 0.30))
        hidden = set(items[:hidden_count])
        known = set(items[hidden_count:])
        hidden_baskets.append((known, hidden))
    item_prevalence = Counter(
        item for _, hidden in hidden_baskets for item in hidden
    )
    target_count = sum(len(hidden) for _, hidden in hidden_baskets)
    for known, hidden in hidden_baskets:
        predicted: set[str] = set()
        for rule in rules:
            antecedent = set(rule["antecedent"])  # type: ignore[arg-type]
            if antecedent and antecedent.issubset(known):
                predicted.update(rule["consequent"])  # type: ignore[arg-type]
        predicted.difference_update(known)
        if predicted:
            triggered += 1
        true_positive += len(predicted & hidden)
        false_positive += len(predicted - hidden)
        false_negative += len(hidden - predicted)
        prediction_count += len(predicted)
        prediction_baseline_sum += sum(
            item_prevalence[item] / target_count for item in predicted
        )
    precision = true_positive / (true_positive + false_positive) if true_positive + false_positive else 0.0
    recall = true_positive / (true_positive + false_negative) if true_positive + false_negative else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    baseline = prediction_baseline_sum / prediction_count if prediction_count else 0.0
    return {
        "coverage": triggered / len(baskets) if baskets else 0.0,
        "precision": precision,
        "recall": recall,
        "f1": f1,
        "lift": precision / baseline if baseline else 0.0,
    }


def _train(item_baskets: Sequence[Basket], algorithm: str, min_support: float) -> ItemsetCounts:
    if algorithm == "Apriori":
        return apriori(item_baskets, min_support)
    if algorithm == "FP-Growth":
        return fp_growth(item_baskets, min_support)
    raise ValueError(f"Unsupported algorithm: {algorithm}")


def _split_baskets(baskets: Sequence[Basket]) -> tuple[list[Basket], list[Basket]]:
    indexes = list(range(len(baskets)))
    random.Random(RANDOM_SEED).shuffle(indexes)
    holdout_count = max(1, math.ceil(len(baskets) * HOLDOUT_FRACTION))
    test_indexes = set(indexes[:holdout_count])
    train = [basket for index, basket in enumerate(baskets) if index not in test_indexes]
    test = [basket for index, basket in enumerate(baskets) if index in test_indexes]
    return train, test


def train_sessions(rows: Sequence[Mapping[str, str]]) -> tuple[list[dict[str, object]], dict[str, object]]:
    session_results: list[dict[str, object]] = []
    for threshold in HIGH_THRESHOLDS:
        baskets = build_baskets(rows, threshold)
        train_baskets, test_baskets = _split_baskets(baskets)
        for algorithm in ALGORITHMS:
            for min_support in MIN_SUPPORTS:
                itemsets = _train(train_baskets, algorithm, min_support)
                for min_confidence in MIN_CONFIDENCES:
                    rules = generate_rules(itemsets, len(train_baskets), min_confidence)
                    metrics = _evaluate_rules(test_baskets, rules)
                    session_results.append(
                        {
                            "algorithm": algorithm,
                            "min_support": min_support,
                            "min_confidence": min_confidence,
                            "high_threshold": threshold,
                            "frequent_itemsets": len(itemsets),
                            "rules": len(rules),
                            **metrics,
                        }
                    )

    selected = min(
        session_results,
        key=lambda row: (
            -float(row["f1"]),
            -float(row["coverage"]),
            -float(row["lift"]),
            int(row["rules"]),
            str(row["algorithm"]),
            float(row["min_support"]),
            float(row["min_confidence"]),
            int(row["high_threshold"]),
        ),
    )
    return session_results, selected


def _item_label(item: str) -> str:
    return item.replace("_high", " high").replace("_", " ")


def _rule_text(rule: Mapping[str, object]) -> str:
    antecedent = ", ".join(_item_label(item) for item in rule["antecedent"])  # type: ignore[union-attr]
    consequent = ", ".join(_item_label(item) for item in rule["consequent"])  # type: ignore[union-attr]
    return f"{antecedent} -> {consequent}"


def _write_charts(
    rows: Sequence[Mapping[str, str]],
    baskets: Sequence[Basket],
    high_threshold: int,
) -> dict[str, Path]:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    FIGURE_DIR.mkdir(parents=True, exist_ok=True)
    rating_counts = Counter(
        int(row[rating]) for row in rows for rating in RATINGS
    )
    budget_counts = Counter(row["budget_level"] for row in rows)
    item_counts = Counter(item for basket in baskets for item in basket)
    basket_sizes = Counter(len(basket) for basket in baskets)

    before_path = FIGURE_DIR / "data_before_preprocessing.png"
    fig, axes = plt.subplots(1, 2, figsize=(11, 4.5))
    axes[0].bar(range(1, 6), [rating_counts[value] for value in range(1, 6)], color="#4472C4")
    axes[0].set(title="Raw rating values (all nine dimensions)", xlabel="Rating", ylabel="Recorded ratings")
    axes[0].set_xticks(range(1, 6))
    axes[1].bar(list(budget_counts), list(budget_counts.values()), color="#70AD47")
    axes[1].set(title="Raw budget categories", xlabel="Budget level", ylabel="Cities")
    axes[1].tick_params(axis="x", rotation=15)
    fig.suptitle("Before preprocessing: source rating and budget distributions")
    fig.tight_layout()
    fig.savefig(before_path, dpi=160, bbox_inches="tight")
    plt.close(fig)

    after_path = FIGURE_DIR / "data_after_preprocessing.png"
    fig, axes = plt.subplots(1, 2, figsize=(12, 4.5))
    sizes = sorted(basket_sizes)
    axes[0].bar(sizes, [basket_sizes[value] for value in sizes], color="#5B9BD5")
    axes[0].set(title="Number of strong traits in each city basket", xlabel="Items per basket", ylabel="Cities")
    common_items = item_counts.most_common(10)
    axes[1].barh(
        [_item_label(item) for item, _ in common_items[::-1]],
        [count for _, count in common_items[::-1]],
        color="#ED7D31",
    )
    axes[1].set(title="Most frequent basket items", xlabel="Cities containing item")
    fig.suptitle(f"After preprocessing: transactions at high-rating threshold {high_threshold}")
    fig.tight_layout()
    fig.savefig(after_path, dpi=160, bbox_inches="tight")
    plt.close(fig)

    return {"before": before_path, "after": after_path}


def _write_sessions_csv(sessions: Sequence[Mapping[str, object]]) -> Path:
    path = RESULT_DIR / "association_rule_training_sessions.csv"
    RESULT_DIR.mkdir(parents=True, exist_ok=True)
    columns = [
        "algorithm", "min_support", "min_confidence", "high_threshold",
        "frequent_itemsets", "rules", "coverage", "precision", "recall", "f1", "lift",
    ]
    with path.open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=columns, lineterminator="\n")
        writer.writeheader()
        writer.writerows(sessions)
    return path


def _write_report(
    rows: Sequence[Mapping[str, str]],
    baskets: Sequence[Basket],
    sessions: Sequence[Mapping[str, object]],
    selected: Mapping[str, object],
    model: Mapping[str, object],
    charts: Mapping[str, Path],
) -> Path:
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    city_count = len(rows)
    item_count = len(set().union(*baskets))
    average_basket_size = sum(map(len, baskets)) / city_count
    ordered_sessions = sorted(
        sessions,
        key=lambda row: (
            -float(row["f1"]),
            -float(row["coverage"]),
            -float(row["lift"]),
            int(row["rules"]),
            int(row["high_threshold"]),
            str(row["algorithm"]),
        ),
    )
    session_rows = "\n".join(
        "| {algorithm} | {min_support:.2f} | {min_confidence:.2f} | {high_threshold} | {rules} | "
        "{coverage:.3f} | {precision:.3f} | {recall:.3f} | {f1:.3f} | {lift:.3f} |".format(**row)
        for row in ordered_sessions
    )
    top_rules = model["rules"][:8]  # type: ignore[index]
    rule_rows = "\n".join(
        f"| `{_rule_text(rule)}` | {rule['support']:.3f} | {rule['confidence']:.3f} | {rule['lift']:.3f} |"
        for rule in top_rules
    )
    before_rel = charts["before"].relative_to(ROOT / "reports")
    after_rel = charts["after"].relative_to(ROOT / "reports")
    text = f"""# Association-rule model for travel-city traits

## Objective and method

Each city is one transaction (basket). The items are the strong rating traits and exactly one
budget category. A rating becomes a `*_high` item when its 1–5 value is greater than or equal to
the configurable high-rating threshold. The budget item is categorical and is not ordinally encoded.
The model uses association rules only: Apriori or FP-Growth mine frequent itemsets, then rules
describe co-occurrence patterns such as `cuisine high, culture high -> urban high`. No classifier
or learned grouping is part of this model.

## Association-rule measures

- **Support** of X -> Y: `count(X and Y) / number of cities`. It is the fraction of all cities
  containing both sides of the rule.
- **Confidence** of X -> Y: `support(X and Y) / support(X)`. It estimates how often the consequent
  appears among cities with the antecedent.
- **Lift** of X -> Y: `confidence(X -> Y) / support(Y)`. Lift greater than 1 indicates that the
  antecedent and consequent co-occur more often than the consequent's overall prevalence; 1 means
  independence, and below 1 means a negative association.

## Preprocessing and data

The source contains **{city_count} cities**, nine ratings (each 1–5), and one of three budget levels.
The full source is split reproducibly into 80% training and 20% holdout records (seed {RANDOM_SEED}).
The parameter grid varies algorithm, minimum support, minimum confidence, and high-rating threshold.
The two mining algorithms are cross-checked in tests to produce the same frequent itemset counts.

![Source distributions before preprocessing](../{before_rel.as_posix()})

After thresholding, a city basket contains on average **{average_basket_size:.2f} items**, drawn from
**{item_count} possible traits** at threshold {selected['high_threshold']}.

![City basket distributions after preprocessing](../{after_rel.as_posix()})

## Training sessions and model selection

The table shows all {len(sessions)} sessions, ordered by held-out trait-suggestion F1,
then coverage and lift, with fewer rules preferred as a final tie-break. On each held-out city, 30%
of its items are hidden and the rest are used as the rule antecedent query. **Coverage** is the share
of queries that produce a new suggestion. **Precision, recall and F1** compare suggested hidden
traits against those withheld items. **Lift** in this comparison is precision divided by the
prevalence of the hidden traits among held-out targets.

| Algorithm | Min support | Min confidence | High threshold | Rules | Coverage | Precision | Recall | F1 | Lift |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
{session_rows}

**Selected training configuration:** {selected['algorithm']}, minimum support {selected['min_support']:.2f},
minimum confidence {selected['min_confidence']:.2f}, and high threshold {selected['high_threshold']}.
The held-out F1 is {selected['f1']:.3f}, coverage {selected['coverage']:.3f}, and lift {selected['lift']:.3f}.
Selection prioritizes held-out F1, then coverage, then lift, with a smaller rule set preferred on ties.
This is a reproducible baseline selection rule, not evidence that the scores generalize beyond this dataset.

## Example rules from the selected full-data model

| Rule | Support | Confidence | Lift |
|---|---:|---:|---:|
{rule_rows or '| No rules met the selected thresholds. | — | — | — |'}

Rules are used at request time to suggest traits compatible with a traveller's stated interests. The
TypeScript recommender is a faithful port of the Python reference in `scripts/recommend_rules.py`.
For every city it keeps the rules whose antecedent is contained in the city basket, keeps those whose
consequent overlaps the desired items, and scores them with
`sum(confidence × lift × overlap) / (1 + sum(confidence × lift × overlap))`. The selected rules are
shown in the interface, so a recommendation can be read rule by rule.

## Runtime integration and parity

The shipped API loads `data/processed/association_rules_model.json` once at boot. The TypeScript
scoring path uses the same constants as Python: interests `0.55`, rules `0.25`, budget `0.10`, weather
`0.10`, with weights renormalised over the components that apply. Rounding is half away from zero, as
in `scripts/common.py`. A set of 49 Python-generated request/response cases is compared exactly by the
server test suite; the API and the Python reference agree on ids, order, scores and the fired-rule
explanation.

A second, independent association-rule model describes climate with fixed a-priori bands (mean,
range, hot months, cold months). It is documented in `docs/model_card.md` and served by the
`/api/climate/*` routes; it does not change Model 1's rules or this report's selection.

## Limitations

The dataset contains editorial ratings rather than observed traveller choices, so these rules describe
patterns in city metadata, not causal relationships or guaranteed preferences. A support/confidence
threshold can suppress useful niche patterns or admit unstable ones. The fixed holdout is a single
reproducible evaluation split; multiple splits and user feedback would be needed before making stronger
performance claims. Budget values remain categorical. A missing rule means no sufficiently frequent
pattern was found; it is not evidence that a trait is absent or undesirable.

## Reproduction

Run `python scripts/association_rules.py` to regenerate the model JSON, training-session CSV, figures,
this report and the PowerPoint. Run `python -m unittest scripts.test_association_rules` for focused
algorithm and metric checks.
"""
    path = REPORT_DIR / "association_rules_report.md"
    path.write_text(text, encoding="utf-8")
    return path


def _write_presentation(
    selected: Mapping[str, object],
    charts: Mapping[str, Path],
    model: Mapping[str, object],
    sessions: Sequence[Mapping[str, object]],
) -> Path:
    from pptx import Presentation
    from pptx.dml.color import RGBColor
    from pptx.enum.text import PP_ALIGN
    from pptx.util import Inches, Pt

    presentation = Presentation()
    presentation.slide_width = Inches(13.333)
    presentation.slide_height = Inches(7.5)
    navy = RGBColor(31, 55, 85)
    blue = RGBColor(68, 114, 196)

    def title(slide: object, heading: str, subtitle: str = "") -> None:
        box = slide.shapes.add_textbox(Inches(0.55), Inches(0.25), Inches(12.2), Inches(0.65))
        paragraph = box.text_frame.paragraphs[0]
        paragraph.text = heading
        paragraph.font.size = Pt(27)
        paragraph.font.bold = True
        paragraph.font.color.rgb = navy
        if subtitle:
            sub = slide.shapes.add_textbox(Inches(0.58), Inches(0.95), Inches(12), Inches(0.45))
            sub.text_frame.text = subtitle
            sub.text_frame.paragraphs[0].font.size = Pt(14)

    def bullet_slide(heading: str, bullets: Sequence[str]) -> None:
        slide = presentation.slides.add_slide(presentation.slide_layouts[6])
        title(slide, heading)
        box = slide.shapes.add_textbox(Inches(0.8), Inches(1.35), Inches(11.8), Inches(5.5))
        frame = box.text_frame
        frame.word_wrap = True
        for index, text_line in enumerate(bullets):
            paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
            paragraph.text = text_line
            paragraph.level = 0
            paragraph.font.size = Pt(21)
            paragraph.space_after = Pt(18)

    slide = presentation.slides.add_slide(presentation.slide_layouts[6])
    title(slide, "Association Rules for Travel-City Traits", "Apriori and FP-Growth on city baskets")
    lead = slide.shapes.add_textbox(Inches(0.8), Inches(2), Inches(11.7), Inches(2))
    lead.text_frame.text = (
        "Each city is a basket of high-rated interests and one categorical budget item. "
        "The model finds co-occurring traits and suggests likely consequents from explicit rules."
    )
    lead.text_frame.paragraphs[0].font.size = Pt(25)
    lead.text_frame.paragraphs[0].font.color.rgb = navy
    lead.text_frame.paragraphs[0].alignment = PP_ALIGN.LEFT
    footer = slide.shapes.add_textbox(Inches(0.8), Inches(6.7), Inches(11.8), Inches(0.35))
    footer.text_frame.text = "Association rules only — no learned grouping or classifier"
    footer.text_frame.paragraphs[0].font.size = Pt(13)
    footer.text_frame.paragraphs[0].font.color.rgb = blue

    bullet_slide(
        "From source data to transactions",
        [
            "Source: Worldwide_Travel_Cities.csv; each record is one city.",
            "Convert each rating at or above the configurable threshold into a *_high item.",
            "Represent budget as one of budget_budget, budget_mid_range, or budget_luxury.",
            "Keep each city as an independent basket; there is no label, learned group, or class prediction.",
        ],
    )
    for heading, key in (
        ("Before preprocessing", "before"),
        ("After preprocessing", "after"),
    ):
        slide = presentation.slides.add_slide(presentation.slide_layouts[6])
        title(slide, heading)
        slide.shapes.add_picture(str(charts[key]), Inches(0.8), Inches(1.35), width=Inches(11.7))

    bullet_slide(
        "How to read an association rule",
        [
            "Support(X -> Y) = count(X and Y) / number of city baskets.",
            "Confidence(X -> Y) = support(X and Y) / support(X).",
            "Lift(X -> Y) = confidence(X -> Y) / support(Y). Lift > 1 indicates positive association.",
            "Example form: {cuisine_high, culture_high} -> {urban_high}. These are co-occurrence patterns, not causes.",
        ],
    )

    headers = ["Algorithm", "Support", "Confidence", "High >=", "Rules", "Coverage", "F1", "Lift"]
    for threshold in HIGH_THRESHOLDS:
        threshold_sessions = [
            row for row in sessions if int(row["high_threshold"]) == threshold
        ]
        threshold_sessions.sort(
            key=lambda row: (
                str(row["algorithm"]),
                float(row["min_support"]),
                float(row["min_confidence"]),
            )
        )
        slide = presentation.slides.add_slide(presentation.slide_layouts[6])
        title(
            slide,
            f"Training sessions: high-rating threshold {threshold}",
            "All support, confidence, and algorithm combinations; 30% of each holdout basket is hidden.",
        )
        table = slide.shapes.add_table(
            len(threshold_sessions) + 1,
            len(headers),
            Inches(0.35),
            Inches(1.5),
            Inches(12.65),
            Inches(5.6),
        ).table
        for column, header in enumerate(headers):
            table.cell(0, column).text = header
        for row_index, row in enumerate(threshold_sessions, 1):
            values = [
                str(row["algorithm"]),
                f"{float(row['min_support']):.2f}",
                f"{float(row['min_confidence']):.2f}",
                str(row["high_threshold"]),
                str(row["rules"]),
                f"{float(row['coverage']):.2f}",
                f"{float(row['f1']):.3f}",
                f"{float(row['lift']):.2f}",
            ]
            for column, value in enumerate(values):
                table.cell(row_index, column).text = value
        for row_index, table_row in enumerate(table.rows):
            for cell in table_row.cells:
                for paragraph in cell.text_frame.paragraphs:
                    paragraph.font.size = Pt(10)
                    if row_index == 0:
                        paragraph.font.bold = True
                        paragraph.font.color.rgb = navy
        selection = slide.shapes.add_textbox(
            Inches(0.45), Inches(7.12), Inches(12.3), Inches(0.25)
        )
        selection.text_frame.text = (
            "Selection criteria: maximize held-out F1, then coverage, then lift; fewer rules break ties."
        )
        selection.text_frame.paragraphs[0].font.size = Pt(10)

    bullet_slide(
        "Selected model and responsible use",
        [
            f"{selected['algorithm']}: support {selected['min_support']:.2f}, confidence "
            f"{selected['min_confidence']:.2f}, high threshold {selected['high_threshold']}.",
            f"Holdout: F1 {selected['f1']:.3f}, coverage {selected['coverage']:.3f}, "
            f"lift {selected['lift']:.3f}.",
            "Ratings are editorial descriptions of cities, not actual traveller decisions; rules are not causal.",
            "The TypeScript recommender ports this scoring exactly; 49 Python golden cases are checked on every test run.",
        ],
    )
    if model["rules"]:
        bullet_slide(
            "Example discovered rules",
            [
                f"{_rule_text(rule)}  |  support {rule['support']:.2f}, "
                f"confidence {rule['confidence']:.2f}, lift {rule['lift']:.2f}"
                for rule in model["rules"][:4]  # type: ignore[index]
            ],
        )

    PRESENTATION_DIR.mkdir(parents=True, exist_ok=True)
    path = PRESENTATION_DIR / "association_rules_overview.pptx"
    presentation.save(path)
    return path


def run() -> dict[str, Path]:
    rows = load_rows()
    sessions, selected = train_sessions(rows)
    all_baskets = build_baskets(rows, int(selected["high_threshold"]))
    full_itemsets = _train(all_baskets, str(selected["algorithm"]), float(selected["min_support"]))
    full_rules = generate_rules(
        full_itemsets, len(all_baskets), float(selected["min_confidence"])
    )
    model: dict[str, object] = {
        "model": "association_rules",
        "version": 2,
        "algorithm": selected["algorithm"],
        "parameters": {
            "minSupport": selected["min_support"],
            "minConfidence": selected["min_confidence"],
            "highRatingThreshold": selected["high_threshold"],
        },
        "dataset": {"cities": len(rows), "items": len(set().union(*all_baskets))},
        "selectionMetrics": {
            key: selected[key] for key in ("coverage", "precision", "recall", "f1", "lift")
        },
        "selectionCriterion": (
            "maximise held-out F1, then coverage, then lift; fewer rules break ties"
        ),
        "configurations": sessions,
        "selected": {
            key: selected[key]
            for key in (
                "algorithm",
                "min_support",
                "min_confidence",
                "high_threshold",
                "frequent_itemsets",
                "rules",
                "coverage",
                "precision",
                "recall",
                "f1",
                "lift",
            )
        },
        "itemsets": len(full_itemsets),
        "rules": full_rules,
    }
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    MODEL_PATH.write_text(json.dumps(model, indent=2) + "\n", encoding="utf-8")
    charts = _write_charts(rows, all_baskets, int(selected["high_threshold"]))
    sessions_csv = _write_sessions_csv(sessions)
    report = _write_report(rows, all_baskets, sessions, selected, model, charts)
    presentation = _write_presentation(selected, charts, model, sessions)
    print(f"Selected: {selected['algorithm']} support={selected['min_support']:.2f} "
          f"confidence={selected['min_confidence']:.2f} threshold={selected['high_threshold']}")
    print(f"Holdout F1={selected['f1']:.3f}, coverage={selected['coverage']:.3f}, "
          f"lift={selected['lift']:.3f}; full-data rules={len(full_rules)}")
    return {
        "model": MODEL_PATH,
        "sessions": sessions_csv,
        "before_chart": charts["before"],
        "after_chart": charts["after"],
        "report": report,
        "presentation": presentation,
    }


if __name__ == "__main__":
    run()
