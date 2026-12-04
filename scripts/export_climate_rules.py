#!/usr/bin/env python3
"""Export the Model 2 climate artefacts from association rules.

The method is described as "climate profiles from frequent itemsets": closed frequent
itemsets over discretised temperature features define a small set of climate patterns,
and each city gets the pattern it matches. The pre-registered cut-offs, grid, gates and
rule filters are in `reports/results/climate_rules_preregistration.md`.

The recommender, Model 1, `bestMonths`, `seasonality` and `seasonalityNorm` are
unchanged. The legacy DBSCAN script is kept as the archived method.

Run:
  python scripts/export_climate_rules.py
  python scripts/export_climate_rules.py --out data/candidate_climate_rules
  python scripts/export_climate_rules.py --check
"""
from __future__ import annotations

import argparse
import json
import math
import platform
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import sklearn
from sklearn.metrics import adjusted_rand_score
from sklearn.preprocessing import StandardScaler

sys.path.insert(0, str(Path(__file__).resolve().parent))
from export_artifacts import (  # noqa: E402
    OUT,
    RATINGS,
    ROOT,
    SEED,
    TYPE_NAMES_R,
    _round,
    _write,
    fit_final_model,
    load_data,
    monthly,
)
import export_climate as legacy  # noqa: E402
from climate_rules_core import (  # noqa: E402
    FEATURES,
    ITEM_SPEC,
    SHIFTS,
    association_rules,
    choose_config,
    compute_features,
    condition_text,
    discretize,
    fit_patterns,
    fixed_pattern_flips,
    order_by_mean,
    pattern_name,
    run_grid,
    subsample_stability,
    summarize,
    threshold_shift_flips,
)

MAX_TYPES = 8
RULE_FILTERS = {
    "minCount": 10,
    "minConfidence": 0.30,
    "minLift": 1.3,
    "alpha": 0.05,
}
RULE_FILTERS_PY = {
    "min_count": RULE_FILTERS["minCount"],
    "min_confidence": RULE_FILTERS["minConfidence"],
    "min_lift": RULE_FILTERS["minLift"],
    "alpha": RULE_FILTERS["alpha"],
}
SHUFFLES = 100
ARCHIVE = ROOT / "reports" / "results" / "archive" / "climate_dbscan"
PREREGISTRATION = ROOT / "reports" / "results" / "climate_rules_preregistration.md"

# Reviewed by hand after the first pattern run. Keyed by signature, never by id, so
# names survive id changes. The export fails if a selected signature is missing here.
CLIMATE_NAME_OVERRIDES: dict[str, str] = {
    "hot_months=none|cold_months=many": "Cold-winter continental",
    "mean=mild|range=medium": "Mild temperate",
    "range=low|cold_months=none": "Warm stable",
}

SELECTION_RULE = [
    "3 to 8 climate types (unmatched excluded)",
    "unmatched at most 12% of cities",
    "largest type at most 60% of cities",
    (
        "among passing configurations: lowest maximum fixed-pattern boundary flip, "
        "then highest mean subsample ARI, then highest min_support, "
        "then lowest unmatched share"
    ),
]


# --------------------------------------------------------------------------- helpers


def _finite(value: float) -> float | None:
    return float(value) if math.isfinite(float(value)) else None


def _item_spec_payload() -> dict[str, list[dict[str, Any]]]:
    return {
        feature: [
            {
                "label": label,
                "lower": _finite(lower),
                "upper": _finite(upper),
            }
            for label, lower, upper in bands
        ]
        for feature, bands in ITEM_SPEC.items()
    }


def _band_counts(features: pd.DataFrame) -> dict[str, int]:
    counts: dict[str, int] = {}
    for feature, bands in ITEM_SPEC.items():
        values = features[feature]
        for label, lower, upper in bands:
            counts[f"{feature}={label}"] = int(
                ((values >= lower) & (values < upper)).sum()
            )
    return counts


def _check_band_balance(counts: dict[str, int], total: int) -> None:
    problems = []
    for item, count in counts.items():
        share = count / total
        if share < 0.02 or share > 0.70:
            problems.append(f"{item}: {count} ({share:.1%})")
    if problems:
        raise SystemExit(
            "A pre-registered band holds less than 2% or more than 70% of cities: "
            + ", ".join(problems)
        )


def _load_inputs() -> tuple[
    pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame
]:
    df, temps, _quality = load_data()
    fit_final_model(df, temps)  # keeps Model 1's 101 / 192 / 163 / 104 guard

    temps_max = pd.DataFrame(
        df["avg_temp_monthly"].apply(lambda text: monthly(text, "max")).tolist(),
        columns=range(1, 13),
    )
    temps_min = pd.DataFrame(
        df["avg_temp_monthly"].apply(lambda text: monthly(text, "min")).tolist(),
        columns=range(1, 13),
    )
    if (
        temps.isna().any().any()
        or temps_max.isna().any().any()
        or temps_min.isna().any().any()
    ):
        raise SystemExit("Missing temperatures; climate features cannot be built.")

    features = legacy.build_climate_features(df, temps, temps_max, temps_min)
    expected = compute_features(temps.values)
    for feature in FEATURES:
        if not np.allclose(
            features[feature].to_numpy(dtype=float),
            expected[feature].to_numpy(dtype=float),
            atol=1e-9,
        ):
            raise SystemExit(
                f"Feature parity failed for '{feature}': the legacy builder and "
                "climate_rules_core.compute_features disagree."
            )
    return df, temps, temps_max, temps_min, features


def _reviewed_names(patterns) -> tuple[list[str], dict[str, str]]:
    drafts = {pattern.signature: pattern_name(pattern.items) for pattern in patterns}
    missing = [signature for signature in drafts if signature not in CLIMATE_NAME_OVERRIDES]
    if missing:
        print("Selected patterns and draft names:")
        for signature, draft in drafts.items():
            print(f"  {signature:<40} {draft}")
        raise SystemExit(
            "Missing reviewed names in CLIMATE_NAME_OVERRIDES for: "
            + ", ".join(missing)
        )
    names = [CLIMATE_NAME_OVERRIDES[signature] for signature in drafts]
    if any(not name.strip() for name in names):
        raise SystemExit("A reviewed climate name is empty.")
    if len(set(names)) != len(names):
        raise SystemExit("Two climate types have the same reviewed name.")
    return names, drafts


def _pattern_payload(pattern, name: str, size: int, total: int) -> dict[str, Any]:
    conditions = [condition_text(item) for item in pattern.items]
    return {
        "items": list(pattern.items),
        "signature": pattern.signature,
        "conditions": conditions,
        "supportCount": int(pattern.count),
        "support": pattern.count / total,
        "name": name,
        "size": int(size),
    }


def _city_payload(df: pd.DataFrame) -> dict[str, dict[str, Any]]:
    payload = {}
    for _, row in df.iterrows():
        payload[str(row["id"])] = {
            "climateId": int(row["climate_id"]),
            "climateName": str(row["climate_name"]),
            "isNoise": bool(int(row["climate_id"]) == -1),
            "matchedPattern": (
                None if int(row["climate_id"]) == -1 else str(row["matched_pattern"])
            ),
            "seasonality": _round(float(row["seasonality"]), 2),
            "seasonalityNorm": _round(float(row["seasonality_norm"]), 4),
            "bestMonths": {
                preference: [int(month) for month in months]
                for preference, months in row["best_months"].items()
            },
        }
    return payload


def _rule_payload(
    rule: dict[str, Any], names: list[str], kind: str
) -> dict[str, Any]:
    climate_id = int(rule["antecedent"])
    antecedent = {"kind": "climate", "id": climate_id, "name": names[climate_id]}
    if kind == "travelType":
        travel_id = int(rule["consequent"])
        consequent = {
            "kind": "travelType",
            "id": travel_id,
            "name": TYPE_NAMES_R[travel_id],
        }
    else:
        rating = str(rule["consequent"])
        consequent = {
            "kind": "rating",
            "id": rating,
            "name": f"{rating.replace('_', ' ').title()} ≥ 4",
        }
    return {
        "antecedent": antecedent,
        "consequent": consequent,
        "count": int(rule["count"]),
        "support": _round(float(rule["support"]), 6),
        "confidence": _round(float(rule["confidence"]), 6),
        "lift": _round(float(rule["lift"]), 6),
        "leverage": _round(float(rule["leverage"]), 6),
        "pValue": _round(float(rule["p_value"]), 8),
        "qValue": _round(float(rule["q_value"]), 8),
    }


def _rules(
    df: pd.DataFrame, names: list[str]
) -> tuple[dict[str, Any], dict[str, int]]:
    total = len(df)
    climate_ids = np.arange(len(names))
    travel_ids = np.arange(4)
    antecedents = {
        str(int(climate_id)): (df["climate_id"].to_numpy() == climate_id)
        for climate_id in climate_ids
    }

    travel_consequents = {
        str(int(travel_id)): (df["cluster_r"].to_numpy() == travel_id)
        for travel_id in travel_ids
    }
    travel_kept, _travel_all = association_rules(
        antecedents, travel_consequents, **RULE_FILTERS_PY
    )
    travel_rules = [_rule_payload(rule, names, "travelType") for rule in travel_kept]

    rating_consequents = {
        rating: (df[rating].to_numpy() >= 4) for rating in RATINGS
    }
    rating_kept, _rating_all = association_rules(
        antecedents, rating_consequents, **RULE_FILTERS_PY
    )
    rating_rules = [_rule_payload(rule, names, "rating") for rule in rating_kept]

    rng = np.random.default_rng(SEED)
    base_travel = df["cluster_r"].to_numpy()
    kept_counts = []
    for _ in range(SHUFFLES):
        shuffled = rng.permutation(base_travel)
        shuffled_consequents = {
            str(int(travel_id)): (shuffled == travel_id) for travel_id in travel_ids
        }
        kept, _all = association_rules(
            antecedents, shuffled_consequents, **RULE_FILTERS_PY
        )
        kept_counts.append(len(kept))

    payload = {
        "filters": RULE_FILTERS,
        "shuffleNull": {
            "shuffles": SHUFFLES,
            "meanKept": _round(float(np.mean(kept_counts)), 4),
        },
        "climateToTravelType": travel_rules,
        "climateToRating": rating_rules,
    }
    summary = {
        "climateToTravelType": len(travel_rules),
        "climateToRating": len(rating_rules),
        "filters": RULE_FILTERS,
        "shuffleNull": payload["shuffleNull"],
        "testedPairs": {
            "climateToTravelType": len(climate_ids) * len(travel_ids),
            "climateToRating": len(climate_ids) * len(RATINGS),
        },
        "total": total,
    }
    return payload, summary


def _dbscan_agreement(
    df: pd.DataFrame, labels: np.ndarray
) -> dict[str, Any] | None:
    archive_file = ARCHIVE / "climate_profiles.json"
    if not archive_file.exists():
        return None
    archived = json.loads(archive_file.read_text(encoding="utf-8"))
    old_labels = np.array(
        [int(archived["cities"][str(city_id)]["climateId"]) for city_id in df["id"]],
        dtype=int,
    )
    new_labels = labels.astype(int)
    new_ids = sorted(int(value) for value in set(new_labels.tolist()))
    old_ids = sorted(int(value) for value in set(old_labels.tolist()))
    counts = [
        [
            int(((new_labels == new_id) & (old_labels == old_id)).sum())
            for old_id in old_ids
        ]
        for new_id in new_ids
    ]
    return {
        "ari": _round(float(adjusted_rand_score(old_labels, new_labels)), 4),
        "newIds": new_ids,
        "dbscanIds": old_ids,
        "counts": counts,
    }


def _feature_thresholds(
    temps: pd.DataFrame, params: dict[str, Any]
) -> list[dict[str, Any]]:
    rows = []
    variants = [
        ("hot_months at 24 °C", 24.0, 10.0),
        ("hot_months at 26 °C", 26.0, 10.0),
        ("cold_months at 9 °C", 25.0, 9.0),
        ("cold_months at 11 °C", 25.0, 11.0),
    ]
    for label, hot_c, cold_c in variants:
        variant = compute_features(temps.values, hot_c=hot_c, cold_c=cold_c)
        patterns, labels = fit_patterns(discretize(variant), **params)
        patterns, labels = order_by_mean(
            patterns, labels, variant["mean"].to_numpy()
        )
        result = summarize(labels)
        rows.append(
            {
                "label": label,
                "hotC": hot_c,
                "coldC": cold_c,
                "types": result["types"],
                "unmatchedPct": result["unmatched_pct"],
                "largestPct": result["largest_pct"],
            }
        )
    return rows


def _boundary_flips(
    features: pd.DataFrame,
    patterns,
    labels: np.ndarray,
    params: dict[str, Any],
) -> dict[str, Any]:
    fixed = [
        {
            "shift": row["shift"],
            "flipShare": _round(float(row["flip_share"]), 4),
        }
        for row in fixed_pattern_flips(features, patterns, labels)
    ]
    remined = [
        {
            "shift": row["shift"],
            "flipShare": _round(float(row["flip_share"]), 4),
        }
        for row in threshold_shift_flips(features, params, SHIFTS)
    ]
    return {"fixed": fixed, "remined": remined}


def _stability(features: pd.DataFrame, params: dict[str, Any]) -> dict[str, Any]:
    scores = subsample_stability(features, params)
    return {
        "subsamples": 10,
        "fraction": 0.9,
        "scores": [_round(float(score), 4) for score in scores],
        "mean": _round(float(np.mean(scores)), 4),
        "worst": _round(float(np.min(scores)), 4),
    }


def _grid_payload(grid: pd.DataFrame) -> list[dict[str, Any]]:
    rows = []
    for _, row in grid.iterrows():
        rows.append(
            {
                "minSupport": float(row["min_support"]),
                "minItems": int(row["min_items"]),
                "types": int(row["types"]),
                "unmatchedPct": float(row["unmatched_pct"]),
                "largestPct": float(row["largest_pct"]),
                "passesRule": bool(row["passes_rule"]),
                "maxFixedFlip": (
                    None if pd.isna(row["max_fixed_flip"]) else float(row["max_fixed_flip"])
                ),
                "meanAri": (
                    None if pd.isna(row["mean_ari"]) else float(row["mean_ari"])
                ),
            }
        )
    return rows


def _preregistration_payload() -> dict[str, Any]:
    if not PREREGISTRATION.exists():
        return {"path": str(PREREGISTRATION.relative_to(ROOT)), "timestamp": None}
    timestamp = datetime.fromtimestamp(
        PREREGISTRATION.stat().st_mtime, tz=timezone.utc
    ).isoformat()
    return {
        "path": str(PREREGISTRATION.relative_to(ROOT)),
        "timestamp": timestamp,
    }


# --------------------------------------------------------------------------- validation


def _assert(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit(f"Validation failed: {message}")


def validate_artifacts(
    profiles: dict[str, Any],
    metrics: dict[str, Any],
    features: pd.DataFrame | None = None,
    df: pd.DataFrame | None = None,
) -> None:
    clusters = profiles["clusters"]
    noise = profiles["noise"]
    cities = profiles["cities"]
    total = len(cities)

    _assert(total == 560, f"expected 560 cities, found {total}")
    _assert(len(set(cities)) == total, "city ids are not unique")
    cities_file = ROOT / "data" / "processed" / "cities_final.json"
    if cities_file.exists():
        known = {
            str(city["id"])
            for city in json.loads(cities_file.read_text(encoding="utf-8"))
        }
        _assert(set(cities) <= known, "climate profiles reference unknown city ids")

    _assert(
        sum(cluster["size"] for cluster in clusters) + noise["size"] == total,
        "cluster sizes plus noise do not add up to 560",
    )
    _assert(
        len(noise["cities"]) == noise["size"],
        "noise.size does not match the listed noise cities",
    )

    k = len(clusters)
    _assert(3 <= k <= 8, f"expected 3 to 8 types, found {k}")
    _assert(
        [cluster["id"] for cluster in clusters] == list(range(k)),
        "cluster ids are not 0..K-1",
    )
    means = [cluster["avgMean"] for cluster in clusters]
    _assert(means == sorted(means), "clusters are not ordered by ascending avgMean")

    names = [cluster["name"] for cluster in clusters]
    _assert(all(name.strip() for name in names), "a cluster name is empty")
    _assert(len(set(names)) == len(names), "cluster names are not unique")

    min_type_size = int(profiles["params"]["minTypeSize"])
    for cluster in clusters:
        pattern = cluster["pattern"]
        _assert(
            cluster["size"] >= min_type_size,
            f"{cluster['name']} has {cluster['size']} cities, below {min_type_size}",
        )
        _assert(
            pattern["supportCount"] >= cluster["size"],
            f"{cluster['name']} pattern support is smaller than its assigned size",
        )
        _assert(
            len(pattern["items"]) == len(pattern["conditions"]),
            f"{cluster['name']} pattern items and conditions differ in length",
        )
        _assert(
            pattern["signature"] == "|".join(pattern["items"]),
            f"{cluster['name']} pattern signature does not match its items",
        )

    for city_id, record in cities.items():
        _assert(
            len(record["bestMonths"]) == 4,
            f"{city_id} does not have four bestMonths preferences",
        )
        for preference, months in record["bestMonths"].items():
            _assert(
                len(months) == 3 and len(set(months)) == 3,
                f"{city_id} bestMonths[{preference}] is not three distinct months",
            )
            _assert(
                all(1 <= month <= 12 for month in months),
                f"{city_id} bestMonths[{preference}] is outside 1..12",
            )
        if record["isNoise"]:
            _assert(
                record["climateId"] == -1,
                f"{city_id} is noise but has climateId {record['climateId']}",
            )
            _assert(
                record["matchedPattern"] is None,
                f"{city_id} is noise but has a matchedPattern",
            )
        else:
            _assert(
                record["climateId"] in range(k),
                f"{city_id} has an unknown climateId",
            )
            _assert(
                record["matchedPattern"]
                == clusters[record["climateId"]]["pattern"]["signature"],
                f"{city_id} matchedPattern does not equal its cluster signature",
            )

    if features is not None and df is not None:
        items = discretize(features)
        id_to_position = {
            str(city_id): position for position, city_id in enumerate(df["id"])
        }
        for city_id, record in cities.items():
            if record["isNoise"]:
                continue
            position = id_to_position[city_id]
            for item in clusters[record["climateId"]]["pattern"]["items"]:
                _assert(
                    bool(items.iloc[position][item]),
                    f"{city_id} does not satisfy its pattern item {item}",
                )

    share_total = sum(cluster["share"] for cluster in clusters) + noise["share"]
    _assert(abs(share_total - 1.0) <= 1e-6, f"shares add up to {share_total}, not 1")

    filters = profiles["rules"]["filters"]
    for family in ("climateToTravelType", "climateToRating"):
        for rule in profiles["rules"][family]:
            _assert(
                rule["count"] >= filters["minCount"],
                f"{family} rule count is below the filter",
            )
            _assert(
                0 <= rule["support"] <= 1
                and 0 <= rule["confidence"] <= 1
                and 0 <= rule["qValue"] <= 1,
                f"{family} rule has an out-of-range probability",
            )
            _assert(
                math.isfinite(rule["lift"]) and rule["lift"] > 0,
                f"{family} rule has an invalid lift",
            )

    _assert(metrics["dataset"]["cities"] == total, "metrics dataset city count differs")
    _assert(metrics["chosen"]["types"] == k, "metrics chosen type count differs")
    _assert(
        metrics["stability"]["subsamples"] == 10,
        "metrics stability subsample count differs",
    )
    _assert(
        len(metrics["grid"]) == 16,
        f"expected 16 grid rows, found {len(metrics['grid'])}",
    )
    _assert(
        len(metrics["patterns"]) == k,
        "metrics patterns do not match the number of types",
    )
    _assert(
        metrics["shuffleNull"]["shuffles"] == SHUFFLES
        if "shuffleNull" in metrics
        else metrics["rulesSummary"]["shuffleNull"]["shuffles"] == SHUFFLES,
        "metrics shuffle count differs",
    )

    json.dumps(profiles, allow_nan=False)
    json.dumps(metrics, allow_nan=False)


# --------------------------------------------------------------------------------- main


def build(out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    df, temps, temps_max, temps_min, features = _load_inputs()
    total = len(df)

    counts = _band_counts(features)
    _check_band_balance(counts, total)

    grid = run_grid(features, max_types=MAX_TYPES)
    chosen_row = choose_config(grid)
    if chosen_row is None:
        print(grid.to_string(index=False))
        raise SystemExit(
            "No configuration passes the pre-registered acceptance rule. "
            "Stop and report; do not loosen the rule."
        )

    params = {
        "min_support": float(chosen_row["min_support"]),
        "min_items": int(chosen_row["min_items"]),
        "max_types": MAX_TYPES,
    }
    patterns, labels = fit_patterns(discretize(features), **params)
    patterns, labels = order_by_mean(
        patterns, labels, features["mean"].to_numpy()
    )
    names, drafts = _reviewed_names(patterns)
    k = len(patterns)

    df["climate_id"] = labels
    df["climate_name"] = [
        names[int(label)] if int(label) >= 0 else legacy.NOISE_NAME for label in labels
    ]
    df["matched_pattern"] = [
        patterns[int(label)].signature if int(label) >= 0 else None for label in labels
    ]

    df["best_months"] = [
        legacy.best_months(temps.values[index]) for index in range(total)
    ]
    df["seasonality"] = features["range"].to_numpy()
    low = float(df["seasonality"].min())
    high = float(df["seasonality"].max())
    if high == low:
        raise SystemExit("Seasonality has zero range; cannot normalise.")
    df["seasonality_norm"] = (df["seasonality"] - low) / (high - low)

    for months in df["best_months"]:
        for preference, month_list in months.items():
            if len(month_list) != 3 or len(set(month_list)) != 3:
                raise SystemExit(
                    f"bestMonths[{preference}] is not three distinct months: {month_list}"
                )
            if not all(1 <= month <= 12 for month in month_list):
                raise SystemExit(
                    f"bestMonths[{preference}] is outside 1..12: {month_list}"
                )

    x_features = StandardScaler().fit_transform(features)
    old_names = legacy.CLIMATE_NAMES
    legacy.CLIMATE_NAMES = {index: name for index, name in enumerate(names)}
    try:
        clusters = [
            legacy.cluster_record(
                df, temps, temps_max, temps_min, features, x_features, climate_id
            )
            for climate_id in range(k)
        ]
        cluster_sanity = legacy.cluster_sanity(df, features)
    finally:
        legacy.CLIMATE_NAMES = old_names

    for cluster, pattern, name in zip(clusters, patterns, names):
        cluster["share"] = cluster["size"] / total
        cluster["pattern"] = _pattern_payload(pattern, name, cluster["size"], total)
        cluster["description"] = ", ".join(cluster["pattern"]["conditions"])

    noise = legacy.noise_record(df)
    noise["share"] = noise["size"] / total
    crosstab = legacy.crosstab_record(df)
    climate_golden = legacy.golden_cases(df)

    rules, rules_summary = _rules(df, names)
    stability = _stability(features, params)
    boundary_flips = _boundary_flips(features, patterns, labels, params)
    feature_thresholds = _feature_thresholds(temps, params)
    dbscan_agreement = _dbscan_agreement(df, labels)
    generated_at = datetime.now(timezone.utc).isoformat()

    profiles = {
        "generatedAt": generated_at,
        "method": "association-rules",
        "algorithm": "Association rules (closed frequent itemsets, greedy cover)",
        "params": {
            "minSupport": float(chosen_row["min_support"]),
            "minItems": int(chosen_row["min_items"]),
            "maxTypes": MAX_TYPES,
            "minTypeSize": math.ceil(float(chosen_row["min_support"]) * total),
        },
        "features": FEATURES,
        "itemSpec": _item_spec_payload(),
        "noiseId": -1,
        "clusters": clusters,
        "noise": noise,
        "crosstab": crosstab,
        "rules": rules,
        "cities": _city_payload(df),
    }

    metrics = {
        "generatedAt": generated_at,
        "sklearnVersion": sklearn.__version__,
        "pythonVersion": platform.python_version(),
        "seed": SEED,
        "dataset": {
            "cities": total,
            "missingTemperatureCells": 0,
            "yearMeanMin": _round(float(df["temp_year"].min()), 2),
            "yearMeanMax": _round(float(df["temp_year"].max()), 2),
            "citiesBelowMinus5": int((df["temp_year"] < -5).sum()),
            "citiesAbove32": int((df["temp_year"] > 32).sum()),
        },
        "itemSpec": _item_spec_payload(),
        "bandCounts": counts,
        "grid": _grid_payload(grid),
        "selectionRule": SELECTION_RULE,
        "chosen": {
            "minSupport": float(chosen_row["min_support"]),
            "minItems": int(chosen_row["min_items"]),
            "maxTypes": MAX_TYPES,
            "minTypeSize": math.ceil(float(chosen_row["min_support"]) * total),
            "types": k,
            "unmatchedPct": float(chosen_row["unmatched_pct"]),
            "largestPct": float(chosen_row["largest_pct"]),
            "reason": (
                f"Selected among {int(grid['passes_rule'].sum())} passing configurations: "
                f"lowest maximum fixed-pattern boundary flip "
                f"({float(chosen_row['max_fixed_flip']):.3f}), then highest mean "
                f"subsample ARI ({float(chosen_row['mean_ari']):.3f}), then highest "
                "min_support, then lowest unmatched share."
            ),
        },
        "patterns": [
            {
                "id": index,
                "name": name,
                "signature": pattern.signature,
                "items": list(pattern.items),
                "supportCount": int(pattern.count),
                "size": int(cluster["size"]),
            }
            for index, (pattern, cluster, name) in enumerate(
                zip(patterns, clusters, names)
            )
        ],
        "stability": stability,
        "boundaryFlips": boundary_flips,
        "featureThresholds": feature_thresholds,
        "rulesSummary": rules_summary,
        "dbscanAgreement": dbscan_agreement,
        "preregistration": _preregistration_payload(),
        "clusterSanity": cluster_sanity,
        "crosstab": crosstab,
        "climate_golden": climate_golden,
    }

    validate_artifacts(profiles, metrics, features, df)
    _write(out / "climate_profiles.json", profiles)
    _write(out / "climate_metrics.json", metrics)

    print(f"Loaded {total} cities | scikit-learn {sklearn.__version__}")
    print(
        "Model 1 guard passed: "
        f"{df['cluster_r'].value_counts().sort_index().to_dict()}"
    )
    print(
        f"Chosen min_support={params['min_support']} min_items={params['min_items']} "
        f"| types={k} | unmatched={chosen_row['unmatched_pct']:.2f}% "
        f"| largest={chosen_row['largest_pct']:.2f}%"
    )
    print("\nClimate patterns:")
    for index, (pattern, cluster, name) in enumerate(zip(patterns, clusters, names)):
        print(
            f"  {index}: {name:<34} {pattern.signature:<38} "
            f"support={pattern.count:>3} size={cluster['size']:>3} "
            f"(draft: {drafts[pattern.signature]})"
        )
    print(
        f"\nStability ARI: mean {stability['mean']} | worst {stability['worst']}"
    )
    print(
        "Boundary flips (fixed): "
        + ", ".join(
            f"{row['shift']} -> {row['flipShare']:.1%}"
            for row in boundary_flips["fixed"]
        )
    )
    print(
        "Boundary flips (re-mined): "
        + ", ".join(
            f"{row['shift']} -> {row['flipShare']:.1%}"
            for row in boundary_flips["remined"]
        )
    )
    print(
        f"Rules kept: {rules_summary['climateToTravelType']} climate->travel, "
        f"{rules_summary['climateToRating']} climate->rating | "
        f"shuffle null mean {rules['shuffleNull']['meanKept']}"
    )
    if dbscan_agreement is not None:
        print(f"DBSCAN agreement ARI: {dbscan_agreement['ari']}")
    print(f"\nArtefacts written to {out}/")
    for name in ("climate_profiles.json", "climate_metrics.json"):
        path = out / name
        print(f"  {name:<26} {path.stat().st_size:>9,} bytes")


def check(out: Path) -> None:
    profiles = json.loads((out / "climate_profiles.json").read_text(encoding="utf-8"))
    metrics = json.loads((out / "climate_metrics.json").read_text(encoding="utf-8"))
    validate_artifacts(profiles, metrics)
    print(
        f"Validation OK: {len(profiles['cities'])} cities, "
        f"{len(profiles['clusters'])} types, "
        f"{profiles['noise']['size']} unmatched, "
        f"{len(profiles['rules']['climateToTravelType'])} travel rules, "
        f"{len(profiles['rules']['climateToRating'])} rating rules."
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--out",
        type=Path,
        default=OUT,
        help="output directory (default: data/processed)",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="validate existing artefacts only; do not write",
    )
    args = parser.parse_args()
    if args.check:
        check(args.out)
    else:
        build(args.out)


if __name__ == "__main__":
    main()
