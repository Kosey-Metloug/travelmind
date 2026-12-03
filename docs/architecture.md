# Architecture

TravelMind is an npm-workspaces monorepo with one deployable unit: an Express server that serves both
the JSON API and the built React client.

```mermaid
flowchart LR
  subgraph Offline["Offline · Python (not deployed)"]
    CSV[data/raw/Worldwide_Travel_Cities.csv] --> AR[scripts/association_rules.py]
    NB[notebooks/model.ipynb] --> AR
    AR --> MODEL[data/processed/association_rules_model.json]
    AR --> REPORT[report, charts and presentation]
    CSV --> EXP[scripts/export_artifacts.py]
    CSV --> CEXP[scripts/export_climate.py]
    CNB[notebooks/climate_model.ipynb] -. defines .-> CEXP
    EXP --> ART[existing API artefacts]
    CEXP --> CART[data/processed/climate_*.json]
  end

  subgraph Runtime["Runtime · Node.js"]
    ART --> REPO[repositories]
    CART --> REPO
    REPO --> SVC[services]
    SVC --> CTRL[controllers]
    CTRL --> ROUTES[Express routes + Zod]
    ROUTES --> API[/api/*]
    API --> CLIENT[React SPA]
    CLIENT --> API
  end
```

The association-rule notebook and offline model are the final ML work. The currently integrated
API and client are unchanged pending the API-compatible recommendation function; the existing
artefact exporters remain only to support that runtime during the transition.

## Server layers

```
server/src/
  app.ts                 middleware + routers + static client + SPA fallback
  index.ts               startup: load artefacts, listen, graceful shutdown
  config/                env parsing, pino logger
  routes/                route table, mounts middleware and controllers
  schemas/               Zod request/query schemas
  middleware/            validation, rate limits, 404, error handler, request logging
  controllers/           HTTP parsing and response shaping only
  services/              recommend v1/v2, city filtering, type profiles, metrics, climate
  repositories/          load and index JSON once at startup (Model 1 and climate caches)
  lib/                   errors, text normalisation, formatting, TS port of notebook math
```

Dependency direction is one way: `routes → controllers → services → repositories`. Services never
touch Express; repositories never touch HTTP. The recommender is a pure function over loaded
artefacts, which is what makes the golden-parity tests possible.

## Request lifecycle

1. Helmet sets security headers; CORS checks the origin (same-origin always allowed).
2. Compression and per-IP rate limits apply (stricter on `POST /api/recommend`).
3. pino-http logs method, path, status and duration with a request id.
4. Zod validates the body/query and strips or rejects unknown keys.
5. The controller calls a service; the service reads from the repository's in-memory indexes.
6. The error handler maps `AppError`, Zod and JSON syntax failures to the stable error envelope.
7. Unknown non-API paths fall back to `index.html` so client-side routes deep-link correctly.

## Client structure

```
client/src/
  pages/                 Landing, Recommend, Types, Climate, Explore, Methodology, Limitations, 404
  components/
    layout/              header, footer, logo, skip link
    recommend/           interest panel, result cards, score breakdown, type quality
    explore/             filters, scatter, table, detail panel
    climate/             climate curves, month heatmap, crosstab, best-months block
    charts/              Recharts radar and supporting charts
    map/                 lazy Leaflet map (Esri/CARTO tiles + fallback)
    methodology/         K selection, stability, distribution, correlation, climate charts
    ui/                  buttons, cards, skeletons, empty/error states, score ring
  hooks/                 API hooks, debounced value, theme, SEO
  lib/                   API client, URL state, formatting, types
  i18n/en.ts             all English copy in one place
```

- **Routing:** React Router with seven product routes plus a catch-all 404.
- **State:** recommender and explorer state live in URL search params, so every result is shareable
  and back/forward works. Requests are debounced (280 ms).
- **Performance:** the Leaflet map and heavy chart bundles are lazy-loaded per route; Vite splits
  vendor chunks.
- **Theming:** CSS custom properties for light/dark; initial theme applied inline before paint to
  avoid a flash; `prefers-color-scheme` is honoured until the user chooses.
- **Accessibility:** landmarks, skip link, labelled sliders and selects, `aria-expanded` menus,
  keyboard-closable navigation, visible focus rings, reduced-motion support.
- **Copy:** every user-facing string comes from `i18n/en.ts`.

## Data artefacts

| Artefact | Consumed by |
| --- | --- |
| `cities_final.json` | city list/detail, projections, borderline/unusual, recommender pool |
| `type_profiles.json` | types pages, landing personas, type-quality panel |
| `model_metrics.json` | methodology charts, limitations, health metadata |
| `climate_profiles.json` | climate page, per-city climate block, recommender filter |
| `climate_metrics.json` | Model 2 methodology section and `climate_golden` tests |
| `golden_cases.json` | parity tests and `/api/meta` counts |

Artefacts are committed so `npm install && npm run build && npm start` is enough to run the product.
`npm run export` regenerates Model 1 deterministically from the raw CSV with pinned scikit-learn
1.9.0; `npm run export:climate` regenerates the two climate artefacts and re-runs the Model 1 size
guard before writing anything.

## Deployment

```
Docker multi-stage
  build:   node:22-alpine + npm ci + npm run build
  runtime: node:22-alpine + production server deps + server/dist + client/dist + data/processed
           USER node, PORT 4000, HEALTHCHECK /api/health
```

In development, `npm run dev` starts the API on `:4000` and Vite on `:5173` with an `/api` proxy. In
production, Express serves the hashed client assets with long-lived immutable caching and a
no-cache `index.html`, keeping deployment to a single container behind any reverse proxy.
