# data/

- `raw/Worldwide_Travel_Cities.csv` — source dataset (provided by hand, never edited).

## Provenance of the raw dataset

| Field | Value |
| --- | --- |
| Title | *Worldwide Travel Cities (Ratings and Climate)* |
| Author | Furkan (`furkanima`) |
| Platform | Kaggle |
| Licence | MIT |
| URL | <https://www.kaggle.com/datasets/furkanima/worldwide-travel-cities-ratings-and-climate> |
| Accessed | 8 December 2026 |
| File | 478,871 bytes, 560 rows × 19 columns |

The CSV is committed byte for byte as downloaded: city identity and coordinates, region, short
description, nine editorial ratings (1–5), budget level, ideal durations and twelve monthly
temperature triples (average, maximum, minimum). `scripts/common.py` reads it directly; no manual
cell is edited. The rules, figures and application artefacts are derived from it and can be
regenerated with `npm run export:all`.
- `processed/` — generated data and model artefacts:
  - `cities.json` — 560 city records with ratings, budget, monthly temperatures, fixed climate bands
    and best months.
  - `association_rules_model.json` — Model 1: parameters, 54 training sessions, selected
    configuration, itemsets and 11,514 rules.
  - `climate_model.json` — Model 2: band definitions, 36-configuration grid, selection, Fisher/BH
    significance, bootstrap stability and 12 rules.
  - `golden_cases_rules.json` — 49 Python request/response cases used for exact TypeScript parity.
- `interim/` — scratch space, not used by the application.

Regenerate with Python 3.12+ and `pip install -r requirements.txt`. The exports are deterministic and
can be checked against the committed files:

```bash
npm run export:all
npm run check:artifacts
npm run test:rules
```

`npm run train:rules` trains and compares the 54 Model 1 sessions and regenerates the model JSON,
figures, report and presentation. `npm run export:climate-rules` rebuilds Model 2. The web application
only reads the JSON files; it never runs Python.
