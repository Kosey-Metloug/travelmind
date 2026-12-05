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
| `404` | `NOT_FOUND` | Unknown route, city or climate label |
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
  "timestamp": "2026-12-04T21:22:31.125Z",
  "artifacts": { "cities": 560, "rules": 11514, "climateRules": 12, "goldenCases": 49 }
}
```

## `GET /api/meta`

Source of truth for the UI: the nine rating definitions, three budget levels, twelve months, four
weather options with ideal temperatures, seven regions, dataset statistics and the model signature
(algorithm, support, confidence, threshold, rule and itemset counts, 54 sessions, held-out metrics,
golden-case count, and a climate summary).

## `POST /api/recommend`

Body (`.strict()`, unknown keys rejected):

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `interests` | `{ [rating]: 1–5 }` | yes | At least one rating; unknown ratings rejected |
| `budget` | `Budget` \| `Mid-range` \| `Luxury` | no | Adds the asymmetric budget component |
| `month` | integer `1–12` | no | Used only with `temp` |
| `temp` | `hot` \| `warm` \| `mild` \| `cool` | no | Weather preference |
| `climate` | partial `{ mean?, range?, hot_months?, cold_months? }` | no | Every supplied band must match |
| `n` | integer `1–20` | no | Defaults to `5` |

```bash
curl -s http://localhost:4000/api/recommend \
  -H 'Content-Type: application/json' \
  -d '{
    "interests": { "beaches": 5, "cuisine": 4 },
    "budget": "Mid-range",
    "temp": "warm",
    "n": 2
  }'
```

Response (abbreviated, real values):

```json
{
  "results": [
    {
      "rank": 1,
      "id": "0fcdac6c-fddc-43a4-93c5-dd03a6cd75dc",
      "city": "Lagos",
      "country": "Portugal",
      "region": "europe",
      "shortDescription": "Charming cobblestone streets lead to golden beaches…",
      "latitude": 37.102796,
      "longitude": -8.672869,
      "budgetLevel": "Mid-range",
      "score": 0.998169,
      "ratings": {
        "culture": 3, "adventure": 4, "nature": 4, "beaches": 5, "nightlife": 4,
        "cuisine": 4, "wellness": 3, "urban": 3, "seclusion": 3
      },
      "idealDurations": ["Weekend", "One week", "Short trip"],
      "temps": [{ "month": 1, "avg": 14.7, "max": 17, "min": 12.8 }],
      "climate": {
        "bands": { "mean": "mild", "range": "low", "hot_months": "none", "cold_months": "none" },
        "seasonality": 7.3,
        "seasonalityNorm": 0.1825,
        "bestMonths": { "hot": [7, 8, 9], "warm": [7, 8, 9], "mild": [3, 4, 12], "cool": [1, 2, 12] }
      },
      "components": {
        "interests": { "weight": 0.55, "distance": 0, "raw": 1 },
        "rules": { "weight": 0.25, "raw": 0.999789, "fired": 4237 },
        "budget": { "weight": 0.1, "raw": 1 },
        "weather": { "weight": 0.1, "raw": 0.982222, "mode": "best-months", "month": null }
      },
      "firedRules": [
        {
          "antecedent": ["beaches_high", "nightlife_high", "seclusion_high", "urban_high", "wellness_high"],
          "consequent": ["adventure_high", "budget_mid_range", "cuisine_high", "culture_high", "nature_high"],
          "support": 0.080357,
          "confidence": 0.803571,
          "lift": 1.814516,
          "overlap": ["budget_mid_range", "cuisine_high"]
        }
      ],
      "matchedInterests": ["beaches", "cuisine"]
    }
  ],
  "explanation": {
    "n": 2,
    "highRatingThreshold": 3,
    "budgetApplied": true,
    "weatherApplied": true,
    "month": null,
    "temp": "warm",
    "climate": {},
    "totalWeight": 1,
    "formula": "score = sum(weight × component) / sum(weights); components: interests 0.55, rules 0.25, budget 0.10, weather 0.10"
  },
  "warnings": []
}
```

Behaviour notes:

- Weights are renormalised over the components that apply. Interests and rules always apply; budget
  and weather apply only when supplied.
- With `temp` and `month`, the weather component uses that monthly average (`mode: "month"`). With
  `temp` and no month, it averages the fit over the city's three `bestMonths[temp]`
  (`mode: "best-months"`).
- A lone `month` produces a warning and no weather term.
- A climate filter is applied before scoring and returns a warning explaining that the bands are
  a-priori, not learned.
- `firedRules` is capped at five rules, sorted by strength, then confidence, then antecedent and
  consequent. `components.rules.fired` is the total count before the cap.
- Scores are relative to the query and weights, not absolute quality.
- Identical inputs always produce identical output (no randomness at request time).

## `GET /api/cities`

| Query | Values | Default |
| --- | --- | --- |
| `region` | `africa`, `asia`, `europe`, `middle_east`, `north_america`, `oceania`, `south_america` | all |
| `budget` | `Budget`, `Mid-range`, `Luxury` | all |
| `search` | ≤ 100 chars, accent- and case-insensitive across city/country/region/description | — |
| `band` | `mean`, `range`, `hot_months`, `cold_months` | — |
| `bandValue` | the label for that feature, e.g. `mild` | — |
| `page` | ≥ 1 | `1` |
| `pageSize` | 1–100 | `24` |
| `sort` | `city`, `country`, `region`, `budget`, `mean` | `city` |
| `order` | `asc`, `desc` | `asc` |

`band` and `bandValue` must be supplied together. Response:
`{ items, page, pageSize, total, totalPages }`, where each item is a city summary with ratings,
budget, yearly temperature, fixed bands and best months.

## `GET /api/cities/points`

Lightweight coordinates for the landing-page atlas: all cities in one response, no pagination.

```json
{
  "total": 560,
  "points": [
    {
      "id": "c54acf38-3029-496b-8c7a-8343ad82785c",
      "city": "Milan",
      "country": "Italy",
      "region": "europe",
      "latitude": 45.464194,
      "longitude": 9.189635,
      "tempYear": 13.6,
      "bands": { "mean": "mild", "range": "medium", "hot_months": "some", "cold_months": "many" }
    }
  ]
}
```

## `GET /api/cities/:id`

Full city: ratings, ideal durations, twelve monthly `avg/max/min` temperatures, yearly temperature
statistics, fixed climate bands, seasonality and best months. Returns `404 NOT_FOUND` for unknown ids.

## `GET /api/cities/:id/climate`

```json
{
  "cityId": "b5e5c850-d1b7-4e4e-a033-6d3ca99ec5f2",
  "city": "Aarhus",
  "country": "Denmark",
  "region": "europe",
  "bands": { "mean": "cold", "range": "medium", "hot_months": "none", "cold_months": "many" },
  "seasonality": 14.7,
  "bestMonths": { "hot": [6, 7, 8], "warm": [6, 7, 8], "mild": [6, 8, 9], "cool": [4, 10, 11] },
  "temps": [{ "month": 1, "avg": 2.9, "max": 4.8, "min": 0.5 }],
  "rules": [
    {
      "antecedent": { "item": "range=medium", "feature": "range", "label": "medium", "text": "annual range 10 to 24 °C" },
      "consequent": { "kind": "rating", "item": "culture_high", "label": "Culture", "text": "Culture rated 4 or more" },
      "count": 223,
      "support": 0.398214,
      "confidence": 0.79078,
      "lift": 1.20664,
      "leverage": 0.068195,
      "pValue": 0,
      "qValue": 2e-10
    }
  ]
}
```

`bestMonths` follows the shared temperature ideals (hot 28, warm 22, mild 16, cool 9 °C): the three
months with the smallest absolute difference, sorted by month. `rules` contains the kept rules whose
antecedent band belongs to this city. Unknown cities return `404 NOT_FOUND`.

## `GET /api/climate/bands`

```json
{
  "model": "climate_bands_rules",
  "version": 2,
  "dataset": { "cities": 560, "ratings": 9, "budgetLevels": 3 },
  "thresholds": { "hotMonthC": 25, "coldMonthC": 10, "highRatingThreshold": 4, "alpha": 0.05 },
  "features": ["mean", "range", "hot_months", "cold_months"],
  "bands": [
    {
      "feature": "mean",
      "label": "cold",
      "item": "mean=cold",
      "lower": null,
      "upper": 10,
      "text": "yearly mean below 10 °C",
      "count": 71,
      "share": 0.126786
    }
  ]
}
```

A value belongs to a band when `lower ≤ value < upper`; `null` means unbounded. Counts and shares are
computed from the 560-city catalogue.

## `GET /api/climate/rules`

| Query | Values | Default |
| --- | --- | --- |
| `feature` | `mean`, `range`, `hot_months`, `cold_months` | all |
| `label` | a band label such as `mild` | all |
| `consequent` | any rating id or `budget` | all |
| `minLift` | number ≥ 0 | `1` |
| `maxQ` | number 0–1 | `0.05` |
| `sort` | `lift`, `confidence`, `support`, `qValue` | `lift` |
| `order` | `asc`, `desc` | `desc` |
| `page` / `pageSize` | page ≥ 1 / 1–100 | `1` / `20` |

Response: `{ total, page, pageSize, totalPages, items }`. Each item has an antecedent band, a
consequent (rating or budget), count, support, confidence, lift, leverage, p-value and q-value.

## `GET /api/climate/finder`

| Query | Values | Default |
| --- | --- | --- |
| `mean`, `range`, `hot_months`, `cold_months` | band labels | all |
| `month` | 1–12 | — |
| `temp` | `hot`, `warm`, `mild`, `cool` | — |
| `minLift` | number ≥ 0 | `1` |
| `n` | 1–50 | `12` |

Returns `{ results, rules, explanation }`. Each result has the city identity, its bands, a score,
best months, monthly temperatures and the rules that matched its bands. `rules` lists the kept rules
used by the finder; `explanation` echoes the requested bands, month, temperature, total match count
and a plain-language note. The score combines band matches and the lift of the matching rules; ties
break deterministically. When no city matches, `results` is empty and `explanation.total` is `0`.

## `GET /api/model/rules-metrics`

Model 1 parameters, dataset size, held-out selection metrics, the selection criterion and all 54
sessions. Each session reports algorithm, minimum support, minimum confidence, high-rating threshold,
frequent itemsets, rules, coverage, precision, recall, F1 and lift.

## `GET /api/model/rules`

| Query | Values | Default |
| --- | --- | --- |
| `rating` | any rating id | all |
| `minLift` | number ≥ 0 | `1` |
| `sort` | `lift`, `confidence`, `support` | `lift` |
| `order` | `asc`, `desc` | `desc` |
| `page` / `pageSize` | page ≥ 1 / 1–100 | `1` / `20` |

Returns paginated Model 1 rules with antecedent and consequent item arrays, support, confidence and
lift.

## `GET /api/model/climate-metrics`

The full Model 2 evidence: dataset, thresholds, bands and band specification, the 36-configuration
grid, the selected configuration, the Fisher/BH significance summary, bootstrap stability, coverage
and the kept rules. It is the data source for the reliability panel and the methodology page.
