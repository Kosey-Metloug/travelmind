import {
  BUDGET_LEVELS,
  CLIMATE_FEATURES,
  MONTHS,
  RATINGS,
  WEATHER_OPTIONS,
  type BudgetLevel,
  type ClimateBands,
  type ClimateFeature,
  type Rating,
  type RecommendRequest,
  type Weather,
} from "@travelmind/shared";

export interface RecommendState {
  interests: Partial<Record<Rating, number>>;
  budget?: BudgetLevel;
  month?: number;
  temp?: Weather;
  climate: ClimateBands;
  n: number;
}

export const DEFAULT_RECOMMEND_STATE: RecommendState = {
  interests: { beaches: 5, cuisine: 4 },
  climate: {},
  n: 5,
};

const budgetSet = new Set<string>(BUDGET_LEVELS);
const weatherSet = new Set<string>(WEATHER_OPTIONS);

export function parseRecommendState(params: URLSearchParams): RecommendState {
  const hasAny =
    RATINGS.some((rating) => params.has(rating)) ||
    params.has("cleared") ||
    CLIMATE_FEATURES.some((feature) => params.has(feature)) ||
    ["budget", "month", "temp", "n"].some((key) => params.has(key));

  if (!hasAny) return DEFAULT_RECOMMEND_STATE;

  const interests: Partial<Record<Rating, number>> = {};
  for (const rating of RATINGS) {
    const raw = params.get(rating);
    if (!raw) continue;
    const value = Number(raw);
    if (Number.isInteger(value) && value >= 1 && value <= 5) interests[rating] = value;
  }

  const budgetRaw = params.get("budget");
  const budget =
    budgetRaw && budgetSet.has(budgetRaw) ? (budgetRaw as BudgetLevel) : undefined;

  const monthRaw = Number(params.get("month"));
  const month =
    Number.isInteger(monthRaw) && monthRaw >= 1 && monthRaw <= 12 ? monthRaw : undefined;

  const tempRaw = params.get("temp");
  const temp = tempRaw && weatherSet.has(tempRaw) ? (tempRaw as Weather) : undefined;

  const climate: ClimateBands = {};
  for (const feature of CLIMATE_FEATURES) {
    const value = params.get(feature);
    if (value) climate[feature] = value;
  }

  const nRaw = Number(params.get("n"));
  const n = Number.isInteger(nRaw) && nRaw >= 1 && nRaw <= 20 ? nRaw : 5;

  return { interests, budget, month, temp, climate, n };
}

export function toSearchParams(state: RecommendState): URLSearchParams {
  const params = new URLSearchParams();
  for (const rating of RATINGS) {
    const value = state.interests[rating];
    if (value !== undefined) params.set(rating, String(value));
  }
  if (Object.keys(state.interests).length === 0) params.set("cleared", "1");
  if (state.budget) params.set("budget", state.budget);
  if (state.month) params.set("month", String(state.month));
  if (state.temp) params.set("temp", state.temp);
  for (const feature of CLIMATE_FEATURES) {
    const value = state.climate[feature];
    if (value) params.set(feature, value);
  }
  if (state.n !== 5) params.set("n", String(state.n));
  return params;
}

export function toRequest(state: RecommendState): RecommendRequest {
  return {
    interests: state.interests,
    ...(state.budget ? { budget: state.budget } : {}),
    ...(state.month ? { month: state.month } : {}),
    ...(state.temp ? { temp: state.temp } : {}),
    ...(Object.keys(state.climate).length > 0 ? { climate: state.climate } : {}),
    n: state.n,
  };
}

export const MONTH_LABEL = (month: number): string =>
  MONTHS.find((option) => option.value === month)?.label ?? String(month);

export function activeClimateCount(climate: ClimateBands): number {
  return Object.values(climate).filter(Boolean).length;
}

export function featureLabel(feature: ClimateFeature): string {
  return feature.replaceAll("_", " ");
}
