# Verification report

Run on 2026-11-25 against the final build.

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

## Automated checks

| Command | Result |
| --- | --- |
| `npm run typecheck` | pass (strict, client + server) |
| `npm run lint` | 0 errors, 0 warnings |
| `npm test` | 63/63 tests in 2 files |
| `npm run build` | client 11.6 s, server ESM 139 ms |
| `npm run format:check` | pass |

Golden parity covers 30 Python-generated cases: exact ids, order, scores, type assignment,
temperatures and breakdowns rounded to six decimals.

## Notebook examples

| Request | API result | Python oracle |
| --- | --- | --- |
| beaches 5, culture 5 | Mombasa, Cartagena, Antalya, San Juan, Zanzibar Town | identical |
| nature 5, adventure 5 | Livingstone, Ushuaia, Namibia, Iguazu Falls, Maun | identical |
| beaches 5, cuisine 4, Mid-range, July, warm | Mombasa, Puerto Vallarta, Algarve, Vilamoura, Menorca | identical |

## Browser matrix

7 routes × 3 widths (375 / 768 / 1280) = 21 page loads, in light and dark themes.

- 0 console errors, 0 failed network requests.
- No page-level horizontal overflow (`scrollWidth === clientWidth`) at every width.
- One `h1` and one `main` landmark per page; skip link present; all controls labelled.
- Lazy map and charts load on demand; Leaflet tiles load without CSP violations.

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
`docs/screenshots/recommend-mobile-dark.png`.
