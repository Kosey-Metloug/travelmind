# TravelMind — build plan

## Goal

Ship a deployed application that serves **two association-rule models**:

1. **Model 1** mines city-trait rules and powers the recommender.
2. **Model 2** tests fixed climate-band → trait rules and powers the climate section.

The offline Python pipeline and the runtime TypeScript code must agree exactly. No learned grouping,
no learned grouping index and no classifier is part of the shipped product, the scripts, the notebooks
or the reports.

## Phase 1 — offline pipeline

- Pin `numpy`, `pandas`, `scipy`, `mlxtend`, `matplotlib` and `python-pptx`; drop `scikit-learn`.
- `scripts/common.py`: CSV loading, temperature parsing, half-away-from-zero rounding, JSON writing.
- `scripts/export_cities.py`: 560-city catalogue plus the four fixed climate bands.
- `scripts/association_rules.py`: 54 Apriori/FP-Growth sessions, held-out F1 selection, artefact,
  figures, Markdown report and PowerPoint.
- `scripts/climate_rules_core.py` + `scripts/export_climate_rules.py`: band definitions, single-
  antecedent rule search, Fisher exact tests, Benjamini-Hochberg FDR and bootstrap Jaccard stability.
- `scripts/recommend_rules.py`: Python reference for Model 1 scoring and 49 golden cases.
- `scripts/test_*.py`: Apriori/FP-Growth/`mlxtend` equivalence, metric checks, Fisher/BH checks and
  stability checks.
- Deterministic exports with `--check`; obsolete exporters and artefacts deleted.

## Phase 2 — Model 1 in the product

- Port Model 1 scoring to TypeScript with the same constants, tie-breaking and rounding.
- Validate every artefact with strict Zod schemas at boot.
- Return an explainable payload: component breakdown, total fired count and the five strongest rules.
- Add `/api/model/rules` and `/api/model/rules-metrics`.
- Rebuild `/recommend`: sliders, presets, budget, month, weather, climate-band filters, radar,
  score breakdown and **Why this city?** fired rules.
- Add a Methodology page that documents the pipeline, selection and parity.
- Prove parity with 49 Python golden cases.

## Phase 3 — Model 2 in the product

- Add `/api/climate/bands`, `/api/climate/rules`, `/api/cities/:id/climate`,
  `/api/climate/finder` and `/api/model/climate-metrics`.
- Rebuild `/climate`: band cards with real counts, rules explorer, band × interest lift heatmap,
  city climate profile, finder and reliability panel.
- Use the same band definitions in the recommender filter and in every climate surface.
- Document the bands honestly as a-priori thresholds introduced in commit `c66a872`, not externally
  pre-registered.

## Phase 4 — cleanup and evidence

- Delete obsolete notebooks, figures, artefacts, exporters and dead routes/components.
- Rewrite `README.md`, `docs/*`, `data/README.md`, the training report and the PowerPoint.
- Update the i18n copy and remove dead types.
- Run the repo-wide forbidden-term grep and keep only the single allowed sentence in the Methodology
  page about dropping the old approach.
- Verify in a clean virtual environment, run both deterministic checks, the Python tests and
  `npm run verify`.
- Exercise the real app in a browser at desktop and 375 px, with at least eight scenarios compared
  against the Python reference.

## Architecture

```
Browser (React + Vite + Tailwind)
        │  /api (typed JSON, shared Zod/TS contracts)
        ▼
Express (TypeScript)
  routes → controllers → services → repositories
                                   │
                         data/processed/*.json (loaded once at boot)
                                   ▲
                         Python scripts (offline, pinned)
                                   ▲
                         data/raw/Worldwide_Travel_Cities.csv
```

- `shared/` holds API types and canonical constants (ratings, budget mapping, temperature ideals,
  weather options, climate features).
- `server/` validates every input with Zod, adds Helmet, CORS, rate limits, request logs and one
  centralized error handler. Repositories validate artefacts at boot.
- `client/` is a route-split React SPA. Leaflet and chart-heavy panels are lazy-loaded.
- The running site never imports Python.

## API contract (summary)

- `GET /api/health` → status, uptime, artefact counts.
- `GET /api/meta` → ratings, budgets, months, weather, regions, dataset stats, model signature.
- `POST /api/recommend` → `{interests, budget?, month?, temp?, climate?, n?}`; ranked cities with
  components, fired rules and warnings.
- `GET /api/cities?region&budget&search&band&bandValue&page&pageSize&sort&order`
- `GET /api/cities/points` → all city coordinates and bands for the landing atlas
- `GET /api/cities/:id`, `GET /api/cities/:id/climate`
- `GET /api/climate/bands`, `/rules`, `/finder`
- `GET /api/model/rules`, `/rules-metrics`, `/climate-metrics`

All list endpoints return pagination metadata. Errors are `{error: {code, message, details?}}`.

## Pages

1. `/` — editorial landing with the 560-city atlas coloured by a-priori mean band, live model stats and calls to action.
2. `/recommend` — nine sliders, presets, budget, month, weather, climate-band filters, debounced live
   results, radar, score breakdown, fired rules and a Leaflet map.
3. `/climate` — fixed bands with counts, rules explorer, lift heatmap, city profile, finder and
   reliability panel.
4. `/explore` — searchable, filterable city table with a detail panel and monthly temperature chart.
5. `/methodology` — both pipelines, selection, significance, stability, parity and the honest note.
6. `/limitations` — model and data caveats.

## Verification

1. Clean virtual environment; `pip install -r requirements.txt`; import all pinned packages.
2. `npm run export:all`; `npm run check:artifacts`; compare both exports.
3. `npm run test:rules`; `npm test`; `npm run typecheck`; `npm run lint`; `npm run build`.
4. Start the full app; exercise every page and control in a real browser at 375, 768 and 1280 px,
   both themes; compare at least eight requests with the Python reference.
5. Run the forbidden-term grep over the shipped tree.
6. Fix findings, then write the final report.

### Final results

| Check | Result |
| --- | --- |
| `npm run export:all` | 560 cities, 11,514 Model 1 rules, 12 Model 2 rules, 49 golden cases |
| `npm run check:artifacts` | climate export matches a fresh recomputation; 49 golden cases replay |
| `npm run test:rules` | Python unit, equivalence, Fisher/BH and stability tests pass |
| `npm test` | 30/30 server tests, including 49-case Python parity |
| `npm run typecheck` | client + server clean, strict mode |
| `npm run lint` | 0 errors, 0 warnings |
| `npm run build` | client bundle + server ESM build succeed |
| `npm run dev` | Vite `:5173` serves the SPA and proxies `/api` to `:4000` |
| Production `npm start` | serves SPA + API on `:4000`, health OK |
| Browser matrix | seven routes (including the 404 page) × 375/768/1280, light and dark, no console errors |
| Accessibility smoke | one `h1` and one `main` per page, skip link present, controls labelled |
| Forbidden-term grep | zero hits except the single Methodology sentence |

## Assumptions

- Model 1's selected threshold 3 is intentional: it maximises held-out F1 on this dataset even though
  it makes many rules fire per city.
- The scoring weights are product choices, not learned parameters; they are documented in the UI and
  in this plan.
- The climate bands are fixed thresholds, not learned groups. Their counts and rules are descriptive.
- Identical inputs always produce identical output; there is no request-time randomness.
