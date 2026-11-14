"""TravelMind API — Phase 0 skeleton (health + categories only).

Predict / clusters / rules endpoints are added by M4 once the API contract (docs/api.md)
is agreed (Week 2: mock responses first, real model after the model freeze).
"""
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

BASE = Path(__file__).parent

app = FastAPI(title="TravelMind API")


@app.get("/api/health")
def health():
    return {"status": "ok"}


# keep this LAST so API routes take precedence
app.mount("/", StaticFiles(directory=BASE / "static", html=True), name="static")
