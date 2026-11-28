# API contract

Base URL: `/api`. Requests and responses are JSON. The API loads `data/processed/*.json` once at
startup and then serves everything from memory.

## Errors

Every error uses one envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input",
    "details": [{ "path": "interests", "message": "Choose at least one interest", "code": "custom" }]
  }
}
```

| Status | Code | When |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR` | Zod rejected the body, query or params |
| `400` | `INVALID_JSON` | Malformed JSON body |
| `403` | `CORS_ORIGIN` | Browser origin is not in `CLIENT_ORIGIN` |
| `404` | `NOT_FOUND` | Unknown route, city, type or climate id |
| `429` | `RATE_LIMITED` | Per-IP rate limit exceeded |
| `500` | `INTERNAL_ERROR` | Unexpected failure (message is generic in production) |

Security and transport middleware: Helmet, explicit CORS allow-list (same-origin always allowed),
`compression`, per-IP rate limits, and structured request logs.

## `GET /api/health`

```json
{
  "status": "ok",
  "uptimeSeconds": 12,
  "version": "1.0.0",
  "timestamp": "2026-11-24T08:00:00.000Z",
  "artifacts": { "cities": 560, "types": 4, "goldenCases": 30, "metricsLoaded": true }
}
```

## `GET /api/meta`

Source of truth for the UI: nine rating definitions, three budget levels, twelve months, four weather
options with ideal temperatures, the four city types, dataset statistics and the model signature
(`algorithm`, `k`, `seed`, `features`, defaults, pinned scikit-learn version, golden-case count).

## `POST /api/recommend`

Body (`.strict()`, unknown keys rejected):

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `interests` | `{ [rating]: 1–5 }` | yes | At least one rating; unknown ratings rejected |
| `budget` | `Budget` \| `Mid-range` \| `Luxury` | no | Adds an asymmetric penalty |
| `month` | integer `1–12` | no | Used with `temp`; without `month`, v2 uses best months |
| `temp` | `hot` \| `warm` \| `mild` \| `cool` | no | Weather preference; triggers v2 climate fit when `engine=v2` |
| `climate` | integer ≥ `-1` | no | Optional DBSCAN climate id; `-1` means “unusual climate”. Off by default |
| `engine` | `"v1"` \| `"v2"` | no | Defaults to `v1` for API callers. The web app always sends `v2`; v2 falls back to v1 ranking when `temp` is not set |
| `n` | integer `1–20` | no | Defaults to `5` |
| `tolerance` | number `0–5` | no | Defaults to `0.3` |

```bash
curl -s http://localhost:4000/api/recommend \
  -H 'Content-Type: application/json' \
  -d '{ "interests": { "beaches": 5, "culture": 5 }, "n": 5 }'
```

Response (abbreviated, real values):

```json
{
  "results": [
    {
      "id": "eb5b5644-d743-4bae-861a-99b1f631f095",
      "city": "Mombasa",
      "country": "Kenya",
      "region": "africa",
      "shortDescription": "Lively markets, stunning beaches, …",
      "latitude": -4.05052,
      "longitude": 39.667169,
      "budgetLevel": "Mid-range",
      "typeId": 3,
      "typeName": "Coastal and island getaways",
      "score": 0.82,
      "tempInMonth": null,
      "rankInType": 0,
      "distOwn": 1.554051,
      "ratings": { "culture": 4, "adventure": 4, "nature": 4, "beaches": 5, "nightlife": 3, "cuisine": 4, "wellness": 3, "urban": 3, "seclusion": 3 },
      "idealDurations": ["One week", "Short trip", "Weekend"],
      "pca": { "x": -0.603364, "y": 1.279059 },
      "breakdown": {
        "totalWeight": 0.5,
        "scoreRaw": 1,
        "interests": { "weight": 0.5, "distance": 0, "raw": 1, "weighted": 0.5 },
        "budget": null,
        "weather": null
      }
    }
  ],
  "typesUsed": [{ "id": 3, "name": "Coastal and island getaways", "quality": 0.94 }],
  "typeQualities": [{ "id": 0, "name": "Wild nature and adventure escapes", "quality": 0.81, "chosen": false }],
  "explanation": {
    "totalWeight": 0.5,
    "tolerance": 0.3,
    "n": 5,
    "bestQuality": 0.94,
    "budgetApplied": false,
    "weatherApplied": false,
    "month": null,
    "temp": null,
    "formula": "score = (interest + budget + weather) / totalWeight"
  },
  "warnings": []
}
```

Behaviour notes:

- `engine` defaults to `v1` on the API for backward compatibility. The TravelMind web app always sends `engine="v2"`. v2 is only active when `temp` is set; otherwise it follows the v1 path.
- v1: `month` or `temp` alone produces a warning and no weather term (unchanged).
- v2 with `temp` and `month`: climate fit uses that month average, as in v1 weather.
- v2 with `temp` and no `month`: climate fit is the mean fit over the city's 3 `bestMonths[temp]`
  from Model 2. The response includes `mode: "best-months"` and per-result `climate.bestMonths`.
- v2 gate keeps the v1 interest-quality type band (`v1Types`); no type-rescue is applied in the shipped TS path. Rescue was evaluated offline in `notebooks/03_fusion_eval.ipynb` and rejected (see model card).
- v2 response adds optional `engine`, `mode`, `gate` and per-result `climate`. v1 responses remain unchanged.
- `climate` hard filter keeps working in both engines.
- Scores are relative to the query, pool and tolerance — not absolute quality.
- Identical inputs always produce identical output (no randomness at request time).

## `GET /api/cities`

| Query | Values | Default |
| --- | --- | --- |
| `region` | `africa`, `asia`, `europe`, `middle_east`, `north_america`, `oceania`, `south_america` | all |
| `budget` | `Budget`, `Mid-range`, `Luxury` | all |
| `type` | slug (`wild-nature`, `lively-culture`, `calm-heritage`, `coastal-island`) or `0`–`3` | all |
| `search` | ≤ 100 chars, accent- and case-insensitive across city/country/region/type/budget/description | — |
| `page` | ≥ 1 | `1` |
| `pageSize` | 1–100 | `24` |
| `sort` | `city`, `country`, `region`, `budget`, `type` | `city` |
| `order` | `asc`, `desc` | `asc` |

Response: `{ items, page, pageSize, total, totalPages }`, where each item is a city summary without
temperature series, margins or PCA noise.

## `GET /api/cities/:id`

Full `City`: ratings, ideal durations, twelve monthly `avg/max/min` temperatures, yearly temperature
statistics, cluster id, distance to its own centroid, boundary margin, unusualness and PCA position.
Returns `404 NOT_FOUND` for unknown ids.

## `GET /api/types`

```json
{
  "typeNames": { "0": "Wild nature and adventure escapes", "...": "..." },
  "types": [
    {
      "id": 0,
      "name": "Wild nature and adventure escapes",
      "size": 101,
      "share": 0.1804,
      "profile": { "culture": 3.1, "adventure": 4.2, "...": "..." },
      "averageBudgetNum": 1,
      "budgetMix": { "Budget": 24, "Mid-range": 53, "Luxury": 24 },
      "averageTempYear": 16.97,
      "typicalCities": [{ "id": "…", "city": "Yangshuo", "country": "China", "distOwn": 0.547934 }]
    }
  ]
}
```

`GET /api/types/:id` accepts a slug or numeric id and returns `{ type, cities }` with the type's full
member list as city summaries.

## `GET /api/climate`

Model 2 overview. The response contains `algorithm`, `params` (`eps`, `minSamples`), `clusters`
(each with 12-point `meanCurve`/`minCurve`/`maxCurve`, size, share, regions and typical cities),
the `noise` summary, the travel-type × climate-type `crosstab`, and a `cities` map keyed by city id
with each city's climate id, name, noise flag, seasonality and best months. The cluster count is
never hard-coded; it is whatever the current artefacts contain.

## `GET /api/climate/:id`

`id` must match `/^-?\d+$/`. Returns `{ cluster, cities }` for one climate type. `-1` returns the
noise cluster (its curves are synthesised from the member cities' temperatures); `abc` returns
`400 VALIDATION_ERROR`, an unknown numeric id returns `404 NOT_FOUND`.

## `GET /api/cities/:id/climate`

```json
{
  "cityId": "…",
  "climateId": 2,
  "climateName": "Warm stable",
  "isNoise": false,
  "seasonality": 8.4,
  "seasonalityNorm": 0.31,
  "bestMonths": { "hot": [6, 7, 8], "warm": [5, 6, 9], "mild": [4, 10, 11], "cool": [1, 2, 12] }
}
```

`bestMonths` follows the same `TEMP_IDEAL` as Model 1 (`hot 29`, `warm 25`, `mild 20`, `cool 12`):
the three months with the smallest absolute difference, sorted by month. Unknown cities return
`404 NOT_FOUND`.

## `GET /api/model/climate-metrics`

The full contents of `climate_metrics.json`: data audit, compact and raw feature sets, K-Means and
Ward rows for `K = 2..8`, the complete DBSCAN grid, the k-distance curve, the pre-registered
selection rule, chosen parameters and reason, fallback attempts, stability ARI, feature-set
comparison, cluster sanity checks, the crosstab with chi-square, and the `climate_golden` cases.

## `GET /api/model/metrics`

Everything the methodology page needs: dataset stats, data-quality audit, K-selection rows for the
final nine-rating feature set, the exploratory 11-feature comparison (K-Means, Ward, GMM), seed
stability (mean ARI `0.946`), PCA variance, the nine-by-nine correlation matrix, rating
distributions, cluster sizes, the honest K-selection note, borderline cities and unusual cities.

## `GET /api/model/projection`

`{ points: ProjectionPoint[], explainedVariance: [0.4767, 0.1944] }` — one point per city with PCA
coordinates, type, region, budget, coordinates and distance to its own centroid.

## `GET /api/model/borderline?limit=10`

Cities with the smallest margin between their own cluster and the next closest, ordered ascending.
`limit` is 1–50 (default 10).

## `GET /api/model/unusual?limit=10`

Cities with the highest isolation-forest anomaly score, ordered descending. `limit` is 1–50
(default 10).
