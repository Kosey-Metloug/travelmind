# Model card — TravelMind city types

## Overview

| Item | Value |
| --- | --- |
| Task | Unsupervised grouping of 560 cities, then content-based ranking |
| Features | Model 1: nine editorial ratings. Model 2: four compact annual temperature features |
| Algorithm | Model 1: K-Means, `K = 4`, `n_init = 20`, `random_state = 42`. Model 2: DBSCAN, `eps = 0.35`, `min_samples = 5` |
| Similarity | Euclidean distance in scaled nine-dimensional rating space |
| Ranking | Notebook `recommend_r3`: within-type quality, tolerance band, weighted interests/budget/weather |
| Seed | `42` |
| Reference implementation | scikit-learn `1.9.0` (pinned) |
| Runtime | TypeScript port, no Python at request time |

The nine ratings: culture, adventure, nature, beaches, nightlife, cuisine, wellness, urban, seclusion.

## Intended use

- Exploratory destination discovery from stated preferences.
- Comparing cities on a consistent nine-dimension vocabulary.
- Teaching clustering, validation and explainable scoring on a real dataset.
- A transparent demo of how a notebook becomes a product.

## Out-of-scope use

- Booking, pricing, availability or itinerary planning.
- Safety, visa, accessibility or medical advice.
- Claims about a specific traveller's satisfaction.
- Ranking cities as objectively "best".
- Any decision with material consequences for a person or place.

## Training data

Worldwide Travel Cities: 560 cities across 167 countries, with nine 1–5 ratings, a short editorial
description, budget level, ideal durations, coordinates and twelve monthly temperatures
(`avg`, `max`, `min`). Ratings are editorial judgements, not surveys. No labels exist, so there is no
ground truth to validate against.

## Evaluation

| Metric | Value | Reading |
| --- | --- | --- |
| Silhouette @ K=4 | `0.211` | Moderate separation |
| Silhouette @ K=2 | `0.293` | The metric's optimum |
| Davies–Bouldin @ K=4 | `1.47` | Better than K=3 (`1.57`) |
| Davies–Bouldin @ K=2 | — | Fewer, broader personas |
| Mean ARI across seeds | `0.946` | Stable assignment |
| Cluster sizes | `101 / 192 / 163 / 104` | Balanced enough for personas |
| PCA variance, 2 components | `47.7% + 19.4%` | 67.1% of structure visible in 2-D |

K = 4 is a product and interpretability choice, not the metric-optimal one. The methodology page
states this explicitly and compares K-Means with Ward hierarchical clustering and a Gaussian mixture
on the exploratory 11-feature set.

## Model 2: climate clusters

Model 2 is additive and off by default. It learns only from the twelve monthly temperatures that
Model 1 ignores, and it never changes the four travel types, `recommend_r3` or the 30 golden cases.

| Item | Value |
| --- | --- |
| Task | Group cities by annual temperature shape; label unusual years; suggest when to go |
| Data | 560 cities × 12 monthly `avg`/`max`/`min` temperatures; 0 missing cells |
| Final features | `mean`, `range`, `hot_months` (≥ 25 °C), `cold_months` (≤ 10 °C), `StandardScaler` |
| Algorithm | DBSCAN, Euclidean distance in the four scaled features |
| Parameters | `eps = 0.35`, `min_samples = 5` |
| Clusters | 3: `0 Cold-winter continental` (8), `1 Mild temperate` (210), `2 Warm stable` (306) |
| Noise | 36 cities (6.4%), labelled `-1 Unusual climate` |
| Largest cluster | 54.6% of cities |
| Silhouette (noise excluded) | `0.372` |
| Stability | 10 × 90% subsamples, mean ARI `0.962`, worst `0.923` |
| Yearly mean range | `-4.1 °C` to `29.4 °C`; no city below `-5 °C` or above `32 °C` |

**Feature sets.** Set A (compact) is the shipped default because it removes hemisphere phase:
Sydney and Madrid can share a type. Set A originally had six features (`comfort_months`, `diurnal`
added), but no DBSCAN pair passed the pre-registered selection rule; dropping `diurnal` left one weak
pair, and dropping `diurnal` + `comfort_months` produced the final four-feature model. Set B (raw
12-month curves) is reported only as a comparison. It scores slightly higher (`0.471` silhouette at
K-Means `K = 2` versus `0.387` on the six-feature set) precisely because month alignment encodes the
hemisphere.

**Comparison and selection.** K-Means and Ward were evaluated for `K = 2..8` with silhouette and
Davies–Bouldin; on the six-feature compact set K-Means peaks at `K = 2` (`0.387`, DB `1.029`) and
Ward at `K = 2` (`0.375`). On the final four-feature set K-Means reaches `0.487` at `K = 3`. DBSCAN
was chosen because it does not force every city into a cluster: the noise flag is an honest
“unusual climate” label, and the cluster count is discovered rather than fixed. The full grid,
k-distance curve, selection rule, fallback attempts and sanity checks are in
`data/processed/climate_metrics.json` and on the methodology page.

**Fusion (v2, opt-in, no-rescue).** When `engine="v2"` and `temp` is set, climate fit joins the
score: `fit = clamp(1 - |avg - ideal| / 15, 0, 1)`. With a month, the selected month is used; without
a month, fit is averaged over the city's three `bestMonths[temp]`. The v1 interest-quality type gate
is preserved (`v1Types`); the shipped TS path applies no type rescue.

**Rescue evaluated and rejected.** `notebooks/03_fusion_eval.ipynb` (real data, 200 temp requests:
100 month+temp, 100 temp-without-month) tested v2 no-rescue and v2 with rescue tolerances
`0, 0.02, 0.05, 0.08, 0.12`. A1/A1b passed (100/100 no-temp identical to v1; 100/100 month+temp
rescue-off identical to v1). Rescue increased climate gain in the month+temp group but failed rule
**A2 climate gain >= 0.02** at the chosen tolerance `0.08` (month+temp climate gain `0.012`,
interest loss `0.033`, countries `-0.14`, within3 gain `0.014`). Overall verdict: **FAIL — keep v1
as the only engine / ship no-rescue**.

In the temp-without-month group, v2 no-rescue gave the intended climate lift (climate fit
`0.723 -> 0.955`, within3 `0.646 -> 1.000`) with a measured interest-distance cost
`1.027 -> 1.333` (+0.306), country change `-0.16`, and Jaccard vs v1 `0.164`. Rescue did not improve
this tradeoff meaningfully (e.g. tol `0.08`: climate `0.237`, interest loss `0.320`, countries
`-0.18`). Full output: `reports/results/fusion_eval_output.txt`; figures: `reports/figures/fusion/`.

**Combination with Model 1.** The travel-type × climate-type crosstab is strongly non-random
(χ² = `71.77`, `dof = 9`, `p = 6.85 × 10⁻¹²`). For example, 80.8% of coastal and island getaways
fall in the warm-stable climate type, versus 58.4% of wild-nature and adventure escapes.

**Per-city outputs.** `climateId`, `climateName`, `isNoise`, seasonality (annual range, also
normalised 0–1) and `bestMonths` for `hot 29`, `warm 25`, `mild 20` and `cool 12` °C — the same
ideals as Model 1. Best months are the three months closest to each ideal, sorted by month.

**Limits.** Temperatures are monthly averages, not forecasts. DBSCAN labels depend on `eps` and
`min_samples`; noise is a deliberate feature, not an error. The climate type says nothing about
humidity, rainfall, wind or daily extremes, and the names are interpretations of centroid curves,
not official climate classifications.

## Fidelity to the notebook

The shipped pipeline is the notebook's final branch only. Superseded exploratory branches
(`recommend`, `recommend_r`, `recommend_r2` and the 11-feature clustering) are not used by the API.
The TypeScript port is validated against 30 golden cases generated by Python: exact ids and order,
scores, type assignments and temperatures, with breakdowns rounded to six decimals. Cluster labels
reproduce the notebook exactly at scikit-learn 1.9.0.

## Limitations and risks

- **No ground truth.** Cluster names are human interpretations of centroids.
- **Subjectivity.** Nine scalar ratings cannot capture neighbourhoods, seasons or personal context.
- **Uneven clusters.** The smallest cluster (101) is more sensitive to individual ratings.
- **Spherical bias.** K-Means assumes roughly spherical, similarly sized clusters.
- **Coarse budget.** Three levels with a heuristic asymmetric penalty.
- **Weather simplification.** Monthly averages only; no rainfall, humidity or daily variation.
- **Coverage.** Broad but incomplete; smaller towns and islands are absent.
- **Relative scores.** A `0.82` is meaningful within a query, not across queries.
- **No personalisation.** No accounts, history or collaborative filtering; identical inputs give
  identical outputs.
- **Operational dependency.** Map tiles come from Esri (primary) and CARTO (fallback); if both fail, lists and scores still work.

## Ethical notes

The dataset describes places, not people. Recommendations should not be framed as objective quality
rankings, and the interface deliberately avoids "best city" language. No user data is collected or
stored; there are no accounts, cookies for tracking, or analytics beacons.

## Reproduction

```bash
pip install -r requirements.txt   # includes scikit-learn==1.9.0
npm run export                    # regenerates Model 1 artefacts
npm run export:climate            # regenerates Model 2 artefacts
npm run export:fusion             # regenerates v2 golden cases
npm test                          # golden parity + API suite
```
