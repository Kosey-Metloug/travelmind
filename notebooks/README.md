# Notebooks

| Notebook | Role |
| --- | --- |
| `model1_association_rules.ipynb` | Executed modelling record for Model 1: baskets, Apriori vs FP-Growth, the 54 sessions, the selected configuration and the rule table. It imports `scripts/association_rules.py`, so it prints the numbers the application serves. |
| `climate_rules_model.ipynb` | Executed modelling record for Model 2: four fixed band families, the 36-configuration grid, Fisher exact tests with Benjamini–Hochberg correction, the corrected bootstrap Jaccard stability, EDA and a leakage-free held-out evaluation. It imports `scripts/climate_rules_core.py`. |
| `model.ipynb` | Early exploratory prototype kept for history. It is not part of the shipped pipeline; the final models are the two notebooks above and the scripts they import. |

Both records are committed with their outputs, so they can be read without running anything.

## Reproduce

From the repository root:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt jupyter nbconvert ipykernel
python3 -m ipykernel install --user --name travelmind --display-name "TravelMind (venv)"
jupyter nbconvert --to notebook --execute --inplace \
  --ExecutePreprocessor.kernel_name=travelmind \
  notebooks/model1_association_rules.ipynb
jupyter nbconvert --to notebook --execute --inplace \
  --ExecutePreprocessor.kernel_name=travelmind \
  notebooks/climate_rules_model.ipynb
```

`model1_association_rules.ipynb` reruns the 54 sessions (about one minute on a laptop);
`climate_rules_model.ipynb` runs the grid and the stability loop in a few seconds. Neither notebook
writes into `data/processed/`: they only read the raw CSV and the shipped artefacts.
