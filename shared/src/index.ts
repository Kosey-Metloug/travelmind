export const RATINGS = [
  "culture",
  "adventure",
  "nature",
  "beaches",
  "nightlife",
  "cuisine",
  "wellness",
  "urban",
  "seclusion",
] as const;

export type Rating = (typeof RATINGS)[number];

export const BUDGET_LEVELS = ["Budget", "Mid-range", "Luxury"] as const;
export type BudgetLevel = (typeof BUDGET_LEVELS)[number];

export const BUDGET_NUM: Record<BudgetLevel, number> = {
  Budget: 0,
  "Mid-range": 1,
  Luxury: 2,
};

export const WEATHER_OPTIONS = ["hot", "warm", "mild", "cool"] as const;
export type Weather = (typeof WEATHER_OPTIONS)[number];

export const TEMP_IDEAL: Record<Weather, number> = {
  hot: 28,
  warm: 22,
  mild: 16,
  cool: 9,
};

export const DEFAULT_N = 5;
export const MAX_N = 20;
export const HIGH_RATING_THRESHOLD = 4;

export interface RatingMeta {
  id: Rating;
  label: string;
  description: string;
}

export const RATING_META: readonly RatingMeta[] = [
  { id: "culture", label: "Culture", description: "Museums, history and local traditions" },
  { id: "adventure", label: "Adventure", description: "Adrenaline, trails and active days" },
  { id: "nature", label: "Nature", description: "Landscapes, wildlife and the outdoors" },
  { id: "beaches", label: "Beaches", description: "Sand, swimming and the sea" },
  { id: "nightlife", label: "Nightlife", description: "Bars, music and late nights" },
  { id: "cuisine", label: "Cuisine", description: "Food markets and memorable meals" },
  { id: "wellness", label: "Wellness", description: "Rest, spas and slow recovery" },
  { id: "urban", label: "Urban", description: "Big-city energy and convenience" },
  { id: "seclusion", label: "Seclusion", description: "Quiet, space and fewer crowds" },
];

export const RATING_LABEL: Record<Rating, string> = Object.fromEntries(
  RATING_META.map((rating) => [rating.id, rating.label]),
) as Record<Rating, string>;

export interface MonthOption {
  value: number;
  label: string;
  short: string;
}

export const MONTHS: readonly MonthOption[] = [
  { value: 1, label: "January", short: "Jan" },
  { value: 2, label: "February", short: "Feb" },
  { value: 3, label: "March", short: "Mar" },
  { value: 4, label: "April", short: "Apr" },
  { value: 5, label: "May", short: "May" },
  { value: 6, label: "June", short: "Jun" },
  { value: 7, label: "July", short: "Jul" },
  { value: 8, label: "August", short: "Aug" },
  { value: 9, label: "September", short: "Sep" },
  { value: 10, label: "October", short: "Oct" },
  { value: 11, label: "November", short: "Nov" },
  { value: 12, label: "December", short: "Dec" },
];

export const WEATHER_META: Record<Weather, { label: string; description: string; ideal: number }> = {
  hot: { label: "Hot", description: "Around 28 °C", ideal: 28 },
  warm: { label: "Warm", description: "Around 22 °C", ideal: 22 },
  mild: { label: "Mild", description: "Around 16 °C", ideal: 16 },
  cool: { label: "Cool", description: "Around 9 °C", ideal: 9 },
};

// ------------------------------------------------------------------ climate bands

export const CLIMATE_FEATURES = ["mean", "range", "hot_months", "cold_months"] as const;
export type ClimateFeature = (typeof CLIMATE_FEATURES)[number];

export interface ClimateBandMeta {
  label: string;
  text: string;
}

export interface ClimateFeatureMeta {
  id: ClimateFeature;
  label: string;
  short: string;
  unit: string;
  description: string;
  bands: readonly ClimateBandMeta[];
}

export const CLIMATE_FEATURE_META: Record<ClimateFeature, ClimateFeatureMeta> = {
  mean: {
    id: "mean",
    label: "Yearly mean temperature",
    short: "Mean",
    unit: "°C",
    description: "The average of the twelve monthly means.",
    bands: [
      { label: "cold", text: "below 10 °C" },
      { label: "cool", text: "10 to 13 °C" },
      { label: "mild", text: "13 to 22 °C" },
      { label: "hot", text: "22 °C or more" },
    ],
  },
  range: {
    id: "range",
    label: "Annual temperature range",
    short: "Range",
    unit: "°C",
    description: "Warmest monthly mean minus coldest monthly mean.",
    bands: [
      { label: "low", text: "below 10 °C" },
      { label: "medium", text: "10 to 24 °C" },
      { label: "high", text: "24 °C or more" },
    ],
  },
  hot_months: {
    id: "hot_months",
    label: "Months at 25 °C or more",
    short: "Hot months",
    unit: "months",
    description: "How many months have a mean of at least 25 °C.",
    bands: [
      { label: "none", text: "no month at 25 °C or more" },
      { label: "some", text: "1 to 4 months at 25 °C or more" },
      { label: "many", text: "5 or more months at 25 °C or more" },
    ],
  },
  cold_months: {
    id: "cold_months",
    label: "Months at 10 °C or less",
    short: "Cold months",
    unit: "months",
    description: "How many months have a mean of at most 10 °C.",
    bands: [
      { label: "none", text: "no month at 10 °C or less" },
      { label: "some", text: "1 to 3 months at 10 °C or less" },
      { label: "many", text: "4 or more months at 10 °C or less" },
    ],
  },
};

export type ClimateBands = Partial<Record<ClimateFeature, string>>;
export type CityClimateBands = Record<ClimateFeature, string>;

// ------------------------------------------------------------------ regions

export const REGIONS = [
  "africa",
  "asia",
  "europe",
  "middle_east",
  "north_america",
  "oceania",
  "south_america",
] as const;

export type Region = (typeof REGIONS)[number];

export const REGION_LABELS: Record<Region, string> = {
  africa: "Africa",
  asia: "Asia",
  europe: "Europe",
  middle_east: "Middle East",
  north_america: "North America",
  oceania: "Oceania",
  south_america: "South America",
};

export function regionLabel(region: string): string {
  return REGION_LABELS[region as Region] ?? region.replaceAll("_", " ");
}

// ------------------------------------------------------------------ catalogue types

export type CityRatings = Record<Rating, number>;

export interface MonthlyTemp {
  month: number;
  avg: number;
  max: number;
  min: number;
}

export interface CityClimateInfo {
  bands: CityClimateBands;
  seasonality: number;
  seasonalityNorm: number;
  bestMonths: Record<Weather, number[]>;
}

export interface City {
  id: string;
  city: string;
  country: string;
  region: string;
  shortDescription: string;
  latitude: number;
  longitude: number;
  budgetLevel: BudgetLevel;
  budgetNum: number;
  ratings: CityRatings;
  idealDurations: string[];
  temps: MonthlyTemp[];
  tempYear: number;
  tempRange: number;
  climate: CityClimateInfo;
}

export type CitySummary = Omit<City, "temps" | "idealDurations">;

export type CitySort = "city" | "country" | "region" | "budget" | "mean";

export interface CityQuery {
  region?: string;
  budget?: BudgetLevel;
  search?: string;
  band?: ClimateFeature;
  bandValue?: string;
  page?: number;
  pageSize?: number;
  sort?: CitySort;
  order?: "asc" | "desc";
}

export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface CityListResponse extends Pagination {
  items: CitySummary[];
}

export interface CityPoint {
  id: string;
  city: string;
  country: string;
  region: string;
  latitude: number;
  longitude: number;
  tempYear: number;
  bands: CityClimateBands;
}

export interface CityPointsResponse {
  total: number;
  points: CityPoint[];
}

export interface DatasetStats {
  cities: number;
  countries: number;
  regions: Record<string, number>;
  budgetLevels: Record<string, number>;
  ratingMeans: CityRatings;
  ratingStds: CityRatings;
  temperature: {
    yearMean: number;
    yearMin: number;
    yearMax: number;
    rangeMean: number;
  };
}

export interface MetaResponse {
  ratings: RatingMeta[];
  budgets: Array<{ value: BudgetLevel; label: string; num: number }>;
  months: MonthOption[];
  weather: Array<{ value: Weather; label: string; description: string; ideal: number }>;
  regions: Array<{ value: string; label: string }>;
  stats: DatasetStats;
  model: {
    algorithm: string;
    minSupport: number;
    minConfidence: number;
    highRatingThreshold: number;
    rules: number;
    itemsets: number;
    configurations: number;
    f1: number;
    coverage: number;
    lift: number;
    goldenCases: number;
    climate: {
      rules: number;
      pairsTested: number;
      stability: number;
      coverage: number;
      alpha: number;
    };
  };
}

// ------------------------------------------------------------------ recommender types

export interface RuleFired {
  antecedent: string[];
  consequent: string[];
  support: number;
  confidence: number;
  lift: number;
  overlap: string[];
}

export interface RecommendComponents {
  interests: { weight: number; distance: number; raw: number };
  rules: { weight: number; raw: number; fired: number };
  budget: { weight: number; raw: number } | null;
  weather: {
    weight: number;
    raw: number;
    mode: "month" | "best-months";
    month: number | null;
  } | null;
}

export interface Recommendation {
  rank: number;
  id: string;
  city: string;
  country: string;
  region: string;
  shortDescription: string;
  latitude: number;
  longitude: number;
  budgetLevel: BudgetLevel;
  score: number;
  ratings: CityRatings;
  idealDurations: string[];
  temps: MonthlyTemp[];
  climate: CityClimateInfo;
  components: RecommendComponents;
  firedRules: RuleFired[];
  matchedInterests: Rating[];
}

export interface RecommendRequest {
  interests: Partial<Record<Rating, number>>;
  budget?: BudgetLevel;
  month?: number;
  temp?: Weather;
  climate?: ClimateBands;
  n?: number;
}

export interface RecommendResponse {
  results: Recommendation[];
  explanation: {
    n: number;
    highRatingThreshold: number;
    budgetApplied: boolean;
    weatherApplied: boolean;
    month: number | null;
    temp: Weather | null;
    climate: ClimateBands;
    totalWeight: number;
    formula: string;
  };
  warnings: string[];
}

// ------------------------------------------------------------------ model types

export interface RuleConfigRow {
  algorithm: string;
  min_support: number;
  min_confidence: number;
  high_threshold: number;
  frequent_itemsets: number;
  rules: number;
  coverage: number;
  precision: number;
  recall: number;
  f1: number;
  lift: number;
}

export interface RulesMetricsResponse {
  model: string;
  version: number;
  algorithm: string;
  parameters: {
    minSupport: number;
    minConfidence: number;
    highRatingThreshold: number;
  };
  dataset: { cities: number; items: number };
  selectionMetrics: {
    coverage: number;
    precision: number;
    recall: number;
    f1: number;
    lift: number;
  };
  selectionCriterion: string;
  configurations: RuleConfigRow[];
  selected: RuleConfigRow;
  itemsets: number;
  rulesCount: number;
  recommender: {
    weights: Record<string, number>;
    budgetUnderPenalty: number;
    budgetOverPenalty: number;
    tempTolerance: number;
    maxFiredRules: number;
  };
}

export interface RuleItem {
  antecedent: string[];
  consequent: string[];
  support: number;
  confidence: number;
  lift: number;
}

export interface ModelRulesQuery {
  rating?: Rating;
  minLift?: number;
  sort?: "lift" | "confidence" | "support";
  order?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

export interface RulesResponse extends Pagination {
  items: RuleItem[];
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface HealthResponse {
  status: "ok";
  uptimeSeconds: number;
  version: string;
  timestamp: string;
  artifacts: {
    cities: number;
    rules: number;
    climateRules: number;
    goldenCases: number;
  };
}

export * from "./climate";
