# Association-rule model for travel-city traits

## Objective and method

Each city is one transaction (basket). The items are the strong rating traits and exactly one
budget category. A rating becomes a `*_high` item when its 1–5 value is greater than or equal to
the configurable high-rating threshold. The budget item is categorical and is not ordinally encoded.
The model uses association rules only: Apriori or FP-Growth mine frequent itemsets, then rules
describe co-occurrence patterns such as `cuisine high, culture high -> urban high`. No classifier
or learned grouping is part of this model.

## Association-rule measures

- **Support** of X -> Y: `count(X and Y) / number of cities`. It is the fraction of all cities
  containing both sides of the rule.
- **Confidence** of X -> Y: `support(X and Y) / support(X)`. It estimates how often the consequent
  appears among cities with the antecedent.
- **Lift** of X -> Y: `confidence(X -> Y) / support(Y)`. Lift greater than 1 indicates that the
  antecedent and consequent co-occur more often than the consequent's overall prevalence; 1 means
  independence, and below 1 means a negative association.

## Preprocessing and data

The source contains **560 cities**, nine ratings (each 1–5), and one of three budget levels.
The full source is split reproducibly into 80% training and 20% holdout records (seed 42).
The parameter grid varies algorithm, minimum support, minimum confidence, and high-rating threshold.
The two mining algorithms are cross-checked in tests to produce the same frequent itemset counts.

![Source distributions before preprocessing](../figures/rules/data_before_preprocessing.png)

After thresholding, a city basket contains on average **8.04 items**, drawn from
**12 possible traits** at threshold 3.

![City basket distributions after preprocessing](../figures/rules/data_after_preprocessing.png)

## Training sessions and model selection

The table shows all 54 sessions, ordered by held-out trait-suggestion F1,
then coverage and lift, with fewer rules preferred as a final tie-break. On each held-out city, 30%
of its items are hidden and the rest are used as the rule antecedent query. **Coverage** is the share
of queries that produce a new suggestion. **Precision, recall and F1** compare suggested hidden
traits against those withheld items. **Lift** in this comparison is precision divided by the
prevalence of the hidden traits among held-out targets.

| Algorithm | Min support | Min confidence | High threshold | Rules | Coverage | Precision | Recall | F1 | Lift |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Apriori | 0.08 | 0.75 | 3 | 10904 | 1.000 | 0.729 | 0.812 | 0.769 | 6.560 |
| FP-Growth | 0.08 | 0.75 | 3 | 10904 | 1.000 | 0.729 | 0.812 | 0.769 | 6.560 |
| Apriori | 0.05 | 0.75 | 3 | 12978 | 1.000 | 0.729 | 0.812 | 0.769 | 6.560 |
| FP-Growth | 0.05 | 0.75 | 3 | 12978 | 1.000 | 0.729 | 0.812 | 0.769 | 6.560 |
| Apriori | 0.03 | 0.75 | 3 | 14063 | 1.000 | 0.729 | 0.812 | 0.769 | 6.560 |
| FP-Growth | 0.03 | 0.75 | 3 | 14063 | 1.000 | 0.729 | 0.812 | 0.769 | 6.560 |
| Apriori | 0.08 | 0.60 | 3 | 18632 | 1.000 | 0.618 | 0.932 | 0.744 | 6.227 |
| FP-Growth | 0.08 | 0.60 | 3 | 18632 | 1.000 | 0.618 | 0.932 | 0.744 | 6.227 |
| Apriori | 0.05 | 0.60 | 3 | 21924 | 1.000 | 0.618 | 0.932 | 0.744 | 6.227 |
| FP-Growth | 0.05 | 0.60 | 3 | 21924 | 1.000 | 0.618 | 0.932 | 0.744 | 6.227 |
| Apriori | 0.03 | 0.60 | 3 | 23643 | 1.000 | 0.618 | 0.932 | 0.744 | 6.227 |
| FP-Growth | 0.03 | 0.60 | 3 | 23643 | 1.000 | 0.618 | 0.932 | 0.744 | 6.227 |
| Apriori | 0.08 | 0.45 | 3 | 27391 | 1.000 | 0.566 | 0.957 | 0.712 | 6.072 |
| FP-Growth | 0.08 | 0.45 | 3 | 27391 | 1.000 | 0.566 | 0.957 | 0.712 | 6.072 |
| Apriori | 0.05 | 0.45 | 3 | 32536 | 1.000 | 0.562 | 0.957 | 0.708 | 6.051 |
| FP-Growth | 0.05 | 0.45 | 3 | 32536 | 1.000 | 0.562 | 0.957 | 0.708 | 6.051 |
| Apriori | 0.03 | 0.45 | 3 | 35058 | 1.000 | 0.562 | 0.957 | 0.708 | 6.051 |
| FP-Growth | 0.03 | 0.45 | 3 | 35058 | 1.000 | 0.562 | 0.957 | 0.708 | 6.051 |
| Apriori | 0.03 | 0.60 | 4 | 537 | 1.000 | 0.516 | 0.756 | 0.614 | 4.312 |
| FP-Growth | 0.03 | 0.60 | 4 | 537 | 1.000 | 0.516 | 0.756 | 0.614 | 4.312 |
| Apriori | 0.08 | 0.60 | 4 | 197 | 1.000 | 0.522 | 0.737 | 0.611 | 4.279 |
| FP-Growth | 0.08 | 0.60 | 4 | 197 | 1.000 | 0.522 | 0.737 | 0.611 | 4.279 |
| Apriori | 0.05 | 0.60 | 4 | 296 | 1.000 | 0.515 | 0.746 | 0.609 | 4.280 |
| FP-Growth | 0.05 | 0.60 | 4 | 296 | 1.000 | 0.515 | 0.746 | 0.609 | 4.280 |
| Apriori | 0.03 | 0.75 | 4 | 294 | 0.768 | 0.669 | 0.502 | 0.574 | 4.986 |
| FP-Growth | 0.03 | 0.75 | 4 | 294 | 0.768 | 0.669 | 0.502 | 0.574 | 4.986 |
| Apriori | 0.08 | 0.75 | 4 | 102 | 0.768 | 0.667 | 0.459 | 0.544 | 4.835 |
| FP-Growth | 0.08 | 0.75 | 4 | 102 | 0.768 | 0.667 | 0.459 | 0.544 | 4.835 |
| Apriori | 0.05 | 0.75 | 4 | 158 | 0.768 | 0.655 | 0.464 | 0.543 | 4.758 |
| FP-Growth | 0.05 | 0.75 | 4 | 158 | 0.768 | 0.655 | 0.464 | 0.543 | 4.758 |
| Apriori | 0.08 | 0.45 | 4 | 289 | 1.000 | 0.374 | 0.856 | 0.521 | 3.382 |
| FP-Growth | 0.08 | 0.45 | 4 | 289 | 1.000 | 0.374 | 0.856 | 0.521 | 3.382 |
| Apriori | 0.05 | 0.45 | 4 | 465 | 1.000 | 0.370 | 0.856 | 0.517 | 3.366 |
| FP-Growth | 0.05 | 0.45 | 4 | 465 | 1.000 | 0.370 | 0.856 | 0.517 | 3.366 |
| Apriori | 0.03 | 0.45 | 4 | 889 | 1.000 | 0.368 | 0.856 | 0.515 | 3.363 |
| FP-Growth | 0.03 | 0.45 | 4 | 889 | 1.000 | 0.368 | 0.856 | 0.515 | 3.363 |
| Apriori | 0.03 | 0.45 | 5 | 45 | 0.393 | 0.458 | 0.275 | 0.344 | 1.855 |
| FP-Growth | 0.03 | 0.45 | 5 | 45 | 0.393 | 0.458 | 0.275 | 0.344 | 1.855 |
| Apriori | 0.05 | 0.45 | 5 | 13 | 0.375 | 0.545 | 0.250 | 0.343 | 1.836 |
| FP-Growth | 0.05 | 0.45 | 5 | 13 | 0.375 | 0.545 | 0.250 | 0.343 | 1.836 |
| Apriori | 0.08 | 0.45 | 5 | 5 | 0.339 | 0.581 | 0.208 | 0.307 | 1.673 |
| FP-Growth | 0.08 | 0.45 | 5 | 5 | 0.339 | 0.581 | 0.208 | 0.307 | 1.673 |
| Apriori | 0.03 | 0.60 | 5 | 26 | 0.196 | 0.621 | 0.150 | 0.242 | 2.587 |
| FP-Growth | 0.03 | 0.60 | 5 | 26 | 0.196 | 0.621 | 0.150 | 0.242 | 2.587 |
| Apriori | 0.05 | 0.60 | 5 | 8 | 0.179 | 0.680 | 0.142 | 0.234 | 2.503 |
| FP-Growth | 0.05 | 0.60 | 5 | 8 | 0.179 | 0.680 | 0.142 | 0.234 | 2.503 |
| Apriori | 0.08 | 0.60 | 5 | 3 | 0.143 | 0.619 | 0.108 | 0.184 | 2.055 |
| FP-Growth | 0.08 | 0.60 | 5 | 3 | 0.143 | 0.619 | 0.108 | 0.184 | 2.055 |
| Apriori | 0.03 | 0.75 | 5 | 13 | 0.071 | 0.889 | 0.067 | 0.124 | 9.897 |
| FP-Growth | 0.03 | 0.75 | 5 | 13 | 0.071 | 0.889 | 0.067 | 0.124 | 9.897 |
| Apriori | 0.05 | 0.75 | 5 | 2 | 0.036 | 1.000 | 0.033 | 0.065 | 8.571 |
| FP-Growth | 0.05 | 0.75 | 5 | 2 | 0.036 | 1.000 | 0.033 | 0.065 | 8.571 |
| Apriori | 0.08 | 0.75 | 5 | 0 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| FP-Growth | 0.08 | 0.75 | 5 | 0 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |

**Selected training configuration:** Apriori, minimum support 0.08,
minimum confidence 0.75, and high threshold 3.
The held-out F1 is 0.769, coverage 1.000, and lift 6.560.
Selection prioritizes held-out F1, then coverage, then lift, with a smaller rule set preferred on ties.
This is a reproducible baseline selection rule, not evidence that the scores generalize beyond this dataset.

## Example rules from the selected full-data model

| Rule | Support | Confidence | Lift |
|---|---:|---:|---:|
| `budget luxury, nightlife high -> cuisine high, wellness high` | 0.089 | 1.000 | 1.148 |
| `budget luxury, culture high, nightlife high -> cuisine high, wellness high` | 0.084 | 1.000 | 1.148 |
| `budget luxury, cuisine high, nightlife high -> wellness high` | 0.089 | 1.000 | 1.138 |
| `budget luxury, nightlife high -> wellness high` | 0.089 | 1.000 | 1.138 |
| `budget luxury, cuisine high, culture high, nightlife high -> wellness high` | 0.084 | 1.000 | 1.138 |
| `budget luxury, culture high, nightlife high -> wellness high` | 0.084 | 1.000 | 1.138 |
| `nightlife high, seclusion high, urban high, wellness high -> cuisine high, culture high, nature high` | 0.266 | 1.000 | 1.122 |
| `adventure high, nightlife high, seclusion high, urban high -> cuisine high, culture high, nature high` | 0.234 | 1.000 | 1.122 |

Rules are used at request time to suggest traits compatible with a traveller's stated interests. The
TypeScript recommender is a faithful port of the Python reference in `scripts/recommend_rules.py`.
For every city it keeps the rules whose antecedent is contained in the city basket, keeps those whose
consequent overlaps the desired items, and scores them with
`sum(confidence × lift × overlap) / (1 + sum(confidence × lift × overlap))`. The selected rules are
shown in the interface, so a recommendation can be read rule by rule.

## Runtime integration and parity

The shipped API loads `data/processed/association_rules_model.json` once at boot. The TypeScript
scoring path uses the same constants as Python: interests `0.55`, rules `0.25`, budget `0.10`, weather
`0.10`, with weights renormalised over the components that apply. Rounding is half away from zero, as
in `scripts/common.py`. A set of 49 Python-generated request/response cases is compared exactly by the
server test suite; the API and the Python reference agree on ids, order, scores and the fired-rule
explanation.

A second, independent association-rule model describes climate with fixed a-priori bands (mean,
range, hot months, cold months). It is documented in `docs/model_card.md` and served by the
`/api/climate/*` routes; it does not change Model 1's rules or this report's selection.

## Limitations

The dataset contains editorial ratings rather than observed traveller choices, so these rules describe
patterns in city metadata, not causal relationships or guaranteed preferences. A support/confidence
threshold can suppress useful niche patterns or admit unstable ones. The fixed holdout is a single
reproducible evaluation split; multiple splits and user feedback would be needed before making stronger
performance claims. Budget values remain categorical. A missing rule means no sufficiently frequent
pattern was found; it is not evidence that a trait is absent or undesirable.

## Reproduction

Run `python scripts/association_rules.py` to regenerate the model JSON, training-session CSV, figures,
this report and the PowerPoint. Run `python -m unittest scripts.test_association_rules` for focused
algorithm and metric checks.
