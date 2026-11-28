import {
  BUDGET_LEVELS,
  MONTHS,
  RATINGS,
  TYPE_BY_ID,
  type BudgetLevel,
  type Rating,
  type RecommendRequest,
  type Weather,
  WEATHER_OPTIONS,
} from "@travelmind/shared";

export interface RecommendState {
  interests: Partial<Record<Rating, number>>;
  budget?: BudgetLevel;
  month?: number;
  temp?: Weather;
  climate?: number;
  n: number;
  tolerance: number;
}

export const DEFAULT_RECOMMEND_STATE: RecommendState = {
  interests: { beaches: 5, cuisine: 4 },
  n: 5,
  tolerance: 0.3,
};

const budgetSet = new Set<string>(BUDGET_LEVELS);
const weatherSet = new Set<string>(WEATHER_OPTIONS);

export function parseRecommendState(params: URLSearchParams): RecommendState {
  const hasAny =
    RATINGS.some((rating) => params.has(rating)) ||
    params.has("cleared") ||
    ["budget", "month", "temp", "climate", "n", "tolerance"].some((key) =>
      params.has(key),
    );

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
    Number.isInteger(monthRaw) && monthRaw >= 1 && monthRaw <= 12
      ? monthRaw
      : undefined;

  const tempRaw = params.get("temp");
  const temp = tempRaw && weatherSet.has(tempRaw) ? (tempRaw as Weather) : undefined;

  const climateParam = params.get("climate");
  const climateRaw = Number(climateParam);
  const climate =
    climateParam !== null && Number.isInteger(climateRaw) && climateRaw >= -1
      ? climateRaw
      : undefined;

  const nRaw = Number(params.get("n"));
  const n = Number.isInteger(nRaw) && nRaw >= 1 && nRaw <= 20 ? nRaw : 5;

  const toleranceParam = params.get("tolerance");
  const toleranceRaw = Number(toleranceParam);
  const tolerance =
    toleranceParam !== null &&
    Number.isFinite(toleranceRaw) &&
    toleranceRaw >= 0 &&
    toleranceRaw <= 5
      ? toleranceRaw
      : 0.3;

  return { interests, budget, month, temp, climate, n, tolerance };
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
  if (state.climate !== undefined) params.set("climate", String(state.climate));
  if (state.n !== 5) params.set("n", String(state.n));
  if (state.tolerance !== 0.3) params.set("tolerance", String(state.tolerance));
  return params;
}

export function toRequest(state: RecommendState): RecommendRequest {
  return {
    interests: state.interests,
    ...(state.budget ? { budget: state.budget } : {}),
    ...(state.month ? { month: state.month } : {}),
    ...(state.temp ? { temp: state.temp } : {}),
    ...(state.climate !== undefined ? { climate: state.climate } : {}),
    engine: "v2",
    n: state.n,
    tolerance: state.tolerance,
  };
}

export const MONTH_LABEL = (month: number): string =>
  MONTHS.find((option) => option.value === month)?.label ?? String(month);

export const TYPE_LABEL = (typeId: number): string =>
  TYPE_BY_ID[typeId]?.shortName ?? "City type";
