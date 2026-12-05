"""Shared, model-agnostic helpers for the offline TravelMind pipelines.

Everything here is plain data handling: CSV loading, temperature parsing,
rounding and JSON writing. No model and no learned grouping.
"""
from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw" / "Worldwide_Travel_Cities.csv"
OUT = ROOT / "data" / "processed"
SEED = 42

RATINGS: tuple[str, ...] = (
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

BUDGET_LEVELS: tuple[str, ...] = ("Budget", "Mid-range", "Luxury")
BUDGET_ITEMS: dict[str, str] = {
    "Budget": "budget_budget",
    "Mid-range": "budget_mid_range",
    "Luxury": "budget_luxury",
}

# A rating becomes an item when it is at least this value. Fixed a priori.
HIGH_RATING_THRESHOLD = 4

WEATHER_IDEALS: dict[str, float] = {"hot": 28.0, "warm": 22.0, "mild": 16.0, "cool": 9.0}


def monthly(text: str, stat: str = "avg") -> list[float]:
    """Parse the 12 monthly temperatures stored as JSON; NaN when unavailable."""
    try:
        data = json.loads(text)
        return [float(data[str(month)][stat]) for month in range(1, 13)]
    except Exception:
        return [float("nan")] * 12


def parse_durations(text: str) -> list[str]:
    try:
        value = json.loads(text)
        if isinstance(value, list) and all(isinstance(item, str) for item in value):
            return value
    except Exception:
        pass
    return []


def load_cities() -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Return (cities, monthly avg, monthly max, monthly min) frames."""
    if not RAW.exists():
        raise SystemExit(f"Raw dataset not found: {RAW}. Place the CSV in data/raw/.")

    frame = pd.read_csv(RAW).reset_index(drop=True)
    required = {
        "id",
        "city",
        "country",
        "region",
        "short_description",
        "latitude",
        "longitude",
        "avg_temp_monthly",
        "ideal_durations",
        "budget_level",
        *RATINGS,
    }
    missing = required - set(frame.columns)
    if missing:
        raise SystemExit(f"Dataset is missing columns: {sorted(missing)}")

    temps = pd.DataFrame(
        frame["avg_temp_monthly"].apply(monthly).tolist(), columns=range(1, 13)
    )
    temps_max = pd.DataFrame(
        frame["avg_temp_monthly"].apply(lambda text: monthly(text, "max")).tolist(),
        columns=range(1, 13),
    )
    temps_min = pd.DataFrame(
        frame["avg_temp_monthly"].apply(lambda text: monthly(text, "min")).tolist(),
        columns=range(1, 13),
    )

    if temps.isna().any().any():
        bad = int(temps.isna().any(axis=1).sum())
        raise SystemExit(f"{bad} cities have incomplete monthly temperatures.")
    if frame[list(RATINGS)].isna().any().any():
        raise SystemExit("Missing rating values in the dataset.")
    if ((frame[list(RATINGS)] < 1) | (frame[list(RATINGS)] > 5)).any().any():
        raise SystemExit("Ratings must be integers from 1 to 5.")
    unknown_budget = set(frame["budget_level"]) - set(BUDGET_LEVELS)
    if unknown_budget:
        raise SystemExit(f"Unknown budget levels: {sorted(unknown_budget)}")

    return frame, temps, temps_max, temps_min


def rating_items(row: pd.Series | dict[str, Any], threshold: int = HIGH_RATING_THRESHOLD) -> list[str]:
    """Fixed-threshold discretisation: one item per rating at or above the cut-off."""
    return [f"{rating}_high" for rating in RATINGS if int(row[rating]) >= threshold]


def best_months(temps: list[float], ideal: float, count: int = 3) -> list[int]:
    """Months whose average temperature is closest to the ideal, sorted by month."""
    ranked = sorted(range(12), key=lambda index: (abs(temps[index] - ideal), index))
    return sorted(month + 1 for month in ranked[:count])


def round_half_up(value: float, digits: int = 6) -> float:
    """Deterministic rounding used by every exporter and the TypeScript port."""
    if value is None or (isinstance(value, float) and math.isnan(value)):
        return 0.0
    factor = 10**digits
    scaled = value * factor
    # Round half away from zero, then normalise -0.0.
    rounded = math.floor(scaled + 0.5) if scaled >= 0 else math.ceil(scaled - 0.5)
    result = rounded / factor
    return 0.0 if result == 0 else result


def write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(payload, indent=2, ensure_ascii=False, allow_nan=False) + "\n",
        encoding="utf-8",
    )
