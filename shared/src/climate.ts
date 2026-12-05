import type {
  CityClimateBands,
  ClimateBands,
  ClimateFeature,
  MonthlyTemp,
  Rating,
  Weather,
} from "./index";

export interface ClimateRulesQuery {
  feature?: ClimateFeature;
  label?: string;
  consequent?: Rating | "budget";
  minLift?: number;
  maxQ?: number;
  sort?: "lift" | "confidence" | "support" | "qValue";
  order?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

export interface ClimateBand {
  feature: ClimateFeature;
  label: string;
  item: string;
  lower: number | null;
  upper: number | null;
  text: string;
  count: number;
  share: number;
}

export interface ClimateBandResponse {
  model: string;
  version: number;
  dataset: { cities: number; ratings: number; budgetLevels: number };
  thresholds: {
    hotMonthC: number;
    coldMonthC: number;
    highRatingThreshold: number;
    alpha: number;
  };
  features: ClimateFeature[];
  bands: ClimateBand[];
}

export interface ClimateRuleAntecedent {
  item: string;
  feature: ClimateFeature;
  label: string;
  text: string;
}

export interface ClimateRuleConsequent {
  kind: "rating" | "budget";
  item: string;
  label: string;
  text: string;
}

export interface ClimateRule {
  antecedent: ClimateRuleAntecedent;
  consequent: ClimateRuleConsequent;
  count: number;
  support: number;
  confidence: number;
  lift: number;
  leverage: number;
  pValue: number;
  qValue: number;
}

export interface ClimateRulesResponse {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  items: ClimateRule[];
}

export interface ClimateGridRow {
  minSupport: number;
  minConfidence: number;
  minLift: number;
  minCount: number;
  pairsTested: number;
  rules: number;
  coverage: number;
  meanLift: number;
  maxQ: number;
  eligible: boolean;
  stability: { runs: number; mean: number; min: number; max: number } | null;
}

export interface ClimateMetricsResponse {
  model: string;
  version: number;
  seed: number;
  versions: Record<string, string>;
  dataset: { cities: number; ratings: number; budgetLevels: number };
  thresholds: {
    hotMonthC: number;
    coldMonthC: number;
    highRatingThreshold: number;
    alpha: number;
  };
  bands: ClimateBand[];
  bandsSpec: Record<ClimateFeature, Array<{ label: string; lower: number | null; upper: number | null }>>;
  grid: ClimateGridRow[];
  selection: {
    minSupport: number;
    minConfidence: number;
    minLift: number;
    minCount: number;
    rules: number;
    coverage: number;
    meanLift: number;
    criterion: string;
  };
  significance: {
    test: string;
    correction: string;
    alpha: number;
    pairsTested: number;
    rulesKept: number;
    maxQ: number;
  };
  stability: { runs: number; mean: number; min: number; max: number };
  coverage: number;
  rules: ClimateRule[];
  features: ClimateFeature[];
}

export interface CityClimateResponse {
  cityId: string;
  city: string;
  country: string;
  region: string;
  bands: CityClimateBands;
  seasonality: number;
  bestMonths: Record<Weather, number[]>;
  temps: MonthlyTemp[];
  rules: ClimateRule[];
  months: Array<{ month: number; avg: number; max: number; min: number }>;
}

export interface ClimateFinderRequest {
  bands?: ClimateBands;
  month?: number;
  temp?: Weather;
  minLift?: number;
  n?: number;
}

export interface ClimateFinderCity {
  id: string;
  city: string;
  country: string;
  region: string;
  latitude: number;
  longitude: number;
  bands: CityClimateBands;
  score: number;
  bestMonths: Record<Weather, number[]>;
  temps: MonthlyTemp[];
  matchedRules: ClimateRule[];
}

export interface ClimateFinderResponse {
  results: ClimateFinderCity[];
  rules: ClimateRule[];
  explanation: {
    bands: ClimateBands;
    month: number | null;
    temp: Weather | null;
    total: number;
    note: string;
  };
}
