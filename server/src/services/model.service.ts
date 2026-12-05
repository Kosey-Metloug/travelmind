import type {
  RuleConfigRow,
  RulesMetricsResponse,
  RulesResponse,
} from "@travelmind/shared";
import { getArtifacts } from "../repositories/artifact.repository.js";
import type { ModelRulesQueryInput } from "../schemas/query.schema.js";

const RECOMMENDER = {
  weights: { interests: 0.55, rules: 0.25, budget: 0.1, weather: 0.1 },
  budgetUnderPenalty: 0.1,
  budgetOverPenalty: 0.3,
  tempTolerance: 15,
  maxFiredRules: 5,
};

export function getRulesMetrics(): RulesMetricsResponse {
  const { rules } = getArtifacts();
  return {
    model: rules.model,
    version: rules.version,
    algorithm: rules.algorithm,
    parameters: rules.parameters,
    dataset: rules.dataset,
    selectionMetrics: rules.selectionMetrics,
    selectionCriterion: rules.selectionCriterion,
    configurations: rules.configurations as RuleConfigRow[],
    selected: rules.selected as RuleConfigRow,
    itemsets: rules.itemsets,
    rulesCount: rules.rules.length,
    recommender: RECOMMENDER,
  };
}

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

export function getRules(query: ModelRulesQueryInput): RulesResponse {
  const { rules } = getArtifacts();
  const consequent = query.rating ? `${query.rating}_high` : null;
  const filtered = rules.rules.filter((rule) => {
    if (rule.lift < query.minLift) return false;
    if (consequent && !rule.consequent.includes(consequent)) return false;
    return true;
  });

  const direction = query.order === "desc" ? -1 : 1;
  filtered.sort((a, b) => {
    const difference = (a[query.sort] - b[query.sort]) * direction;
    if (difference !== 0) return difference;
    return (
      collator.compare(a.antecedent.join(","), b.antecedent.join(",")) ||
      collator.compare(a.consequent.join(","), b.consequent.join(","))
    );
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
  const start = (query.page - 1) * query.pageSize;
  return {
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages,
    items: filtered.slice(start, start + query.pageSize),
  };
}
