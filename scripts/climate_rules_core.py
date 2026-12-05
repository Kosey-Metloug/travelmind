"""Core functions for the climate association-rule model.

No learned grouping anywhere. Each city is described by
four *a-priori* bands (fixed cut-offs chosen before looking at the results),
and rules link one band to one travel interest or budget level.

Pure numpy / pandas / scipy / scikit-learn-free statistics: support,
confidence, lift, leverage, Fisher's exact test and Benjamini-Hochberg FDR.
"""
from __future__ import annotations

import itertools
import math
from dataclasses import dataclass
from typing import Mapping

import numpy as np
import pandas as pd
from scipy.stats import fisher_exact

INF = float("inf")

# A-priori cut-offs. A value belongs to a band when lower <= value < upper.
ITEM_SPEC: dict[str, list[tuple[str, float, float]]] = {
    "mean": [
        ("cold", -INF, 10.0),
        ("cool", 10.0, 13.0),
        ("mild", 13.0, 22.0),
        ("hot", 22.0, INF),
    ],
    "range": [("low", -INF, 10.0), ("medium", 10.0, 24.0), ("high", 24.0, INF)],
    "hot_months": [("none", -INF, 1.0), ("some", 1.0, 5.0), ("many", 5.0, INF)],
    "cold_months": [("none", -INF, 1.0), ("some", 1.0, 4.0), ("many", 4.0, INF)],
}
FEATURES: list[str] = list(ITEM_SPEC)
CONTINUOUS: tuple[str, ...] = ("mean", "range")
HOT_MONTH_C = 25.0
COLD_MONTH_C = 10.0

FEATURE_LABEL = {
    "mean": "Yearly mean temperature",
    "range": "Annual temperature range",
    "hot_months": "Months at 25 °C or more",
    "cold_months": "Months at 10 °C or less",
}
FEATURE_UNIT = {"mean": "°C", "range": "°C", "hot_months": "months", "cold_months": "months"}


def compute_features(avg: np.ndarray, hot_c: float = HOT_MONTH_C, cold_c: float = COLD_MONTH_C) -> pd.DataFrame:
    """Four interpretable annual features from the 12 monthly means."""
    return pd.DataFrame(
        {
            "mean": avg.mean(axis=1),
            "range": avg.max(axis=1) - avg.min(axis=1),
            "hot_months": (avg >= hot_c).sum(axis=1),
            "cold_months": (avg <= cold_c).sum(axis=1),
        }
    )


def discretize(features: pd.DataFrame, spec: Mapping[str, list[tuple[str, float, float]]] = ITEM_SPEC) -> pd.DataFrame:
    """Boolean item matrix, one column per ``feature=label``. Bands partition the cities."""
    columns: dict[str, np.ndarray] = {}
    for feature, bands in spec.items():
        values = features[feature].to_numpy(dtype=float)
        for label, lower, upper in bands:
            columns[f"{feature}={label}"] = (values >= lower) & (values < upper)
    items = pd.DataFrame(columns, index=features.index)
    for feature in spec:
        per_feature = items[[column for column in items.columns if column.startswith(feature + "=")]]
        if not (per_feature.sum(axis=1) == 1).all():
            raise ValueError(f"Bands of '{feature}' do not partition the cities")
    return items


def band_definitions(features: pd.DataFrame) -> list[dict[str, object]]:
    """Band metadata with real city counts, generated from the cut-offs."""
    total = len(features)
    out: list[dict[str, object]] = []
    for feature, bands in ITEM_SPEC.items():
        values = features[feature].to_numpy(dtype=float)
        for label, lower, upper in bands:
            mask = (values >= lower) & (values < upper)
            out.append(
                {
                    "feature": feature,
                    "label": label,
                    "item": f"{feature}={label}",
                    "lower": None if not math.isfinite(lower) else float(lower),
                    "upper": None if not math.isfinite(upper) else float(upper),
                    "text": condition_text(f"{feature}={label}"),
                    "count": int(mask.sum()),
                    "share": round(float(mask.mean()), 6),
                }
            )
    assert sum(int(item["count"]) for item in out) == total * len(FEATURES)
    return out


@dataclass(frozen=True)
class Rule:
    antecedent: str
    consequent: str
    count: int
    support: float
    confidence: float
    lift: float
    leverage: float
    p_value: float
    q_value: float

    @property
    def signature(self) -> str:
        return f"{self.antecedent}->{self.consequent}"


def benjamini_hochberg(p_values: list[float]) -> list[float]:
    """Return q-values, monotone from the largest p-value down."""
    m = len(p_values)
    if m == 0:
        return []
    order = sorted(range(m), key=lambda index: p_values[index])
    q_values = [1.0] * m
    previous = 1.0
    for rank in range(m, 0, -1):
        index = order[rank - 1]
        previous = min(previous, p_values[index] * m / rank)
        q_values[index] = previous
    return q_values


def mine_rules(
    antecedents: Mapping[str, np.ndarray],
    consequents: Mapping[str, np.ndarray],
    *,
    min_count: int,
    min_confidence: float,
    min_lift: float,
    alpha: float,
) -> tuple[list[Rule], int]:
    """All single-antecedent rules with Fisher p-values and BH q-values.

    Returns the kept rules (count/confidence/lift/q filters) and the number of
    pairs that were tested before filtering.
    """
    n = len(next(iter(antecedents.values())))
    rows: list[Rule] = []
    for a_name, a in antecedents.items():
        for c_name, c in consequents.items():
            n11 = int((a & c).sum())
            n_a = int(a.sum())
            n_c = int(c.sum())
            if n_a == 0 or n_c == 0:
                continue
            confidence = n11 / n_a
            table = [[n11, n_a - n11], [n_c - n11, n - n_a - n_c + n11]]
            rows.append(
                Rule(
                    antecedent=a_name,
                    consequent=c_name,
                    count=n11,
                    support=n11 / n,
                    confidence=confidence,
                    lift=confidence / (n_c / n),
                    leverage=n11 / n - (n_a / n) * (n_c / n),
                    p_value=float(fisher_exact(table, alternative="greater")[1]),
                    q_value=1.0,
                )
            )
    q_values = benjamini_hochberg([row.p_value for row in rows])
    tested = len(rows)
    kept: list[Rule] = []
    for row, q_value in zip(rows, q_values):
        row = Rule(
            antecedent=row.antecedent,
            consequent=row.consequent,
            count=row.count,
            support=row.support,
            confidence=row.confidence,
            lift=row.lift,
            leverage=row.leverage,
            p_value=row.p_value,
            q_value=q_value,
        )
        if (
            row.count >= min_count
            and row.confidence >= min_confidence
            and row.lift >= min_lift
            and row.q_value <= alpha
        ):
            kept.append(row)
    kept.sort(key=lambda row: (-row.lift, -row.confidence, row.antecedent, row.consequent))
    return kept, tested


def rule_set_signatures(rules: list[Rule]) -> set[str]:
    return {rule.signature for rule in rules}


def jaccard(left: set[str], right: set[str]) -> float:
    if not left and not right:
        return 1.0
    return len(left & right) / len(left | right)


def bootstrap_stability(
    antecedents: Mapping[str, np.ndarray],
    consequents: Mapping[str, np.ndarray],
    *,
    params: Mapping[str, object],
    reference: list[Rule],
    n_boot: int = 5,
    fraction: float = 0.9,
    seed: int = 1,
) -> dict[str, float]:
    """Bootstrap Jaccard stability of the rule set (no partition, no ARI)."""
    n = len(next(iter(antecedents.values())))
    reference_signatures = rule_set_signatures(reference)
    scores: list[float] = []
    rng = np.random.default_rng(seed)
    for _ in range(n_boot):
        size = int(round(fraction * n))
        indexes = np.sort(rng.choice(n, size, replace=False))
        sampled_antecedents = {name: mask[indexes] for name, mask in antecedents.items()}
        sampled_consequents = {name: mask[indexes] for name, mask in consequents.items()}
        sampled, _tested = mine_rules(
            sampled_antecedents,
            sampled_consequents,
            min_count=int(params["minCount"]),
            min_confidence=float(params["minConfidence"]),
            min_lift=float(params["minLift"]),
            alpha=float(params["alpha"]),
        )
        scores.append(jaccard(reference_signatures, rule_set_signatures(sampled)))
    return {
        "runs": float(n_boot),
        "mean": round(float(np.mean(scores)), 4),
        "min": round(float(np.min(scores)), 4),
        "max": round(float(np.max(scores)), 4),
    }


def coverage(rules: list[Rule], antecedents: Mapping[str, np.ndarray]) -> float:
    """Share of cities that match at least one antecedent of a kept rule."""
    if not rules:
        return 0.0
    n = len(next(iter(antecedents.values())))
    used = sorted({rule.antecedent for rule in rules})
    mask = np.zeros(n, dtype=bool)
    for name in used:
        mask |= antecedents[name]
    return round(float(mask.mean()), 4)


# --------------------------------------------------------------------------- grid and selection

GRID_SUPPORTS = (0.05, 0.10, 0.15, 0.20)
GRID_CONFIDENCES = (0.30, 0.45, 0.60)
GRID_LIFTS = (1.1, 1.2, 1.3)
MIN_RULES_FOR_SELECTION = 8
MIN_COVERAGE_FOR_SELECTION = 0.50


def run_grid(
    antecedents: Mapping[str, np.ndarray],
    consequents: Mapping[str, np.ndarray],
    *,
    alpha: float = 0.05,
    n_boot: int = 5,
) -> list[dict[str, object]]:
    """Evaluate every (min_support, min_confidence, min_lift) combination."""
    n = len(next(iter(antecedents.values())))
    rows: list[dict[str, object]] = []
    for support, confidence, lift in itertools.product(
        GRID_SUPPORTS, GRID_CONFIDENCES, GRID_LIFTS
    ):
        params = {
            "minCount": max(1, math.ceil(support * n)),
            "minConfidence": confidence,
            "minLift": lift,
            "alpha": alpha,
        }
        rules, tested = mine_rules(
            antecedents,
            consequents,
            min_count=int(params["minCount"]),
            min_confidence=float(params["minConfidence"]),
            min_lift=float(params["minLift"]),
            alpha=alpha,
        )
        eligible = len(rules) >= MIN_RULES_FOR_SELECTION
        row: dict[str, object] = {
            "minSupport": support,
            "minConfidence": confidence,
            "minLift": lift,
            "minCount": params["minCount"],
            "pairsTested": tested,
            "rules": len(rules),
            "coverage": coverage(rules, antecedents),
            "meanLift": round(float(np.mean([rule.lift for rule in rules])), 4) if rules else 0.0,
            "maxQ": round(float(max((rule.q_value for rule in rules), default=1.0)), 6),
            "eligible": eligible,
            "stability": None,
        }
        if eligible:
            row["stability"] = bootstrap_stability(
                antecedents, consequents, params=params, reference=rules, n_boot=n_boot
            )
        rows.append(row)
    return rows


def select_config(rows: list[dict[str, object]]) -> dict[str, object]:
    """Explicit criterion: eligible rows only, then stability, rules, lift, support."""
    eligible = [
        row
        for row in rows
        if row["eligible"] and float(row["coverage"]) >= MIN_COVERAGE_FOR_SELECTION
    ]
    if not eligible:
        raise SystemExit("No climate configuration satisfies the selection rule.")
    best = max(
        eligible,
        key=lambda row: (
            float(row["stability"]["mean"]),  # type: ignore[index]
            int(row["rules"]),
            float(row["meanLift"]),
            float(row["minSupport"]),
            float(row["minConfidence"]),
            float(row["minLift"]),
        ),
    )
    return best


def condition_text(item: str, spec: Mapping[str, list[tuple[str, float, float]]] = ITEM_SPEC) -> str:
    """Readable condition for one item, generated from the cut-offs."""
    feature, label = item.split("=")
    lower, upper = next((lo, hi) for name, lo, hi in spec[feature] if name == label)
    unit = {"mean": "yearly mean", "range": "annual range"}.get(feature)
    if unit:
        if not math.isfinite(lower):
            return f"{unit} below {upper:g} °C"
        if not math.isfinite(upper):
            return f"{unit} {lower:g} °C or more"
        return f"{unit} {lower:g} to {upper:g} °C"
    threshold = f"{HOT_MONTH_C:g} °C or more" if feature == "hot_months" else f"{COLD_MONTH_C:g} °C or less"
    if not math.isfinite(lower):
        return f"no month at {threshold}"
    if not math.isfinite(upper):
        return f"{lower:g} or more months at {threshold}"
    return f"{lower:g} to {upper - 1:g} months at {threshold}"
