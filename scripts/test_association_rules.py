import unittest

from scripts.association_rules import (
    apriori,
    build_baskets,
    fp_growth,
    generate_rules,
    suggest_traits,
)


class AssociationRuleTests(unittest.TestCase):
    def setUp(self) -> None:
        self.baskets = [
            frozenset({"culture_high", "cuisine_high", "urban_high", "budget_luxury"}),
            frozenset({"culture_high", "cuisine_high", "urban_high", "budget_budget"}),
            frozenset({"culture_high", "cuisine_high", "beaches_high", "budget_luxury"}),
            frozenset({"nature_high", "beaches_high", "budget_mid_range"}),
        ]

    def test_apriori_and_fp_growth_produce_same_frequent_itemsets(self) -> None:
        self.assertEqual(apriori(self.baskets, 0.25), fp_growth(self.baskets, 0.25))

    def test_rule_measures_use_city_basket_counts(self) -> None:
        itemsets = apriori(self.baskets, 0.25)
        rules = generate_rules(itemsets, len(self.baskets), 0.5)
        rule = next(
            rule for rule in rules
            if set(rule["antecedent"]) == {"culture_high", "cuisine_high"}
            and rule["consequent"] == ["urban_high"]
        )
        self.assertAlmostEqual(rule["support"], 0.5)
        self.assertAlmostEqual(rule["confidence"], 2 / 3)
        self.assertAlmostEqual(rule["lift"], 4 / 3)

    def test_thresholding_and_budget_encoding(self) -> None:
        row = {
            "city": "Example",
            "budget_level": "Mid-range",
            "culture": "4",
            "adventure": "2",
            "nature": "3",
            "beaches": "5",
            "nightlife": "1",
            "cuisine": "3",
            "wellness": "2",
            "urban": "4",
            "seclusion": "1",
        }
        self.assertEqual(
            build_baskets([row], 4)[0],
            frozenset({"culture_high", "beaches_high", "urban_high", "budget_mid_range"}),
        )

    def test_in_house_algorithms_match_mlxtend(self) -> None:
        try:
            import pandas as pd
            from mlxtend.frequent_patterns import apriori as ml_apriori
            from mlxtend.frequent_patterns import association_rules as ml_rules
            from mlxtend.frequent_patterns import fpgrowth as ml_fpgrowth
        except ImportError as error:  # pragma: no cover - dependency guard
            self.skipTest(f"mlxtend is not installed: {error}")

        items = sorted(set().union(*self.baskets))
        frame = pd.DataFrame(
            [{item: item in basket for item in items} for basket in self.baskets]
        )

        def as_sets(table) -> set[frozenset[str]]:
            return {frozenset(row["itemsets"]) for _, row in table.iterrows()}

        for miner in (ml_apriori, ml_fpgrowth):
            reference = miner(frame, min_support=0.25, use_colnames=True)
            ours = apriori(self.baskets, 0.25)
            self.assertEqual(set(ours), as_sets(reference))

        reference_itemsets = ml_apriori(frame, min_support=0.25, use_colnames=True)
        reference_rules = ml_rules(
            reference_itemsets,
            metric="confidence",
            min_threshold=0.5,
        )
        expected = {
            (frozenset(row["antecedents"]), frozenset(row["consequents"]))
            for _, row in reference_rules.iterrows()
        }
        ours = generate_rules(apriori(self.baskets, 0.25), len(self.baskets), 0.5)
        observed = {
            (frozenset(rule["antecedent"]), frozenset(rule["consequent"]))
            for rule in ours
        }
        self.assertEqual(observed, expected)

    def test_suggestions_require_matching_antecedent(self) -> None:
        rules = [
            {
                "antecedent": ["culture_high", "cuisine_high"],
                "consequent": ["urban_high"],
                "support": 0.2,
                "confidence": 0.8,
                "lift": 1.4,
            },
            {
                "antecedent": ["nature_high"],
                "consequent": ["beaches_high"],
                "support": 0.3,
                "confidence": 0.7,
                "lift": 1.2,
            },
        ]
        self.assertEqual(
            suggest_traits({"culture_high", "cuisine_high"}, rules),
            [{
                "trait": "urban_high",
                "support": 0.2,
                "confidence": 0.8,
                "lift": 1.4,
            }],
        )


if __name__ == "__main__":
    unittest.main()
