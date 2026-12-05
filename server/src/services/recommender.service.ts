import {
  BUDGET_NUM,
  RATINGS,
  TEMP_IDEAL,
  type City,
  type CityClimateBands,
  type Rating,
  type RecommendComponents,
  type RecommendResponse,
  type Recommendation,
  type RuleFired,
  type RuleItem,
} from "@travelmind/shared";
import { getArtifacts } from "../repositories/artifact.repository.js";
import type { RecommendInput } from "../schemas/recommend.schema.js";

const INTEREST_WEIGHT = 0.55;
const RULE_WEIGHT = 0.25;
const BUDGET_WEIGHT = 0.1;
const WEATHER_WEIGHT = 0.1;
const BUDGET_UNDER_PENALTY = 0.1;
const BUDGET_OVER_PENALTY = 0.3;
const TEMP_TOLERANCE = 15;
const MAX_FIRED_RULES = 5;

const BUDGET_ITEMS: Record<string, string> = {
  Budget: "budget_budget",
  "Mid-range": "budget_mid_range",
  Luxury: "budget_luxury",
};

function clamp(value: number, low = 0, high = 1): number {
  return Math.min(high, Math.max(low, value));
}

/** Same as scripts/common.py round_half_up: half away from zero. */
function round6(value: number): number {
  const factor = 1_000_000;
  const scaled = value * factor;
  const rounded = scaled >= 0 ? Math.floor(scaled + 0.5) : Math.ceil(scaled - 0.5);
  return rounded / factor;
}

function cityBasket(city: City, threshold: number): Set<string> {
  const basket = new Set<string>([BUDGET_ITEMS[city.budgetLevel]!]);
  for (const rating of RATINGS) {
    if (city.ratings[rating] >= threshold) basket.add(`${rating}_high`);
  }
  return basket;
}

function desiredItems(
  interests: Partial<Record<Rating, number>>,
  budget: string | undefined,
  threshold: number,
): Set<string> {
  const items = new Set<string>();
  for (const [rating, value] of Object.entries(interests)) {
    if (value !== undefined && value >= threshold) items.add(`${rating}_high`);
  }
  if (budget) items.add(BUDGET_ITEMS[budget]!);
  return items;
}

function interestComponent(
  city: City,
  interests: Partial<Record<Rating, number>>,
): { distance: number; raw: number } {
  const entries = Object.entries(interests) as Array<[Rating, number]>;
  if (entries.length === 0) return { distance: 0, raw: 0 };
  let squares = 0;
  for (const [rating, value] of entries) {
    const difference = city.ratings[rating] - value;
    squares += difference * difference;
  }
  const distance = Math.sqrt(squares);
  const raw = clamp(1 - distance / (4 * Math.sqrt(entries.length)));
  return { distance, raw };
}

function budgetComponent(city: City, budget: string | undefined): number | null {
  if (!budget) return null;
  const difference = city.budgetNum - BUDGET_NUM[budget as keyof typeof BUDGET_NUM];
  const penalty = difference < 0 ? BUDGET_UNDER_PENALTY : BUDGET_OVER_PENALTY;
  return clamp(1 - penalty * Math.abs(difference));
}

function weatherComponent(
  city: City,
  month: number | undefined,
  temp: RecommendInput["temp"],
): { raw: number; mode: "month" | "best-months"; month: number | null } | null {
  if (!temp) return null;
  const ideal = TEMP_IDEAL[temp];
  if (month) {
    const average = city.temps[month - 1]?.avg ?? 0;
    return { raw: clamp(1 - Math.abs(average - ideal) / TEMP_TOLERANCE), mode: "month", month };
  }
  const months = city.climate.bestMonths[temp] ?? [];
  if (months.length === 0) return null;
  const fits = months.map((index) =>
    clamp(1 - Math.abs((city.temps[index - 1]?.avg ?? 0) - ideal) / TEMP_TOLERANCE),
  );
  return {
    raw: fits.reduce((total, value) => total + value, 0) / fits.length,
    mode: "best-months",
    month: null,
  };
}

function compareTuple(left: string[], right: string[]): number {
  const length = Math.min(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    const result = left[index]!.localeCompare(right[index]!);
    if (result !== 0) return result;
  }
  return left.length - right.length;
}

interface FiredRule extends RuleFired {
  strength: number;
}

interface PreparedRules {
  byCity: Map<string, RuleItem[]>;
}

let preparedCache: PreparedRules | null = null;

/**
 * Matching a rule antecedent to a city basket does not depend on the request.
 * Compute it once so a request only iterates the rules a city can actually fire.
 */
function prepareRules(): PreparedRules {
  if (preparedCache) return preparedCache;
  const { rules, cities } = getArtifacts();
  const threshold = rules.parameters.highRatingThreshold;
  const byCity = new Map<string, RuleItem[]>();
  for (const city of cities) {
    const basket = cityBasket(city, threshold);
    const matched: RuleItem[] = [];
    for (const rule of rules.rules) {
      if (rule.antecedent.length === 0) continue;
      if (rule.antecedent.every((item) => basket.has(item))) matched.push(rule);
    }
    byCity.set(city.id, matched);
  }
  preparedCache = { byCity };
  return preparedCache;
}

interface RuleScore {
  sum: number;
  fired: number;
}

/** Score-only pass: no arrays and no sorting, so every city stays cheap. */
function scoreRules(matchedRules: RuleItem[], desired: Set<string>): RuleScore {
  let sum = 0;
  let fired = 0;
  for (const rule of matchedRules) {
    let overlap = 0;
    for (const item of rule.consequent) {
      if (desired.has(item)) overlap += 1;
    }
    if (overlap === 0) continue;
    sum += rule.confidence * rule.lift * overlap;
    fired += 1;
  }
  return { sum, fired };
}

function explainRules(matchedRules: RuleItem[], desired: Set<string>): FiredRule[] {
  const fired: FiredRule[] = [];
  for (const rule of matchedRules) {
    const overlap = rule.consequent.filter((item) => desired.has(item));
    if (overlap.length === 0) continue;
    fired.push({
      antecedent: [...rule.antecedent].sort(),
      consequent: [...rule.consequent].sort(),
      support: rule.support,
      confidence: rule.confidence,
      lift: rule.lift,
      overlap: [...overlap].sort(),
      strength: rule.confidence * rule.lift * overlap.length,
    });
  }
  fired.sort(
    (a, b) =>
      b.strength - a.strength ||
      b.confidence - a.confidence ||
      compareTuple(a.antecedent, b.antecedent) ||
      compareTuple(a.consequent, b.consequent),
  );
  return fired;
}

interface ScoredCity {
  city: City;
  score: number;
  interestDistance: number;
  interestRaw: number;
  ruleRaw: number;
  budgetRaw: number | null;
  weather: { raw: number; mode: "month" | "best-months"; month: number | null } | null;
  firedCount: number;
  totalWeight: number;
}

export function recommend(input: RecommendInput): RecommendResponse {
  const { rules, cities } = getArtifacts();
  const prepared = prepareRules();
  const threshold = rules.parameters.highRatingThreshold;
  const desired = desiredItems(input.interests, input.budget, threshold);
  const warnings: string[] = [];
  if (input.month && !input.temp) {
    warnings.push(
      "A month without a weather preference is ignored. Choose both to apply weather.",
    );
  }
  if (input.climate) {
    warnings.push(
      "Climate bands filter the catalogue before scoring; they are a-priori bands, not learned groups.",
    );
  }

  const scored: ScoredCity[] = [];
  for (const city of cities) {
    if (
      input.climate &&
      Object.entries(input.climate).some(
        ([feature, label]) =>
          city.climate.bands[feature as keyof CityClimateBands] !== label,
      )
    ) {
      continue;
    }
    const interests = interestComponent(city, input.interests);
    const ruleScore = scoreRules(prepared.byCity.get(city.id) ?? [], desired);
    const ruleSum = ruleScore.sum;
    const ruleRaw = ruleSum > 0 ? ruleSum / (1 + ruleSum) : 0;
    const budgetRaw = budgetComponent(city, input.budget);
    const weather = weatherComponent(city, input.month, input.temp);

    let totalWeight = INTEREST_WEIGHT + RULE_WEIGHT;
    let weighted = INTEREST_WEIGHT * interests.raw + RULE_WEIGHT * ruleRaw;
    if (budgetRaw !== null) {
      totalWeight += BUDGET_WEIGHT;
      weighted += BUDGET_WEIGHT * budgetRaw;
    }
    if (weather !== null) {
      totalWeight += WEATHER_WEIGHT;
      weighted += WEATHER_WEIGHT * weather.raw;
    }

    scored.push({
      city,
      score: weighted / totalWeight,
      interestDistance: interests.distance,
      interestRaw: interests.raw,
      ruleRaw,
      budgetRaw,
      weather,
      firedCount: ruleScore.fired,
      totalWeight,
    });
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      b.ruleRaw - a.ruleRaw ||
      a.interestDistance - b.interestDistance ||
      a.city.city.localeCompare(b.city.city) ||
      a.city.id.localeCompare(b.city.id),
  );

  const results: Recommendation[] = scored.slice(0, input.n).map((item, index) => {
    const fired = explainRules(prepared.byCity.get(item.city.id) ?? [], desired);
    const components: RecommendComponents = {
      interests: {
        weight: INTEREST_WEIGHT,
        distance: round6(item.interestDistance),
        raw: round6(item.interestRaw),
      },
      rules: {
        weight: RULE_WEIGHT,
        raw: round6(item.ruleRaw),
        fired: item.firedCount,
      },
      budget:
        item.budgetRaw === null
          ? null
          : { weight: BUDGET_WEIGHT, raw: round6(item.budgetRaw) },
      weather:
        item.weather === null
          ? null
          : {
              weight: WEATHER_WEIGHT,
              raw: round6(item.weather.raw),
              mode: item.weather.mode,
              month: item.weather.month,
            },
    };
    return {
      rank: index + 1,
      id: item.city.id,
      city: item.city.city,
      country: item.city.country,
      region: item.city.region,
      shortDescription: item.city.shortDescription,
      latitude: item.city.latitude,
      longitude: item.city.longitude,
      budgetLevel: item.city.budgetLevel,
      score: round6(item.score),
      ratings: item.city.ratings,
      idealDurations: item.city.idealDurations,
      temps: item.city.temps,
      climate: item.city.climate,
      components,
      firedRules: fired.slice(0, MAX_FIRED_RULES).map((rule) => ({
        antecedent: rule.antecedent,
        consequent: rule.consequent,
        support: round6(rule.support),
        confidence: round6(rule.confidence),
        lift: round6(rule.lift),
        overlap: rule.overlap,
      })),
      matchedInterests: RATINGS.filter((rating) => rating in input.interests),
    };
  });

  return {
    results,
    explanation: {
      n: input.n,
      highRatingThreshold: threshold,
      budgetApplied: input.budget !== undefined,
      weatherApplied: input.temp !== undefined,
      month: input.month ?? null,
      temp: input.temp ?? null,
      climate: input.climate ?? {},
      totalWeight:
        INTEREST_WEIGHT +
        RULE_WEIGHT +
        (input.budget ? BUDGET_WEIGHT : 0) +
        (input.temp ? WEATHER_WEIGHT : 0),
      formula:
        "score = sum(weight × component) / sum(weights); components: interests 0.55, rules 0.25, budget 0.10, weather 0.10",
    },
    warnings,
  };
}
