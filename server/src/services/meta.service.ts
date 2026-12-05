import {
  BUDGET_LEVELS,
  BUDGET_NUM,
  MONTHS,
  RATING_META,
  RATINGS,
  REGIONS,
  REGION_LABELS,
  WEATHER_META,
  WEATHER_OPTIONS,
  type CityRatings,
  type DatasetStats,
  type MetaResponse,
  type Rating,
} from "@travelmind/shared";
import { getArtifacts } from "../repositories/artifact.repository.js";

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function stats(): DatasetStats {
  const { cities } = getArtifacts();
  const countries = new Set(cities.map((city) => city.country));
  const regions: Record<string, number> = {};
  const budgetLevels: Record<string, number> = {};
  for (const city of cities) {
    regions[city.region] = (regions[city.region] ?? 0) + 1;
    budgetLevels[city.budgetLevel] = (budgetLevels[city.budgetLevel] ?? 0) + 1;
  }

  const ratingMeans = {} as CityRatings;
  const ratingStds = {} as CityRatings;
  for (const rating of RATINGS) {
    const values = cities.map((city) => city.ratings[rating]);
    const mean = values.reduce((total, value) => total + value, 0) / values.length;
    const variance =
      values.reduce((total, value) => total + (value - mean) ** 2, 0) / values.length;
    ratingMeans[rating] = round(mean);
    ratingStds[rating] = round(Math.sqrt(variance));
  }

  const years = cities.map((city) => city.tempYear);
  const ranges = cities.map((city) => city.tempRange);

  return {
    cities: cities.length,
    countries: countries.size,
    regions,
    budgetLevels,
    ratingMeans,
    ratingStds,
    temperature: {
      yearMean: round(years.reduce((total, value) => total + value, 0) / years.length),
      yearMin: round(Math.min(...years)),
      yearMax: round(Math.max(...years)),
      rangeMean: round(ranges.reduce((total, value) => total + value, 0) / ranges.length),
    },
  };
}

export function getMeta(): MetaResponse {
  const { rules, climate, goldenCases } = getArtifacts();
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
    regions: REGIONS.map((value) => ({ value, label: REGION_LABELS[value] })),
    stats: stats(),
    model: {
      algorithm: rules.algorithm,
      minSupport: rules.parameters.minSupport,
      minConfidence: rules.parameters.minConfidence,
      highRatingThreshold: rules.parameters.highRatingThreshold,
      rules: rules.rules.length,
      itemsets: rules.itemsets,
      configurations: rules.configurations.length,
      f1: rules.selectionMetrics.f1,
      coverage: rules.selectionMetrics.coverage,
      lift: rules.selectionMetrics.lift,
      goldenCases: goldenCases.cases.length,
      climate: {
        rules: climate.rules.length,
        pairsTested: climate.significance.pairsTested,
        stability: climate.stability.mean,
        coverage: climate.coverage,
        alpha: climate.significance.alpha,
      },
    },
  };
}

export function ratingMeta(id: Rating) {
  return RATING_META.find((rating) => rating.id === id);
}
