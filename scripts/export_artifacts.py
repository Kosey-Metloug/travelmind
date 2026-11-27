#!/usr/bin/env python3
"""Regenerate every runtime artefact from the raw CSV and the final notebook logic.

The running website never executes Python. This script is the offline bridge between
`notebooks/model.ipynb` and the TypeScript API.

Final pipeline (see notebook cells 24-34, 45-47, 52, 55-56):
  StandardScaler on the 9 ratings -> KMeans(K=4, n_init=20, random_state=42)
  -> type_names_r -> recommend_r3(interests, budget, month, temp, n, tolerance=0.3)

Pinned scikit-learn 1.9.0 reproduces the notebook's stored cluster labels exactly.
Run:  python scripts/export_artifacts.py
"""
from __future__ import annotations

import json
import math
import platform
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import sklearn
from sklearn.cluster import AgglomerativeClustering, KMeans
from sklearn.decomposition import PCA
from sklearn.ensemble import IsolationForest
from sklearn.metrics import adjusted_rand_score, davies_bouldin_score, silhouette_score
from sklearn.mixture import GaussianMixture
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw" / "Worldwide_Travel_Cities.csv"
OUT = ROOT / "data" / "processed"
SEED = 42

RATINGS = [
    "culture",
    "adventure",
    "nature",
    "beaches",
    "nightlife",
    "cuisine",
    "wellness",
    "urban",
    "seclusion",
]
BUDGET_LEVEL = {"Budget": 0, "Mid-range": 1, "Luxury": 2}
TEMP_IDEAL = {"hot": 29, "warm": 25, "mild": 20, "cool": 12}
TYPE_NAMES_R = {
    0: "Wild nature and adventure escapes",
    1: "Lively culture, food and nightlife cities",
    2: "Calm heritage towns",
    3: "Coastal and island getaways",
}
# Guard against a silent scikit-learn version drift. These are the notebook's sizes.
EXPECTED_CLUSTER_SIZES = {0: 101, 1: 192, 2: 163, 3: 104}
SKLEARN_PIN = "1.9.0"


# --------------------------------------------------------------------------- data


def monthly(text: str, stat: str = "avg") -> list[float]:
    """Notebook cell 10, unchanged: 12 values or 12 NaNs."""
    try:
        data = json.loads(text)
        return [float(data[str(m)][stat]) for m in range(1, 13)]
    except Exception:
        return [float("nan")] * 12


def parse_durations(text: str) -> list[str]:
    try:
        value = json.loads(text)
        if isinstance(value, list) and all(isinstance(v, str) for v in value):
            return value
    except Exception:
        pass
    return []


def load_data() -> tuple[pd.DataFrame, pd.DataFrame, dict[str, Any]]:
    if not RAW.exists():
        raise SystemExit(f"Raw dataset not found: {RAW}")

    df = pd.read_csv(RAW).reset_index(drop=True)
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
    missing = required - set(df.columns)
    if missing:
        raise SystemExit(f"Raw dataset is missing columns: {sorted(missing)}")

    temps = pd.DataFrame(
        df["avg_temp_monthly"].apply(monthly).tolist(), columns=range(1, 13)
    )

    invalid_temps = int(temps.isna().any(axis=1).sum())
    invalid_durations = int((~df["ideal_durations"].apply(_is_duration_json)).sum())
    out_of_range = int(
        ((df[RATINGS] < 1) | (df[RATINGS] > 5) | df[RATINGS].isna()).any(axis=1).sum()
    )
    unknown_budget = int((~df["budget_level"].isin(BUDGET_LEVEL)).sum())
    bad_coords = int(
        (
            df["latitude"].isna()
            | df["longitude"].isna()
            | (df["latitude"] < -90)
            | (df["latitude"] > 90)
            | (df["longitude"] < -180)
            | (df["longitude"] > 180)
        ).sum()
    )

    quality = {
        "rows": int(len(df)),
        "columns": int(df.shape[1]),
        "duplicateIds": int(df["id"].duplicated().sum()),
        "duplicateCityCountry": int(df.duplicated(["city", "country"]).sum()),
        "duplicateCityNames": int(df["city"].duplicated().sum()),
        "citiesWithMissingTemperatures": invalid_temps,
        "invalidTemperatureJson": invalid_temps,
        "invalidIdealDurations": invalid_durations,
        "ratingsOutOfRange": out_of_range,
        "unknownBudgetLevels": unknown_budget,
        "invalidCoordinates": bad_coords,
        "missingValues": int(df.isna().sum().sum()),
        "idealDurationVocabulary": dict(
            Counter(
                d
                for text in df["ideal_durations"]
                for d in parse_durations(text)
            )
        ),
        "note": "The raw dataset has no missing values, duplicate ids or invalid JSON.",
    }

    df["budget_num"] = df["budget_level"].map(BUDGET_LEVEL)
    df["temp_year"] = temps.mean(axis=1)
    df["temp_range"] = temps.max(axis=1) - temps.min(axis=1)
    return df, temps, quality


def _is_duration_json(text: str) -> bool:
    try:
        value = json.loads(text)
        return isinstance(value, list) and all(isinstance(v, str) for v in value)
    except Exception:
        return False


# ------------------------------------------------------------------------ model


def fit_final_model(df: pd.DataFrame, temps: pd.DataFrame) -> dict[str, Any]:
    X_r = StandardScaler().fit_transform(df[RATINGS])
    kmeans_r = KMeans(4, n_init=20, random_state=SEED).fit(X_r)
    labels = kmeans_r.labels_
    df["cluster_r"] = labels
    df["type_r"] = df["cluster_r"].map(TYPE_NAMES_R)

    sizes = {int(k): int(v) for k, v in df["cluster_r"].value_counts().sort_index().items()}
    if sizes != EXPECTED_CLUSTER_SIZES:
        raise SystemExit(
            "Cluster labels no longer match the notebook. "
            f"Expected {EXPECTED_CLUSTER_SIZES}, got {sizes}. "
            f"Use scikit-learn=={SKLEARN_PIN} (installed: {sklearn.__version__})."
        )

    dist = kmeans_r.transform(X_r)
    df["dist_own_r"] = dist[np.arange(len(df)), df["cluster_r"].values]
    df["margin_r"] = np.sort(dist, axis=1)[:, 1] - df["dist_own_r"]
    df["unusual_r"] = -IsolationForest(contamination=0.03, random_state=SEED).fit(
        X_r
    ).score_samples(X_r)

    pca2 = PCA(2, random_state=SEED).fit_transform(X_r)
    df["pca_x"] = pca2[:, 0]
    df["pca_y"] = pca2[:, 1]

    profile_r = df.groupby("cluster_r")[RATINGS].mean()
    return {
        "X_r": X_r,
        "kmeans_r": kmeans_r,
        "labels": labels,
        "profile_r": profile_r,
        "dist": dist,
        "pca2": pca2,
    }


def recommend_r3(
    df: pd.DataFrame,
    temps: pd.DataFrame,
    interests: dict[str, int],
    budget: str | None = None,
    month: int | None = None,
    temp: str | None = None,
    n: int = 5,
    tolerance: float = 0.3,
) -> dict[str, Any]:
    """Faithful Python port of notebook cell 45 (kept here as the golden oracle)."""
    if not interests:
        raise ValueError("At least one interest is required")

    squares = 0.0
    for r in interests:
        squares = squares + (df[r] - interests[r]) ** 2
    wish_dist = np.sqrt(squares)

    quality: dict[int, float] = {}
    for c in sorted(df["cluster_r"].unique()):
        members = wish_dist[df["cluster_r"] == c].sort_values()
        position = min(n, len(members)) - 1
        quality[int(c)] = float(members.iloc[position])

    best_quality = min(quality.values())
    chosen = [c for c in quality if quality[c] <= best_quality + tolerance]

    pool = df[df["cluster_r"].isin(chosen)].copy()
    score = pd.Series(0.0, index=pool.index)
    total_weight = 0.0
    budget_parts: pd.Series | None = None
    weather_parts: pd.Series | None = None
    temp_in_month: pd.Series | None = None

    if budget:
        diff = pool["budget_num"] - BUDGET_LEVEL[budget]
        budget_parts = 1 - 0.5 * diff.clip(lower=0) - 0.15 * (-diff).clip(lower=0)
        score = score + budget_parts
        total_weight = total_weight + 1

    if month and temp:
        temp_in_month = temps.loc[pool.index, month].round(1)
        pool["temp_in_month"] = temp_in_month
        weather_parts = (1 - (temp_in_month - TEMP_IDEAL[temp]).abs() / 15).clip(0, 1)
        score = score + weather_parts
        total_weight = total_weight + 1

    distance = wish_dist.loc[pool.index]
    interest_parts = 0.5 * (1 - distance / (4 * np.sqrt(len(interests))))
    score = score + interest_parts
    total_weight = total_weight + 0.5

    pool["score_raw"] = score / total_weight
    pool["score"] = (score / total_weight).round(2)

    # Notebook cell 45: first order, per-type rank, then interleave tied scores.
    pool = pool.sort_values(["score", "dist_own_r"], ascending=[False, True])
    pool["rank_in_type"] = pool.groupby("type_r").cumcount()
    pool = pool.sort_values(
        ["score", "rank_in_type", "dist_own_r"], ascending=[False, True, True]
    )

    top = pool.head(n)
    results = []
    for idx, row in top.iterrows():
        breakdown = {
            "totalWeight": total_weight,
            "scoreRaw": _round(float(row["score_raw"]), 6),
            "interests": {
                "weight": 0.5,
                "distance": _round(float(distance.loc[idx]), 6),
                "raw": _round(float(interest_parts.loc[idx] / 0.5), 6),
                "weighted": _round(float(interest_parts.loc[idx]), 6),
            },
            "budget": None,
            "weather": None,
        }
        if budget_parts is not None:
            diff_value = float(
                pool.loc[idx, "budget_num"] - BUDGET_LEVEL[budget]  # type: ignore[index]
            )
            breakdown["budget"] = {
                "weight": 1.0,
                "diff": diff_value,
                "raw": _round(float(budget_parts.loc[idx]), 6),
                "weighted": _round(float(budget_parts.loc[idx]), 6),
            }
        if weather_parts is not None and temp_in_month is not None and temp is not None:
            breakdown["weather"] = {
                "weight": 1.0,
                "tempInMonth": _round(float(temp_in_month.loc[idx]), 1),
                "ideal": TEMP_IDEAL[temp],
                "raw": _round(float(weather_parts.loc[idx]), 6),
                "weighted": _round(float(weather_parts.loc[idx]), 6),
            }

        results.append(
            {
                "id": str(row["id"]),
                "city": str(row["city"]),
                "country": str(row["country"]),
                "typeId": int(row["cluster_r"]),
                "typeName": str(row["type_r"]),
                "budgetLevel": str(row["budget_level"]),
                "score": float(row["score"]),
                "tempInMonth": (
                    _round(float(row["temp_in_month"]), 1)
                    if "temp_in_month" in row and pd.notna(row["temp_in_month"])
                    else None
                ),
                "rankInType": int(row["rank_in_type"]),
                "distOwn": _round(float(row["dist_own_r"]), 6),
                "breakdown": breakdown,
            }
        )

    return {
        "typesUsed": [
            {"id": c, "name": TYPE_NAMES_R[c], "quality": _round(quality[c], 6)}
            for c in chosen
        ],
        "typeQualities": [
            {
                "id": c,
                "name": TYPE_NAMES_R[c],
                "quality": _round(quality[c], 6),
                "chosen": c in chosen,
            }
            for c in sorted(quality)
        ],
        "results": results,
    }


def _round(value: float, digits: int) -> float:
    if value is None or (isinstance(value, float) and math.isnan(value)):
        return 0.0
    return float(np.round(value, digits))


# --------------------------------------------------------------------- artefacts


def city_record(df: pd.DataFrame, row: pd.Series, temps: pd.DataFrame) -> dict[str, Any]:
    idx = row.name
    return {
        "id": str(row["id"]),
        "city": str(row["city"]),
        "country": str(row["country"]),
        "region": str(row["region"]),
        "shortDescription": str(row["short_description"]),
        "latitude": float(row["latitude"]),
        "longitude": float(row["longitude"]),
        "budgetLevel": str(row["budget_level"]),
        "budgetNum": int(row["budget_num"]),
        "ratings": {r: int(row[r]) for r in RATINGS},
        "idealDurations": parse_durations(str(row["ideal_durations"])),
        "temps": [
            {
                "month": m,
                "avg": _round(float(temps.loc[idx, m]), 2),
                "max": _round(float(temps.loc[idx, m]), 2),
                "min": _round(float(temps.loc[idx, m]), 2),
            }
            for m in range(1, 13)
        ],
        "tempYear": _round(float(row["temp_year"]), 2),
        "tempRange": _round(float(row["temp_range"]), 2),
        "cluster": int(row["cluster_r"]),
        "typeId": int(row["cluster_r"]),
        "typeName": str(row["type_r"]),
        "distOwn": _round(float(row["dist_own_r"]), 6),
        "margin": _round(float(row["margin_r"]), 6),
        "unusual": _round(float(row["unusual_r"]), 6),
        "pca": {"x": _round(float(row["pca_x"]), 6), "y": _round(float(row["pca_y"]), 6)},
    }


def build_cities(df: pd.DataFrame, temps: pd.DataFrame) -> list[dict[str, Any]]:
    records = [city_record(df, row, temps) for _, row in df.iterrows()]
    # The monthly temps need max/min too, which `city_record` above reads from the
    # avg-only DataFrame. Rebuild them from the source JSON for full fidelity.
    for record, (_, row) in zip(records, df.iterrows()):
        try:
            parsed = json.loads(row["avg_temp_monthly"])
            record["temps"] = [
                {
                    "month": m,
                    "avg": _round(float(parsed[str(m)]["avg"]), 2),
                    "max": _round(float(parsed[str(m)]["max"]), 2),
                    "min": _round(float(parsed[str(m)]["min"]), 2),
                }
                for m in range(1, 13)
            ]
        except Exception as exc:  # pragma: no cover - guarded by data quality check
            raise SystemExit(f"Invalid temperatures for {row['city']}: {exc}") from exc
    return records


def build_types(df: pd.DataFrame, profile_r: pd.DataFrame) -> dict[str, Any]:
    types = []
    for c in sorted(TYPE_NAMES_R):
        members = df[df["cluster_r"] == c]
        typical = members.sort_values("dist_own_r").head(6)
        budget_counts = members["budget_level"].value_counts().to_dict()
        types.append(
            {
                "id": c,
                "name": TYPE_NAMES_R[c],
                "size": int(len(members)),
                "share": _round(len(members) / len(df), 4),
                "profile": {
                    r: _round(float(profile_r.loc[c, r]), 3) for r in RATINGS
                },
                "averageBudgetNum": _round(float(members["budget_num"].mean()), 3),
                "budgetMix": {
                    "Budget": int(budget_counts.get("Budget", 0)),
                    "Mid-range": int(budget_counts.get("Mid-range", 0)),
                    "Luxury": int(budget_counts.get("Luxury", 0)),
                },
                "averageTempYear": _round(float(members["temp_year"].mean()), 2),
                "typicalCities": [
                    {
                        "id": str(row["id"]),
                        "city": str(row["city"]),
                        "country": str(row["country"]),
                        "distOwn": _round(float(row["dist_own_r"]), 6),
                    }
                    for _, row in typical.iterrows()
                ],
            }
        )
    return {
        "typeNames": {str(k): v for k, v in TYPE_NAMES_R.items()},
        "types": types,
    }


def evaluate(df: pd.DataFrame, X_r: np.ndarray, labels: np.ndarray) -> dict[str, Any]:
    rows_final = []
    inertias = []
    for k in range(2, 11):
        km = KMeans(k, n_init=10, random_state=SEED)
        km_labels = km.fit_predict(X_r)
        hc = AgglomerativeClustering(k, linkage="ward").fit_predict(X_r)
        inertias.append({"k": k, "inertia": _round(float(km.inertia_), 3)})
        rows_final.append(
            {
                "k": k,
                "kmeansSilhouette": _round(float(silhouette_score(X_r, km_labels)), 3),
                "hierarchicalSilhouette": _round(float(silhouette_score(X_r, hc)), 3),
                "kmeansDaviesBouldin": _round(float(davies_bouldin_score(X_r, km_labels)), 2),
                "hierarchicalDaviesBouldin": _round(float(davies_bouldin_score(X_r, hc)), 2),
                "kmeansInertia": _round(float(km.inertia_), 3),
            }
        )

    # Exploratory comparison from notebook cell 13 (ratings + budget + temp_year).
    X_all = StandardScaler().fit_transform(df[RATINGS + ["budget_num", "temp_year"]])
    rows_all = []
    for k in range(2, 11):
        km = KMeans(k, n_init=10, random_state=SEED).fit(X_all)
        hc = AgglomerativeClustering(k, linkage="ward").fit_predict(X_all)
        gmm = GaussianMixture(k, random_state=SEED).fit(X_all)
        rows_all.append(
            {
                "k": k,
                "kmeansSilhouette": _round(float(silhouette_score(X_all, km.labels_)), 3),
                "hierarchicalSilhouette": _round(float(silhouette_score(X_all, hc)), 3),
                "gmmSilhouette": _round(float(silhouette_score(X_all, gmm.predict(X_all))), 3),
                "kmeansDaviesBouldin": _round(float(davies_bouldin_score(X_all, km.labels_)), 2),
                "hierarchicalDaviesBouldin": _round(float(davies_bouldin_score(X_all, hc)), 2),
                "gmmDaviesBouldin": _round(
                    float(davies_bouldin_score(X_all, gmm.predict(X_all))), 2
                ),
                "gmmBic": int(round(float(gmm.bic(X_all)))),
            }
        )

    seeds = list(range(1, 8))
    ari_scores = [
        _round(float(adjusted_rand_score(labels, KMeans(4, n_init=10, random_state=s).fit_predict(X_r))), 3)
        for s in seeds
    ]

    corr = df[RATINGS].corr().round(2)
    distributions = {
        r: {str(v): int((df[r] == v).sum()) for v in range(1, 6)} for r in RATINGS
    }
    full_pca = PCA().fit(X_r)
    pca2 = PCA(2, random_state=SEED).fit(X_r)

    cluster_sizes = [
        {"id": c, "name": TYPE_NAMES_R[c], "size": int((df["cluster_r"] == c).sum())}
        for c in sorted(TYPE_NAMES_R)
    ]
    borderline = [
        {
            "id": str(row["id"]),
            "city": str(row["city"]),
            "country": str(row["country"]),
            "typeId": int(row["cluster_r"]),
            "typeName": str(row["type_r"]),
            "margin": _round(float(row["margin_r"]), 3),
        }
        for _, row in df.sort_values("margin_r").head(12).iterrows()
    ]
    unusual = [
        {
            "id": str(row["id"]),
            "city": str(row["city"]),
            "country": str(row["country"]),
            "typeId": int(row["cluster_r"]),
            "typeName": str(row["type_r"]),
            "unusual": _round(float(row["unusual_r"]), 3),
        }
        for _, row in df.sort_values("unusual_r", ascending=False).head(12).iterrows()
    ]

    best_sil_row = max(rows_final, key=lambda r: r["kmeansSilhouette"])
    chosen = next(r for r in rows_final if r["k"] == 4)
    return {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "sklearnVersion": sklearn.__version__,
        "pythonVersion": platform.python_version(),
        "seed": SEED,
        "finalFeatureSet": {
            "features": RATINGS,
            "rows": rows_final,
            "inertia": inertias,
            "note": "Final 9-rating feature set. KMeans n_init=10 for evaluation; the shipped model uses n_init=20.",
        },
        "exploratoryAllFeatures": {
            "features": RATINGS + ["budget_num", "temp_year"],
            "rows": rows_all,
            "note": "Notebook cell 13 comparison on 9 ratings + budget + yearly temperature. Superseded by the 9-rating pipeline.",
        },
        "stability": {
            "metric": "Adjusted Rand Index vs seed 42 labels",
            "seeds": seeds,
            "scores": ari_scores,
            "mean": _round(float(np.mean(ari_scores)), 3),
            "worst": _round(float(min(ari_scores)), 3),
        },
        "pca": {
            "explainedVarianceRatio": [
                _round(float(v), 4) for v in full_pca.explained_variance_ratio_
            ],
            "cumulative": [
                _round(float(v), 4) for v in np.cumsum(full_pca.explained_variance_ratio_)
            ],
            "explainedVariance2d": [
                _round(float(v), 4) for v in pca2.explained_variance_ratio_
            ],
        },
        "correlation": {
            "labels": RATINGS,
            "matrix": [[float(corr.loc[a, b]) for b in RATINGS] for a in RATINGS],
        },
        "ratingDistributions": distributions,
        "clusterSizes": cluster_sizes,
        "kSelection": {
            "chosenK": 4,
            "bestSilhouetteK": int(best_sil_row["k"]),
            "bestSilhouette": best_sil_row["kmeansSilhouette"],
            "chosenSilhouette": chosen["kmeansSilhouette"],
            "chosenDaviesBouldin": chosen["kmeansDaviesBouldin"],
            "note": "K=4 is an interpretability/product decision. Silhouette is highest at K=2; K=4 gives four actionable personas and a lower Davies-Bouldin than K=3.",
        },
        "borderline": borderline,
        "unusual": unusual,
    }


GOLDEN_CASES: list[dict[str, Any]] = [
    {
        "name": "notebook-beach-culture",
        "note": "Notebook cell 46/48: beach + culture.",
        "request": {"interests": {"beaches": 5, "culture": 5}},
    },
    {
        "name": "notebook-beach-foodie",
        "note": "Notebook cell 31: beach foodie with budget, July, warm.",
        "request": {
            "interests": {"beaches": 5, "cuisine": 4},
            "budget": "Mid-range",
            "month": 7,
            "temp": "warm",
        },
    },
    {
        "name": "notebook-hiker",
        "note": "Notebook cell 46: hiker.",
        "request": {"interests": {"nature": 5, "adventure": 5}},
    },
    {
        "name": "notebook-city-party",
        "note": "Notebook cell 47: city party.",
        "request": {"interests": {"nightlife": 5, "urban": 5, "cuisine": 4}},
    },
    {
        "name": "notebook-wellness-nature",
        "note": "Notebook cell 55: wellness and nature.",
        "request": {"interests": {"wellness": 5, "nature": 5}},
    },
    {
        "name": "notebook-quiet-beach",
        "note": "Notebook cell 55: quiet beach.",
        "request": {"interests": {"beaches": 5, "seclusion": 5}},
    },
    {
        "name": "notebook-all-rounder",
        "note": "Notebook cell 55: all rounder.",
        "request": {"interests": {"culture": 4, "nature": 4, "cuisine": 4, "beaches": 4}},
    },
    {
        "name": "notebook-only-seclusion",
        "note": "Notebook cell 56: only seclusion.",
        "request": {"interests": {"seclusion": 5}},
    },
    {
        "name": "notebook-only-low-urban",
        "note": "Notebook cell 56: only low urban.",
        "request": {"interests": {"urban": 1}},
    },
    {
        "name": "notebook-nature-high-urban-low",
        "note": "Notebook cell 56: nature high, urban low.",
        "request": {"interests": {"nature": 5, "urban": 1}},
    },
    {
        "name": "notebook-culture-budget",
        "note": "Notebook cell 32: culture with Budget.",
        "request": {"interests": {"culture": 5}, "budget": "Budget"},
    },
    {
        "name": "notebook-hiker-weather",
        "note": "Notebook cell 33: hiker, September, cool.",
        "request": {
            "interests": {"nature": 5, "adventure": 5, "seclusion": 4},
            "month": 9,
            "temp": "cool",
        },
    },
    {
        "name": "notebook-city-party-luxury",
        "note": "Notebook cell 34/39: culture + nightlife + urban, April, mild, Luxury.",
        "request": {
            "interests": {"culture": 5, "nightlife": 4, "urban": 4},
            "budget": "Luxury",
            "month": 4,
            "temp": "mild",
        },
    },
    {
        "name": "notebook-beach-culture-weather",
        "note": "Notebook cell 46: beach + culture with budget, July, warm.",
        "request": {
            "interests": {"beaches": 5, "culture": 5},
            "budget": "Mid-range",
            "month": 7,
            "temp": "warm",
        },
    },
    {
        "name": "tolerance-0.5-beach-culture",
        "note": "Notebook cell 47: tolerance 0.5 adds Calm heritage towns.",
        "request": {"interests": {"beaches": 5, "culture": 5}, "tolerance": 0.5},
    },
    {
        "name": "tolerance-0-beach-culture",
        "note": "Tolerance 0 keeps only types exactly tied with the best quality.",
        "request": {"interests": {"beaches": 5, "culture": 5}, "tolerance": 0},
    },
    {
        "name": "budget-only-budget",
        "note": "Notebook cell 40 interests, Budget.",
        "request": {
            "interests": {"culture": 5, "cuisine": 4, "nightlife": 3},
            "budget": "Budget",
        },
    },
    {
        "name": "budget-only-midrange",
        "note": "Notebook cell 40 interests, Mid-range.",
        "request": {
            "interests": {"culture": 5, "cuisine": 4, "nightlife": 3},
            "budget": "Mid-range",
        },
    },
    {
        "name": "budget-only-luxury",
        "note": "Notebook cell 40 interests, Luxury.",
        "request": {
            "interests": {"culture": 5, "cuisine": 4, "nightlife": 3},
            "budget": "Luxury",
        },
    },
    {
        "name": "weather-warm-january",
        "note": "Notebook cell 40: same interests, January, warm.",
        "request": {"interests": {"nature": 5, "adventure": 4}, "month": 1, "temp": "warm"},
    },
    {
        "name": "weather-warm-july",
        "note": "Notebook cell 40: same interests, July, warm.",
        "request": {"interests": {"nature": 5, "adventure": 4}, "month": 7, "temp": "warm"},
    },
    {
        "name": "foodie-and-culture",
        "note": "Notebook cell 55: foodie and culture.",
        "request": {"interests": {"cuisine": 5, "culture": 5}},
    },
    {
        "name": "quiet-beach-budget-hot",
        "note": "Combined budget + weather + seclusion.",
        "request": {
            "interests": {"beaches": 5, "seclusion": 4},
            "budget": "Budget",
            "month": 2,
            "temp": "hot",
        },
    },
    {
        "name": "urban-nightlife-midrange",
        "note": "Combined budget + weather + nightlife.",
        "request": {
            "interests": {"urban": 5, "nightlife": 5},
            "budget": "Mid-range",
            "month": 8,
            "temp": "warm",
        },
    },
    {
        "name": "all-ratings-low",
        "note": "Edge case: every interest set to 1.",
        "request": {
            "interests": {r: 1 for r in RATINGS},
            "budget": "Budget",
            "month": 1,
            "temp": "cool",
        },
    },
    {
        "name": "all-ratings-high",
        "note": "Edge case: every interest set to 5.",
        "request": {
            "interests": {r: 5 for r in RATINGS},
            "budget": "Luxury",
            "month": 12,
            "temp": "mild",
        },
    },
    {
        "name": "top-ten-culture-cuisine",
        "note": "n=10 rather than the default 5.",
        "request": {"interests": {"culture": 5, "cuisine": 4}, "n": 10},
    },
    {
        "name": "month-without-temp",
        "note": "Notebook ignores weather unless month AND temp are supplied.",
        "request": {"interests": {"culture": 5}, "month": 7},
    },
    {
        "name": "temp-without-month",
        "note": "Notebook ignores weather unless month AND temp are supplied.",
        "request": {"interests": {"culture": 5}, "temp": "warm"},
    },
    {
        "name": "single-low-interest",
        "note": "Edge case: a single low rating.",
        "request": {"interests": {"culture": 1}, "budget": "Luxury"},
    },
]


def build_golden_cases(df: pd.DataFrame, temps: pd.DataFrame) -> dict[str, Any]:
    cases = []
    for case in GOLDEN_CASES:
        request = case["request"]
        result = recommend_r3(
            df,
            temps,
            interests=request["interests"],
            budget=request.get("budget"),
            month=request.get("month"),
            temp=request.get("temp"),
            n=request.get("n", 5),
            tolerance=request.get("tolerance", 0.3),
        )
        normalized = {
            "interests": request["interests"],
            "budget": request.get("budget"),
            "month": request.get("month"),
            "temp": request.get("temp"),
            "n": request.get("n", 5),
            "tolerance": request.get("tolerance", 0.3),
        }
        cases.append(
            {
                "name": case["name"],
                "note": case["note"],
                "request": normalized,
                "expected": result,
            }
        )
    return {
        "generatedBy": "scripts/export_artifacts.py (Python recommend_r3 oracle)",
        "sklearnVersion": sklearn.__version__,
        "defaultTolerance": 0.3,
        "defaultN": 5,
        "caseCount": len(cases),
        "cases": cases,
    }


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    df, temps, quality = load_data()
    model = fit_final_model(df, temps)
    X_r = model["X_r"]
    labels = model["labels"]

    print(f"Loaded {len(df)} cities | scikit-learn {sklearn.__version__}")
    print(f"Cluster sizes: {dict(df['cluster_r'].value_counts().sort_index())}")
    print(f"Stability ARI: {np.mean([adjusted_rand_score(labels, KMeans(4, n_init=10, random_state=s).fit_predict(X_r)) for s in range(1, 8)]):.3f}")

    cities = build_cities(df, temps)
    types = build_types(df, model["profile_r"])
    metrics = evaluate(df, X_r, labels)
    metrics["dataset"] = {
        "cities": int(len(df)),
        "countries": int(df["country"].nunique()),
        "regions": {str(k): int(v) for k, v in df["region"].value_counts().items()},
        "budgetLevels": {str(k): int(v) for k, v in df["budget_level"].value_counts().items()},
        "ratingMeans": {r: _round(float(df[r].mean()), 3) for r in RATINGS},
        "ratingStds": {r: _round(float(df[r].std()), 3) for r in RATINGS},
        "temperature": {
            "yearMean": _round(float(df["temp_year"].mean()), 2),
            "yearMin": _round(float(df["temp_year"].min()), 2),
            "yearMax": _round(float(df["temp_year"].max()), 2),
            "rangeMean": _round(float(df["temp_range"].mean()), 2),
        },
    }
    metrics["dataQuality"] = quality
    golden = build_golden_cases(df, temps)

    _write(OUT / "cities_final.json", cities)
    _write(OUT / "type_profiles.json", types)
    _write(OUT / "model_metrics.json", metrics)
    _write(OUT / "golden_cases.json", golden)

    # Keep the notebook's CSV exports reproducible too.
    final = df[
        [
            "city",
            "country",
            "region",
            "short_description",
            "budget_level",
            "budget_num",
            *RATINGS,
            "cluster_r",
            "type_r",
            "dist_own_r",
        ]
    ].copy()
    for m in range(1, 13):
        final["t" + str(m)] = temps[m].values
    final.to_csv(OUT / "cities_final.csv", index=False)
    df[["city", "country", "region", "budget_level", "cluster_r", "type_r"]].to_csv(
        OUT / "cities_with_types.csv", index=False
    )

    print("\nArtefacts written to data/processed/:")
    for name in [
        "cities_final.json",
        "type_profiles.json",
        "model_metrics.json",
        "golden_cases.json",
        "cities_final.csv",
        "cities_with_types.csv",
    ]:
        path = OUT / name
        print(f"  {name:<24} {path.stat().st_size:>9,} bytes")
    print(f"\nGolden cases: {golden['caseCount']}")
    print(f"KMeans silhouette @k=4: {metrics['finalFeatureSet']['rows'][2]['kmeansSilhouette']}")
    print(f"Davies-Bouldin @k=4: {metrics['finalFeatureSet']['rows'][2]['kmeansDaviesBouldin']}")
    print(f"ARI mean: {metrics['stability']['mean']} | worst: {metrics['stability']['worst']}")


def _write(path: Path, payload: Any) -> None:
    path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2, allow_nan=False) + "\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
