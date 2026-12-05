# Model card — TravelMind association rules

## Overview

| Item | Model 1 | Model 2 |
| --- | --- | --- |
| Task | Recommend cities and explain the ranking | Describe climate and test band → trait associations |
| Training data | `data/raw/Worldwide_Travel_Cities.csv`, one transaction per city | The same 560 cities, twelve monthly temperatures |
| Features | Nine 1–5 editorial ratings thresholded as `*_high`, plus one categorical budget item | Four fixed band families: mean, range, hot months, cold months |
| Algorithms | Apriori and FP-Growth, 54 sessions | Single-antecedent rule search over a 36-point grid |
| Selection | Held-out precision, recall, F1, coverage and lift | Bootstrap Jaccard stability, then rule count, mean lift, conservative thresholds |
| Significance | Single deterministic holdout | Fisher exact one-sided greater, Benjamini-Hochberg FDR at α = 0.05 |
| Model artefact | `data/processed/association_rules_model.json` | `data/processed/climate_model.json` |
| Runtime | TypeScript port in `server/src/services/recommender.service.ts` | TypeScript service in `server/src/services/climate.service.ts` |

Both models are association-rule models. Neither has a learned grouping stage or a classifier.

## Intended use

- Recommend destinations from explicitly selected interests, budget and weather.
- Explain every recommendation with the rules that fired and their support, confidence and lift.
- Explore climate bands, their city counts, and the traits statistically associated with them.
- Show uncertainty and stability instead of hiding them.

## Out-of-scope use

- Booking, pricing, availability or itinerary planning.
- Safety, visa, accessibility or medical advice.
- Claims about an individual traveller's satisfaction or causal preference.
- Ranking cities as objectively "best".
- Treating a band as a natural or learned category; it is a fixed threshold chosen for readability.
- Any decision with material consequences for a person or place.

## Data and preprocessing

Each row in Worldwide Travel Cities becomes one basket. A rating item such as `culture_high` is
included when that rating is greater than or equal to the selected threshold. Budget remains
categorical: each basket receives exactly one of `budget_budget`, `budget_mid_range`, or
`budget_luxury`. No city labels or inferred groups are created.

Ratings are editorial judgements, not observed traveller choices. The source covers 560 cities and
contains nine ratings, budget level, descriptions, geography, ideal durations and monthly climate.
Model 1 uses ratings and budget. Model 2 uses the twelve monthly mean temperatures and derives:

| Feature | Definition |
| --- | --- |
| `mean` | Average of the twelve monthly means |
| `range` | Warmest monthly mean minus coldest monthly mean |
| `hot_months` | Number of months with a mean ≥ 25 °C |
| `cold_months` | Number of months with a mean ≤ 10 °C |

The band cut points are fixed before the rule search. They were introduced with Model 2 in commit
`c66a872` and were not externally pre-registered. This documentation calls them **a-priori bands**,
not a pre-registration.

## Association-rule measures

For rule X → Y:

- **Support** = cities containing X and Y / all cities.
- **Confidence** = support(X and Y) / support(X).
- **Lift** = confidence(X → Y) / support(Y). Values above 1 indicate positive association relative
  to the consequent's prevalence; 1 indicates independence and values below 1 indicate negative
  association.
- **Leverage** = support(X and Y) − support(X) × support(Y), reported for Model 2.

Model 1 selection maximises held-out F1, then coverage, then lift; a smaller rule set breaks ties.
Model 2 keeps a rule only when its Benjamini-Hochberg q-value is at most 0.05.

## Evaluation and selection

### Model 1

The training report and complete session table are generated at
`reports/report/association_rules_report.md` and
`reports/results/association_rule_training_sessions.csv`. The 80/20 split is deterministic
(seed 42). For each session, 30% of each held-out basket is hidden; rules are applied to the
remaining traits and novel suggestions are compared with the hidden items.

| Selected configuration | Value |
| --- | --- |
| Algorithm | Apriori |
| Minimum support | 0.08 |
| Minimum confidence | 0.75 |
| High-rating threshold | 3 |
| Held-out F1 | 0.769 |
| Held-out coverage | 1.000 |
| Held-out lift | 6.560 |
| Rules in the full-data artefact | 11,514 |

Both mining implementations are expected to return identical frequent itemsets for the same
threshold. A unit test compares Apriori and FP-Growth with `mlxtend` on a small fixture.

The Python reference `scripts/recommend_rules.py` generates 49 request/response cases. The server
test suite replays them and compares city ids, order, scores, components and fired-rule explanations
exactly, including the half-away-from-zero rounding used by `scripts/common.py`.

### Model 2

The exporter evaluates 36 configurations: four minimum supports (0.05, 0.10, 0.15, 0.20), three
minimum confidences (0.30, 0.45, 0.60) and three minimum lifts (1.1, 1.2, 1.3). Eligibility requires
at least 8 rules and catalogue coverage of at least 50%.

| Selected configuration | Value |
| --- | --- |
| Minimum support | 0.15 |
| Minimum confidence | 0.60 |
| Minimum lift | 1.1 |
| Minimum count | 84 |
| Pairs tested | 156 |
| Rules kept | 12 |
| Maximum q-value | 0.00505 |
| Coverage | 1.000 |
| Bootstrap Jaccard stability | 0.938 mean, 0.917 minimum over 10 runs |

Stability is measured by resampling the catalogue and comparing the kept rule sets with Jaccard
similarity. No partition-based index is used.

## Limitations and risks

- The data describes cities, not actual traveller decisions; co-occurrence is not causation.
- A high-rating threshold discards rating differences below and above the binary cutoff.
- Minimum support and confidence trade rare patterns against reliability and rule volume.
- A single holdout split may not represent cities outside this dataset.
- A missing rule means no pattern met the selected thresholds, not that a trait is absent or unwanted.
- Band cut points are editorial choices; moving one changes counts, rules and q-values.
- Model 1 fires many rules per city because the selected threshold is low (3). The explanation shows
  the five strongest, not every rule; `components.rules.fired` reports the true count.
- Scores are relative to the query and weights, not objective quality.

## Reproduction

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
npm run export:all
npm run check:artifacts
npm run test:rules
npm test
```
