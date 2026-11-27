import {
  BUDGET_LEVELS,
  BUDGET_NUM,
  CITY_TYPES,
  MONTHS,
  RATING_META,
  RATINGS,
  WEATHER_META,
  WEATHER_OPTIONS,
  type MetaResponse,
} from "@travelmind/shared";
import { getArtifacts } from "../repositories/artifact.repository.js";

export function getMeta(): MetaResponse {
  const { metrics } = getArtifacts();
  return {
    ratings: [...RATING_META],
    budgets: BUDGET_LEVELS.map((value) => ({
      value,
      label: value,
      num: BUDGET_NUM[value],
    })),
    months: [...MONTHS],
    weather: WEATHER_OPTIONS.map((value) => ({
      value,
      label: WEATHER_META[value].label,
      description: WEATHER_META[value].description,
      ideal: WEATHER_META[value].ideal,
    })),
    types: [...CITY_TYPES],
    stats: metrics.dataset,
    model: {
      algorithm: "K-Means",
      k: 4,
      seed: metrics.seed,
      features: [...RATINGS],
      toleranceDefault: 0.3,
      nDefault: 5,
      sklearnVersion: metrics.sklearnVersion,
      goldenCases: getArtifacts().goldenCases.cases.length,
    },
  };
}
