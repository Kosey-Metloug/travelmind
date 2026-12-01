# Model card — TravelMind association rules

## Overview

| Item | Value |
| --- | --- |
| Task | Discover co-occurring travel traits and suggest traits from stated interests |
| Training data | `data/raw/Worldwide_Travel_Cities.csv`, one transaction per city |
| Features | Nine 1–5 editorial ratings thresholded as `*_high`, plus one categorical budget item |
| Algorithms | Apriori and FP-Growth; both are evaluated over the same parameter grid |
| Parameters | Minimum support, minimum confidence, and inclusive high-rating threshold |
| Evaluation | Deterministic 80/20 holdout; item-suggestion precision, recall, F1, coverage and lift |
| Model artifact | `data/processed/association_rules_model.json` |
| Runtime integration | Pending API-compatible recommendation function; request/response and frontend are unchanged |

The final model is association-rule mining only. It has no clustering stage and no classifier.

## Intended use

- Suggest related destination traits from a traveller's explicitly selected interests.
- Explain each suggestion with support, confidence and lift.
- Explore co-occurrence patterns in the city metadata.

## Out-of-scope use

- Booking, pricing, availability or itinerary planning.
- Safety, visa, accessibility or medical advice.
- Claims about an individual traveller's satisfaction or causal preference.
- Ranking cities as objectively "best".
- Any decision with material consequences for a person or place.

## Data and preprocessing

Each row in Worldwide Travel Cities becomes one basket. A rating item such as `culture_high` is
included when that rating is greater than or equal to the selected threshold (1–5). Budget remains
categorical: each basket receives exactly one of `budget_budget`, `budget_mid_range`, or
`budget_luxury`. No city labels or inferred groups are created.

Ratings are editorial judgements, not observed traveller choices. The source covers 560 cities and
contains nine ratings, budget level, descriptions, geography, ideal durations and monthly climate.
Only ratings and budget level enter this model.

## Association-rule measures

For rule X -> Y:

- **Support** = cities containing X and Y / all cities.
- **Confidence** = support(X and Y) / support(X).
- **Lift** = confidence(X -> Y) / support(Y). Values above 1 indicate positive association relative
  to the consequent's prevalence; 1 indicates independence and values below 1 indicate negative
  association.

## Evaluation and selection

The training report and complete session table are generated at
`reports/report/association_rules_report.md` and `reports/results/association_rule_training_sessions.csv`.
The 80/20 split is deterministic (seed 42). For each session, 30% of each held-out basket is hidden;
rules are applied to the remaining traits and novel suggestions are compared with the hidden items.
The selected configuration maximizes held-out F1, then coverage, then lift; a smaller rule set
breaks ties.

This is a single holdout on a small editorial dataset, not a guarantee of production performance.
Both mining implementations are expected to return identical frequent itemsets for the same
threshold.

## Limitations and risks

- The data describes cities, not actual traveller decisions; co-occurrence is not causation.
- A high-rating threshold discards rating differences below and above the binary cutoff.
- Minimum support and confidence trade rare patterns against reliability and rule volume.
- A single holdout split may not represent cities outside this dataset.
- A missing rule means no pattern met the selected thresholds, not that a trait is absent or unwanted.
- Runtime API integration remains pending; until the compatible function is supplied, the existing
  endpoint is unchanged.

## Reproduction

```bash
pip install -r requirements.txt
npm run train:rules
npm run test:rules
```
