#!/usr/bin/env python3
"""Export the Model 2 climate artefacts.

This is additive: `export_artifacts.py`, Model 1's labels and the 30 golden cases are
not modified. The script imports Model 1's data parsing and final fit so that the
`cluster_r` labels used in the crosstab are byte-for-byte the shipped ones.

Final climate model (chosen in notebooks/climate_model.ipynb):
  features = mean, range, hot_months, cold_months
  StandardScaler -> DBSCAN(eps=0.35, min_samples=5)
  -> relabel by ascending mean temperature -> CLIMATE_NAMES

The six-feature Set A and the five-feature fallback are documented in
`climate_metrics.json`; neither passes the pre-registered selection rule as well as
the four-feature model.

Run:  python scripts/export_climate.py
"""
from __future__ import annotations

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
from scipy.stats import chi2_contingency
from sklearn.cluster import DBSCAN, AgglomerativeClustering, KMeans
from sklearn.metrics import (
    adjusted_rand_score,
    davies_bouldin_score,
    silhouette_score,
)
from sklearn.neighbors import NearestNeighbors
from sklearn.preprocessing import StandardScaler

sys.path.insert(0, str(Path(__file__).resolve().parent))
from export_artifacts import (  # noqa: E402
    OUT,
    SEED,
    TEMP_IDEAL,
    _round,
    _write,
    fit_final_model,
    load_data,
    monthly,
)

# Final DBSCAN parameters. They are constants on purpose: the notebook chooses them
# once, the export reproduces the exact same labels on every run.
EPS = 0.35
MIN_SAMPLES = 5
FINAL_FEATURES = ["mean", "range", "hot_months", "cold_months"]
CLIMATE_NAMES = {
    0: "Cold-winter continental",
    1: "Mild temperate",
    2: "Warm stable",
}
NOISE_NAME = "Unusual climate"
REGION_KEYS = [
    "africa",
    "asia",
    "europe",
    "middle_east",
    "north_america",
    "oceania",
    "south_america",
]
EPS_GRID = [round(0.30 + 0.05 * index, 2) for index in range(25)]  # 0.30 .. 1.50
MIN_SAMPLES_GRID = [3, 4, 5, 6, 8, 10, 12, 15]
GOLDEN_CITY_NAMES = [
    "Milan",
    "Sydney",
    "Reykjavik",
    "Ottawa",
    "Malé",
    "Mombasa",
    "Quito",
    "Nadi",
]


# --------------------------------------------------------------------- features


def build_climate_features(
    df: pd.DataFrame,
    temps: pd.DataFrame,
    temps_max: pd.DataFrame,
    temps_min: pd.DataFrame,
) -> pd.DataFrame:
    """Set A, the compact hemisphere-independent summaries."""
    average = temps.values
    return pd.DataFrame(
        {
            "mean": average.mean(axis=1),
            "range": average.max(axis=1) - average.min(axis=1),
            "hot_months": (average >= 25).sum(axis=1),
            "cold_months": (average <= 10).sum(axis=1),
            "comfort_months": ((average >= 18) & (average <= 28)).sum(axis=1),
            "diurnal": (temps_max.values - temps_min.values).mean(axis=1),
        },
        index=df.index,
    )


def best_months(curve: np.ndarray) -> dict[str, list[int]]:
    """Three months closest to each TEMP_IDEAL, then sorted by month number."""
    result: dict[str, list[int]] = {}
    for preference, ideal in TEMP_IDEAL.items():
        ordered = sorted(
            range(1, 13),
            key=lambda month: (abs(float(curve[month - 1]) - ideal), month),
        )[:3]
        result[preference] = sorted(int(month) for month in ordered)
    return result


# ---------------------------------------------------------------------- metrics


def comparison_rows(X: np.ndarray, k_range: range = range(2, 9)) -> list[dict[str, Any]]:
    rows = []
    for k in k_range:
        kmeans = KMeans(k, n_init=20, random_state=SEED).fit(X)
        ward = AgglomerativeClustering(k, linkage="ward").fit_predict(X)
        rows.append(
            {
                "k": int(k),
                "kmeansSilhouette": _round(float(silhouette_score(X, kmeans.labels_)), 4),
                "kmeansDaviesBouldin": _round(
                    float(davies_bouldin_score(X, kmeans.labels_)), 4
                ),
                "kmeansInertia": _round(float(kmeans.inertia_), 3),
                "wardSilhouette": _round(float(silhouette_score(X, ward)), 4),
                "wardDaviesBouldin": _round(
                    float(davies_bouldin_score(X, ward)), 4
                ),
            }
        )
    return rows


def dbscan_row(X: np.ndarray, eps: float, min_samples: int) -> dict[str, Any]:
    labels = DBSCAN(eps=float(eps), min_samples=int(min_samples)).fit_predict(X)
    cluster_ids = [int(cluster) for cluster in sorted(set(labels)) if cluster != -1]
    noise = int((labels == -1).sum())
    non_noise = labels != -1
    if len(cluster_ids) >= 2 and int(non_noise.sum()) > len(cluster_ids):
        silhouette = _round(float(silhouette_score(X[non_noise], labels[non_noise])), 4)
    else:
        silhouette = None
    largest = max((int((labels == cluster).sum()) for cluster in cluster_ids), default=0)
    return {
        "eps": round(float(eps), 2),
        "minSamples": int(min_samples),
        "clusters": len(cluster_ids),
        "noise": noise,
        "noiseShare": _round(noise / len(labels), 4),
        "largest": largest,
        "largestShare": _round(largest / len(labels), 4),
        "silhouette": silhouette,
    }


def dbscan_grid(X: np.ndarray) -> list[dict[str, Any]]:
    return [
        dbscan_row(X, eps, min_samples)
        for eps in EPS_GRID
        for min_samples in MIN_SAMPLES_GRID
    ]


def eligible(grid: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The selection rule, applied in one place so the notebook and export agree."""
    passed = [
        row
        for row in grid
        if 3 <= row["clusters"] <= 8
        and row["noiseShare"] <= 0.12
        and row["largestShare"] <= 0.60
        and row["silhouette"] is not None
    ]
    return sorted(
        passed,
        key=lambda row: (-(row["silhouette"] or 0.0), row["noiseShare"]),
    )


def best_kmeans(X: np.ndarray) -> dict[str, Any]:
    rows = comparison_rows(X)
    best = max(rows, key=lambda row: row["kmeansSilhouette"])
    return {
        "bestK": int(best["k"]),
        "silhouette": best["kmeansSilhouette"],
        "daviesBouldin": best["kmeansDaviesBouldin"],
    }


def stability(X: np.ndarray, labels: np.ndarray) -> dict[str, Any]:
    rng = np.random.default_rng(SEED)
    scores = []
    for _ in range(10):
        index = rng.choice(len(X), size=int(0.9 * len(X)), replace=False)
        subsample_labels = DBSCAN(eps=EPS, min_samples=MIN_SAMPLES).fit_predict(X[index])
        scores.append(_round(float(adjusted_rand_score(labels[index], subsample_labels)), 3))
    return {
        "subsamples": 10,
        "fraction": 0.9,
        "scores": scores,
        "mean": _round(float(np.mean(scores)), 3),
        "worst": _round(float(np.min(scores)), 3),
    }


def k_distance(X: np.ndarray, min_samples: int) -> dict[str, Any]:
    neighbours = NearestNeighbors(n_neighbors=min_samples).fit(X)
    distances, _ = neighbours.kneighbors(X)
    curve = np.sort(distances[:, -1])
    quantiles = {
        f"{quantile:g}": _round(float(np.quantile(curve, quantile)), 4)
        for quantile in (0.5, 0.75, 0.9, 0.95, 0.98, 1.0)
    }
    return {
        "minSamples": int(min_samples),
        "distances": [_round(float(value), 4) for value in curve],
        "quantiles": quantiles,
    }


# ------------------------------------------------------------------- artefacts


def cluster_record(
    df: pd.DataFrame,
    temps: pd.DataFrame,
    temps_max: pd.DataFrame,
    temps_min: pd.DataFrame,
    features: pd.DataFrame,
    X: np.ndarray,
    climate_id: int,
) -> dict[str, Any]:
    members = df[df["climate_id"] == climate_id]
    positions = df.index.get_indexer(members.index)
    mask = df["climate_id"].values == climate_id

    mean_curve = temps.values[mask].mean(axis=0)
    min_curve = temps_min.values[mask].mean(axis=0)
    max_curve = temps_max.values[mask].mean(axis=0)

    centroid = X[mask].mean(axis=0)
    distances = np.linalg.norm(X - centroid, axis=1)
    member_distances = pd.Series(distances, index=df.index).loc[members.index]
    typical = members.assign(_distance=member_distances).sort_values(
        ["_distance", "city", "id"]
    ).head(6)

    regions = {
        region: int((members["region"] == region).sum()) for region in REGION_KEYS
    }

    return {
        "id": int(climate_id),
        "name": CLIMATE_NAMES[climate_id],
        "size": int(len(members)),
        "share": _round(len(members) / len(df), 4),
        "meanCurve": [_round(float(value), 2) for value in mean_curve],
        "minCurve": [_round(float(value), 2) for value in min_curve],
        "maxCurve": [_round(float(value), 2) for value in max_curve],
        "avgMean": _round(float(features.loc[members.index, "mean"].mean()), 2),
        "avgRange": _round(float(features.loc[members.index, "range"].mean()), 2),
        "regions": regions,
        "typicalCities": [
            {
                "id": str(row["id"]),
                "city": str(row["city"]),
                "country": str(row["country"]),
            }
            for _, row in typical.iterrows()
        ],
    }


def noise_record(df: pd.DataFrame) -> dict[str, Any]:
    members = df[df["climate_id"] == -1].sort_values(["city", "id"])
    return {
        "size": int(len(members)),
        "share": _round(len(members) / len(df), 4),
        "cities": [
            {
                "id": str(row["id"]),
                "city": str(row["city"]),
                "country": str(row["country"]),
            }
            for _, row in members.iterrows()
        ],
    }


def crosstab_record(df: pd.DataFrame) -> dict[str, Any]:
    travel_types = [0, 1, 2, 3]
    climate_ids = sorted(int(value) for value in df["climate_id"].unique())
    counts = [
        [
            int(((df["cluster_r"] == travel) & (df["climate_id"] == climate)).sum())
            for climate in climate_ids
        ]
        for travel in travel_types
    ]
    row_share = [
        [
            _round(count / sum(row), 4) if sum(row) else 0.0
            for count in row
        ]
        for row in counts
    ]
    chi2, p_value, dof, _expected = chi2_contingency(np.array(counts))
    return {
        "travelTypes": travel_types,
        "climateIds": climate_ids,
        "counts": counts,
        "rowShare": row_share,
        "chiSquare": _round(float(chi2), 2),
        "dof": int(dof),
        "pValue": float(p_value),
    }


def cluster_sanity(df: pd.DataFrame, features: pd.DataFrame) -> list[dict[str, Any]]:
    rows = []
    for climate_id in sorted(int(value) for value in df["climate_id"].unique()):
        members = df[df["climate_id"] == climate_id]
        rows.append(
            {
                "id": climate_id,
                "name": CLIMATE_NAMES.get(climate_id, NOISE_NAME),
                "size": int(len(members)),
                "meanLatitude": _round(float(members["latitude"].mean()), 2),
                "minLatitude": _round(float(members["latitude"].min()), 2),
                "maxLatitude": _round(float(members["latitude"].max()), 2),
                "avgMean": _round(
                    float(features.loc[members.index, "mean"].mean()), 2
                ),
                "avgRange": _round(
                    float(features.loc[members.index, "range"].mean()), 2
                ),
                "regions": {
                    region: int((members["region"] == region).sum())
                    for region in REGION_KEYS
                },
            }
        )
    return rows


def golden_cases(df: pd.DataFrame) -> list[dict[str, Any]]:
    cases = []
    for name in GOLDEN_CITY_NAMES:
        matches = df[df["city"] == name]
        if len(matches) != 1:
            raise SystemExit(
                f"Golden climate city {name!r} matched {len(matches)} rows; expected exactly one."
            )
        row = matches.iloc[0]
        cases.append(
            {
                "cityId": str(row["id"]),
                "city": str(row["city"]),
                "country": str(row["country"]),
                "climateId": int(row["climate_id"]),
                "climateName": str(row["climate_name"]),
                "isNoise": bool(row["climate_id"] == -1),
                "seasonality": _round(float(row["seasonality"]), 2),
                "bestMonths": {
                    preference: [int(month) for month in months]
                    for preference, months in row["best_months"].items()
                },
            }
        )
    return cases


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    df, temps, quality = load_data()
    fit_final_model(df, temps)  # adds cluster_r and re-checks Model 1's sizes

    temps_max = pd.DataFrame(
        df["avg_temp_monthly"].apply(lambda text: monthly(text, "max")).tolist(),
        columns=range(1, 13),
    )
    temps_min = pd.DataFrame(
        df["avg_temp_monthly"].apply(lambda text: monthly(text, "min")).tolist(),
        columns=range(1, 13),
    )
    if temps.isna().any().any() or temps_max.isna().any().any() or temps_min.isna().any().any():
        raise SystemExit("Missing temperatures; climate features cannot be built.")

    climate = build_climate_features(df, temps, temps_max, temps_min)
    X_six = StandardScaler().fit_transform(climate)
    X_final = StandardScaler().fit_transform(climate[FINAL_FEATURES])

    # Documented fallbacks. The grids are small enough to recompute on every export.
    five = climate.drop(columns=["diurnal"])
    X_five = StandardScaler().fit_transform(five)
    grid_six = dbscan_grid(X_six)
    grid_five = dbscan_grid(X_five)
    grid_final = dbscan_grid(X_final)
    passing_six = eligible(grid_six)
    passing_five = eligible(grid_five)
    passing_final = eligible(grid_final)

    if not passing_final:
        raise SystemExit(
            "The final DBSCAN grid has no configuration that passes the selection rule. "
            "Do not ship a climate model silently; re-run the notebook and document the fallback."
        )

    chosen = passing_final[0]
    if (chosen["eps"], chosen["minSamples"]) != (EPS, MIN_SAMPLES):
        raise SystemExit(
            f"Selection rule picked eps={chosen['eps']}, min_samples={chosen['minSamples']} "
            f"but the hard-coded final constants are eps={EPS}, min_samples={MIN_SAMPLES}."
        )

    labels = DBSCAN(eps=EPS, min_samples=MIN_SAMPLES).fit_predict(X_final)
    df["climate_raw"] = labels
    mean_order = (
        df[df["climate_raw"] != -1]
        .groupby("climate_raw")["temp_year"]
        .mean()
        .sort_values()
        .index.tolist()
    )
    relabel = {int(old): new for new, old in enumerate(mean_order)}
    df["climate_id"] = df["climate_raw"].map(lambda value: relabel.get(int(value), -1))
    df["climate_name"] = df["climate_id"].map(
        lambda value: CLIMATE_NAMES.get(int(value), NOISE_NAME)
    )

    n_clusters = int(df.loc[df["climate_id"] != -1, "climate_id"].nunique())
    if n_clusters != len(CLIMATE_NAMES):
        raise SystemExit(
            f"DBSCAN found {n_clusters} clusters but CLIMATE_NAMES has {len(CLIMATE_NAMES)} names. "
            "Update the names after inspecting the centroid curves."
        )
    if set(df.loc[df["climate_id"] != -1, "climate_id"].unique()) != set(CLIMATE_NAMES):
        raise SystemExit("Relabelled climate ids do not match CLIMATE_NAMES keys.")

    df["best_months"] = [
        best_months(temps.values[index]) for index in range(len(df))
    ]
    df["seasonality"] = climate["range"].values
    seasonality_low = float(df["seasonality"].min())
    seasonality_high = float(df["seasonality"].max())
    if seasonality_high == seasonality_low:
        raise SystemExit("Seasonality has zero range; cannot normalise.")
    df["seasonality_norm"] = (df["seasonality"] - seasonality_low) / (
        seasonality_high - seasonality_low
    )

    # Validate every bestMonths list before writing anything.
    for months in df["best_months"]:
        for preference, month_list in months.items():
            if len(month_list) != 3 or len(set(month_list)) != 3:
                raise SystemExit(f"bestMonths[{preference}] is not three distinct months: {month_list}")
            if not all(1 <= month <= 12 for month in month_list):
                raise SystemExit(f"bestMonths[{preference}] is outside 1..12: {month_list}")

    clusters = [
        cluster_record(df, temps, temps_max, temps_min, climate, X_final, climate_id)
        for climate_id in sorted(CLIMATE_NAMES)
    ]
    noise = noise_record(df)
    crosstab = crosstab_record(df)

    generated_at = datetime.now(timezone.utc).isoformat()
    profiles = {
        "generatedAt": generated_at,
        "algorithm": "DBSCAN",
        "params": {"eps": EPS, "minSamples": MIN_SAMPLES},
        "features": FINAL_FEATURES,
        "noiseId": -1,
        "clusters": clusters,
        "noise": noise,
        "crosstab": crosstab,
        "cities": {
            str(row["id"]): {
                "climateId": int(row["climate_id"]),
                "climateName": str(row["climate_name"]),
                "isNoise": bool(row["climate_id"] == -1),
                "seasonality": _round(float(row["seasonality"]), 2),
                "seasonalityNorm": _round(float(row["seasonality_norm"]), 4),
                "bestMonths": {
                    preference: [int(month) for month in months]
                    for preference, months in row["best_months"].items()
                },
            }
            for _, row in df.iterrows()
        },
    }

    # Feature-set comparison: compact six, compact four, raw twelve-month curves.
    raw_features = [f"m{month}" for month in range(1, 13)]
    X_raw = StandardScaler().fit_transform(temps.values)
    best_raw = best_kmeans(X_raw)
    raw_labels = KMeans(
        best_raw["bestK"], n_init=20, random_state=SEED
    ).fit_predict(X_raw)
    hemisphere_mix = []
    for cluster in sorted(set(int(value) for value in raw_labels)):
        mask = raw_labels == cluster
        northern = int((df["latitude"].values[mask] > 0).sum())
        southern = int((df["latitude"].values[mask] < 0).sum())
        hemisphere_mix.append(
            {
                "cluster": cluster,
                "northern": northern,
                "southern": southern,
                "northernShare": _round(northern / max(northern + southern, 1), 4),
            }
        )

    metrics = {
        "generatedAt": generated_at,
        "sklearnVersion": sklearn.__version__,
        "pythonVersion": platform.python_version(),
        "seed": SEED,
        "dataset": {
            "cities": int(len(df)),
            "missingTemperatureCells": 0,
            "yearMeanMin": _round(float(df["temp_year"].min()), 2),
            "yearMeanMax": _round(float(df["temp_year"].max()), 2),
            "citiesBelowMinus5": int((df["temp_year"] < -5).sum()),
            "citiesAbove32": int((df["temp_year"] > 32).sum()),
        },
        "featureSets": {
            "compactSix": {
                "features": [
                    "mean",
                    "range",
                    "hot_months",
                    "cold_months",
                    "comfort_months",
                    "diurnal",
                ],
                "note": "Set A default: hemisphere-independent summaries of the 12 monthly averages.",
            },
            "compactFour": {
                "features": FINAL_FEATURES,
                "note": "Final fallback: drop diurnal and comfort_months after the six-feature grid failed.",
            },
            "rawCurves": {
                "features": raw_features,
                "note": "Set B comparison only: month-aligned curves encode the hemisphere.",
            },
        },
        "kmeansWard": comparison_rows(X_six),
        "dbscanGrid": grid_final,
        "kDistance": k_distance(X_final, MIN_SAMPLES),
        "selectionRule": [
            "3 to 8 clusters (noise excluded)",
            "noise at most 12% of cities",
            "largest cluster at most 60% of cities",
            "highest silhouette on non-noise points among the passing pairs",
        ],
        "chosen": {
            "eps": EPS,
            "minSamples": MIN_SAMPLES,
            "clusters": int(chosen["clusters"]),
            "noise": int(chosen["noise"]),
            "noiseShare": chosen["noiseShare"],
            "largestShare": chosen["largestShare"],
            "silhouette": chosen["silhouette"],
            "reason": (
                "The six-feature Set A has no passing pair (the high-silhouette pairs are 88-97% noise). "
                "Dropping diurnal gives one passing pair (eps=0.40, min_samples=6: 8 clusters, 11.6% noise, "
                "largest 37.3%, silhouette 0.201) but four clusters have fewer than 12 cities. "
                "Dropping diurnal and comfort_months gives three passing pairs; eps=0.35, min_samples=5 "
                "has the best silhouette (0.372), the lowest noise share (6.4%) and the strongest stability "
                "(mean ARI 0.962). It is the final model."
            ),
        },
        "attempts": [
            {
                "name": "Set A: 6 features",
                "features": ["mean", "range", "hot_months", "cold_months", "comfort_months", "diurnal"],
                "passing": len(passing_six),
                "bestPassing": passing_six[0] if passing_six else None,
                "note": "No eligible pair: high-silhouette configurations leave 88-97% of cities as noise; larger eps collapses to one giant cluster.",
            },
            {
                "name": "Drop diurnal: 5 features",
                "features": ["mean", "range", "hot_months", "cold_months", "comfort_months"],
                "passing": len(passing_five),
                "bestPassing": passing_five[0] if passing_five else None,
                "note": "Eligible but weak: 8 clusters, 11.6% noise, silhouette 0.201, four clusters under 12 cities.",
            },
            {
                "name": "Drop diurnal + comfort: 4 features",
                "features": FINAL_FEATURES,
                "passing": len(passing_final),
                "bestPassing": passing_final[0],
                "note": "Final: best silhouette and stability among all passing configurations.",
            },
        ],
        "stability": stability(X_final, labels),
        "featureSetComparison": {
            "compactSix": best_kmeans(X_six),
            "compactFour": best_kmeans(X_final),
            "rawCurves": best_raw,
            "hemisphereMix": hemisphere_mix,
            "note": (
                "Raw curves score slightly higher because month alignment encodes the hemisphere; "
                "compact features deliberately remove that confound so Sydney and Madrid can share a type."
            ),
        },
        "clusterSanity": cluster_sanity(df, climate),
        "crosstab": crosstab,
        "climate_golden": golden_cases(df),
    }

    _write(OUT / "climate_profiles.json", profiles)
    _write(OUT / "climate_metrics.json", metrics)

    print(f"Loaded {len(df)} cities | scikit-learn {sklearn.__version__}")
    print(f"Model 1 guard passed: {df['cluster_r'].value_counts().sort_index().to_dict()}")
    print(
        f"Climate clusters: {[(cluster['id'], cluster['name'], cluster['size']) for cluster in clusters]}"
    )
    print(
        f"Noise: {noise['size']} ({noise['share']:.1%}) | largest share {chosen['largestShare']:.1%} | "
        f"silhouette {chosen['silhouette']:.3f}"
    )
    print(
        f"Stability ARI: mean {metrics['stability']['mean']} | worst {metrics['stability']['worst']}"
    )
    print(f"Chi-square: {crosstab['chiSquare']} (dof {crosstab['dof']}, p {crosstab['pValue']:.3g})")
    print("\nArtefacts written to data/processed/:")
    for name in ["climate_profiles.json", "climate_metrics.json"]:
        path = OUT / name
        print(f"  {name:<26} {path.stat().st_size:>9,} bytes")
    print(f"Climate golden cases: {len(metrics['climate_golden'])}")


# The DBSCAN exporter is archived; it must not overwrite the shipped artefacts.
OUT = Path(__file__).resolve().parents[1] / "reports" / "results" / "archive" / "climate_dbscan"


if __name__ == "__main__":
    main()
