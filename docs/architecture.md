# Architecture

TravelMind is an npm-workspaces monorepo with one deployable unit: an Express server that serves both
the JSON API and the built React client.

```mermaid
flowchart LR
  subgraph Offline["Offline · Python (not deployed)"]
    CSV[data/raw/Worldwide_Travel_Cities.csv] --> CITY[scripts/export_cities.py]
    CSV --> AR[scripts/association_rules.py]
    CSV --> CR[scripts/export_climate_rules.py]
    CITY --> CITIES[data/processed/cities.json]
    AR --> MODEL[data/processed/association_rules_model.json]
    CR --> CLIMATE[data/processed/climate_model.json]
    CITIES --> GOLD[scripts/recommend_rules.py --golden]
    MODEL --> GOLD
    GOLD --> CASES[data/processed/golden_cases_rules.json]
  end

  subgraph Runtime["Runtime · Node.js"]
    CITIES --> REPO[repositories]
    MODEL --> REPO
    CLIMATE --> REPO
    CASES --> REPO
    REPO --> SVC[services]
    SVC --> CTRL[controllers]
    CTRL --> ROUTES[Express routes + Zod]
    ROUTES --> API[/api/*]
    API --> CLIENT[React SPA]
    CLIENT --> API
  end
```

Two association-rule models are trained offline. Model 1 mines rules over city baskets and powers the
recommender. Model 2 tests fixed climate-band → trait rules and powers the climate pages. The API and
client contain no Python and no learned grouping.

## Server layers

```
server/src/
  app.ts                 middleware + routers + static client + SPA fallback
  index.ts               startup: load artefacts, listen, graceful shutdown
  config/                env parsing, pino logger
  routes/                route table, mounts middleware and controllers
  schemas/               Zod request/query schemas and artefact schemas
  middleware/            validation, rate limits, 404, error handler, request logging
  controllers/           HTTP parsing and response shaping only
  services/              recommender, climate bands/rules/finder, rules metrics, cities, meta
  repositories/          load and index JSON once at startup
  lib/                   errors, text normalisation, formatting, rounding
```

Dependency direction is one way: `routes → controllers → services → repositories`. Services never
touch Express; repositories never touch HTTP. The recommender is a pure function over loaded
artefacts, which is what makes the golden-parity tests possible.

## Request lifecycle

1. Helmet sets security headers; CORS checks the origin (same-origin always allowed).
2. Compression and per-IP rate limits apply (stricter on `POST /api/recommend`).
3. pino-http logs method, path, status and duration with a request id.
4. Zod validates the body/query and rejects unknown keys.
5. The controller calls a service; the service reads from the repository's in-memory indexes.
6. The error handler maps `AppError`, Zod and JSON syntax failures to the stable error envelope.
7. Unknown non-API paths fall back to `index.html` so client-side routes deep-link correctly.

## Recommendation path

`POST /api/recommend` validates the request, applies an optional climate-band filter to the
catalogue, and scores every remaining city:

1. **Interest fit** from the sliders (weight 0.55).
2. **Rule score** from every rule whose antecedent is contained in the city basket and whose
   consequent overlaps the desired items (weight 0.25).
3. **Budget fit** with an asymmetric penalty (weight 0.10).
4. **Weather fit** for the chosen month or the city's three best months (weight 0.10).

Weights are renormalised over the components that apply. The top `n` cities are returned with their
components and the five strongest fired rules. Rule-to-basket matching is precomputed once at startup
and cached, so a request iterates only the rules a city can actually fire.

## Client structure

```
client/src/
  pages/                 Landing, Recommend, Climate, Explore, Methodology, Limitations, 404
  components/
    layout/              header, footer, logo, skip link
    recommend/           interest panel, result cards, score breakdown, radar
    explore/             filters, table, detail panel, temperature chart
    charts/              Recharts radar and supporting charts
    map/                 lazy Leaflet map (Esri/CARTO tiles + fallback)
    ui/                  buttons, cards, skeletons, empty/error states, score ring
  hooks/                 API hooks, debounced value, theme, SEO
  lib/                   API client, URL state, formatting, types
  i18n/en.ts             shared English copy
```

- **Routing:** React Router with six product routes plus a catch-all 404.
- **State:** recommender and explorer state live in URL search params, so every result is shareable
  and back/forward works. Requests are debounced (280 ms).
- **Performance:** the Leaflet map and heavy chart bundles are lazy-loaded per route; Vite splits
  vendor chunks.
- **Theming:** CSS custom properties for light/dark; the initial theme is applied before paint to
  avoid a flash; `prefers-color-scheme` is honoured until the user chooses.
- **Accessibility:** landmarks, skip link, labelled sliders and selects, `aria-expanded` menus,
  keyboard-closable navigation, visible focus rings, reduced-motion support.
- **Copy:** every user-facing string comes from `i18n/en.ts` or the page module.

## Data artefacts

| Artefact | Consumed by |
| --- | --- |
| `cities.json` | city list/detail, recommender pool, climate filter, finder, landing atlas and stats |
| `association_rules_model.json` | recommender rules, `/api/model/rules`, `/api/model/rules-metrics` |
| `climate_model.json` | `/api/climate/bands`, `/api/climate/rules`, city climate, finder, reliability panel |
| `golden_cases_rules.json` | parity tests and `/api/meta` counts |

Artefacts are committed so `npm install && npm run build && npm start` is enough to run the product.
`npm run export:all` regenerates them deterministically from the raw CSV; `npm run check:artifacts`
rebuilds the climate model and compares every field except version stamps, then replays all golden
recommendation cases.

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
