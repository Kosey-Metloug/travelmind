# Repository guide

```
travelmind/
├── client/                 React + Vite + TypeScript single-page app
├── server/                 Express 5 + TypeScript API
│   └── tests/              Vitest: golden parity and API behaviour
├── shared/                 Types and constants shared by both workspaces
├── scripts/                Offline Python: artefact export, social image
├── data/
│   ├── raw/                Source CSV (provided by hand, never edited)
│   └── processed/          Committed runtime artefacts (generated)
├── notebooks/              model.ipynb — the modelling record
├── docs/                   API contract, architecture, model card, build plan
├── .github/workflows/      CI: install, typecheck, lint, test, build, export parity
├── Dockerfile              Multi-stage production image
├── docker-compose.yml      One-command local deployment
└── .env.example            Documented configuration surface
```

## Root files

| File | Purpose |
| --- | --- |
| `package.json` | npm workspaces, scripts (`dev`, `build`, `test`, `export`, `verify`) |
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
| `docs/verification.md` | Final export, test, browser, Docker and accessibility evidence |

## `client/src/`

| Path | Contents |
| --- | --- |
| `pages/` | Landing, Recommend, Types, Explore, Methodology, Limitations, 404 |
| `components/layout/` | Header (theme + mobile menu), Footer, Logo, SkipLink |
| `components/recommend/` | InterestPanel, ResultCard, ScoreBreakdown, TypeQualityPanel |
| `components/explore/` | FilterBar, ProjectionScatter, CityTable, CityDetailPanel |
| `components/charts/` | CityRadar and chart wrappers (Recharts) |
| `components/map/` | Lazy Leaflet map with Esri/CARTO tiles and provider fallback |
| `components/methodology/` | K selection, stability, distribution, correlation charts |
| `components/ui/` | Button, Card, ScoreRing, Skeleton, EmptyState, ErrorState |
| `hooks/` | `useApi`, `useDebouncedValue`, `useTheme`, `useSeo` |
| `lib/` | API client, URL state codec, formatting helpers |
| `i18n/en.ts` | All user-facing English copy |
| `styles.css` | Tailwind 4 theme tokens for light and dark |

## `server/src/`

| Path | Contents |
| --- | --- |
| `app.ts` | Middleware stack, routers, static client, SPA fallback |
| `index.ts` | Load artefacts, listen, graceful shutdown |
| `config/` | Environment parsing, pino logger |
| `routes/` | `/api` route table |
| `schemas/` | Zod body and query schemas |
| `middleware/` | Validation, rate limiting, 404, error mapping |
| `controllers/` | Health, meta, recommend, cities, types, model |
| `services/` | `recommend_r3` port, city queries, type profiles, metrics |
| `repositories/` | JSON loading and in-memory indexes |
| `lib/` | Typed errors, text normalisation, notebook math helpers |

## `scripts/`

| File | Purpose |
| --- | --- |
| `export_artifacts.py` | Reads the raw CSV, reproduces the final notebook branch, writes all JSON artefacts and validates golden parity |
| `generate_og_image.py` | Builds the 1200×630 social preview from real city data |

## `data/processed/`

| File | Contents |
| --- | --- |
| `cities_final.json` | 560 enriched city records |
| `type_profiles.json` | Four cluster profiles with typical/member cities |
| `model_metrics.json` | K selection, algorithms, stability, PCA, correlations, outliers |
| `golden_cases.json` | 30 exact Python request/response cases |
| `cities_final.csv`, `cities_with_types.csv` | Human-readable exports for the report |

## `server/tests/`

| File | Checks |
| --- | --- |
| `recommend.golden.test.ts` | Exact parity with Python on all 30 golden cases and notebook examples |
| `api.test.ts` | Health, meta, cities filters/search, types, model routes, validation, CORS, 404, rate limiting |
