# Repository guide — what each file is

Status: **now** = exists after Phase 0 · **later** = created in a later phase (owner, phase).

## Root

| File | What it is | Status |
|---|---|---|
| `README.md` | Entry page of the repo: goal, setup steps, team conventions, project status. Later gets screenshots, architecture diagram, results table, demo link | now (M4 completes it) |
| `requirements.txt` | All Python libraries for training, notebooks, tests and the app. Everyone installs the same set | now |
| `requirements-app.txt` | Light list of libraries the deployed app needs only. `scikit-learn` must match the training version | now |
| `Dockerfile` | Recipe that packages the app into a container so it runs the same on any host | now (M4) |
| `.dockerignore` | Files kept out of the container (data, notebooks, reports) so the image stays small | now |
| `.gitignore` | Files git must not track (virtual env, caches, model binaries) | now |

## `data/`

| File / folder | What it is | Status |
|---|---|---|
| `data/README.md` | Tells you the exact CSV names to place in `raw/` | now |
| `data/raw/` | The original CSVs (`google_review_ratings.csv`, `tripadvisor_review.csv`). Never edited | now (you add the CSVs) |
| `data/interim/` | Cleaned intermediate files between steps | later (M1, Phase 3) |
| `data/processed/` | Model-ready arrays, one set per preprocessing variant | later (M1, Phase 3) |

## `src/` — reusable Python code (imported by notebooks and the app)

| File | What it is | Status |
|---|---|---|
| `config.py` | Shared constants: seed 42, folder paths, the 24 category names, the "likes" threshold (3.5) | now |
| `data_loader.py` | Loads the raw CSV, drops the ID and empty columns, fixes types, optionally treats 0 as missing | later (M1, Phase 1) |
| `preprocessing.py` | Builds the scikit-learn pipeline: imputation, scaling, optional PCA. The same pipeline is reused on new users in the app | later (M1, Phase 3) |
| `visualization.py` | Shared plot helpers so all figures have the same style | later (M1 + M2) |
| `clustering.py` | Defines the experiment grids (K-Means, Agglomerative, DBSCAN, GMM) and runs them | later (M2, Phase 4) |
| `evaluation.py` | Metrics (silhouette, Davies-Bouldin, Calinski-Harabasz), stability (ARI), scorecard | later (M3, Phase 5) |
| `association.py` | Turns ratings into "likes" baskets and mines rules with FP-Growth/Apriori | later (M1, Phase 6) |
| `recommender.py` | Combines cluster, rules and similar travelers into suggestions with a reason | later (M4, Phase 7) |
| `export.py` | Saves the final model, preprocessor, profiles and rules into `app/artifacts/` | later (M3, Phase 5) |

## `notebooks/` — the analysis, run in order

| Notebook | What it does | Status |
|---|---|---|
| `01_data_audit_eda` | Checks the data (shape, types, zeros, missing) and draws the BEFORE figures | later (M1) |
| `02_preprocessing` | Compares preprocessing variants and draws the AFTER figures | later (M1) |
| `03_clustering_experiments` | Runs the full training grid and logs every run | later (M2) |
| `04_evaluation_model_selection` | Applies the scorecard, picks the best model, names the clusters | later (M3) |
| `05_association_rules` | Mines and visualizes association rules | later (M1) |
| `06_export_artifacts` | Writes the files the app loads | later (M3) |
| `07_replication_east_asia` | Repeats the pipeline on the second dataset (stretch) | later (M2 + M1) |

## `app/` — the deployed web application

| File | What it is | Status |
|---|---|---|
| `main.py` | The FastAPI server. For now only `/api/health`. Later also predict, clusters, rules | now (M4 extends) |
| `schemas.py` | Defines the shape of the request sent to `/api/predict` | now |
| `artifacts/` | Generated files the app loads at startup: preprocessor, model, profiles, rules, features | later (M3 exports) |
| `static/index.html` | The main page: rating form, then results | now (placeholder) |
| `static/analytics.html` | Page with cluster charts (Plotly) | later (M4) |
| `static/css/style.css` | Styles of the pages | now (placeholder) |
| `static/js/app.js` | Frontend logic of the form and results | now (placeholder) |
| `static/js/analytics.js` | Frontend logic of the analytics page | now (placeholder) |
| `static/assets/` | Logo and icons | later (M4) |

## `tests/` — automatic checks (`pytest`)

| File | What it checks | Status |
|---|---|---|
| `test_api.py` | The API answers on `/api/health`; later validates predict inputs | now (M4) |
| `test_preprocessing.py` | Pipeline output shape, no NaN left | later (M1) |
| `test_clustering.py` | Experiment runner returns expected columns | later (M2) |
| `test_recommender.py` | Recommender output has the right structure | later (M3) |

## `reports/` — everything for the report and presentation

| File / folder | What it is | Status |
|---|---|---|
| `figures/before/` | Plots of the raw data | later (M1) |
| `figures/after/` | Same plots after preprocessing, same layout, for side-by-side comparison | later (M1) |
| `figures/clustering/` | Elbow, silhouette, dendrogram, PCA scatter, cluster profiles | later (M2 + M3) |
| `figures/rules/` | Association-rule plots | later (M1) |
| `results/experiments.csv` | One row per training run with all scores | later (M2) |
| `results/model_scorecard.csv` | Final ranking of candidate models | later (M3) |
| `results/scorecard_weights.md` | The scoring weights, committed BEFORE training | later (M3) |
| `report/` | The final report and its sources | later (M1) |
| `presentation/` | The PPTX for the consultation session | later (M2) |

## `docs/`

| File | What it is | Status |
|---|---|---|
| `repo_structure.md` | This file | now |
| `dataset_card.md` | Source, license, schema and quirks of both datasets | later (M1, Phase 1) |
| `model_card.md` | Chosen model, its limits and intended use | now (placeholder, M3) |
| `api.md` | The API contract: routes and example requests and responses | now (placeholder, M4, Week 2) |
| `architecture.md` | System diagrams | now (placeholder, M4) |

## `.github/`

| File | What it is | Status |
|---|---|---|
| `pull_request_template.md` | Checklist shown on every new pull request | now |
| `workflows/ci.yml` | Runs `pytest` automatically on each push and pull request | now |
