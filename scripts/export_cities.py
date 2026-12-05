#!/usr/bin/env python3
"""Export the plain city catalogue used by the API (no model, no grouping).

Writes ``data/processed/cities.json``: one record per city with its ratings,
budget level, monthly temperatures and a-priori climate bands.
"""
from __future__ import annotations

import json
from pathlib import Path

from climate_rules_core import FEATURES, ITEM_SPEC, compute_features, discretize
from common import (
    HIGH_RATING_THRESHOLD,
    OUT,
    RATINGS,
    best_months,
    load_cities,
    parse_durations,
    round_half_up,
    write_json,
)

CITIES_PATH = OUT / "cities.json"



def build() -> dict[str, object]:
    frame, temps, temps_max, temps_min = load_cities()
    features = compute_features(temps.values)
    items = discretize(features)

    # One boolean column per band; pick the active label per feature.
    band_columns = {
        feature: [column for column in items.columns if column.startswith(feature + "=")]
        for feature in FEATURES
    }

    cities: list[dict[str, object]] = []
    for index, row in frame.iterrows():
        avg = [round_half_up(value, 2) for value in temps.iloc[index].tolist()]
        top = [round_half_up(value, 2) for value in temps_max.iloc[index].tolist()]
        low = [round_half_up(value, 2) for value in temps_min.iloc[index].tolist()]
        bands = {
            feature: next(
                column.split("=")[1]
                for column in band_columns[feature]
                if bool(items.at[index, column])
            )
            for feature in FEATURES
        }
        seasonality = round_half_up(max(avg) - min(avg), 2)
        cities.append(
            {
                "id": str(row["id"]),
                "city": str(row["city"]),
                "country": str(row["country"]),
                "region": str(row["region"]),
                "shortDescription": str(row["short_description"]),
                "latitude": round_half_up(float(row["latitude"]), 6),
                "longitude": round_half_up(float(row["longitude"]), 6),
                "budgetLevel": str(row["budget_level"]),
                "budgetNum": {"Budget": 0, "Mid-range": 1, "Luxury": 2}[str(row["budget_level"])],
                "ratings": {rating: int(row[rating]) for rating in RATINGS},
                "temps": [
                    {
                        "month": month + 1,
                        "avg": avg[month],
                        "max": top[month],
                        "min": low[month],
                    }
                    for month in range(12)
                ],
                "tempYear": round_half_up(sum(avg) / 12, 2),
                "tempRange": seasonality,
                "idealDurations": parse_durations(row["ideal_durations"]),
                "climate": {
                    "bands": bands,
                    "seasonality": seasonality,
                    "seasonalityNorm": round_half_up(min(seasonality / 40.0, 1.0), 4),
                    "bestMonths": {
                        preference: best_months(avg, ideal)
                        for preference, ideal in (
                            ("hot", 28.0),
                            ("warm", 22.0),
                            ("mild", 16.0),
                            ("cool", 9.0),
                        )
                    },
                },
            }
        )

    payload = {
        "model": "city_catalogue",
        "version": 1,
        "highRatingThreshold": HIGH_RATING_THRESHOLD,
        "count": len(cities),
        "cities": cities,
    }
    write_json(CITIES_PATH, payload)
    print(f"Cities written: {len(cities)} -> {CITIES_PATH}")
    return payload


def check(path: Path = CITIES_PATH) -> None:
    payload = json.loads(path.read_text(encoding="utf-8"))
    assert payload["count"] == len(payload["cities"])
    ids = {city["id"] for city in payload["cities"]}
    assert len(ids) == payload["count"], "duplicate city ids"
    for city in payload["cities"]:
        assert len(city["temps"]) == 12
        assert [entry["month"] for entry in city["temps"]] == list(range(1, 13))
        assert set(city["ratings"]) == set(RATINGS)
        assert set(city["climate"]["bands"]) == set(FEATURES)
        for feature, label in city["climate"]["bands"].items():
            assert label in {name for name, _lo, _hi in ITEM_SPEC[feature]}
    print(f"Cities validation OK: {payload['count']} cities")


if __name__ == "__main__":
    build()
