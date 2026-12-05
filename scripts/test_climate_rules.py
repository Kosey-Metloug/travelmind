import json
import math
import unittest
from pathlib import Path

from scripts.climate_rules_core import (
    ITEM_SPEC,
    benjamini_hochberg,
    bootstrap_stability,
    compute_features,
    discretize,
    mine_rules,
)

ROOT = Path(__file__).resolve().parents[1]
MODEL = ROOT / "data" / "processed" / "climate_model.json"


class ClimateRuleTests(unittest.TestCase):
    def test_bands_partition_the_cities(self) -> None:
        import numpy as np

        features = compute_features(np.array([[10.0] * 12, [25.0] * 12]))
        items = discretize(features)
        for feature in ITEM_SPEC:
            columns = [column for column in items.columns if column.startswith(feature + "=")]
            self.assertTrue((items[columns].sum(axis=1) == 1).all())

    def test_benjamini_hochberg_is_monotone(self) -> None:
        p_values = [0.001, 0.008, 0.039, 0.041, 0.042, 0.06, 0.074, 0.205]
        q_values = benjamini_hochberg(p_values)
        self.assertEqual(len(q_values), len(p_values))
        ordered = sorted(zip(p_values, q_values))
        for (_, previous), (_, current) in zip(ordered, ordered[1:]):
            self.assertLessEqual(previous, current + 1e-12)
        for p_value, q_value in zip(p_values, q_values):
            self.assertGreaterEqual(q_value + 1e-12, p_value)

    def test_exported_rules_have_adjusted_p_values(self) -> None:
        payload = json.loads(MODEL.read_text(encoding="utf-8"))
        alpha = payload["thresholds"]["alpha"]
        for rule in payload["rules"]:
            self.assertGreaterEqual(rule["qValue"] + 1e-12, rule["pValue"])
            self.assertLessEqual(rule["qValue"], alpha + 1e-12)
            self.assertGreaterEqual(rule["lift"], payload["selection"]["minLift"] - 1e-9)
            self.assertTrue(math.isfinite(rule["support"]))
            self.assertTrue(math.isfinite(rule["confidence"]))

    def test_bootstrap_stability_is_bounded(self) -> None:
        import numpy as np
        import pandas as pd

        rng = np.random.default_rng(0)
        frame = pd.DataFrame(
            {
                "mean": rng.uniform(5, 28, 60),
                "range": rng.uniform(3, 30, 60),
                "hot_months": rng.integers(0, 12, 60),
                "cold_months": rng.integers(0, 12, 60),
                "culture": rng.integers(1, 6, 60),
            }
        )
        items = discretize(frame[["mean", "range", "hot_months", "cold_months"]])
        antecedents = {column: items[column].to_numpy(dtype=bool) for column in items.columns}
        consequents = {"culture_high": frame["culture"].to_numpy() >= 4}
        params = {"minCount": 3, "minConfidence": 0.3, "minLift": 1.0, "alpha": 0.05}
        rules, _tested = mine_rules(
            antecedents,
            consequents,
            min_count=int(params["minCount"]),
            min_confidence=float(params["minConfidence"]),
            min_lift=float(params["minLift"]),
            alpha=float(params["alpha"]),
        )
        stability = bootstrap_stability(
            antecedents,
            consequents,
            params=params,
            reference=rules,
            n_boot=3,
        )
        self.assertEqual(stability["runs"], 3.0)
        self.assertGreaterEqual(stability["min"], 0.0)
        self.assertLessEqual(stability["max"], 1.0)


if __name__ == "__main__":
    unittest.main()
