# data/

- `raw/Worldwide_Travel_Cities.csv` — source dataset (provided by hand, never edited).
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
