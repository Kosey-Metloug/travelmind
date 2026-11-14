# TravelMind

Unsupervised-learning travel discovery system (clustering + association rules) — ML course mini project, ESI-SBA.

## Setup

```bash
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt httpx
# add the CSV files by hand in data/raw/ (see data/README.md)
pytest
uvicorn app.main:app --reload                          # http://127.0.0.1:8000/api/health
```

## Conventions
- `SEED = 42`, Python 3.11, same library versions for everyone (pin with `pip freeze` once stable).
- Branches: `feat/<member>-<topic>`; every PR reviewed by one teammate (M1 → M2 → M3 → M4 → M1).
- `data/raw/` is never edited.
- Repo layout and owners: see the project plan.

## Status
- [x] Phase 0 — repo, data folders, app skeleton
