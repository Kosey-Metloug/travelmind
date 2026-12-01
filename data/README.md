# data/

- `raw/Worldwide_Travel_Cities.csv` — source dataset (provided by hand, never edited).
- `processed/` — generated data and model artefacts:
  - `association_rules_model.json` — selected Apriori or FP-Growth city-trait rules
  - `cities_final.json`
  - `type_profiles.json`
  - `model_metrics.json`
  - `golden_cases.json`
  - `climate_profiles.json` — DBSCAN clusters, curves, crosstab, per-city climate and best months
  - `climate_metrics.json` — grid, k-distance, selection rule, fallbacks, stability, golden cases
  - `cities_final.csv`, `cities_with_types.csv` (report-friendly copies)
- `interim/` — scratch space, not used by the application.

Regenerate with Python 3.11+ and `pip install -r requirements.txt`. `scikit-learn` is pinned to
`1.9.0` because cluster assignments depend on its exact implementation. The web application only
reads the JSON files; it never runs Python.

Run `npm run train:rules` to train and compare association-rule sessions, generate the model JSON,
charts, report and presentation. The endpoint integration is pending the API-compatible replacement
function; this offline training step does not modify the frontend or API.
