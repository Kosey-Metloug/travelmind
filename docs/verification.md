# Verification report

Run on 2026-12-05 on branch `feat/association-ui` (base `df65697`), against the shipped working
tree. Every number below was produced by the command shown next to it.

## Environment

| Tool | Version |
| --- | --- |
| Node.js | 24.14.1 (project requires `>=20.19`) |
| npm | 11.11.0 |
| Python (clean venv `/tmp/opencode/venv-check`) | 3.12.3 |
| numpy / pandas / scipy | 2.4.6 / 3.0.3 / 1.16.3 |
| mlxtend / matplotlib / Pillow / python-pptx | 0.23.4 / 3.11.0 / 12.3.0 / 1.0.2 |

`pip install -r requirements.txt` succeeded in a fresh virtual environment. The running website is
Node.js only; the Python packages generate artefacts, tests and reports.

## Artefact export

`npm run train:rules` selected **Apriori** with support `0.08`, confidence `0.75` and high-rating
threshold `3` out of 54 tested configurations:

```
Selected: Apriori support=0.08 confidence=0.75 threshold=3
Holdout F1=0.769, coverage=1.000, lift=6.560; full-data rules=11514
```

| Model 1 artefact | Value |
| --- | --- |
| Cities / items | 560 / 12 |
| Holdout precision / recall / F1 | 0.7293 / 0.8123 / 0.7686 |
| Holdout coverage / lift | 1.000 / 6.5596 |
| Frequent itemsets (training / full data) | 1,245 / 1,250 |
| Rules (training / full data) | 10,904 / 11,514 |
| Configurations compared | 54 |

Model 2 (`npm run export:climate-rules`) mines single-antecedent rules over four fixed a-priori
band families:

| Model 2 artefact | Value |
| --- | --- |
| Cities / ratings / budget levels | 560 / 9 / 3 |
| Bands | 4 families, 13 labels |
| Threshold grid | 36 configurations |
| Pairs tested | 156 |
| Rules kept after Benjamini–Hochberg (α = 0.05) | 12 |
| Largest q-value | 0.005045 |
| Coverage | 1.000 |
| Selected support / confidence / lift | 0.15 / 0.60 / 1.10 |
| Bootstrap stability (10 runs) | mean 0.9378, min 0.9167, max 1.0 |

`npm run train:rules` was run twice. The Model 1 artefact hash was identical both times:
`6bac20e08e7cd20cc6f20fe1af0f66baa6c9109479886ac34e2bfff20910e1db`. Exports contain no timestamps,
so committed files are byte-reproducible.

`npm run check:climate-rules` rebuilds Model 2 in memory and compares every field except the
interpreter/package version stamps:

```
Climate validation OK: 12 rules, 156 pairs tested, stability 0.9378, coverage 1.0, matches a fresh export
```

A separate export to `/tmp` took 14.0 s and produced the same SHA-256 as the committed file
(`a1be3776…6d034c`), confirming byte-level reproducibility.

Clean-venv `python scripts/export_climate_rules.py --check`: identical output.

`npm run check:golden` (repository venv, 4m58s) and the same command in the clean venv (4m37s):

```
Golden validation OK: 49 cases
```

## Automated checks

| Command | Result |
| --- | --- |
| `npm run typecheck` | pass (strict client + server, no emit) |
| `npm run lint` | pass, 0 errors, 0 warnings |
| `npm run format:check` | all matched files use Prettier style |
| `npm test` | 30/30 tests in 4 files (17.0 s) |
| `npm run test:rules` | 9/9 Python tests (equivalence, Fisher/BH, stability) |
| `npm run build` | client built in 8.40 s, server ESM 47.82 KB in 54 ms |
| `npm run check:artifacts` | climate export matches a fresh recomputation; 49 golden cases replay |

The client build emits lazy chunks for the heavy views: `CityMap` 157.74 kB (46.41 kB gzip),
`CartesianChart` 76.99 kB (19.39 kB gzip), `RecommendPage` 52.33 kB (15.53 kB gzip). Framework chunk
`index` is 306.99 kB (97.65 kB gzip).

### Python ↔ TypeScript parity

`server/tests/recommend.test.ts` sends every one of the **49** committed golden cases through
`POST /api/recommend` and requires an exact match of city id, score, rule raw score and interest
distance. It passes.

Eight additional scenarios were compared against the Python reference by calling the live API and
`scripts/recommend_rules.py` in the same process:

1. beaches 5 + cuisine 4, Mid-range, June, warm, 5 results
2. nature 5 + adventure 5, no other filter, 5 results
3. culture 5 + nightlife 4, Luxury, December, cool, 8 results
4. wellness 5 + seclusion 4, Budget, March, mild, 5 results
5. urban 5 + cuisine 5, September, hot, 10 results
6. beaches 3 only, 3 results
7. all nine interests at 4, 8 results
8. nature 4 + adventure 3, Mid-range, January, cool, bands mean=mild + range=low, 6 results

All eight matched exactly on ordered ids, scores, `ruleRaw` and `interestDistance`. Example first
scores: 0.999947, 0.999863, 0.988477, 0.915478, 0.999111, 0.6875, 0.918963, 0.95639.

## Forbidden-term audit

The repository-wide grep over every shipped `*.ts`, `*.tsx`, `*.py`, `*.md`, `*.json`, `*.yml`,
`*.yaml`, `*.html`, `*.css` and `*.ipynb` file returns **zero** matches for the retired model names,
selection scores and stored-group vocabulary, with a single allowed exception: the sentence on
`client/src/pages/MethodologyPage.tsx` stating that the earlier approach was explicitly dropped.
No notebook, script, artefact, report or UI label contains the retired vocabulary.

## Browser matrix

Automated with system Google Chrome (headless) against the Vite dev server, using real API responses.
The script checks **7 routes × 3 widths (375, 768, 1280 px) × 2 themes = 42 page loads**:

| Route | Result |
| --- | --- |
| `/` | pass |
| `/recommend` | pass |
| `/climate` | pass |
| `/explore` | pass |
| `/methodology` | pass |
| `/limitations` | pass |
| unknown route (404 page) | pass |

For every load: expected page marker present, exactly one `h1`, exactly one `main`, skip link
present, no page-level horizontal overflow, correct theme class, **0 console errors and 0 page
errors**. The earlier 390 px climate table overflow (21 px) was traced to a grid child without
`min-w-0` and fixed; the 375 px re-run reports 0 px overflow on all six real pages.

Interaction checks in the same browser:

- The landing atlas plots all 560 cities, coloured by fixed mean band; legend counts match the band artefact and the page has no horizontal overflow at 375, 768 or 1280 px.
- Theme toggle switches `html.dark` and persists; mobile menu opens and closes with Escape.
- Climate rules explorer filtered to `mean` + `Culture` returns 14 rows; reset restores 23 rows and
  the heatmap.
- Climate finder with mean `hot` and range `low` returns 147 matching cities, 12 shown, ordered by
  score with the triggering rules.
- Recommender preset Hiker + Mid-range + July + warm + mean=mild + range=low returns 8 of 8 cities;
  each card opens “Why this city?” with 5 fired rules, their support/confidence/lift and matched
  items, plus the climate detail.
- Explore search for `Sao Paulo` updates the URL and returns one card; opening it renders ratings,
  monthly temperatures, four band labels, best months, triggered rules and nearby picks from the
  same mean band.
- Climate filters that cannot match show the explicit warning that bands are a-priori, not learned
  groups.

Screenshots (1280 px desktop, 390 px mobile):

| File | Content |
| --- | --- |
| `docs/screenshots/home-light.png` | landing page, light |
| `docs/screenshots/home-dark.png` | landing page, dark |
| `docs/screenshots/recommend-light.png` | explained recommendations, light |
| `docs/screenshots/recommend-mobile.png` | recommender at 390 px |
| `docs/screenshots/climate-light.png` | bands, rules explorer and heatmap, light |
| `docs/screenshots/climate-dark.png` | climate page, dark |

### Basemap resilience

Leaflet intercepts tile failures and switches provider after three consecutive errors. Verified by
aborting tile requests in Chrome:

| Scenario | Result |
| --- | --- |
| Normal | 16/16 tiles loaded, 24 markers, Esri attribution, 0 console errors |
| Esri blocked | switches to CARTO, 8/8 tiles, 24 markers, CARTO attribution |
| Esri + CARTO blocked | 0 tiles, 24 markers kept, “Basemap unavailable — markers still work.” notice |

The console errors in the two blocked scenarios are the deliberately aborted image requests; no
application error is raised. The production CSP allows only the two tile hosts in `img-src`.

## Production runtime

`NODE_ENV=production PORT=4101 npm start` serves the built SPA and API:

```
GET /api/health -> 200
{"status":"ok","artifacts":{"cities":560,"rules":11514,"climateRules":12,"goldenCases":49}}
GET /climate -> 200 text/html (SPA fallback)
GET /api/cities/points -> 200 (560 points, 137 KB raw / 32 KB gzip)
POST /api/recommend {"wishes":{}} -> 400 VALIDATION_ERROR
```

The production CSP is present and pins `default-src 'self'`, `script-src 'self'`,
`frame-ancestors 'none'` and `img-src` to `server.arcgisonline.com` plus
`*.basemaps.cartocdn.com`. Helmet also emits HSTS, `X-Content-Type-Options` and
`X-Frame-Options`; the API applies a 300/min global limit and a 90/min limit on `/api/recommend`.

`docker build -t travelmind:verify .` succeeded (multi-stage Node 22 Alpine). The container reached
`healthy`, ran as `uid=1000(node)` and served the same counts:

```
{"status":"ok","artifacts":{"cities":560,"rules":11514,"climateRules":12,"goldenCases":49}}
GET /climate -> 200 text/html
```

## Known limits

- Model 1's selected threshold of 3 intentionally fires many rules per city; precision and recall
  are reported instead of hidden.
- Model 2 sees monthly mean temperature only. Rainfall, humidity and wind are not modelled, and
  association is not causation.
- The bands are fixed cut-offs. A different cut-off would change counts and rules; the shipped
  specification is documented in the artefact and on `/methodology`.
