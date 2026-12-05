#!/usr/bin/env python3
"""Export the climate association-rule model.

Writes ``data/processed/climate_model.json``: a-priori band definitions, the
(min_support, min_confidence, min_lift) comparison, the selected configuration,
the rules (band -> interest or budget) with Fisher p-values and
Benjamini-Hochberg q-values, bootstrap Jaccard stability and coverage.

No partition and no learned group: every city simply carries the
four band labels defined by fixed cut-offs.

Usage:
    python scripts/export_climate_rules.py            # write artefacts
    python scripts/export_climate_rules.py --check    # validate only
"""
from __future__ import annotations

import argparse
import json
import platform
import sys
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import scipy

sys.path.insert(0, str(Path(__file__).resolve().parent))

from climate_rules_core import (  # noqa: E402
    COLD_MONTH_C,
    FEATURES,
    HOT_MONTH_C,
    ITEM_SPEC,
    band_definitions,
    bootstrap_stability,
    compute_features,
    condition_text,
    coverage,
    discretize,
    mine_rules,
    run_grid,
    select_config,
)
from common import (  # noqa: E402
    BUDGET_ITEMS,
    BUDGET_LEVELS,
    HIGH_RATING_THRESHOLD,
    OUT,
    RATINGS,
    load_cities,
    round_half_up,
    write_json,
)

MODEL_PATH = OUT / "climate_model.json"
ALPHA = 0.05
SEED = 42

RATING_LABELS = {
    "culture": "Culture",
    "adventure": "Adventure",
    "nature": "Nature",
    "beaches": "Beaches",
    "nightlife": "Nightlife",
    "cuisine": "Cuisine",
    "wellness": "Wellness",
    "urban": "Urban",
    "seclusion": "Seclusion",
}


def _consequent_payload(item: str) -> dict[str, Any]:
    if item.startswith("budget_"):
        level = next(level for level, key in BUDGET_ITEMS.items() if key == item)
        return {"kind": "budget", "item": item, "label": level, "text": f"{level} budget"}
    rating = item.removesuffix("_high")
    return {
        "kind": "rating",
        "item": item,
        "label": RATING_LABELS[rating],
        "text": f"{RATING_LABELS[rating]} rated {HIGH_RATING_THRESHOLD} or more",
    }


def _rule_payload(rule) -> dict[str, Any]:
    feature, label = rule.antecedent.split("=")
    return {
        "antecedent": {
            "item": rule.antecedent,
            "feature": feature,
            "label": label,
            "text": condition_text(rule.antecedent),
        },
        "consequent": _consequent_payload(rule.consequent),
        "count": int(rule.count),
        "support": round_half_up(rule.support, 6),
        "confidence": round_half_up(rule.confidence, 6),
        "lift": round_half_up(rule.lift, 6),
        "leverage": round_half_up(rule.leverage, 6),
        "pValue": round_half_up(rule.p_value, 10),
        "qValue": round_half_up(rule.q_value, 10),
    }


def _masks(
    frame: pd.DataFrame, features: pd.DataFrame
) -> tuple[dict[str, np.ndarray], dict[str, np.ndarray]]:
    items = discretize(features)
    antecedents = {
        column: items[column].to_numpy(dtype=bool) for column in items.columns
    }
    consequents: dict[str, np.ndarray] = {
        f"{rating}_high": (frame[rating].to_numpy() >= HIGH_RATING_THRESHOLD)
        for rating in RATINGS
    }
    consequents.update(
        {
            BUDGET_ITEMS[level]: (frame["budget_level"].to_numpy() == level)
            for level in BUDGET_LEVELS
        }
    )
    return antecedents, consequents


def build_payload() -> dict[str, Any]:
    frame, temps, _temps_max, _temps_min = load_cities()
    features = compute_features(temps.values)
    antecedents, consequents = _masks(frame, features)

    grid = run_grid(antecedents, consequents, alpha=ALPHA, n_boot=5)
    selected = select_config(grid)
    params = {
        "minCount": int(selected["minCount"]),
        "minConfidence": float(selected["minConfidence"]),
        "minLift": float(selected["minLift"]),
        "alpha": ALPHA,
    }
    rules, tested = mine_rules(
        antecedents,
        consequents,
        min_count=int(params["minCount"]),
        min_confidence=float(params["minConfidence"]),
        min_lift=float(params["minLift"]),
        alpha=ALPHA,
    )
    stability = bootstrap_stability(
        antecedents, consequents, params=params, reference=rules, n_boot=10
    )

    payload: dict[str, Any] = {
        "model": "climate_bands_rules",
        "version": 2,
        "seed": SEED,
        "versions": {
            "python": platform.python_version(),
            "numpy": np.__version__,
            "pandas": pd.__version__,
            "scipy": scipy.__version__,
        },
        "dataset": {
            "cities": int(len(frame)),
            "ratings": len(RATINGS),
            "budgetLevels": len(BUDGET_LEVELS),
        },
        "thresholds": {
            "hotMonthC": HOT_MONTH_C,
            "coldMonthC": COLD_MONTH_C,
            "highRatingThreshold": HIGH_RATING_THRESHOLD,
            "alpha": ALPHA,
        },
        "bands": band_definitions(features),
        "bandsSpec": {
            feature: [
                {
                    "label": label,
                    "lower": None if lower == float("-inf") else lower,
                    "upper": None if upper == float("inf") else upper,
                }
                for label, lower, upper in bands
            ]
            for feature, bands in ITEM_SPEC.items()
        },
        "consequents": [_consequent_payload(item) for item in consequents],
        "grid": grid,
        "selection": {
            "minSupport": float(selected["minSupport"]),
            "minConfidence": float(selected["minConfidence"]),
            "minLift": float(selected["minLift"]),
            "minCount": int(selected["minCount"]),
            "rules": int(selected["rules"]),
            "coverage": float(selected["coverage"]),
            "meanLift": float(selected["meanLift"]),
            "criterion": (
                "eligible = at least 8 rules and coverage >= 50%; then highest bootstrap "
                "Jaccard stability, then most rules, then highest mean lift, then the most "
                "conservative thresholds"
            ),
        },
        "significance": {
            "test": "Fisher exact, one-sided greater",
            "correction": "Benjamini-Hochberg over every tested pair",
            "alpha": ALPHA,
            "pairsTested": int(tested),
            "rulesKept": len(rules),
            "maxQ": round_half_up(max((rule.q_value for rule in rules), default=1.0), 10),
        },
        "stability": stability,
        "coverage": coverage(rules, antecedents),
        "rules": [_rule_payload(rule) for rule in rules],
        "features": list(FEATURES),
    }
    return payload


def build() -> dict[str, Any]:
    payload = build_payload()
    write_json(MODEL_PATH, payload)
    print(
        f"Climate model: {len(payload['rules'])} rules, support {payload['selection']['minSupport']}, "
        f"confidence {payload['selection']['minConfidence']}, lift {payload['selection']['minLift']}, "
        f"coverage {payload['coverage']}, stability {payload['stability']['mean']}"
    )
    return payload


def check(path: Path = MODEL_PATH) -> None:
    payload = json.loads(path.read_text(encoding="utf-8"))
    expected = build_payload()
    # Interpreter and package patch versions are environment stamps, not model output.
    stored = {key: value for key, value in payload.items() if key != "versions"}
    fresh = {key: value for key, value in expected.items() if key != "versions"}
    for key in fresh:
        assert stored.get(key) == fresh[key], f"climate artefact drifted at {key!r}"
    assert set(stored) == set(fresh), "climate artefact has unexpected top-level keys"
    assert payload["model"] == "climate_bands_rules"
    assert payload["dataset"]["cities"] > 0
    features = payload["features"]
    assert set(features) == set(ITEM_SPEC)
    for band in payload["bands"]:
        assert band["feature"] in ITEM_SPEC
        assert 0 <= band["share"] <= 1
    for feature in features:
        bands = [band for band in payload["bands"] if band["feature"] == feature]
        assert sum(band["count"] for band in bands) == payload["dataset"]["cities"], (
            f"counts of {feature} do not sum to the catalogue size"
        )
        share = sum(band["share"] for band in bands)
        assert abs(share - 1.0) < 1e-5, f"bands of {feature} do not sum to 1"
    for rule in payload["rules"]:
        assert rule["lift"] >= payload["selection"]["minLift"] - 1e-9
        assert rule["qValue"] <= payload["thresholds"]["alpha"] + 1e-12
        assert 0 <= rule["support"] <= 1
        assert 0 <= rule["confidence"] <= 1
    assert payload["stability"]["runs"] >= 1
    print(
        f"Climate validation OK: {len(payload['rules'])} rules, "
        f"{payload['significance']['pairsTested']} pairs tested, "
        f"stability {payload['stability']['mean']}, coverage {payload['coverage']}, "
        "matches a fresh export"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=MODEL_PATH)
    parser.add_argument("--check", action="store_true", help="validate only")
    args = parser.parse_args()
    if args.check:
        check(args.out)
    else:
        payload = build()
        if args.out != MODEL_PATH:
            write_json(args.out, payload)
            print(f"Written to {args.out}")


if __name__ == "__main__":
    main()
