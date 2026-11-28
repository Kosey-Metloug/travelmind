# TravelMind

**An explainable city recommender built from two unsupervised-learning notebooks.**

TravelMind turns nine interest ratings into a live product: 560 real cities are grouped into four
learned travel personas with K-Means (Model 1), then ranked against your priorities, budget and the
weather you actually want. A second model (Model 2) groups the same cities by the shape of their
annual temperature curve with DBSCAN. It tells you **when** to go, and it feeds the weather part of
the ranking. Every recommendation ships with the maths that produced it.

- **Client:** React 19 + Vite + TypeScript + Tailwind CSS 4, Recharts, Leaflet
- **API:** Express 5 + TypeScript, Zod validation, Helmet, CORS, rate limiting
- **Model 1 (interests):** K-Means on nine ratings, ported 1:1 to TypeScript (`recommend_r3`)
- **Model 2 (climate):** DBSCAN on four annual temperature features: climate types, best months,
  seasonality and an "unusual climate" flag
- **Engine v2:** the web app always sends `engine: "v2"`. v2 uses Model 2 data to score weather, so a
  weather preference works even without a month. The API default stays `v1`.
- **Offline only:** Python regenerates the artefacts; the running site never calls Python

## Screenshots

| Landing, dark | City types, light | Live recommender, mobile |
| --- | --- | --- |
| ![Landing page in dark mode](docs/screenshots/home-dark.png) | ![City types page in light mode](docs/screenshots/types-light.png) | ![Recommender on mobile in dark mode](docs/screenshots/recommend-mobile-dark.png) |

| Climate page, light | Recommender with climate labels (engine v2) |
| --- | --- |
| ![Climate page in light mode: Model 2 summary cards (DBSCAN, eps 0.35 and min_samples 5, 3 climate types, 6.4% noise, silhouette 0.372, stability 0.962) and temperature curves for the three climate types](docs/screenshots/climate-page.png) | ![Recommender page showing Biarritz as the top match, with its travel type, budget and Warm stable climate label](docs/screenshots/recommend-v2.png) |

![Climate page in dark mode: Model 2 curves, months × climate heatmap, noise panel and crosstab](docs/screenshots/climate-dark.png)

*Model 2: climate types, annual temperature curves and the travel-type × climate-type crosstab. Each
recommendation also carries its climate label.*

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

---

## Architecture

TravelMind has three layers. Python trains the models and writes JSON. The Express API loads that JSON
once at startup and serves everything from memory. The React client only talks to the API.

```mermaid
flowchart TB
  subgraph offline["Offline · Python, run by hand"]
    CSV[("data/raw/Worldwide_Travel_Cities.csv")]
    E1["export_artifacts.py<br/>Model 1: K-Means, K=4"]
    E2["export_climate.py<br/>Model 2: DBSCAN"]
    E3["export_fusion_golden.py<br/>uses recommend_v2.py"]
    CSV --> E1
    CSV --> E2
    E1 --> A1["cities_final, type_profiles,<br/>model_metrics, golden_cases"]
    E2 --> A2["climate_profiles,<br/>climate_metrics"]
    A1 --> E3
    A2 --> E3
    E3 --> A3["golden_cases_v2"]
  end
  subgraph server["Server · Express + TypeScript"]
    R["repositories<br/>load and validate JSON"]
    S["services<br/>recommender v1 and v2, climate, types"]
    C["controllers and routes<br/>Zod validation"]
    R --> S --> C
  end
  subgraph client["Client · React"]
    P["pages: Recommender, Types,<br/>Climate, Explore, Methodology"]
  end
  A1 --> R
  A2 --> R
  C -->|"/api"| P
```

### What each model is responsible for

| | Model 1 (interests) | Model 2 (climate) |
| --- | --- | --- |
| Learns from | The nine ratings | Four annual temperature features |
| Algorithm | K-Means, K = 4 | DBSCAN, `eps = 0.35`, `min_samples = 5` |
| Output | Travel type (4 personas) | Climate type (3 + "unusual"), best months, seasonality |
| Role in ranking | Decides which types enter the candidate pool | Scores weather (v2), optional filter, labels and explanations |
| Changed by Model 2? | **No.** Same labels, same sizes `101 / 192 / 163 / 104` | n/a |

### How a request flows through v2

```mermaid
flowchart TD
  U["User: interests, budget,<br/>weather, month, climate filter"] --> Q["Client builds request<br/>with engine: v2"]
  Q --> V["POST /api/recommend<br/>Zod validation"]
  V --> T{"Weather preference<br/>(temp) given?"}
  T -->|no| V1["Delegate to v1<br/>identical to the original recommender"]
  T -->|yes| G["Model 1 gate: keep the types whose<br/>n-th best city is closest to your interests"]
  G --> SC["Score every city in the pool<br/>0.5 × interest + budget + climate fit"]
  SC --> M{"Month given?"}
  M -->|yes| F1["Climate fit at that month"]
  M -->|no| F2["Climate fit averaged over the city's<br/>three best months (Model 2)"]
  F1 --> CF
  F2 --> CF["Optional climate-type filter, then rank"]
  V1 --> OUT
  CF --> OUT["Top n cities with score breakdown<br/>and climate label"]
```

---

## How Model 2 influences clustering and recommendation

### Clustering: independent on purpose

Model 2 does **not** change Model 1's clusters. The four travel personas are still learned from the nine
ratings only. Mixing temperature into the same K-Means would blur the personas, and an earlier
exploratory run on ratings, budget and yearly temperature was superseded for that reason. Instead the
two models cluster the same 560 cities from different views, and the app combines them:

- The `/climate` page shows a travel-type × climate-type crosstab. The link between the two is
  strongly non-random (χ² = `71.77`, `p = 6.85 × 10⁻¹²`), so the two views carry related but different
  information.
- `export_climate.py` re-runs the Model 1 size guard, so a library drift in Model 1 fails loudly.

### Recommendation: where climate enters

1. **Climate fit in the score.** v1 compared one month's temperature with one fixed ideal
   (`hot 29`, `warm 25`, `mild 20`, `cool 12 °C`). v2 keeps the same formula,
   `fit = clamp(1 − |t − ideal| / 15, 0, 1)`, but when no month is chosen it averages `fit` over the
   city's three best months for that preference, taken from Model 2. Score:
   `(0.5 × interest + 1 × budget + 1 × climate) ÷ total weight`.
2. **Best months.** Every result can say which months suit the chosen temperature.
3. **Climate-type filter (optional).** Restrict results to one climate type, including
   "Unusual climate" (`-1`). It is applied after type selection and never causes an error: if too few
   cities match, the app says so and offers to clear the filter.
4. **Labels.** Each result shows its climate type and flags unusual climates.

What a request does depends on what you provide:

| You provide | `engine: "v2"` (web app) | `engine: "v1"` (API default) |
| --- | --- | --- |
| No weather | Same as v1 | Original ranking |
| Weather + month | Same ranking as v1 | Original ranking |
| Weather, no month | **New:** climate fit over the three best months | Weather ignored, with a warning |
| Month, no weather | Month ignored, with a warning | Month ignored, with a warning |

### What we tested and rejected

We wanted climate to influence **which types enter the pool**, not only the score. A "joint gate"
(`scripts/recommend_v2.py`) added a type to the pool when its best cities scored well on interests,
budget and climate together. It was evaluated before being adopted, on real data, with acceptance
rules written before the results (`notebooks/03_fusion_eval.ipynb`; reproduce with
`.venv/bin/python scripts/run_fusion_eval.py`; full output in `reports/results/fusion_eval_output.txt`).

| Check | Result |
| --- | --- |
| v2 equals v1 when no weather is given | Pass |
| v2 without the gate equals v1 when weather and month are given | Pass |
| Interest loss at most `0.25` | Pass (`0.033` at tolerance `0.08`) |
| Distinct countries drop at most `0.20` | Pass (`−0.14`) |
| Climate fit gain at least `0.02` (weather + month) | **Fail** (`+0.012`) |

With a month, v1 already scores weather, so the gate had little left to improve and it changed the
pool in 87% of requests. **The gate was rejected and is not in the TypeScript.** The shipped v2 uses
Model 1's own gate. The Python oracle and the notebook keep the experiment as the record.

For weather without a month, v2 without the gate changes the results a lot, and it is a trade-off:

| Weather, no month (100 requests) | v1 | v2 |
| --- | --- | --- |
| Mean climate fit of the top 5 | `0.723` | `0.955` |
| Top 5 within ±3 °C of the ideal | `64.6%` | `100%` |
| Mean interest distance (lower is better) | `1.027` | `1.333` |
| Overlap with v1 (Jaccard) | n/a | `0.164` |

The climate gain is measured on the quantity v2 optimises, so it is expected. The real cost is
`+0.31` interest distance and about `0.16` fewer distinct countries in the top 5. Climate has weight 1
and interests 0.5, as in v1, so a user who picks a temperature gets climate-first results. The
methodology page states this openly.

---

## Using the recommender

- **Interests:** sliders from 1 to 5 for any of the nine ratings, plus presets.
- **Weather and timing:** one control for the temperature you like (Hot, Warm, Mild, Cool) and a
  travel month that unlocks once a weather is chosen. A short sentence under the controls says how
  cities are being ranked, for example "ranking by their three best months for about 25 °C".
- **Climate type (optional filter):** inside a collapsible section, with the number of cities in each
  type. Weather already ranks the cities, so use this only to restrict results.
- **Results:** score ring, climate label, best months, a score breakdown (interests, budget, weather)
  and a radar of your wishes against the city. The state is encoded in the URL, so searches can be
  shared.

---

## Repository layout

```
client/          React app (pages, components, charts, map, centralised English copy)
  components/climate/   Climate curves, months × type heatmap, crosstab, best-months block
server/          Express API (routes → controllers → services → repositories)
  tests/         Vitest: v1 golden parity, v2 golden parity, API, climate, regression suites
shared/          Types and constants imported by both sides (shared/src/climate.ts for Model 2)
scripts/         Offline Python
  export_artifacts.py     Model 1 artefacts (frozen)
  export_climate.py       Model 2 artefacts
  recommend_v2.py         Python oracle for engine v2 (and the rejected gate experiment)
  export_fusion_golden.py Writes golden_cases_v2.json
  run_fusion_eval.py      Runs the fusion evaluation notebook without Jupyter
  generate_og_image.py    Social preview image
data/raw/        Source CSV (never edited)
data/processed/  Committed runtime artefacts (cities, types, climate, metrics, golden cases)
notebooks/       model.ipynb, climate_model.ipynb, 03_fusion_eval.ipynb: the modelling record
reports/         Figures and the fusion evaluation output
docs/            Architecture, API contract, model card, build plan
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the API and Vite concurrently with hot reload |
| `npm run build` | Type-checks and builds the client, then bundles the server |
| `npm start` | Starts the production API, serving `client/dist` |
| `npm test` | Runs all server tests (128 tests in 6 files) |
| `npm run typecheck` | Strict TypeScript across client and server |
| `npm run lint` | ESLint (typescript-eslint, React hooks, Prettier config) |
| `npm run format` / `format:check` | Prettier write / check |
| `npm run export` | Regenerates the Model 1 artefacts from the raw CSV (Python, offline) |
| `npm run export:climate` | Regenerates the two Model 2 climate artefacts (Python, offline) |
| `npm run export:fusion` | Regenerates `golden_cases_v2.json` for v2 parity tests (Python, offline) |
| `npm run verify` | `typecheck` → `lint` → `test` → `build` |

## API

Base path `/api`. All responses are JSON. Errors use `{ "error": { "code", "message", "details"? } }`.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Liveness, uptime, loaded artefact counts |
| `GET` | `/api/meta` | Interests, budget levels, regions, weather options, golden cases |
| `POST` | `/api/recommend` | Ranked recommendations with score breakdown (`engine` v1 or v2) |
| `GET` | `/api/cities` | Paginated, filterable, searchable city list |
| `GET` | `/api/cities/:id` | One city with full ratings, temperatures and PCA position |
| `GET` | `/api/cities/:id/climate` | Climate type, seasonality and best months for one city |
| `GET` | `/api/types` | The four cluster profiles, sizes, averages, typical cities |
| `GET` | `/api/types/:id` | One type by slug or numeric id (`0`–`3`) |
| `GET` | `/api/climate` | Model 2 overview: clusters, curves, noise, crosstab |
| `GET` | `/api/climate/:id` | One climate type (`-1` = "unusual climate") |
| `GET` | `/api/model/metrics` | K selection, algorithm comparison, stability, distributions |
| `GET` | `/api/model/climate-metrics` | DBSCAN grid, k-distance, selection rule, fallbacks, stability |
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
    "temp": "warm",
    "engine": "v2",
    "n": 5
  }'
```

- `interests`: 1–5 for any of `culture`, `adventure`, `nature`, `beaches`, `nightlife`, `cuisine`,
  `wellness`, `urban`, `seclusion`. At least one is required.
- `budget`: `Budget` | `Mid-range` | `Luxury` (optional).
- `temp` (`hot` | `warm` | `mild` | `cool`): the weather you like. `month` (`1`–`12`) is optional and
  only used together with `temp`. With `engine: "v2"`, `temp` alone ranks cities by their three best
  months. With `engine: "v1"`, a lone `temp` is ignored with a warning, as in the notebook. A lone
  `month` is always ignored with a warning.
- `climate` (integer ≥ `-1`, optional) keeps only cities in one DBSCAN climate type; `-1` selects
  the "unusual climate" group. It is off by default and applied after type selection, so requests
  without it are unchanged.
- `engine` (`"v1"` | `"v2"`, default `"v1"`). The web app always sends `"v2"`. v2 without `temp` is
  identical to v1, so existing API users are not affected.
- `n` (1–20, default 5), `tolerance` (0–5, default 0.3).

The response includes `results[]` with `score`, `tempInMonth`, `distOwn`, `rankInType`, ratings,
ideal durations, PCA coordinates and a `breakdown` of the interest, budget and weather components.
v2 responses add the engine, the weather mode and climate details for each result. The exact fields
are in [`docs/api.md`](docs/api.md).

### City list query

`region`, `budget`, `type` (slug or `0`–`3`), `search`, `page`, `pageSize` (≤ 100),
`sort` (`city|country|region|budget|type`), `order` (`asc|desc`).

Search is case- and accent-insensitive, so `sao paulo` finds `Sao Paulo` and `são paulo` finds it too.

---

## The models

### Model 1: travel types (interests)

The shipped pipeline is exactly the notebook's final branch:

1. `StandardScaler` on the **nine ratings only**.
2. `KMeans(K=4, n_init=20, random_state=42)`.
3. Human-readable cluster names, centroid profiles and typical cities.
4. `recommend_r3`: within-type quality distance, a tolerance band (default `0.3`), then a weighted
   score combining interests, an asymmetric budget penalty and weather.

Superseded notebook cells (`recommend`, `recommend_r`, `recommend_r2`, the 11-feature clustering)
are **not** used by the product. The exploratory 11-feature comparison is reported on the
methodology page as context only.

**Fidelity.**

- scikit-learn **1.9.0** reproduces the notebook's stored cluster labels exactly:
  sizes `101 / 192 / 163 / 104`.
- Seed stability: mean ARI `0.946` over resampled seeds.
- `data/processed/golden_cases.json` holds 30 cases with the exact Python outputs, and
  `server/tests/recommend.golden.test.ts` compares ids, order, scores, types, temperatures and
  breakdowns (rounded to 6 decimals) on every run. These 30 cases are unchanged.

**An honest K.** Silhouette peaks at **K = 2** (`0.293`), not K = 4 (`0.211`). K = 4 is an
interpretability and product decision: four actionable personas, and a lower Davies–Bouldin score
than K = 3 (`1.47` vs `1.57`). The app states this trade-off instead of hiding it.

### Model 2: climate types

Model 2 learns from the twelve monthly temperatures that Model 1 ignores. It leaves the four travel
types, `recommend_r3` and the 30 golden cases untouched.

1. **Features.** Four compact, hemisphere-independent features: yearly `mean`, annual `range`,
   `hot_months` (≥ 25 °C) and `cold_months` (≤ 10 °C), scaled with `StandardScaler`. Because they do
   not depend on the calendar, Sydney and Madrid can land in the same type.
2. **Selection rule, fixed before looking at results.** 3–8 clusters, at most 12% noise, largest
   cluster at most 60%, then the best silhouette on non-noise points.
3. **What was tried.** K-Means and Ward for `K = 2..8`, and a full DBSCAN grid (`eps` 0.30–1.50,
   `min_samples` 3–15). The six-feature set had no passing pair (the best silhouettes left 88–97% of
   cities as noise). Dropping `diurnal` gave one weak pair with four tiny clusters. Dropping `diurnal`
   and `comfort_months` gave three passing pairs.
4. **Final model:** DBSCAN `eps = 0.35`, `min_samples = 5`. Three climate types and 36 "unusual
   climate" cities (6.4%), silhouette `0.372`, stability ARI `0.962` (worst `0.923`).

| Climate type | Cities |
| --- | --- |
| Cold-winter continental | 8 |
| Mild temperate | 210 |
| Warm stable | 306 |
| Unusual climate (noise, id `-1`) | 36 |

**Outputs per city:** climate id and name, seasonality (annual range), an "unusual climate" flag and
the three best months for each weather preference (`hot`, `warm`, `mild`, `cool`), using the same
ideals as Model 1 (`29 / 25 / 20 / 12 °C`).

**Honest notes.**

- K-Means on the same four features reaches a higher silhouette (`0.487` at K = 3) than DBSCAN
  (`0.372`). DBSCAN was kept because it needs no K, it flags unusual climates instead of forcing
  them into a cluster, and it passed the rule fixed in advance. The two scores are not directly
  comparable, since DBSCAN's excludes the noise points.
- Raw 12-month curves score slightly higher but encode the hemisphere (a month number means a
  different season in the south), so they were kept as a comparison only.
- The cold-winter cluster has only 8 cities, so it is a thin group.

---

## Offline artefacts and Python

The site loads JSON at startup from `data/processed/`. Regenerate it with:

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
npm run export          # Model 1 artefacts
npm run export:climate  # Model 2 artefacts (re-runs the Model 1 size guard)
npm run export:fusion   # golden_cases_v2.json (v2 parity tests)
```

| File | Contents |
| --- | --- |
| `cities_final.json` | 560 enriched city records (ratings, temperatures, cluster, PCA) |
| `type_profiles.json` | Cluster profiles, sizes, averages, typical and member cities |
| `model_metrics.json` | K selection, algorithm comparison, stability, distributions, outliers |
| `golden_cases.json` | 30 request/response cases for v1, straight from Python |
| `climate_profiles.json` | DBSCAN clusters, curves, noise, crosstab, per-city climate and best months |
| `climate_metrics.json` | Grid, k-distance, selection rule, fallbacks, stability, `climate_golden` |
| `golden_cases_v2.json` | Request/response cases for engine v2, straight from Python |

Requirements are pinned, including `scikit-learn==1.9.0`, because cluster boundaries are sensitive
to version changes. The running application has no Python dependency.

To rerun the fusion evaluation: `.venv/bin/python scripts/run_fusion_eval.py`.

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
- 128 tests: v1 golden parity (30 cases), v2 golden parity (45 cases), API, climate and regression suites.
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
- Climate types describe annual temperature shape only; DBSCAN labels depend on `eps` and
  `min_samples`, and noise is a deliberate flag rather than an error. One climate type has only
  8 cities.
- Choosing a weather without a month makes climate dominate the ranking (weight 1 against 0.5 for
  interests), which costs some interest fit. A gate that lets climate change the candidate types was
  tested and rejected.
- Coverage is broad but not exhaustive; smaller towns and islands are missing.
- Scores are relative to the query and tolerance, not objective quality.
- No accounts, history or collaborative filtering: identical inputs give identical outputs.

## Credits

Dataset: *Worldwide Travel Cities* (city ratings, descriptions, monthly temperatures and coordinates).
Map tiles: Esri and CARTO, © OpenStreetMap contributors. Fonts: Fraunces and Manrope (Google Fonts, OFL).

Built as an ML course project at ESI-SBA. For discovery, not booking.
