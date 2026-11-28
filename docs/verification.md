# Verification report

Run on 2026-11-28 against the final build.

## Artefact export

`npm run export` (Python 3.14.6, scikit-learn 1.9.0):

```
Loaded 560 cities | scikit-learn 1.9.0
Cluster sizes: {0: 101, 1: 192, 2: 163, 3: 104}
Stability ARI: 0.946
Golden cases: 30
KMeans silhouette @k=4: 0.211
Davies-Bouldin @k=4: 1.47
ARI mean: 0.946 | worst: 0.775
```

`npm run export:climate` (same environment, run after `npm run export`):

```
Model 1 guard passed: {0: 101, 1: 192, 2: 163, 3: 104}
Climate clusters: [(0, 'Cold-winter continental', 8), (1, 'Mild temperate', 210), (2, 'Warm stable', 306)]
Noise: 36 (6.4%) | largest share 54.6% | silhouette 0.372
Stability ARI: mean 0.962 | worst 0.923
Chi-square: 71.77 (dof 9, p 6.85e-12)
Climate golden cases: 8
```

Both climate files were regenerated twice and compared after removing `generatedAt`: byte-identical.
All 560 city ids appear exactly once, every curve has 12 points, and every `bestMonths` list has
three distinct months in 1–12.

## Automated checks

| Command | Result |
| --- | --- |
| `npm run typecheck` | pass (strict, client + server) |
| `npm run lint` | 0 errors, 0 warnings |
| `npm test` | 73/73 tests in 3 files |
| `npm run build` | client 2.1 s, server ESM 16 ms |
| `npm run format:check` | pass |

Golden parity covers 30 Python-generated Model 1 cases: exact ids, order, scores, type assignment,
temperatures and breakdowns rounded to six decimals. The 10 climate tests cover cluster totals,
`-1` noise detail, `400`/`404` validation, city climate, unchanged requests without a filter,
filtered requests, and the 8 `climate_golden` cases.

## Notebook examples

| Request | API result | Python oracle |
| --- | --- | --- |
| beaches 5, culture 5 | Mombasa, Cartagena, Antalya, San Juan, Zanzibar Town | identical |
| nature 5, adventure 5 | Livingstone, Ushuaia, Namibia, Iguazu Falls, Maun | identical |
| beaches 5, cuisine 4, Mid-range, July, warm | Mombasa, Puerto Vallarta, Algarve, Vilamoura, Menorca | identical |

## Browser matrix

The existing seven routes retain the earlier 21-page-load matrix (375 / 768 / 1280, light and dark):
0 console errors, 0 failed requests, no page-level horizontal overflow, one `h1`/`main` per page.
The new `/climate` route reuses the same layout primitives and was smoke-tested in the production
build:

- Three cluster cards with 12-month mean curves and min–max bands; the months × climate heatmap is
  a real table with a caption and row/column headers; the 36 noise cities link to their records.
- Typical cities and the travel-type × climate-type crosstab render; the Model 2 section appears on
  `/methodology` with the K-Means/Ward chart, k-distance plot, DBSCAN grid and fallback table.
- City detail shows the climate type, four best-month rows and seasonality; a noise city
  (Akureyri) is labelled “Unusual climate” in grey with a “DBSCAN noise” badge.
- Recommender with `climate=2`: all five results are “Warm stable” and show the months that fit
  the chosen temperature. A filter with no matches shows the server warning and a
  “Clear climate filter” action.
- No console errors on `/climate`, `/explore?city=…`, `/methodology` or `/recommend`; both light and
  dark themes were checked on `/climate`.

Interaction smoke tests: recommender presets, weather + budget URL state, result count, map
mode toggle, explorer search / type filter / region filter / sort / detail dialog, types →
explore link, theme toggle persistence, mobile menu open + Escape, 404 fallback.

### Basemap resilience

The map never depends on a single tile host. Providers are tried in order and the client
switches automatically after three consecutive tile failures from the active provider:

| Scenario | Result |
| --- | --- |
| Normal (Esri light/dark canvas) | 24/24 tiles, labels overlay, 10 markers, 0 console errors |
| Esri blocked (`arcgisonline.com`) | switched to CARTO, 12/12 tiles, attribution updated |
| Esri + CARTO blocked | markers kept, inline "basemap unavailable" notice, no crash |
| Production CSP (`NODE_ENV=production`) | `img-src` allows both hosts; no violation reports |

Dark mode uses each provider's native dark basemap; Esri's dark label overlay is inverted in
CSS because that reference layer ships dark text. The OpenStreetMap tile server is deliberately
not used: it returns `403 Access blocked` for unregistered browser apps.

## Production runtime

- `npm start` serves the SPA and API on `:4000`; `/api/health` reports 560 cities, 4 types,
  30 golden cases and loaded metrics.
- `docker build` succeeds; the container runs as the unprivileged `node` user, the health check
  reaches `healthy`, and production CSP allows the external theme bootstrap and map tiles with
  no console violations.
- `npm run dev` serves Vite on `:5173` and proxies `/api` to `:4000`.

Screenshots: `docs/screenshots/home-dark.png`, `docs/screenshots/types-light.png`,
`docs/screenshots/recommend-mobile-dark.png`, `docs/screenshots/climate-dark.png`.
