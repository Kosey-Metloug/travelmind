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
| `404` | `NOT_FOUND` | Unknown route, city or type |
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
| `month` | integer `1–12` | no | Requires `temp` |
| `temp` | `hot` \| `warm` \| `mild` \| `cool` | no | Requires `month` |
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

- Only interests you supply receive weight; unset ratings cost nothing.
- `budget` contributes a full weight; one level away halves that component, two levels away zeroes it.
- Weather contributes a full weight and decays linearly from the ideal temperature for `temp`.
- `month` or `temp` alone produces a warning and no weather term.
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
