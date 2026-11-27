# TravelMind

**An explainable city recommender built from an unsupervised-learning notebook.**

TravelMind turns nine interest ratings into a live product: 560 real cities are grouped into four
learned travel personas with K-Means, then ranked against your priorities, budget and the weather you
actually want. Every recommendation ships with the maths that produced it.

- **Client:** React 19 + Vite + TypeScript + Tailwind CSS 4, Recharts, Leaflet
- **API:** Express 5 + TypeScript, Zod validation, Helmet, CORS, rate limiting
- **Model:** the notebook's final `recommend_r3` pipeline, ported 1:1 to TypeScript
- **Offline only:** Python regenerates the artefacts; the running site never calls Python

## Screenshots

| Landing, dark | City types, light | Live recommender, mobile |
| --- | --- | --- |
| ![Landing page in dark mode](docs/screenshots/home-dark.png) | ![City types page in light mode](docs/screenshots/types-light.png) | ![Recommender on mobile in dark mode](docs/screenshots/recommend-mobile-dark.png) |

---

## Quick start

Prerequisites: **Node.js ≥ 20.19** (22 LTS recommended) and npm 10+.

```bash
npm install
cp .env.example .env        # optional; sensible defaults are built in
npm run dev                 # API on :4000, Vite on :5173 (proxies /api)
```

Open <http://localhost:5173>. For a production-style run:

```bash
npm run build               # client bundle + bundled API
npm start                   # Express serves the client and API on :4000
```

Open <http://localhost:4000>.

## Repository layout

```
client/          React app (pages, components, charts, map, centralised English copy)
server/          Express API (routes → controllers → services → repositories)
  tests/         Vitest: golden parity + API/validation/CORS/rate-limit suites
shared/          Types and constants imported by both sides
scripts/         Offline Python: artefact export + social image generation
data/raw/        Source CSV (never edited)
data/processed/  Committed runtime artefacts (cities, types, metrics, golden cases)
notebooks/       The original analysis notebook, kept as the modelling record
docs/            Architecture, API contract, model card, build plan
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the API and Vite concurrently with hot reload |
| `npm run build` | Type-checks and builds the client, then bundles the server |
| `npm start` | Starts the production API, serving `client/dist` |
| `npm test` | Runs all server tests (golden parity + API behaviour) |
| `npm run typecheck` | Strict TypeScript across client and server |
| `npm run lint` | ESLint (typescript-eslint, React hooks, Prettier config) |
| `npm run format` / `format:check` | Prettier write / check |
| `npm run export` | Regenerates every artefact from the raw CSV (Python, offline) |
| `npm run verify` | `typecheck` → `lint` → `test` → `build` |

## API

Base path `/api`. All responses are JSON. Errors use `{ "error": { "code", "message", "details"? } }`.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Liveness, uptime, loaded artefact counts |
| `GET` | `/api/meta` | Interests, budget levels, regions, weather options, golden cases |
| `POST` | `/api/recommend` | Ranked recommendations with score breakdown |
| `GET` | `/api/cities` | Paginated, filterable, searchable city list |
| `GET` | `/api/cities/:id` | One city with full ratings, temperatures and PCA position |
| `GET` | `/api/types` | The four cluster profiles, sizes, averages, typical cities |
| `GET` | `/api/types/:id` | One type by slug or numeric id (`0`–`3`) |
| `GET` | `/api/model/metrics` | K selection, algorithm comparison, stability, distributions |
| `GET` | `/api/model/projection` | 2-D PCA projection of all 560 cities |
| `GET` | `/api/model/borderline?limit=10` | Cities closest to a cluster boundary |
| `GET` | `/api/model/unusual?limit=10` | Most atypical cities (isolation forest) |

### Recommendation request

```bash
curl -s http://localhost:4000/api/recommend \
  -H 'Content-Type: application/json' \
  -d '{
    "interests": { "beaches": 5, "cuisine": 4 },
    "budget": "Mid-range",
    "month": 7,
    "temp": "warm",
    "n": 5
  }'
```

- `interests`: 1–5 for any of `culture`, `adventure`, `nature`, `beaches`, `nightlife`, `cuisine`,
  `wellness`, `urban`, `seclusion`. At least one is required.
- `budget`: `Budget` | `Mid-range` | `Luxury` (optional).
- `month` (`1`–`12`) **and** `temp` (`hot` | `warm` | `mild` | `cool`) must be supplied together.
  A lone `month` or `temp` is ignored with a warning, mirroring the notebook.
- `n` (1–20, default 5), `tolerance` (0–5, default 0.3).

The response includes `results[]` with `score`, `tempInMonth`, `distOwn`, `rankInType`, ratings,
ideal durations, PCA coordinates and a `breakdown` of the interest, budget and weather components.

### City list query

`region`, `budget`, `type` (slug or `0`–`3`), `search`, `page`, `pageSize` (≤ 100),
`sort` (`city|country|region|budget|type`), `order` (`asc|desc`).

Search is case- and accent-insensitive, so `sao paulo` finds `Sao Paulo` and `são paulo` finds it too.

## The model

The shipped pipeline is exactly the notebook's final branch:

1. `StandardScaler` on the **nine ratings only**.
2. `KMeans(K=4, n_init=20, random_state=42)`.
3. Human-readable cluster names, centroid profiles and typical cities.
4. `recommend_r3`: within-type quality distance, a tolerance band (default `0.3`), then a weighted
   score combining interests, an asymmetric budget penalty and weather.

Superseded notebook cells (`recommend`, `recommend_r`, `recommend_r2`, the 11-feature clustering)
are **not** used by the product. The exploratory 11-feature comparison is reported on the
methodology page as context only.

### Fidelity

- scikit-learn **1.9.0** reproduces the notebook's stored cluster labels exactly:
  sizes `101 / 192 / 163 / 104`.
- Seed stability: mean ARI `0.946` over resampled seeds.
- `data/processed/golden_cases.json` holds 30 cases with the exact Python outputs.
- `server/tests/recommend.golden.test.ts` compares ids, order, scores, types, temperatures and
  breakdowns (rounded to 6 decimals) on every run.

### An honest K

Silhouette peaks at **K = 2** (`0.293`), not K = 4 (`0.211`). K = 4 is an interpretability and
product decision: four actionable personas, and a lower Davies–Bouldin score than K = 3
(`1.47` vs `1.57`). The app states this trade-off on the methodology and limitations pages instead of
hiding it.

## Offline artefacts and Python

The site loads JSON at startup from `data/processed/`. Regenerate it with:

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
npm run export
```

`scripts/export_artifacts.py` reads `data/raw/Worldwide_Travel_Cities.csv`, reproduces the final
pipeline, and writes:

| File | Contents |
| --- | --- |
| `cities_final.json` | 560 enriched city records (ratings, temperatures, cluster, PCA) |
| `type_profiles.json` | Cluster profiles, sizes, averages, typical and member cities |
| `model_metrics.json` | K selection, algorithm comparison, stability, distributions, outliers |
| `golden_cases.json` | 30 request/response cases straight from Python |

Requirements are pinned, including `scikit-learn==1.9.0`, because cluster boundaries are sensitive
to version changes. The running application has no Python dependency.

## Configuration

Copy `.env.example` to `.env`. Important variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | API port |
| `NODE_ENV` | `development` | Runtime mode |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Comma-separated extra CORS origins |
| `ARTIFACTS_DIR` | `../data/processed` | Artefact directory |
| `CLIENT_DIST` | `../client/dist` | Built client directory |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX` | `60000` / `300` | General API limit |
| `RECOMMEND_RATE_LIMIT_MAX` | `90` | Recommendation endpoint limit |

Same-origin requests are always allowed, so the production server works without CORS configuration.

## Docker

```bash
docker compose up --build
# or
docker build -t travelmind .
docker run --rm -p 4000:4000 travelmind
```

The image is a multi-stage Node 22 build: the client and server are built once, then only production
dependencies, the bundled API, the client assets and `data/processed/` are copied into the runtime
layer. A container health check hits `/api/health`.

## Quality bar

Full evidence is in [`docs/verification.md`](docs/verification.md).

- Strict TypeScript everywhere (`strict`, `noUncheckedIndexedAccess`, no implicit `any`).
- Zod validation on every request body and query string; unknown keys rejected.
- Helmet security headers, explicit CORS allow-list, per-IP rate limiting, structured request logs.
- Centralised error handling with stable error codes and no stack traces in production.
- Accessible UI: skip link, landmark labels, visible focus, labelled controls, keyboard-friendly
  menus, `prefers-reduced-motion` respected.
- Mobile-first responsive layout verified at 375, 768 and 1280 px in light and dark themes.
- Lazy-loaded map and charts, debounced live requests, URL-encoded shareable state.
- Key-free basemaps (Esri, then CARTO) with automatic failover and a graceful notice if both
  are unreachable, so the map degrades without breaking the page.

## Limitations

- Ratings are editorial judgements, not measured facts; there is no ground truth.
- Budget has only three coarse levels and the penalty is a heuristic.
- Weather uses monthly averages, not forecasts, humidity or rainfall.
- Coverage is broad but not exhaustive; smaller towns and islands are missing.
- Scores are relative to the query and tolerance, not objective quality.
- No accounts, history or collaborative filtering: identical inputs give identical outputs.

## Credits

Dataset: *Worldwide Travel Cities* (city ratings, descriptions, monthly temperatures and coordinates).
Map tiles: Esri and CARTO, © OpenStreetMap contributors. Fonts: Fraunces and Manrope (Google Fonts, OFL).

Built as an ML course project at ESI-SBA. For discovery, not booking.
