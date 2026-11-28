#!/usr/bin/env python3
"""Run notebooks/03_fusion_eval.ipynb headlessly (no Jupyter needed) and print everything.

Usage (from the project root, inside the project venv):
  .venv/bin/python scripts/run_fusion_eval.py | tee reports/results/fusion_eval_output.txt

The notebook's own cells print the tables and the final verdict ("Chosen RESCUE_TOLERANCE"
and "OVERALL: PASS/FAIL"). Figures go to reports/figures/fusion/.
"""
from __future__ import annotations

import json
import os
import sys
import traceback
from pathlib import Path

os.environ.setdefault("MPLBACKEND", "Agg")
ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)
NOTEBOOK = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "notebooks" / "03_fusion_eval.ipynb"
if not NOTEBOOK.exists():
    raise SystemExit(f"Notebook not found: {NOTEBOOK}")


def display(*objects):
    for obj in objects:
        print(obj.to_string() if hasattr(obj, "to_string") else obj)


cells = json.loads(NOTEBOOK.read_text(encoding="utf-8"))["cells"]
namespace = {"__name__": "__main__", "display": display}
for number, cell in enumerate(cells):
    if cell["cell_type"] != "code":
        continue
    source = "".join(cell["source"]).replace("from IPython.display import display", "")
    print(f"\n----- cell {number} -----", flush=True)
    try:
        exec(compile(source, f"cell{number}", "exec"), namespace)
    except SystemExit:
        raise
    except Exception:
        traceback.print_exc()
        raise SystemExit(f"Notebook cell {number} failed.")
print("\nDONE")
