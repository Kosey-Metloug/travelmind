#!/usr/bin/env python3
"""Reference implementation of the Model 1 association-rule recommender.

The deployed TypeScript service is a faithful port of this file. It is the
single source of truth for the golden cases in
``data/processed/golden_cases_rules.json``.

Scoring (all weights and constants are explicit and fixed):

* ``interests`` - normalised Euclidean distance between the chosen ratings and
  the city ratings, weight 0.55.
* ``rules`` - every rule whose antecedent is contained in the city basket and
  whose consequent overlaps the traveller's desired items contributes
  ``confidence * lift * overlap``; the sum is squashed with ``x / (1 + x)``,
  weight 0.25.
* ``budget`` - asymmetric penalty: going below the requested level costs
  0.10 per level, going above costs 0.30 per level, weight 0.10.
* ``weather`` - 1 - |temperature - ideal| / 15, weight 0.10. With a month the
  monthly average is used; with only a weather preference the three best months
  of that city are averaged.

Weights are renormalised over the components that actually apply. Ties break on
the rule score, then the interest distance, then the city name and id.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))

from common import (  # noqa: E402
    BUDGET_ITEMS,
    BUDGET_LEVELS,
    HIGH_RATING_THRESHOLD,
    OUT,
    RATINGS,
    WEATHER_IDEALS,
    best_months,
    round_half_up,
)

MODEL_PATH = OUT / "association_rules_model.json"
CITIES_PATH = OUT / "cities.json"
GOLDEN_PATH = OUT / "golden_cases_rules.json"

INTEREST_WEIGHT = 0.55
RULE_WEIGHT = 0.25
BUDGET_WEIGHT = 0.10
WEATHER_WEIGHT = 0.10
BUDGET_UNDER_PENALTY = 0.10
BUDGET_OVER_PENALTY = 0.30
TEMP_TOLERANCE = 15.0
MAX_FIRED_RULES = 5
SEED = 42

BUDGET_NUM = {level: index for index, level in enumerate(BUDGET_LEVELS)}


def _clamp(value: float, low: float = 0.0, high: float = 1.0) -> float:
    return min(high, max(low, value))


def _round(value: float, digits: int = 6) -> float:
    return round_half_up(value, digits)


def _load() -> tuple[dict[str, Any], list[dict[str, Any]]]:
    model = json.loads(MODEL_PATH.read_text(encoding="utf-8"))
    cities = json.loads(CITIES_PATH.read_text(encoding="utf-8"))["cities"]
    return model, cities


def _city_basket(city: dict[str, Any], threshold: int) -> set[str]:
    basket = {BUDGET_ITEMS[city["budgetLevel"]]}
    for rating in RATINGS:
        if int(city["ratings"][rating]) >= threshold:
            basket.add(f"{rating}_high")
    return basket


def _desired_items(interests: dict[str, int], budget: str | None, threshold: int) -> set[str]:
    items = {f"{rating}_high" for rating, value in interests.items() if int(value) >= threshold}
    if budget:
        items.add(BUDGET_ITEMS[budget])
    return items


def _interest_component(city: dict[str, Any], interests: dict[str, int]) -> tuple[float, float]:
    if not interests:
        return 0.0, 0.0
    squares = sum(
        (float(city["ratings"][rating]) - float(value)) ** 2
        for rating, value in interests.items()
    )
    distance = math.sqrt(squares)
    raw = _clamp(1.0 - distance / (4.0 * math.sqrt(len(interests))))
    return distance, raw


def _budget_component(city: dict[str, Any], budget: str | None) -> float | None:
    if not budget:
        return None
    difference = BUDGET_NUM[city["budgetLevel"]] - BUDGET_NUM[budget]
    penalty = BUDGET_UNDER_PENALTY if difference < 0 else BUDGET_OVER_PENALTY
    return _clamp(1.0 - penalty * abs(difference))


def _weather_component(
    city: dict[str, Any], month: int | None, temp: str | None
) -> tuple[float | None, int | None, str | None]:
    if not temp:
        return None, None, None
    ideal = WEATHER_IDEALS[temp]
    if month:
        average = float(city["temps"][month - 1]["avg"])
        return _clamp(1.0 - abs(average - ideal) / TEMP_TOLERANCE), month, "month"
    months = city["climate"]["bestMonths"].get(temp) or best_months(
        [float(entry["avg"]) for entry in city["temps"]], ideal
    )
    if not months:
        return None, None, None
    fits = [
        _clamp(1.0 - abs(float(city["temps"][index - 1]["avg"]) - ideal) / TEMP_TOLERANCE)
        for index in months
    ]
    return sum(fits) / len(fits), None, "best-months"


PreparedRule = tuple[dict[str, Any], frozenset[str], frozenset[str]]


def _prepare_rules(rules: list[dict[str, Any]]) -> list[PreparedRule]:
    return [
        (rule, frozenset(rule["antecedent"]), frozenset(rule["consequent"]))
        for rule in rules
    ]


def _matched_rules(
    city: dict[str, Any],
    rules: list[PreparedRule],
    threshold: int,
) -> list[PreparedRule]:
    """Rules whose antecedent is contained in the city basket (case-independent)."""
    basket = _city_basket(city, threshold)
    matched: list[PreparedRule] = []
    for rule, antecedent, _consequent in rules:
        if antecedent and antecedent.issubset(basket):
            matched.append((rule, antecedent, _consequent))
    return matched


def _fired_rules(
    matched: list[PreparedRule],
    desired: set[str],
) -> list[dict[str, Any]]:
    fired: list[dict[str, Any]] = []
    for rule, antecedent, consequent in matched:
        overlap = consequent & desired
        if not overlap:
            continue
        strength = float(rule["confidence"]) * float(rule["lift"]) * len(overlap)
        fired.append(
            {
                "antecedent": sorted(antecedent),
                "consequent": sorted(consequent),
                "support": float(rule["support"]),
                "confidence": float(rule["confidence"]),
                "lift": float(rule["lift"]),
                "overlap": sorted(overlap),
                "strength": strength,
            }
        )
    fired.sort(
        key=lambda item: (
            -item["strength"],
            -item["confidence"],
            tuple(item["antecedent"]),
            tuple(item["consequent"]),
        )
    )
    return fired


def recommend(
    model: dict[str, Any],
    cities: list[dict[str, Any]],
    *,
    interests: dict[str, int],
    budget: str | None = None,
    month: int | None = None,
    temp: str | None = None,
    climate: dict[str, str] | None = None,
    n: int = 5,
    rule_index: dict[str, list[PreparedRule]] | None = None,
) -> dict[str, Any]:
    if not 1 <= n <= 20:
        raise ValueError("n must be between 1 and 20")
    threshold = int(model["parameters"]["highRatingThreshold"])
    prepared_rules = _prepare_rules(model["rules"])
    desired = _desired_items(interests, budget, threshold)
    warnings: list[str] = []
    if month and not temp:
        warnings.append(
            "A month without a weather preference is ignored. Choose both to apply weather."
        )
    if climate:
        warnings.append(
            "Climate bands filter the catalogue before scoring; they are a-priori bands, not learned groups."
        )

    scored: list[dict[str, Any]] = []
    for city in cities:
        if climate and any(city["climate"]["bands"].get(feature) != label for feature, label in climate.items()):
            continue
        distance, interest_raw = _interest_component(city, interests)
        matched = (
            rule_index.get(city["id"], [])
            if rule_index is not None
            else _matched_rules(city, prepared_rules, threshold)
        )
        fired = _fired_rules(matched, desired)
        rule_sum = sum(item["strength"] for item in fired)
        rule_raw = rule_sum / (1.0 + rule_sum) if rule_sum > 0 else 0.0
        budget_raw = _budget_component(city, budget)
        weather_raw, weather_month, weather_mode = _weather_component(city, month, temp)

        components: list[tuple[float, float]] = [
            (INTEREST_WEIGHT, interest_raw),
            (RULE_WEIGHT, rule_raw),
        ]
        if budget_raw is not None:
            components.append((BUDGET_WEIGHT, budget_raw))
        if weather_raw is not None:
            components.append((WEATHER_WEIGHT, weather_raw))
        total_weight = sum(weight for weight, _ in components)
        score = sum(weight * raw for weight, raw in components) / total_weight

        scored.append(
            {
                "city": city,
                "score": score,
                "interestDistance": distance,
                "interestRaw": interest_raw,
                "ruleRaw": rule_raw,
                "budgetRaw": budget_raw,
                "weatherRaw": weather_raw,
                "weatherMonth": weather_month,
                "weatherMode": weather_mode,
                "fired": fired,
                "totalWeight": total_weight,
            }
        )

    scored.sort(
        key=lambda item: (
            -item["score"],
            -item["ruleRaw"],
            item["interestDistance"],
            item["city"]["city"],
            item["city"]["id"],
        )
    )

    results = []
    for rank, item in enumerate(scored[:n], start=1):
        city = item["city"]
        results.append(
            {
                "rank": rank,
                "id": city["id"],
                "city": city["city"],
                "country": city["country"],
                "region": city["region"],
                "shortDescription": city["shortDescription"],
                "latitude": city["latitude"],
                "longitude": city["longitude"],
                "budgetLevel": city["budgetLevel"],
                "score": _round(item["score"]),
                "ratings": city["ratings"],
                "idealDurations": city["idealDurations"],
                "temps": city["temps"],
                "climate": city["climate"],
                "components": {
                    "interests": {
                        "weight": INTEREST_WEIGHT,
                        "distance": _round(item["interestDistance"]),
                        "raw": _round(item["interestRaw"]),
                    },
                    "rules": {
                        "weight": RULE_WEIGHT,
                        "raw": _round(item["ruleRaw"]),
                        "fired": len(item["fired"]),
                    },
                    "budget": None
                    if item["budgetRaw"] is None
                    else {"weight": BUDGET_WEIGHT, "raw": _round(item["budgetRaw"])},
                    "weather": None
                    if item["weatherRaw"] is None
                    else {
                        "weight": WEATHER_WEIGHT,
                        "raw": _round(item["weatherRaw"]),
                        "mode": item["weatherMode"],
                        "month": item["weatherMonth"],
                    },
                },
                "firedRules": [
                    {
                        "antecedent": rule["antecedent"],
                        "consequent": rule["consequent"],
                        "support": _round(rule["support"]),
                        "confidence": _round(rule["confidence"]),
                        "lift": _round(rule["lift"]),
                        "overlap": rule["overlap"],
                    }
                    for rule in item["fired"][:MAX_FIRED_RULES]
                ],
                "matchedInterests": [
                    rating for rating in RATINGS if rating in interests
                ],
            }
        )

    return {
        "results": results,
        "explanation": {
            "n": n,
            "highRatingThreshold": threshold,
            "budgetApplied": budget is not None,
            "weatherApplied": temp is not None,
            "month": month,
            "temp": temp,
            "climate": climate or {},
            "totalWeight": INTEREST_WEIGHT
            + RULE_WEIGHT
            + (BUDGET_WEIGHT if budget else 0.0)
            + (WEATHER_WEIGHT if temp else 0.0),
            "formula": (
                "score = sum(weight * component) / sum(weights); components: "
                "interests 0.55, rules 0.25, budget 0.10, weather 0.10"
            ),
        },
        "warnings": warnings,
    }


# --------------------------------------------------------------------- golden cases

BASE_CASES: list[dict[str, Any]] = [
    {"name": "beach-and-culture", "interests": {"beaches": 5, "culture": 4}},
    {"name": "beach-foodie", "interests": {"beaches": 5, "cuisine": 5}},
    {"name": "hiker", "interests": {"nature": 5, "adventure": 5}},
    {"name": "city-party", "interests": {"nightlife": 5, "urban": 5}},
    {"name": "wellness-nature", "interests": {"wellness": 5, "nature": 4}},
    {"name": "quiet-beach", "interests": {"beaches": 4, "seclusion": 5}},
    {"name": "single-interest", "interests": {"cuisine": 5}},
    {"name": "all-equal", "interests": {rating: 3 for rating in RATINGS}},
    {"name": "only-low", "interests": {"culture": 1, "nightlife": 1}},
    {"name": "no-rule", "interests": {"seclusion": 5, "wellness": 1}},
    {"name": "budget-only", "interests": {"culture": 4}, "budget": "Budget"},
    {"name": "luxury", "interests": {"cuisine": 5, "nightlife": 4}, "budget": "Luxury"},
    {"name": "mid-range", "interests": {"nature": 4}, "budget": "Mid-range"},
    {"name": "warm-january", "interests": {"beaches": 5}, "month": 1, "temp": "warm"},
    {"name": "hot-july", "interests": {"beaches": 5}, "month": 7, "temp": "hot"},
    {"name": "mild-april", "interests": {"culture": 4}, "month": 4, "temp": "mild"},
    {"name": "cool-october", "interests": {"nature": 4}, "month": 10, "temp": "cool"},
    {"name": "best-months-hot", "interests": {"beaches": 5}, "temp": "hot"},
    {"name": "best-months-cool", "interests": {"adventure": 4}, "temp": "cool"},
    {"name": "month-without-temp", "interests": {"culture": 4}, "month": 5},
    {"name": "climate-hot", "interests": {"beaches": 5}, "climate": {"mean": "hot"}},
    {"name": "climate-cold", "interests": {"nature": 4}, "climate": {"mean": "cold"}},
    {"name": "climate-low-range", "interests": {"beaches": 4}, "climate": {"range": "low"}},
    {"name": "climate-many-hot", "interests": {"beaches": 4}, "climate": {"hot_months": "many"}},
    {"name": "climate-many-cold", "interests": {"adventure": 4}, "climate": {"cold_months": "many"}},
    {"name": "combo-climate", "interests": {"beaches": 5, "cuisine": 4}, "climate": {"mean": "hot", "range": "low"}},
    {"name": "n1", "interests": {"beaches": 5}, "n": 1},
    {"name": "n10", "interests": {"culture": 4}, "n": 10},
    {"name": "n20", "interests": {"nature": 3}, "n": 20},
    {"name": "budget-weather", "interests": {"beaches": 4}, "budget": "Mid-range", "month": 8, "temp": "hot"},
    {"name": "full-stack", "interests": {"beaches": 5, "cuisine": 4, "culture": 3}, "budget": "Mid-range", "month": 6, "temp": "warm", "n": 5},
    {"name": "low-budget-luxury-taste", "interests": {"cuisine": 5, "nightlife": 5}, "budget": "Budget"},
    {"name": "luxury-budget-low-taste", "interests": {"seclusion": 5, "nature": 5}, "budget": "Luxury"},
    {"name": "urban-everything", "interests": {"urban": 5, "nightlife": 5, "culture": 5}},
    {"name": "adventure-seclusion", "interests": {"adventure": 5, "seclusion": 4}},
    {"name": "wellness-only", "interests": {"wellness": 5}},
    {"name": "culture-only", "interests": {"culture": 5}},
    {"name": "nature-only", "interests": {"nature": 5}},
    {"name": "nightlife-only", "interests": {"nightlife": 5}},
    {"name": "beaches-only", "interests": {"beaches": 5}},
    {"name": "cuisine-only", "interests": {"cuisine": 5}},
    {"name": "seclusion-only", "interests": {"seclusion": 5}},
    {"name": "mixed-1-5", "interests": {"culture": 1, "beaches": 5, "nightlife": 1, "cuisine": 5}},
    {"name": "all-high", "interests": {rating: 5 for rating in RATINGS}},
    {"name": "all-one", "interests": {rating: 1 for rating in RATINGS}},
    {"name": "winter-beach", "interests": {"beaches": 4}, "month": 12, "temp": "warm"},
    {"name": "spring-city", "interests": {"urban": 4, "culture": 4}, "month": 3, "temp": "mild"},
    {"name": "autumn-hike", "interests": {"adventure": 5, "nature": 5}, "month": 9, "temp": "cool"},
    {"name": "summer-party", "interests": {"nightlife": 5, "urban": 5}, "month": 7, "temp": "hot"},
]


def build_golden(model: dict[str, Any], cities: list[dict[str, Any]]) -> dict[str, Any]:
    threshold = int(model["parameters"]["highRatingThreshold"])
    prepared_rules = _prepare_rules(model["rules"])
    rule_index = {
        city["id"]: _matched_rules(city, prepared_rules, threshold) for city in cities
    }
    cases = []
    for index, case in enumerate(BASE_CASES):
        payload = recommend(
            model,
            cities,
            interests=case["interests"],
            budget=case.get("budget"),
            month=case.get("month"),
            temp=case.get("temp"),
            climate=case.get("climate"),
            n=case.get("n", 5),
            rule_index=rule_index,
        )
        cases.append(
            {
                "id": f"case-{index + 1:02d}-{case['name']}",
                "input": {
                    "interests": case["interests"],
                    **({"budget": case["budget"]} if case.get("budget") else {}),
                    **({"month": case["month"]} if case.get("month") else {}),
                    **({"temp": case["temp"]} if case.get("temp") else {}),
                    **({"climate": case["climate"]} if case.get("climate") else {}),
                    "n": case.get("n", 5),
                },
                "expected": [
                    {
                        "id": result["id"],
                        "score": result["score"],
                        "ruleRaw": result["components"]["rules"]["raw"],
                        "interestDistance": result["components"]["interests"]["distance"],
                    }
                    for result in payload["results"]
                ],
            }
        )
    return {
        "model": "association_rules",
        "reference": "scripts/recommend_rules.py",
        "seed": SEED,
        "caseCount": len(cases),
        "cases": cases,
    }


def check_golden(model: dict[str, Any], cities: list[dict[str, Any]]) -> None:
    payload = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))
    assert payload["caseCount"] == len(payload["cases"])
    threshold = int(model["parameters"]["highRatingThreshold"])
    prepared_rules = _prepare_rules(model["rules"])
    rule_index = {
        city["id"]: _matched_rules(city, prepared_rules, threshold) for city in cities
    }
    for case in payload["cases"]:
        input_data = case["input"]
        actual = recommend(
            model,
            cities,
            interests=input_data["interests"],
            budget=input_data.get("budget"),
            month=input_data.get("month"),
            temp=input_data.get("temp"),
            climate=input_data.get("climate"),
            n=input_data["n"],
            rule_index=rule_index,
        )
        observed = [
            {
                "id": result["id"],
                "score": result["score"],
                "ruleRaw": result["components"]["rules"]["raw"],
                "interestDistance": result["components"]["interests"]["distance"],
            }
            for result in actual["results"]
        ]
        assert observed == case["expected"], f"golden case {case['id']} drifted"
    print(f"Golden validation OK: {payload['caseCount']} cases")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--golden", action="store_true", help="write golden cases")
    parser.add_argument("--check", action="store_true", help="validate golden cases")
    args = parser.parse_args()

    model, cities = _load()
    if args.golden:
        payload = build_golden(model, cities)
        GOLDEN_PATH.write_text(
            json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
        )
        print(f"Golden cases written: {payload['caseCount']} -> {GOLDEN_PATH}")
        return
    if args.check:
        check_golden(model, cities)
        return
    sample = recommend(
        model,
        cities,
        interests={"beaches": 5, "cuisine": 4},
        budget="Mid-range",
        month=6,
        temp="warm",
        n=5,
    )
    print(json.dumps(sample, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
