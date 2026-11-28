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

export const WEATHER_OPTIONS = ["hot", "warm", "mild", "cool"] as const;
export type Weather = (typeof WEATHER_OPTIONS)[number];

export const TEMP_IDEAL: Record<Weather, number> = {
  hot: 29,
  warm: 25,
  mild: 20,
  cool: 12,
};

export const BUDGET_NUM: Record<BudgetLevel, number> = {
  Budget: 0,
  "Mid-range": 1,
  Luxury: 2,
};

export const DEFAULT_TOLERANCE = 0.3;
export const DEFAULT_N = 5;
export const MAX_N = 20;

export interface RatingMeta {
  id: Rating;
  label: string;
  description: string;
}

export const RATING_META: readonly RatingMeta[] = [
  {
    id: "culture",
    label: "Culture",
    description: "Museums, history and local traditions",
  },
  {
    id: "adventure",
    label: "Adventure",
    description: "Adrenaline, trails and active days",
  },
  {
    id: "nature",
    label: "Nature",
    description: "Landscapes, wildlife and the outdoors",
  },
  {
    id: "beaches",
    label: "Beaches",
    description: "Sand, swimming and the sea",
  },
  {
    id: "nightlife",
    label: "Nightlife",
    description: "Bars, music and late nights",
  },
  {
    id: "cuisine",
    label: "Cuisine",
    description: "Food markets and memorable meals",
  },
  {
    id: "wellness",
    label: "Wellness",
    description: "Rest, spas and slow recovery",
  },
  {
    id: "urban",
    label: "Urban",
    description: "Big-city energy and convenience",
  },
  {
    id: "seclusion",
    label: "Seclusion",
    description: "Quiet, space and fewer crowds",
  },
];

export const RATING_LABEL: Record<Rating, string> = Object.fromEntries(
  RATING_META.map((r) => [r.id, r.label]),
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

export const WEATHER_META: Record<
  Weather,
  { label: string; description: string; ideal: number }
> = {
  hot: { label: "Hot", description: "Around 29 °C", ideal: 29 },
  warm: { label: "Warm", description: "Around 25 °C", ideal: 25 },
  mild: { label: "Mild", description: "Around 20 °C", ideal: 20 },
  cool: { label: "Cool", description: "Around 12 °C", ideal: 12 },
};

export interface CityTypeMeta {
  id: number;
  slug: string;
  name: string;
  shortName: string;
  color: string;
  description: string;
  tagline: string;
}

/** One canonical colour per city type, reused in badges, charts and the map. */
export const CITY_TYPES: readonly CityTypeMeta[] = [
  {
    id: 0,
    slug: "wild-nature",
    name: "Wild nature and adventure escapes",
    shortName: "Wild nature",
    color: "#3F7D58",
    tagline: "Where the landscape leads",
    description:
      "Big landscapes, trails and silence. For travellers who want the outdoors to be the main event, with small towns and raw scenery instead of crowds.",
  },
  {
    id: 1,
    slug: "lively-culture",
    name: "Lively culture, food and nightlife cities",
    shortName: "Lively culture",
    color: "#C0563F",
    tagline: "Cities with a pulse",
    description:
      "Museums, markets, restaurants and a reason to stay out late. These cities reward curiosity with dense culture, strong food scenes and after-dark energy.",
  },
  {
    id: 2,
    slug: "calm-heritage",
    name: "Calm heritage towns",
    shortName: "Calm heritage",
    color: "#A67C2E",
    tagline: "A gentler rhythm",
    description:
      "Slow mornings, old streets and a gentler pace. Places to wander without a checklist, where heritage and everyday life sit comfortably together.",
  },
  {
    id: 3,
    slug: "coastal-island",
    name: "Coastal and island getaways",
    shortName: "Coastal escapes",
    color: "#2E7C9B",
    tagline: "Follow the water",
    description:
      "Salt air, beaches and island time. Coastal cities where the itinerary gives way to the water, long lunches and an unhurried sense of escape.",
  },
];

export const TYPE_BY_ID: Record<number, CityTypeMeta> = Object.fromEntries(
  CITY_TYPES.map((t) => [t.id, t]),
) as Record<number, CityTypeMeta>;

export const TYPE_BY_SLUG: Record<string, CityTypeMeta> = Object.fromEntries(
  CITY_TYPES.map((t) => [t.slug, t]),
);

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

export const TYPE_COLORS: Record<number, string> = Object.fromEntries(
  CITY_TYPES.map((t) => [t.id, t.color]),
) as Record<number, string>;

// ------------------------------------------------------------------ API types

export type CityRatings = Record<Rating, number>;

export interface MonthlyTemp {
  month: number;
  avg: number;
  max: number;
  min: number;
}

export interface PcaPoint {
  x: number;
  y: number;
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
  cluster: number;
  typeId: number;
  typeName: string;
  distOwn: number;
  margin: number;
  unusual: number;
  pca: PcaPoint;
}

export type CitySummary = Omit<
  City,
  "temps" | "idealDurations" | "margin" | "unusual"
>;

export interface CityTypeProfile {
  id: number;
  name: string;
  size: number;
  share: number;
  profile: CityRatings;
  averageBudgetNum: number;
  budgetMix: Record<BudgetLevel, number>;
  averageTempYear: number;
  typicalCities: Array<{
    id: string;
    city: string;
    country: string;
    distOwn: number;
  }>;
}

export interface TypeProfilesResponse {
  typeNames: Record<string, string>;
  types: CityTypeProfile[];
}

export interface TypeDetailResponse {
  type: CityTypeProfile;
  cities: CitySummary[];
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
  types: CityTypeMeta[];
  stats: DatasetStats;
  model: {
    algorithm: string;
    k: number;
    seed: number;
    features: Rating[];
    toleranceDefault: number;
    nDefault: number;
    sklearnVersion: string;
    goldenCases: number;
  };
}

export interface ScorePart {
  weight: number;
  raw: number;
  weighted: number;
}

export interface RecommendBreakdown {
  totalWeight: number;
  scoreRaw: number;
  interests: ScorePart & { distance: number };
  budget: (ScorePart & { diff: number }) | null;
  weather: (ScorePart & { tempInMonth: number | null; ideal: number; mode?: "month" | "best-months" }) | null;
}

export interface RecommendationClimate {
  climateId: number;
  climateName: string;
  isNoise: boolean;
  fit?: number;
  bestMonths?: number[];
}

export interface Recommendation {
  id: string;
  city: string;
  country: string;
  region: string;
  shortDescription: string;
  latitude: number;
  longitude: number;
  budgetLevel: BudgetLevel;
  typeId: number;
  typeName: string;
  score: number;
  tempInMonth: number | null;
  rankInType: number;
  distOwn: number;
  ratings: CityRatings;
  idealDurations: string[];
  pca: PcaPoint;
  breakdown: RecommendBreakdown;
  climate?: RecommendationClimate;
}

export type RecommendationTypeOrigin = "interests";

export interface TypeUsed {
  id: number;
  name: string;
  quality: number;
}

export interface TypeQuality extends TypeUsed {
  chosen: boolean;
}

export type RecommendEngine = "v1" | "v2";

export interface RecommendRequest {
  interests: Partial<Record<Rating, number>>;
  budget?: BudgetLevel;
  month?: number;
  temp?: Weather;
  climate?: number;
  engine?: RecommendEngine;
  n?: number;
  tolerance?: number;
}

export interface RecommendGate {
  v1Types: number[];
}

export interface RecommendResponse {
  results: Recommendation[];
  typesUsed: TypeUsed[];
  typeQualities: TypeQuality[];
  explanation: {
    totalWeight: number;
    tolerance: number;
    n: number;
    bestQuality: number;
    budgetApplied: boolean;
    weatherApplied: boolean;
    month: number | null;
    temp: Weather | null;
    formula: string;
  };
  warnings: string[];
  engine?: RecommendEngine;
  mode?: "month" | "best-months" | null;
  gate?: RecommendGate;
}

export type CitySort = "city" | "country" | "region" | "budget" | "type";

export interface CityQuery {
  region?: string;
  budget?: BudgetLevel;
  type?: string;
  search?: string;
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

export interface ModelMetricRow {
  k: number;
  kmeansSilhouette: number;
  hierarchicalSilhouette: number;
  kmeansDaviesBouldin: number;
  hierarchicalDaviesBouldin: number;
  kmeansInertia: number;
}

export interface AllFeaturesMetricRow {
  k: number;
  kmeansSilhouette: number;
  hierarchicalSilhouette: number;
  gmmSilhouette: number;
  kmeansDaviesBouldin: number;
  hierarchicalDaviesBouldin: number;
  gmmDaviesBouldin: number;
  gmmBic: number;
}

export interface BorderlineCity {
  id: string;
  city: string;
  country: string;
  typeId: number;
  typeName: string;
  margin: number;
}

export interface UnusualCity {
  id: string;
  city: string;
  country: string;
  typeId: number;
  typeName: string;
  unusual: number;
}

export interface ModelMetrics {
  generatedAt: string;
  sklearnVersion: string;
  pythonVersion: string;
  seed: number;
  dataset: DatasetStats;
  dataQuality: {
    rows: number;
    columns: number;
    duplicateIds: number;
    duplicateCityCountry: number;
    duplicateCityNames: number;
    citiesWithMissingTemperatures: number;
    invalidTemperatureJson: number;
    invalidIdealDurations: number;
    ratingsOutOfRange: number;
    unknownBudgetLevels: number;
    invalidCoordinates: number;
    missingValues: number;
    idealDurationVocabulary: Record<string, number>;
    note: string;
  };
  finalFeatureSet: {
    features: Rating[];
    rows: ModelMetricRow[];
    inertia: Array<{ k: number; inertia: number }>;
    note: string;
  };
  exploratoryAllFeatures: {
    features: string[];
    rows: AllFeaturesMetricRow[];
    note: string;
  };
  stability: {
    metric: string;
    seeds: number[];
    scores: number[];
    mean: number;
    worst: number;
  };
  pca: {
    explainedVarianceRatio: number[];
    cumulative: number[];
    explainedVariance2d: number[];
  };
  correlation: {
    labels: Rating[];
    matrix: number[][];
  };
  ratingDistributions: Record<Rating, Record<string, number>>;
  clusterSizes: Array<{ id: number; name: string; size: number }>;
  kSelection: {
    chosenK: number;
    bestSilhouetteK: number;
    bestSilhouette: number;
    chosenSilhouette: number;
    chosenDaviesBouldin: number;
    note: string;
  };
  borderline: BorderlineCity[];
  unusual: UnusualCity[];
}

export interface ProjectionPoint {
  id: string;
  city: string;
  country: string;
  region: string;
  budgetLevel: BudgetLevel;
  typeId: number;
  typeName: string;
  x: number;
  y: number;
  latitude: number;
  longitude: number;
  distOwn: number;
}

export interface ProjectionResponse {
  points: ProjectionPoint[];
  explainedVariance: number[];
}

export interface BorderlineResponse {
  items: BorderlineCity[];
}

export interface UnusualResponse {
  items: UnusualCity[];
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
    types: number;
    goldenCases: number;
    metricsLoaded: boolean;
  };
}

export * from "./climate";
