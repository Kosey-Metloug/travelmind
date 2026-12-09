# TravelMind

**Two explainable association-rule models for city recommendations.**

TravelMind recommends cities from explicit interests, budget and weather, and explains every result
with the rules that fired. A second model describes each city's climate with four fixed a-priori
bands and tests band → interest associations. Nothing is grouped by a learned partition: every label
is either a fixed threshold or a mined rule with support, confidence, lift and a corrected p-value.

**Live demo:** <https://travelmind-5vv1.onrender.com> — free Render instance, so the first request
after a pause can take a few seconds.

- **Client:** React 19 + Vite + TypeScript + Tailwind CSS 4, Recharts, Leaflet
- **API:** Express 5 + TypeScript, Zod validation, Helmet, CORS, rate limiting
- **Model 1:** Apriori / FP-Growth over city baskets, 54 configurations, selected by held-out F1
- **Model 2:** single-antecedent climate-band rules, Fisher exact tests, Benjamini-Hochberg FDR,
  bootstrap Jaccard stability
- **Offline:** pinned Python (numpy, pandas, scipy, mlxtend); outputs are committed JSON, figures,
  a Markdown report and a PowerPoint deck
- **Runtime:** a TypeScript port of Model 1, checked against 49 Python golden cases on every test run

## Screenshots

| Landing, dark | Recommender, light |
| --- | --- |
| ![Landing page in dark mode](docs/screenshots/home-dark.png) | ![Recommender page with interest sliders, weather and climate filters and explained results](docs/screenshots/recommend-light.png) |

| Climate model, light | Recommender, mobile |
| --- | --- |
| ![Climate page with fixed bands, rules explorer and reliability panel](docs/screenshots/climate-light.png) | ![Recommender at 390 px](docs/screenshots/recommend-mobile.png) |

![Climate model in dark mode](docs/screenshots/climate-dark.png)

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

Python is only needed to regenerate the committed artefacts. The running application never imports
Python.

---

## Architecture

TravelMind has three layers. Python trains both models and writes JSON. The Express API loads that
JSON once at startup and serves everything from memory. The React client only talks to the API.

```mermaid
flowchart TB
  subgraph offline["Offline · Python, run by hand"]
    CSV[("data/raw/Worldwide_Travel_Cities.csv")]
    C["export_cities.py<br/>catalogue + fixed bands"]
    M1["association_rules.py<br/>Model 1: Apriori / FP-Growth"]
    M2["export_climate_rules.py<br/>Model 2: band → trait rules"]
    G["recommend_rules.py --golden<br/>49 reference cases"]
    CSV --> C
    CSV --> M1
    CSV --> M2
    C --> G
    M1 --> G
    C --> A1["cities.json"]
    M1 --> A2["association_rules_model.json"]
    M2 --> A3["climate_model.json"]
    G --> A4["golden_cases_rules.json"]
  end
  subgraph server["Server · Express + TypeScript"]
    R["repositories<br/>load and validate JSON"]
    S["services<br/>recommender, climate, rules, cities"]
    V["controllers and routes<br/>Zod validation"]
    R --> S --> V
  end
  subgraph client["Client · React"]
    P["pages: Landing, Recommender,<br/>Climate, Explore, Methodology, Limits"]
  end
  A1 --> R
  A2 --> R
  A3 --> R
  A4 --> R
  V -->|"/api"| P
```

### What each model is responsible for

| | Model 1 (recommendation) | Model 2 (climate) |
| --- | --- | --- |
| Learns from | Nine editorial ratings plus one budget level | Four temperature summaries |
| Method | Apriori / FP-Growth association rules | Single-antecedent band → trait rules |
| Output | Rules such as `{culture_high, cuisine_high} → {urban_high}` | Rules such as `range=low → nature_high` |
| Role | Scores each city from the rules it fires | Explains, filters and finds cities by climate |
| Selection | 54 configurations, held-out F1 | 36 configurations, bootstrap Jaccard stability |
| Significance | Held-out precision, recall, F1, coverage, lift | Fisher exact one-sided greater, BH FDR |

### How a recommendation is built

```mermaid
flowchart TD
  U["Interests, budget, weather, month,<br/>optional climate bands"] --> V["POST /api/recommend<br/>Zod validation"]
  V --> F["Optional band filter<br/>on the catalogue"]
  F --> C["For every city: interest fit,<br/>fired rules, budget fit, weather fit"]
  C --> W["Weighted mean over the components<br/>that apply"]
  W --> R["Sort, round, return top n<br/>with the fired rules"]
```

The four components are:

- **Interests — weight 0.55.** Normalised Euclidean distance over the sliders you set:
  `raw = clamp(1 − distance / (4 × √k))`, where `k` is the number of sliders.
- **Rules — weight 0.25.** For every rule whose antecedent is contained in the city basket and whose
  consequent overlaps your desired items:
  `sum(confidence × lift × overlap) / (1 + sum(confidence × lift × overlap))`.
- **Budget — weight 0.10.** Asymmetric: `0.10` per level below your choice, `0.30` per level above.
- **Weather — weight 0.10.** `clamp(1 − |temperature − ideal| / 15)`. With a month, the monthly
  average is used; without one, the fit is averaged over the city's three best months for that
  preference. Ideals: hot 28 °C, warm 22 °C, mild 16 °C, cool 9 °C.

Weights are renormalised over the components that apply, so a request without budget or weather does
not dilute the interest and rule scores. Ties break on score, rule score, interest distance, city name,
then id. Numbers are rounded half away from zero, matching the Python reference.

---

## Model 1 — association rules for city traits

Each city is one transaction (basket). Items are the nine `*_high` rating traits at or above the
selected high-rating threshold, plus exactly one categorical budget item. A rule `X → Y` is read as
"cities with X also tend to have Y".

- **Support** = `count(X and Y) / cities`.
- **Confidence** = `support(X and Y) / support(X)`.
- **Lift** = `confidence(X → Y) / support(Y)`; above 1 means positive association, below 1 negative.

### Training and selection

The pipeline splits the 560 cities reproducibly into 80% training and 20% holdout (seed 42), then
runs **54 sessions**: two algorithms (Apriori, FP-Growth) × three minimum supports
(`0.03 / 0.05 / 0.08`) × three minimum confidences (`0.45 / 0.60 / 0.75`) × three high-rating
thresholds (`3 / 4 / 5`). On each holdout city, 30% of its items are hidden; the rest form the query.
Coverage is the share of queries that produce a new suggestion; precision, recall and F1 compare the
suggestions with the hidden items.

Selection maximises held-out F1, then coverage, then lift, with fewer rules breaking ties.

| Selected configuration | Value |
| --- | --- |
| Algorithm | Apriori |
| Minimum support | 0.08 |
| Minimum confidence | 0.75 |
| High-rating threshold | 3 |
| Held-out F1 | 0.769 |
| Held-out coverage | 1.000 |
| Held-out lift | 6.560 |
| Frequent itemsets (training split) | 1,245 |
| Rules in the shipped full-data model | 11,514 |

The FP-Growth sessions are expected to return the same frequent itemsets as Apriori for the same
threshold, and a unit test compares both against `mlxtend` on a small fixture.

### Explanation at request time

Every result carries the top five fired rules with their antecedent, consequent, overlap, support,
confidence and lift. The UI shows these under **Why this city?**, so the ranking is auditable without
reading the Python.

### Python ↔ TypeScript parity

`scripts/recommend_rules.py` is the reference implementation. It generates 49 request/response cases
in `data/processed/golden_cases_rules.json`. The server test suite replays every case and compares the
city ids, order, scores, component values and fired-rule explanations exactly. The TypeScript port is
in `server/src/services/recommender.service.ts`.

---

## Model 2 — climate bands and association rules

Model 2 answers a different question: what does the year feel like, and which travel traits are
associated with that climate? It uses the twelve monthly temperatures, not the nine ratings.

### Fixed a-priori bands

The bands were introduced with this model in commit `c66a872` and were not externally pre-registered.
They are simple, readable thresholds chosen before the rule search, not learned groups:

| Feature | Bands | Meaning |
| --- | --- | --- |
| `mean` | cold < 10, cool 10–13, mild 13–22, hot ≥ 22 °C | Yearly mean temperature |
| `range` | low < 10, medium 10–24, high ≥ 24 °C | Annual range (warmest minus coldest month) |
| `hot_months` | none < 1, some 1–5, many ≥ 5 | Months with a mean ≥ 25 °C |
| `cold_months` | none < 1, some 1–4, many ≥ 4 | Months with a mean ≤ 10 °C |

A value belongs to a band when `lower ≤ value < upper`. Counts are the real number of cities:

| Feature | Band counts |
| --- | --- |
| Mean | cold 71 · cool 86 · mild 218 · hot 185 |
| Range | low 221 · medium 282 · high 57 |
| Hot months | none 262 · some 128 · many 170 |
| Cold months | none 295 · some 68 · many 197 |

### Rules and significance

Each rule has one band as antecedent and one consequent: a rating rated 4 or more, or a budget level.
The exporter tests every eligible band → consequent pair with a **one-sided Fisher exact test**
(alternative: greater), then applies the **Benjamini-Hochberg** correction over all tested pairs. Only
rules with `q ≤ 0.05` are kept.

| Selected configuration | Value |
| --- | --- |
| Minimum support | 0.15 |
| Minimum confidence | 0.60 |
| Minimum lift | 1.1 |
| Minimum count | 84 |
| Pairs tested | 156 |
| Rules kept | 12 |
| Maximum q-value | 0.00505 |
| Catalogue coverage | 1.000 |
| Bootstrap Jaccard stability (10 runs) | 0.938 mean, 0.917 minimum |

Selection is deterministic: eligible configurations need at least 8 rules and coverage ≥ 50%; the
winner has the highest bootstrap Jaccard stability, then the most rules, then the highest mean lift,
then the most conservative thresholds.

### Climate in the product

- `/climate` shows the four band families, a filterable rules explorer, a band × interest lift heatmap,
  a city climate profile and a finder.
- `/api/climate/bands` returns the band definitions and counts.
- `/api/climate/rules` filters by feature, label, consequent, lift and q-value.
- `/api/cities/:id/climate` returns one city's bands, seasonality, monthly temperatures and best months.
- `/api/climate/finder` ranks cities by band match and the rules those bands fire.
- `/api/model/climate-metrics` exposes the grid, selection, significance and stability for the
  methodology page.
- The recommender can restrict the catalogue to any combination of bands; this is a filter only and
  does not add a climate component to the score. The same definitions are used everywhere.

---

## Using the recommender

- **Interests:** sliders from 1 to 5 for any of the nine ratings, plus presets.
- **Weather and timing:** a temperature preference and an optional month. A sentence under the
  controls says how cities are being ranked.
- **Climate bands:** optional filters for mean, range, hot months and cold months, with live counts.
- **Results:** score, the component breakdown, a radar of your wishes against the city, the months
  that fit your weather, and the fired rules under **Why this city?**.
- **Sharing:** the full request is encoded in the URL, so a search can be bookmarked or shared.

The state lives in URL search params, requests are debounced, and the result list updates without a
page reload.

---

## Repository layout

```
client/          React app (pages, components, charts, map, centralised English copy)
server/          Express API (routes → controllers → services → repositories)
  tests/         Vitest: API, recommend parity, climate, model routes
shared/          Types and constants imported by both workspaces
scripts/         Offline Python
  common.py                 CSV loading, parsing, rounding, JSON writing
  export_cities.py          Catalogue + fixed climate bands
  association_rules.py      Model 1 training, selection, report and deck
  climate_rules_core.py     Model 2 bands, mining, Fisher + BH, stability
  export_climate_rules.py   Model 2 artefact + --check
  recommend_rules.py        Model 1 Python reference + golden cases + --check
  test_*.py                 Unit and equivalence tests
data/raw/        Source CSV (never edited)
data/processed/  Committed runtime artefacts
notebooks/       model1_association_rules.ipynb, climate_rules_model.ipynb: executed modelling records
reports/         Figures, training sessions, Markdown report, PowerPoint and defence deck
docs/            Architecture, API contract, model card, plan, deployment, verification
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the API and Vite concurrently with hot reload |
| `npm run build` | Builds the client, then bundles the server |
| `npm start` | Starts the production API, serving `client/dist` |
| `npm test` | Runs the server test suite (30 tests in 4 files) |
| `npm run typecheck` | Strict TypeScript across client and server |
| `npm run lint` | ESLint (typescript-eslint, React hooks, Prettier config) |
| `npm run format` / `format:check` | Prettier write / check |
| `npm run export:cities` | Rebuilds `cities.json` from the raw CSV |
| `npm run train:rules` | Trains Model 1, writes the artefact, report, figures and deck |
| `npm run export:climate-rules` | Rebuilds `climate_model.json` |
| `npm run export:golden` | Regenerates the 49 Model 1 golden cases |
| `npm run export:all` | Runs the four export steps in order |
| `npm run check:climate-rules` | Rebuilds Model 2 in memory and compares it with the artefact |
| `npm run check:golden` | Replays the golden cases against the Python reference |
| `npm run check:artifacts` | Runs both checks |
| `npm run test:rules` | Python unit, equivalence, Fisher/BH and stability tests |
| `npm run verify` | `typecheck` → `lint` → `test` → `build` |

## API

Base path `/api`. All responses are JSON. Errors use `{ "error": { "code", "message", "details"? } }`.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Liveness, uptime, loaded artefact counts |
| `GET` | `/api/meta` | Ratings, budgets, months, weather, regions, dataset stats, model signature |
| `POST` | `/api/recommend` | Ranked recommendations with components and fired rules |
| `GET` | `/api/cities` | Paginated, filterable, searchable city list |
| `GET` | `/api/cities/:id` | One city with ratings, temperatures and climate bands |
| `GET` | `/api/cities/:id/climate` | Bands, seasonality, best months and matching rules |
| `GET` | `/api/climate/bands` | Fixed band definitions and city counts |
| `GET` | `/api/climate/rules` | Filterable, paginated band → trait rules |
| `GET` | `/api/climate/finder` | Cities ranked by band match and fired rules |
| `GET` | `/api/model/rules-metrics` | Model 1 parameters, selection metrics and 54 sessions |
| `GET` | `/api/model/rules` | Paginated Model 1 rules |
| `GET` | `/api/model/climate-metrics` | Model 2 grid, selection, significance and stability |

### Recommendation request

```bash
curl -s http://localhost:4000/api/recommend \
  -H 'Content-Type: application/json' \
  -d '{
    "interests": { "beaches": 5, "cuisine": 4 },
    "budget": "Mid-range",
    "temp": "warm",
    "n": 5
  }'
```

- `interests`: 1–5 for any of `culture`, `adventure`, `nature`, `beaches`, `nightlife`, `cuisine`,
  `wellness`, `urban`, `seclusion`. At least one is required.
- `budget`: `Budget` | `Mid-range` | `Luxury` (optional).
- `temp` (`hot` | `warm` | `mild` | `cool`): weather preference. `month` (`1`–`12`) is optional and
  only used with `temp`. A lone `month` is ignored with a warning.
- `climate`: optional partial map such as `{ "mean": "mild", "range": "low" }`; every supplied band
  must match.
- `n` (1–20, default 5).

The response includes `results[]` with `score`, `components`, `firedRules`, `matchedInterests`,
`climate` and monthly `temps`. The exact fields are in [`docs/api.md`](docs/api.md).

### City list query

`region`, `budget`, `search`, `band` + `bandValue`, `page`, `pageSize` (≤ 100),
`sort` (`city|country|region|budget|mean`), `order` (`asc|desc`).

Search is case- and accent-insensitive, so `sao paulo` finds `Sao Paulo` and `são paulo` finds it too.

---

## Offline artefacts

The site loads JSON at startup from `data/processed/`. Regenerate it with:

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
npm run export:all        # catalogue, Model 1, Model 2, golden cases
npm run check:artifacts   # verify both deterministic exports
npm run test:rules        # Python tests, including the mlxtend equivalence check
```

| File | Contents |
| --- | --- |
| `cities.json` | 560 city records: ratings, budget, monthly temperatures, fixed bands, best months |
| `association_rules_model.json` | Model 1 parameters, 54 sessions, selected configuration, itemsets and 11,514 rules |
| `climate_model.json` | Model 2 bands, grid, selection, significance, stability and 12 rules |
| `golden_cases_rules.json` | 49 Python request/response cases for exact TypeScript parity |

Requirements are pinned (`numpy`, `pandas`, `scipy`, `mlxtend`, `matplotlib`, `python-pptx`) because
the exports are checked byte for byte. The running application has no Python dependency.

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

## Deploy on Render (free plan)

The repository ships a [`render.yaml`](render.yaml) Blueprint for a free Docker web service. No
database, secret or paid add-on is needed: the API loads the committed JSON artefacts and the same
container serves the client.

1. Push the branch that contains `render.yaml` to GitHub.
2. On [Render](https://render.com), choose **New → Blueprint**, select the repository and apply.
3. Render builds the root `Dockerfile`, exposes the service on `PORT=10000` and probes
   `/api/health`. The first build takes a few minutes.
4. Open the generated `https://<service>.onrender.com` URL.

Free instances sleep after inactivity, so the first request after a pause may take a few seconds.
For a manual service without the Blueprint, create a **Web Service → Docker** with the repository
root as context, the root `Dockerfile`, and the environment variables `NODE_ENV=production` and
`PORT=10000`. The deployment steps and the local container check are also documented in
[`docs/deployment.md`](docs/deployment.md).

## Quality bar

Full evidence is in [`docs/verification.md`](docs/verification.md).

- Strict TypeScript everywhere (`strict`, `noUncheckedIndexedAccess`, no implicit `any`).
- 30 server tests: 49-case Python parity, recommendation behaviour, climate routes, model routes,
  validation, CORS and 404 handling.
- Zod validation on every request body and query string; unknown keys rejected.
- Helmet security headers, explicit CORS allow-list, per-IP rate limiting, structured request logs.
- Centralised error handling with stable error codes and no stack traces in production.
- Accessible UI: skip link, landmark labels, visible focus, labelled controls, keyboard-friendly
  menus, `prefers-reduced-motion` respected.
- Mobile-first responsive layout verified at 375, 768 and 1280 px in light and dark themes (the
  mobile screenshot is 390 px, the width of a common phone).
- Lazy-loaded map and charts, debounced live requests, URL-encoded shareable state.
- Key-free basemaps (Esri, then CARTO) with automatic failover and a graceful notice if both are
  unreachable.

## Limitations

- Ratings are editorial judgements, not measured facts; there is no ground truth.
- Budget has only three coarse levels and the penalty is a heuristic.
- Weather uses monthly averages, not forecasts, humidity or rainfall.
- A band is a fixed threshold, not a learned group; moving a cut point would change the counts and
  the rules.
- The climate rules are associations, not causes, and a missing rule means no pattern passed the
  thresholds.
- Coverage is broad but not exhaustive; smaller towns and islands are missing.
- Scores are relative to the query and weights, not objective quality.
- No accounts, history or collaborative filtering: identical inputs give identical outputs.

## Credits

Dataset: *Worldwide Travel Cities (Ratings and Climate)* by **Furkan** (`furkanima`), published on
Kaggle under the MIT licence, 560 rows × 19 columns, 478,871 bytes:
<https://www.kaggle.com/datasets/furkanima/worldwide-travel-cities-ratings-and-climate>
(accessed 8 December 2026; the raw CSV is committed unchanged under `data/raw/`).
Map tiles: Esri and CARTO, © OpenStreetMap contributors. Fonts: Fraunces and Manrope (Google Fonts,
OFL).

Built as an ML course project at ESI-SBA. For discovery, not booking.
