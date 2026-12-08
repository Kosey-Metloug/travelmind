# Repository guide

```
travelmind/
├── client/                 React + Vite + TypeScript single-page app
├── server/                 Express 5 + TypeScript API
│   └── tests/              Vitest: API, recommend parity, climate, model routes
├── shared/                 Types and constants shared by both workspaces
├── scripts/                Offline Python: catalogue, two rule models, golden cases
├── data/
│   ├── raw/                Source CSV (provided by hand, never edited)
│   └── processed/          Committed runtime artefacts (generated)
├── notebooks/              executed records for Model 1 and Model 2, plus early exploration
├── reports/                Figures, sessions, Markdown report and PowerPoint
├── docs/                   API contract, architecture, model card, plan, deployment, verification
├── .github/workflows/      CI: install, typecheck, lint, test, build, export checks
├── Dockerfile              Multi-stage production image
├── docker-compose.yml      One-command local deployment
├── render.yaml             Free Render Blueprint (Docker web service)
└── .env.example            Documented configuration surface
```

## Root files

| File | Purpose |
| --- | --- |
| `package.json` | npm workspaces and scripts (`dev`, `build`, `test`, `export:*`, `check:*`, `verify`) |
| `package-lock.json` | Locked dependency graph |
| `tsconfig.json` (per workspace) | Strict compiler options for `client/` and `server/` |
| `eslint.config.js` | Flat ESLint config (TypeScript, React hooks, refresh, Prettier) |
| `.prettierrc.json` | Formatting rules |
| `.env.example` | Every supported environment variable with defaults |
| `requirements.txt` | Pinned Python used only for artefact generation |
| `README.md` | Product overview, quick start, API summary, decisions |
| `docs/plan.md` | The build plan and verification checklist |
| `docs/api.md` | Full API contract with examples |
| `docs/architecture.md` | Layering, request lifecycle and deployment diagrams |
| `docs/model_card.md` | Model purpose, evaluation, limits and ethics |
| `docs/deployment.md` | Local container check, Render Blueprint and troubleshooting |
| `docs/verification.md` | Final export, test, browser, Docker and accessibility evidence |

## `client/src/`

| Path | Contents |
| --- | --- |
| `pages/` | Landing, Recommend, Climate, Explore, Methodology, Limitations, 404 |
| `components/layout/` | Header (theme + mobile menu), Footer, Logo, SkipLink |
| `components/recommend/` | InterestPanel, ResultCard, score breakdown, radar |
| `components/explore/` | FilterBar, CityTable, CityDetailPanel, TemperatureChart |
| `components/charts/` | CityRadar and chart wrappers (Recharts) |
| `components/map/` | Lazy Leaflet map with Esri/CARTO tiles and provider fallback |
| `components/ui/` | Button, Card, ScoreRing, Skeleton, EmptyState, ErrorState |
| `hooks/` | `useApi`, `useDebouncedValue`, `useTheme`, `useSeo` |
| `lib/` | API client, URL state codec, formatting helpers |
| `i18n/en.ts` | Shared English copy |
| `styles.css` | Tailwind 4 theme tokens for light and dark |

## `server/src/`

| Path | Contents |
| --- | --- |
| `app.ts` | Middleware stack, routers, static client, SPA fallback |
| `index.ts` | Load artefacts, listen, graceful shutdown |
| `config/` | Environment parsing, pino logger |
| `routes/` | `/api` route table |
| `schemas/` | Zod body, query and artefact schemas |
| `middleware/` | Validation, rate limiting, 404, error mapping |
| `controllers/` | Health, meta, recommend, cities, city climate, climate, model |
| `services/` | Model 1 port, climate bands/rules/finder, rules metrics, city queries |
| `repositories/` | JSON loading and in-memory indexes |
| `lib/` | Typed errors, text normalisation, rounding helpers |

## `scripts/`

| File | Purpose |
| --- | --- |
| `common.py` | CSV loading, temperature parsing, half-away-from-zero rounding, JSON writing |
| `export_cities.py` | Catalogue and fixed climate bands → `cities.json` |
| `association_rules.py` | Trains 54 Apriori/FP-Growth sessions, selects the model and writes the artefact, figures, report and deck |
| `climate_rules_core.py` | Band definitions, rule search, Fisher + BH, bootstrap Jaccard stability |
| `export_climate_rules.py` | Writes `climate_model.json`; `--check` rebuilds and compares |
| `recommend_rules.py` | Model 1 Python reference; `--golden` writes cases, `--check` replays them |
| `test_association_rules.py` | Apriori/FP-Growth/`mlxtend` equivalence and metric checks |
| `test_climate_rules.py` | Band, Fisher/BH and stability checks |
| `generate_og_image.py` | Builds the 1200×630 social preview from real city data |

## `data/processed/`

| File | Contents |
| --- | --- |
| `cities.json` | 560 city records with ratings, budget, monthly temperatures, bands and best months |
| `association_rules_model.json` | Model 1 parameters, 54 sessions, selected configuration, itemsets and 11,514 rules |
| `climate_model.json` | Model 2 bands, grid, selection, significance, stability and 12 rules |
| `golden_cases_rules.json` | 49 exact Python request/response cases |

## `server/tests/`

| File | Checks |
| --- | --- |
| `recommend.test.ts` | Request behaviour, validation, component weights and exact 49-case Python parity |
| `climate.test.ts` | Bands, rules filters, finder, city climate, significance and stability |
| `model.test.ts` | Model 1 and Model 2 metrics/rules routes, pagination and validation |
| `api.test.ts` | Health, meta, cities filters/search, CORS, 404 and rate limiting |
