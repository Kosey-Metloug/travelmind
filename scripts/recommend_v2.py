#!/usr/bin/env python3
"""Python oracle for the v2 recommendation engine (Model 1 interests + Model 2 climate).

Nothing existing is modified. This module imports `recommend_r3` and the data loaders
from `export_artifacts.py` and reads `data/processed/climate_profiles.json`.

Design (budget is kept exactly as in v1):

1. No `temp` in the request  -> delegates to `recommend_r3`. Identical to v1 by construction.
2. `temp` given              -> climate becomes part of the decision:
   a. Climate fit
        - month given : 1 - |avg_temp(month) - ideal| / 15, clipped to 0..1   (same as v1)
        - month absent: the same formula averaged over the city's three best months for that
                        preference (Model 2 `bestMonths`). v1 ignores this case.
   b. Joint gate
        - v1 gate (interest distance) is kept, so v1's types are always in the pool.
        - Every city also gets the combined score (interests + budget + climate). A type whose
          n-th best combined score is within RESCUE_TOLERANCE of the best type is rescued and
          added to the pool. v2 can only ADD types, never remove one that v1 chose.
   c. Final score and ordering are the v1 formula and the v1 two-pass sort.
3. Model 2 clusters are used for labels and the "unusual climate" tag. Optional
   `cluster_blend` mixes in the cluster's mean curve (off by default, ablation only).

RESCUE_TOLERANCE is provisional: it is calibrated in notebooks/03_fusion_eval.ipynb.

Run:  python scripts/recommend_v2.py     (prints a small demo)
"""
from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
from export_artifacts import (  # noqa: E402
    BUDGET_LEVEL,
    OUT,
    TEMP_IDEAL,
    TYPE_NAMES_R,
    _round,
    fit_final_model,
    load_data,
    recommend_r3,
)

CLIMATE_FILE = OUT / "climate_profiles.json"
# Provisional: 03_fusion_eval.ipynb verdict unavailable in repo. Rescue is off.
# Set to a calibrated value only after a PASS verdict on real data.
RESCUE_TOLERANCE: float | None = None
BEST_MONTHS_COUNT = 3


# ----------------------------------------------------------------------------- data


def load_climate(df: pd.DataFrame, path: Path | None = None) -> dict[str, Any]:
    """Read Model 2's export and align it with the rows of `df` (same order)."""
    payload = json.loads((path or CLIMATE_FILE).read_text(encoding="utf-8"))
    cities = payload["cities"]
    ids = df["id"].tolist()
    missing = [i for i in ids if i not in cities]
    if missing:
        raise SystemExit(f"{len(missing)} cities are missing from climate_profiles.json")
    return {
        "climate_id": pd.Series([int(cities[i]["climateId"]) for i in ids], index=df.index),
        "climate_name": pd.Series([str(cities[i]["climateName"]) for i in ids], index=df.index),
        "best_months": {
            pref: np.array([cities[i]["bestMonths"][pref] for i in ids], dtype=int)
            for pref in TEMP_IDEAL
        },
        "noise_id": int(payload.get("noiseId", -1)),
        "params": payload.get("params"),
    }


def load_model_frame() -> tuple[pd.DataFrame, pd.DataFrame, dict[str, Any]]:
    """Model 1 frame (keeps the cluster-size guard) + temps + Model 2 climate data."""
    df, temps, _quality = load_data()
    fit_final_model(df, temps)
    return df, temps, load_climate(df)


# ------------------------------------------------------------------------ components


def _fit(values: np.ndarray, ideal: float) -> np.ndarray:
    return np.clip(1 - np.abs(values - ideal) / 15, 0, 1)


def climate_fit(
    df: pd.DataFrame,
    temps: pd.DataFrame,
    climate: dict[str, Any],
    temp: str,
    month: int | None = None,
    cluster_blend: float = 0.0,
) -> pd.Series:
    ideal = TEMP_IDEAL[temp]
    rounded = temps.round(1).to_numpy()  # columns are months 1..12, rows align with df
    month_fits = _fit(rounded, ideal)  # (N, 12)
    if month:
        city = month_fits[:, month - 1]
    else:
        index = climate["best_months"][temp] - 1  # (N, 3)
        city = np.take_along_axis(month_fits, index, axis=1).mean(axis=1)

    if cluster_blend > 0:
        ids = climate["climate_id"].to_numpy()
        cluster = city.copy()
        for cid in sorted(set(ids.tolist()) - {climate["noise_id"]}):
            curve_fit = _fit(rounded[ids == cid].mean(axis=0), ideal)
            value = (
                curve_fit[month - 1]
                if month
                else np.sort(curve_fit)[-BEST_MONTHS_COUNT:].mean()
            )
            cluster[ids == cid] = value
        city = (1 - cluster_blend) * city + cluster_blend * cluster
    return pd.Series(city, index=df.index)


def wish_distance(df: pd.DataFrame, interests: dict[str, int]) -> pd.Series:
    squares = 0.0
    for rating in interests:
        squares = squares + (df[rating] - interests[rating]) ** 2
    return np.sqrt(squares)


def combined_scores(
    df: pd.DataFrame,
    temps: pd.DataFrame,
    climate: dict[str, Any],
    interests: dict[str, int],
    budget: str | None = None,
    month: int | None = None,
    temp: str | None = None,
    cluster_blend: float = 0.0,
) -> dict[str, Any]:
    """Score every city with the v1 formula plus the climate term (addition order as v1)."""
    wish = wish_distance(df, interests)
    score = pd.Series(0.0, index=df.index)
    total = 0.0
    budget_parts = None
    climate_parts = None
    if budget:
        diff = df["budget_num"] - BUDGET_LEVEL[budget]
        budget_parts = 1 - 0.5 * diff.clip(lower=0) - 0.15 * (-diff).clip(lower=0)
        score = score + budget_parts
        total = total + 1
    if temp:
        climate_parts = climate_fit(df, temps, climate, temp, month, cluster_blend)
        score = score + climate_parts
        total = total + 1
    interest_parts = 0.5 * (1 - wish / (4 * np.sqrt(len(interests))))
    score = score + interest_parts
    total = total + 0.5
    return {
        "score": score / total,
        "wish": wish,
        "interest_parts": interest_parts,
        "budget_parts": budget_parts,
        "climate_parts": climate_parts,
        "total_weight": total,
    }


def _nth_quality(values: pd.Series, groups: pd.Series, n: int, ascending: bool) -> dict[int, float]:
    out: dict[int, float] = {}
    for c in sorted(groups.unique()):
        members = values[groups == c].sort_values(ascending=ascending)
        out[int(c)] = float(members.iloc[min(n, len(members)) - 1])
    return out


def _climate_info(df: pd.DataFrame, climate: dict[str, Any], ids: list[str]) -> dict[str, dict]:
    position = {city_id: i for i, city_id in enumerate(df["id"])}
    info = {}
    for city_id in ids:
        i = position[city_id]
        cid = int(climate["climate_id"].iloc[i])
        info[city_id] = {
            "climateId": cid,
            "climateName": str(climate["climate_name"].iloc[i]),
            "isNoise": cid == climate["noise_id"],
        }
    return info


# ---------------------------------------------------------------------------- engine


def recommend_v2(
    df: pd.DataFrame,
    temps: pd.DataFrame,
    climate: dict[str, Any],
    interests: dict[str, int],
    budget: str | None = None,
    month: int | None = None,
    temp: str | None = None,
    n: int = 5,
    tolerance: float = 0.3,
    rescue_tolerance: float | None = RESCUE_TOLERANCE,
    cluster_blend: float = 0.0,
    climate_filter: int | None = None,
) -> dict[str, Any]:
    if not interests:
        raise ValueError("At least one interest is required")

    # Case 1: no climate preference -> v1, unchanged.
    if not temp:
        result = recommend_r3(
            df, temps, interests=interests, budget=budget, month=None, temp=None,
            n=n, tolerance=tolerance,
        )
        if climate_filter is not None:
            allowed = {
                city_id
                for city_id, cid in zip(df["id"], climate["climate_id"].tolist())
                if int(cid) == climate_filter
            }
            result["results"] = [r for r in result["results"] if r["id"] in allowed]
            if len(result["results"]) < n:
                result.setdefault("warnings", []).append(
                    f"Only {len(result['results'])} cities match the selected climate."
                )
        info = _climate_info(df, climate, [r["id"] for r in result["results"]])
        for row in result["results"]:
            row["climate"] = info[row["id"]]
        result["engine"] = "v2"
        result["gate"] = {
            "v1Types": [t["id"] for t in result["typesUsed"]],
            "rescuedTypes": [],
            "rescueTolerance": rescue_tolerance,
        }
        return result

    # Case 2: climate preference -> joint gate + climate term.
    parts = combined_scores(df, temps, climate, interests, budget, month, temp, cluster_blend)
    wish = parts["wish"]
    cluster = df["cluster_r"]

    quality = _nth_quality(wish, cluster, n, ascending=True)
    best_quality = min(quality.values())
    v1_types = [c for c in quality if quality[c] <= best_quality + tolerance]

    combined_quality = _nth_quality(parts["score"], cluster, n, ascending=False)
    best_combined = max(combined_quality.values())
    rescued = (
        []
        if rescue_tolerance is None
        else [
            c
            for c in combined_quality
            if c not in v1_types and combined_quality[c] >= best_combined - rescue_tolerance
        ]
    )
    chosen = sorted(v1_types + rescued)

    pool = df[df["cluster_r"].isin(chosen)].copy()
    if climate_filter is not None:
        pool = pool[climate["climate_id"].loc[pool.index] == climate_filter].copy()
    pool["score_raw"] = parts["score"].loc[pool.index]
    pool["score"] = pool["score_raw"].round(2)
    pool = pool.sort_values(["score", "dist_own_r"], ascending=[False, True])
    pool["rank_in_type"] = pool.groupby("type_r").cumcount()
    pool = pool.sort_values(
        ["score", "rank_in_type", "dist_own_r"], ascending=[False, True, True]
    )
    top = pool.head(n)
    info = _climate_info(df, climate, top["id"].tolist())
    ideal = TEMP_IDEAL[temp]
    mode = "month" if month else "best-months"

    results = []
    for idx, row in top.iterrows():
        city_id = str(row["id"])
        climate_raw = float(parts["climate_parts"].loc[idx])
        breakdown = {
            "totalWeight": parts["total_weight"],
            "scoreRaw": _round(float(row["score_raw"]), 6),
            "interests": {
                "weight": 0.5,
                "distance": _round(float(wish.loc[idx]), 6),
                "raw": _round(float(parts["interest_parts"].loc[idx] / 0.5), 6),
                "weighted": _round(float(parts["interest_parts"].loc[idx]), 6),
            },
            "budget": None,
            "weather": {
                "weight": 1.0,
                "mode": mode,
                "ideal": ideal,
                "tempInMonth": _round(float(temps.loc[idx, month]), 1) if month else None,
                "raw": _round(climate_raw, 6),
                "weighted": _round(climate_raw, 6),
            },
        }
        if parts["budget_parts"] is not None:
            breakdown["budget"] = {
                "weight": 1.0,
                "diff": float(row["budget_num"] - BUDGET_LEVEL[budget]),  # type: ignore[index]
                "raw": _round(float(parts["budget_parts"].loc[idx]), 6),
                "weighted": _round(float(parts["budget_parts"].loc[idx]), 6),
            }
        position = df.index.get_loc(idx)
        results.append(
            {
                "id": city_id,
                "city": str(row["city"]),
                "country": str(row["country"]),
                "typeId": int(row["cluster_r"]),
                "typeName": str(row["type_r"]),
                "budgetLevel": str(row["budget_level"]),
                "score": float(row["score"]),
                "tempInMonth": _round(float(temps.loc[idx, month]), 1) if month else None,
                "rankInType": int(row["rank_in_type"]),
                "distOwn": _round(float(row["dist_own_r"]), 6),
                "breakdown": breakdown,
                "climate": {
                    **info[city_id],
                    "fit": _round(climate_raw, 6),
                    "bestMonths": [int(m) for m in climate["best_months"][temp][position]],
                },
            }
        )

    origin = {c: ("climate-rescue" if c in rescued else "interests") for c in chosen}
    return {
        "engine": "v2",
        "mode": mode,
        "typesUsed": [
            {"id": c, "name": TYPE_NAMES_R[c], "quality": _round(quality[c], 6), "origin": origin[c]}
            for c in chosen
        ],
        "typeQualities": [
            {
                "id": c,
                "name": TYPE_NAMES_R[c],
                "quality": _round(quality[c], 6),
                "combinedQuality": _round(combined_quality[c], 6),
                "chosen": c in chosen,
                "origin": origin.get(c, "none"),
            }
            for c in sorted(quality)
        ],
        "gate": {
            "v1Types": v1_types,
            "rescuedTypes": rescued,
            "rescueTolerance": rescue_tolerance,
            "bestCombinedQuality": _round(best_combined, 6),
        },
        "results": results,
    }


def _demo() -> None:
    df, temps, climate = load_model_frame()
    request = {"interests": {"beaches": 5, "culture": 5}, "budget": "Mid-range", "temp": "cool"}
    for label, fn in (("v1", None), ("v2", recommend_v2)):
        if fn is None:
            out = recommend_r3(df, temps, **request, n=5)
        else:
            out = recommend_v2(df, temps, climate, **request, n=5)
        print(f"\n== {label} | {request}")
        for r in out["results"]:
            extra = r.get("climate", {}).get("climateName", "")
            print(f"  {r['score']:.2f}  {r['city']}, {r['country']}  [{r['typeName']}]  {extra}")


if __name__ == "__main__":
    _demo()
