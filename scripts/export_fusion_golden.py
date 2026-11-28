#!/usr/bin/env python3
"""Generate golden_cases_v2.json for the v2 recommendation engine.

Imports the Python oracle (recommend_v2.py) and the existing v1 golden cases.
Does not modify Model 1 artifacts or recommend_r3 behavior.
"""
from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
from export_artifacts import OUT  # noqa: E402
from recommend_v2 import RESCUE_TOLERANCE, load_model_frame, recommend_v2  # noqa: E402

GOLDEN_V2_FILE = OUT / "golden_cases_v2.json"


def _round(value: float, digits: int = 6) -> float:
    return float(f"{value:.{digits}f}")


def _slim_result(row: dict[str, Any]) -> dict[str, Any]:
    climate = row.get("climate")
    slim_climate = None
    if climate:
        slim_climate = {
            "climateId": climate["climateId"],
            "climateName": climate["climateName"],
            "isNoise": bool(climate["isNoise"]),
        }
        if "fit" in climate:
            slim_climate["fit"] = _round(float(climate["fit"]), 6)
        if "bestMonths" in climate:
            slim_climate["bestMonths"] = [int(m) for m in climate["bestMonths"]]
    return {
        "id": row["id"],
        "city": row["city"],
        "country": row["country"],
        "typeId": int(row["typeId"]),
        "typeName": row["typeName"],
        "budgetLevel": row["budgetLevel"],
        "score": float(row["score"]),
        "tempInMonth": row.get("tempInMonth"),
        "rankInType": int(row["rankInType"]),
        "distOwn": _round(float(row["distOwn"]), 6),
        "breakdown": row["breakdown"],
        "climate": slim_climate,
    }


def _slim_types_used(types_used: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [
        {"id": int(t["id"]), "name": t["name"], "quality": _round(float(t["quality"]), 6)}
        for t in types_used
    ]


def _slim_type_qualities(qualities: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [
        {
            "id": int(t["id"]),
            "name": t["name"],
            "quality": _round(float(t["quality"]), 6),
            "chosen": bool(t["chosen"]),
        }
        for t in qualities
    ]


def build_case(
    df: Any,
    temps: Any,
    climate: dict[str, Any],
    name: str,
    note: str,
    request: dict[str, Any],
) -> dict[str, Any]:
    call = dict(request)
    climate_filter = call.pop("climate", None)
    result = recommend_v2(df, temps, climate, **call, climate_filter=climate_filter)
    gate = result.get("gate")
    if isinstance(gate, dict):
        gate = {"v1Types": gate.get("v1Types", [])}
    expected: dict[str, Any] = {
        "typesUsed": _slim_types_used(result["typesUsed"]),
        "typeQualities": _slim_type_qualities(result["typeQualities"]),
        "results": [_slim_result(r) for r in result["results"]],
        "gate": gate,
        "mode": result.get("mode"),
        "engine": result.get("engine", "v2"),
    }
    return {
        "name": name,
        "note": note,
        "request": {
            "interests": request["interests"],
            "budget": request.get("budget"),
            "month": request.get("month"),
            "temp": request.get("temp"),
            "climate": request.get("climate"),
            "n": request.get("n", 5),
            "tolerance": request.get("tolerance", 0.3),
        },
        "expected": expected,
    }


def main() -> None:
    df, temps, climate = load_model_frame()

    v1_payload = json.loads((OUT / "golden_cases.json").read_text(encoding="utf-8"))
    v1_cases = v1_payload["cases"]

    cases: list[dict[str, Any]] = []

    # All 30 v1 requests replayed through v2 engine (should be identical path where no temp).
    for case in v1_cases:
        req = case["request"]
        request = {
            "interests": req["interests"],
            "budget": req.get("budget"),
            "month": req.get("month"),
            "temp": req.get("temp"),
            "n": req.get("n", 5),
            "tolerance": req.get("tolerance", 0.3),
        }
        if req.get("climate") is not None:
            request["climate"] = req.get("climate")
        cases.append(
            build_case(
                df,
                temps,
                climate,
                name=f"v1::{case['name']}",
                note=f"V1 parity via v2 oracle: {case['note']}",
                request=request,
            )
        )

    extra_cases = [
        {
            "name": "v2-temp-no-month-beach-culture-cool",
            "note": "Temp without month uses bestMonths average; v1 would ignore weather.",
            "request": {
                "interests": {"beaches": 5, "culture": 5},
                "budget": "Mid-range",
                "temp": "cool",
                "n": 5,
            },
        },
        {
            "name": "v2-temp-no-month-hiker-mild",
            "note": "Nature/adventure with mild preference, no month.",
            "request": {
                "interests": {"nature": 5, "adventure": 5},
                "temp": "mild",
                "n": 5,
            },
        },
        {
            "name": "v2-temp-no-month-city-warm",
            "note": "City trip with warm preference, no month.",
            "request": {
                "interests": {"culture": 5, "nightlife": 4, "urban": 4},
                "budget": "Luxury",
                "temp": "warm",
                "n": 5,
            },
        },
        {
            "name": "v2-temp-no-month-seclusion-cool",
            "note": "Seclusion with cool preference, no month.",
            "request": {"interests": {"seclusion": 5, "nature": 4}, "temp": "cool", "n": 5},
        },
        {
            "name": "v2-month-temp-beach-culture-july-warm",
            "note": "Explicit month+temp through v2 (same as v1 weather case).",
            "request": {
                "interests": {"beaches": 5, "culture": 5},
                "month": 7,
                "temp": "warm",
                "n": 5,
            },
        },
        {
            "name": "v2-month-temp-hiker-september-cool",
            "note": "Hiker September cool through v2.",
            "request": {
                "interests": {"nature": 5, "adventure": 5, "seclusion": 4},
                "month": 9,
                "temp": "cool",
                "n": 5,
            },
        },
        {
            "name": "v2-noise-climate-city",
            "note": "Anchorage is noise (-1) in climate model; should still be scored by v2.",
            "request": {
                "interests": {"nature": 5, "adventure": 4},
                "temp": "cool",
                "n": 10,
            },
        },
        {
            "name": "v2-n10-beach-culture-warm-no-month",
            "note": "Larger n to exercise ranking/gate with climate.",
            "request": {
                "interests": {"beaches": 5, "culture": 5},
                "temp": "warm",
                "n": 10,
            },
        },
        {
            "name": "v2-n10-hiker-cool-no-month",
            "note": "Larger n nature/cool no-month.",
            "request": {
                "interests": {"nature": 5, "adventure": 5},
                "temp": "cool",
                "n": 10,
            },
        },
        {
            "name": "v2-budget-midrange-warm-no-month",
            "note": "Budget+climate without month.",
            "request": {
                "interests": {"beaches": 5, "cuisine": 4},
                "budget": "Mid-range",
                "temp": "warm",
                "n": 5,
            },
        },
        {
            "name": "v2-all-rounder-mild-no-month",
            "note": "All-rounder with mild climate preference.",
            "request": {
                "interests": {"culture": 4, "nature": 4, "cuisine": 4, "beaches": 4},
                "temp": "mild",
                "n": 5,
            },
        },
        {
            "name": "v2-urban-nightlife-cool-no-month",
            "note": "Urban/nightlife with cool preference.",
            "request": {
                "interests": {"nightlife": 5, "urban": 5, "cuisine": 4},
                "temp": "cool",
                "n": 5,
            },
        },
        {
            "name": "v2-wellness-hot-no-month",
            "note": "Wellness/nature with hot preference.",
            "request": {"interests": {"wellness": 5, "nature": 4}, "temp": "hot", "n": 5},
        },
        {
            "name": "v2-climate-hard-filter-warm",
            "note": "Hard climate filter combined with v2 engine.",
            "request": {
                "interests": {"beaches": 5, "cuisine": 4},
                "temp": "warm",
                "climate": 2,
                "n": 5,
            },
        },
        {
            "name": "v2-climate-hard-filter-noise",
            "note": "Hard climate filter for noise cluster with v2 engine.",
            "request": {
                "interests": {"nature": 5, "adventure": 4},
                "temp": "cool",
                "climate": -1,
                "n": 5,
            },
        },
    ]

    for case in extra_cases:
        cases.append(
            build_case(df, temps, climate, case["name"], case["note"], case["request"])
        )

    payload = {
        "generatedBy": "scripts/export_fusion_golden.py",
        "pythonVersion": f"{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}",
        "sklearnVersion": __import__("sklearn").__version__,
        "rescueTolerance": RESCUE_TOLERANCE,
        "caseCount": len(cases),
        "cases": cases,
    }

    GOLDEN_V2_FILE.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {GOLDEN_V2_FILE} with {len(cases)} cases (rescueTolerance={RESCUE_TOLERANCE})")


if __name__ == "__main__":
    main()
