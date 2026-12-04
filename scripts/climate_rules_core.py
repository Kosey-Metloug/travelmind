"""Core functions for the association-rule climate model.

Pure numpy / pandas / scipy / scikit-learn. No extra dependency (no mlxtend).
The feature table must have the columns mean, range, hot_months, cold_months.

The cut-offs in ITEM_SPEC are the values fixed in
`reports/results/climate_rules_preregistration.md`. They are not changed after the
first real run.
"""
from __future__ import annotations

import itertools
import math
from dataclasses import dataclass

import numpy as np
import pandas as pd
from scipy.stats import fisher_exact
from sklearn.metrics import adjusted_rand_score

INF = float("inf")

# Pre-registered cut-offs. A value belongs to a band when lower <= value < upper.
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
FEATURES = list(ITEM_SPEC)
CONTINUOUS = ("mean", "range")  # only these cut-offs are shifted in the sensitivity test


def compute_features(
    avg: np.ndarray, hot_c: float = 25.0, cold_c: float = 10.0
) -> pd.DataFrame:
    """avg: (N, 12) monthly mean temperatures. Same definitions as export_climate.py."""
    return pd.DataFrame(
        {
            "mean": avg.mean(axis=1),
            "range": avg.max(axis=1) - avg.min(axis=1),
            "hot_months": (avg >= hot_c).sum(axis=1),
            "cold_months": (avg <= cold_c).sum(axis=1),
        }
    )


def discretize(
    features: pd.DataFrame,
    spec=ITEM_SPEC,
    shift: dict[str, float] | None = None,
) -> pd.DataFrame:
    """Boolean item matrix, one column per item "feature=label". Each feature's bands partition the cities."""
    columns = {}
    for feature, bands in spec.items():
        values = features[feature].to_numpy(dtype=float)
        delta = (shift or {}).get(feature, 0.0) if feature in CONTINUOUS else 0.0
        for label, lower, upper in bands:
            lo = lower + delta if math.isfinite(lower) else lower
            hi = upper + delta if math.isfinite(upper) else upper
            columns[f"{feature}={label}"] = (values >= lo) & (values < hi)
    items = pd.DataFrame(columns, index=features.index)
    for feature in spec:
        per_feature = items[[c for c in items.columns if c.startswith(feature + "=")]]
        if not (per_feature.sum(axis=1) == 1).all():
            raise ValueError(f"Bands of '{feature}' do not partition the cities")
    return items


@dataclass(frozen=True)
class Pattern:
    items: tuple[str, ...]
    count: int
    support: float

    @property
    def signature(self) -> str:
        return "|".join(self.items)


def _masks(items: pd.DataFrame) -> dict[str, np.ndarray]:
    return {c: items[c].to_numpy(dtype=bool) for c in items.columns}


def _pattern_mask(
    masks: dict[str, np.ndarray], pattern_items: tuple[str, ...]
) -> np.ndarray:
    return np.logical_and.reduce([masks[i] for i in pattern_items])


def mine_closed_itemsets(
    items: pd.DataFrame, min_support: float, min_items: int = 2
) -> list[Pattern]:
    """All frequent CLOSED itemsets. One band per feature at most, so itemsets have at most 4 items."""
    n = len(items)
    min_count = math.ceil(min_support * n)
    masks = _masks(items)
    bands = {f: [c for c in items.columns if c.startswith(f + "=")] for f in FEATURES}
    counts: dict[tuple[str, ...], int] = {}
    for size in range(1, len(FEATURES) + 1):
        for feats in itertools.combinations(FEATURES, size):
            for combo in itertools.product(*(bands[f] for f in feats)):
                count = int(_pattern_mask(masks, combo).sum())
                if count >= min_count:
                    counts[combo] = count
    closed = []
    for combo, count in counts.items():
        has_equal_superset = any(
            len(other) > len(combo) and other_count == count and set(combo) < set(other)
            for other, other_count in counts.items()
        )
        if not has_equal_superset and len(combo) >= min_items:
            closed.append(Pattern(combo, count, count / n))
    return sorted(closed, key=lambda p: (-p.count, -len(p.items), p.items))


def select_patterns(
    items: pd.DataFrame, candidates: list[Pattern], max_types: int, min_count: int
) -> list[Pattern]:
    """Greedy cover: repeatedly take the candidate that covers the most NEW cities."""
    masks = _masks(items)
    cover = {p.items: _pattern_mask(masks, p.items) for p in candidates}
    covered = np.zeros(len(items), dtype=bool)
    chosen: list[Pattern] = []
    while len(chosen) < max_types:
        ranked = []
        for p in candidates:
            if p in chosen:
                continue
            new = int((cover[p.items] & ~covered).sum())
            if new >= min_count:
                ranked.append((-new, -len(p.items), -p.count, p.items, p))
        if not ranked:
            break
        best = min(ranked, key=lambda r: r[:4])[4]
        chosen.append(best)
        covered |= cover[best.items]
    return chosen


def assign(items: pd.DataFrame, patterns: list[Pattern]) -> np.ndarray:
    """Pattern index per city, -1 = no match. Priority: most items, then highest count, then item order."""
    masks = _masks(items)
    priority = sorted(
        range(len(patterns)),
        key=lambda i: (-len(patterns[i].items), -patterns[i].count, patterns[i].items),
    )
    labels = np.full(len(items), -1, dtype=int)
    for i in priority:
        labels[_pattern_mask(masks, patterns[i].items) & (labels == -1)] = i
    return labels


def fit_patterns(
    items: pd.DataFrame,
    min_support: float,
    min_items: int = 2,
    max_types: int = 8,
):
    """Mine, select, assign, then drop any type whose final size is below the minimum (smallest first)."""
    n = len(items)
    min_count = math.ceil(min_support * n)
    patterns = select_patterns(
        items, mine_closed_itemsets(items, min_support, min_items), max_types, min_count
    )
    while patterns:
        labels = assign(items, patterns)
        sizes = np.bincount(labels[labels >= 0], minlength=len(patterns))
        small = [i for i in range(len(patterns)) if sizes[i] < min_count]
        if not small:
            break
        drop = min(small, key=lambda i: (sizes[i], patterns[i].count, patterns[i].items))
        patterns = [p for j, p in enumerate(patterns) if j != drop]
    labels = assign(items, patterns) if patterns else np.full(n, -1, dtype=int)
    return patterns, labels


def order_by_mean(
    patterns: list[Pattern], labels: np.ndarray, mean_temp: np.ndarray
):
    """Re-index types by ascending mean temperature of their members. -1 stays -1."""
    old_ids = sorted(
        {int(label) for label in labels if label >= 0},
        key=lambda i: float(mean_temp[labels == i].mean()),
    )
    mapping = {old: new for new, old in enumerate(old_ids)}
    new_labels = np.array([mapping.get(int(label), -1) for label in labels], dtype=int)
    return [patterns[old] for old in old_ids], new_labels


def summarize(labels: np.ndarray) -> dict:
    n = len(labels)
    matched = labels[labels >= 0]
    sizes = np.bincount(matched) if len(matched) else np.array([0])
    return {
        "types": int(len(set(matched.tolist()))),
        "unmatched_pct": round(100 * float((labels == -1).mean()), 2),
        "largest_pct": round(100 * float(sizes.max()) / n, 2),
    }


def passes_rule(
    s: dict,
    min_types: int = 3,
    max_types: int = 8,
    max_unmatched: float = 12.0,
    max_largest: float = 60.0,
) -> bool:
    return (
        min_types <= s["types"] <= max_types
        and s["unmatched_pct"] <= max_unmatched
        and s["largest_pct"] <= max_largest
    )


def signatures(patterns: list[Pattern], labels: np.ndarray) -> np.ndarray:
    return np.array(
        [patterns[label].signature if label >= 0 else "none" for label in labels]
    )


def subsample_stability(
    features: pd.DataFrame,
    params: dict,
    n_sub: int = 10,
    fraction: float = 0.9,
    seed0: int = 1,
):
    """ARI between full-data signatures and signatures re-mined on 90 % subsamples (same cut-offs)."""
    full_p, full_l = fit_patterns(discretize(features), **params)
    full_sig = signatures(full_p, full_l)
    scores = []
    for s in range(n_sub):
        rng = np.random.default_rng(seed0 + s)
        idx = np.sort(
            rng.choice(len(features), int(round(fraction * len(features))), replace=False)
        )
        sub_p, sub_l = fit_patterns(discretize(features.iloc[idx]), **params)
        scores.append(
            float(adjusted_rand_score(full_sig[idx], signatures(sub_p, sub_l)))
        )
    return scores


def threshold_shift_flips(
    features: pd.DataFrame, params: dict, shifts: list[dict[str, float]]
):
    """Share of cities whose signature changes when the mean/range cut-offs move."""
    base_p, base_l = fit_patterns(discretize(features), **params)
    base_sig = signatures(base_p, base_l)
    out = []
    for shift in shifts:
        p, l = fit_patterns(discretize(features, shift=shift), **params)
        out.append(
            {"shift": shift, "flip_share": float((signatures(p, l) != base_sig).mean())}
        )
    return out


def association_rules(
    antecedents: dict[str, np.ndarray],
    consequents: dict[str, np.ndarray],
    min_count: int = 10,
    min_confidence: float = 0.30,
    min_lift: float = 1.3,
    alpha: float = 0.05,
):
    """Single-antecedent rules A -> C with support, confidence, lift, leverage, Fisher p and BH q-value."""
    n = len(next(iter(antecedents.values())))
    rows = []
    for a_name, a in antecedents.items():
        for c_name, c in consequents.items():
            n11, n_a, n_c = int((a & c).sum()), int(a.sum()), int(c.sum())
            if n_a == 0 or n_c == 0:
                continue
            confidence = n11 / n_a
            table = [[n11, n_a - n11], [n_c - n11, n - n_a - n_c + n11]]
            rows.append(
                {
                    "antecedent": a_name,
                    "consequent": c_name,
                    "count": n11,
                    "support": n11 / n,
                    "confidence": confidence,
                    "lift": confidence / (n_c / n),
                    "leverage": n11 / n - (n_a / n) * (n_c / n),
                    "p_value": float(fisher_exact(table, alternative="greater")[1]),
                }
            )
    m = len(rows)
    order = sorted(range(m), key=lambda i: rows[i]["p_value"])
    previous = 1.0
    for rank in range(m, 0, -1):  # Benjamini-Hochberg over every tested pair
        i = order[rank - 1]
        previous = min(previous, rows[i]["p_value"] * m / rank)
        rows[i]["q_value"] = previous
    kept = [
        r
        for r in rows
        if r["count"] >= min_count
        and r["confidence"] >= min_confidence
        and r["lift"] >= min_lift
        and r["q_value"] <= alpha
    ]
    return sorted(kept, key=lambda r: (-r["lift"], -r["count"])), rows


# ----------------------------------------------------------------------------- sensitivity, grid, naming

SHIFTS = [{"mean": d, "range": d} for d in (-1.0, 1.0)]
GRID_SUPPORT = [0.015, 0.02, 0.03, 0.04, 0.05, 0.06, 0.08, 0.10]
GRID_MIN_ITEMS = [2, 3]


def fixed_pattern_flips(
    features: pd.DataFrame,
    patterns: list[Pattern],
    labels: np.ndarray,
    shifts=SHIFTS,
):
    """Pure boundary effect: keep the SAME patterns, move the mean/range cut-offs, re-assign every city.
    `patterns` and `labels` must be a consistent pair (for example the output of order_by_mean)."""
    out = []
    for shift in shifts:
        new = assign(discretize(features, shift=shift), patterns)
        out.append({"shift": shift, "flip_share": float((new != labels).mean())})
    return out


def run_grid(features: pd.DataFrame, max_types: int = 8) -> pd.DataFrame:
    """One row per (min_support, min_items). Stability metrics are only computed for rows that pass the rule."""
    items = discretize(features)
    mean_temp = features["mean"].to_numpy()
    rows = []
    for min_support, min_items in itertools.product(GRID_SUPPORT, GRID_MIN_ITEMS):
        params = {
            "min_support": min_support,
            "min_items": min_items,
            "max_types": max_types,
        }
        patterns, labels = fit_patterns(items, **params)
        row = summarize(labels)
        row.update(min_support=min_support, min_items=min_items)
        row["passes_rule"] = bool(patterns) and passes_rule(row)
        row["max_fixed_flip"] = np.nan
        row["mean_ari"] = np.nan
        if row["passes_rule"]:
            ordered, ordered_labels = order_by_mean(patterns, labels, mean_temp)
            flips = fixed_pattern_flips(features, ordered, ordered_labels)
            row["max_fixed_flip"] = round(max(f["flip_share"] for f in flips), 3)
            row["mean_ari"] = round(
                float(np.mean(subsample_stability(features, params))), 3
            )
        rows.append(row)
    return pd.DataFrame(rows)


def choose_config(grid: pd.DataFrame):
    """Pre-registered criterion: among rows that pass the rule, lowest boundary flip, then highest stability,
    then the most conservative (highest) min_support, then the lowest unmatched share."""
    ok = grid[grid["passes_rule"]]
    if ok.empty:
        return None
    ranked = ok.sort_values(
        ["max_fixed_flip", "mean_ari", "min_support", "unmatched_pct"],
        ascending=[True, False, False, True],
    )
    return ranked.iloc[0]


MEAN_WORD = {"cold": "Cold", "cool": "Cool", "mild": "Mild", "hot": "Hot"}
PHRASE = {
    "range=low": "stable all year",
    "range=medium": "moderate seasons",
    "range=high": "strong seasons",
    "hot_months=none": "no hot months",
    "hot_months=some": "a short hot season",
    "hot_months=many": "a long hot season",
    "cold_months=none": "no cold months",
    "cold_months=some": "a short cold season",
    "cold_months=many": "a long cold season",
}


def pattern_name(items: tuple[str, ...]) -> str:
    """Draft name only. A human reviews it and may override it by signature in CLIMATE_NAME_OVERRIDES."""
    mean = next((i for i in items if i.startswith("mean=")), None)
    rest = [PHRASE[i] for i in items if not i.startswith("mean=")]
    if mean:
        return " · ".join([MEAN_WORD[mean.split("=")[1]], *rest])
    return " · ".join(rest).capitalize()


def condition_text(
    item: str, spec=ITEM_SPEC, hot_c: float = 25.0, cold_c: float = 10.0
) -> str:
    """Readable condition for one item, generated from the cut-offs so docs and UI never drift."""
    feature, label = item.split("=")
    lower, upper = next((lo, hi) for name, lo, hi in spec[feature] if name == label)
    unit = {"mean": "yearly mean", "range": "annual range"}.get(feature)
    if unit:
        if not math.isfinite(lower):
            return f"{unit} below {upper:g} °C"
        if not math.isfinite(upper):
            return f"{unit} {lower:g} °C or more"
        return f"{unit} {lower:g} to {upper:g} °C"
    threshold = (
        f"{hot_c:g} °C or more" if feature == "hot_months" else f"{cold_c:g} °C or less"
    )
    if not math.isfinite(lower):
        return f"no month at {threshold}"
    if not math.isfinite(upper):
        return f"{lower:g} or more months at {threshold}"
    return f"{lower:g} to {upper - 1:g} months at {threshold}"
