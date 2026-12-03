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
