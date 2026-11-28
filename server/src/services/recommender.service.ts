import {
  BUDGET_NUM,
  TEMP_IDEAL,
  type City,
  type RecommendBreakdown,
  type RecommendResponse,
  type Recommendation,
  type RecommendationClimate,
  type RecommendGate,
  type TypeQuality,
} from "@travelmind/shared";
import { pyRound } from "../lib/round.js";
import { getArtifacts } from "../repositories/artifact.repository.js";
import {
  getCityClimateRecord,
  getClimateIdForCity,
} from "../repositories/climate.repository.js";
import type { RecommendInput } from "../schemas/recommend.schema.js";

interface ScoredCity {
  city: City;
  score: number;
  scoreRaw: number;
  distOwn: number;
  rankInType: number;
  tempInMonth: number | null;
  breakdown: RecommendBreakdown;
  climate?: RecommendationClimate;
}

/* v2 scoring is computed inline to mirror recommend_v2.py ordering and rounding. */

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round6(value: number): number {
  return pyRound(value, 6);
}

function wishDistances(cities: City[], input: RecommendInput): Map<string, number> {
  const interestEntries = Object.entries(input.interests) as Array<
    [keyof City["ratings"], number]
  >;
  const distances = new Map<string, number>();
  for (const city of cities) {
    let squares = 0;
    for (const [rating, value] of interestEntries) {
      const difference = city.ratings[rating] - value;
      squares += difference * difference;
    }
    distances.set(city.id, Math.sqrt(squares));
  }
  return distances;
}

function qualityByType(cities: City[], distances: Map<string, number>, n: number): Map<number, number> {
  const quality = new Map<number, number>();
  for (const typeId of [0, 1, 2, 3]) {
    const members = cities
      .filter((city) => city.typeId === typeId)
      .map((city) => distances.get(city.id) ?? Number.POSITIVE_INFINITY)
      .sort((a, b) => a - b);
    if (members.length === 0) continue;
    const position = Math.min(n, members.length) - 1;
    quality.set(typeId, members[position] ?? Number.POSITIVE_INFINITY);
  }
  return quality;
}

function climateFitForCity(city: City, input: RecommendInput): { fit: number; tempInMonth: number | null } | null {
  if (!input.temp) return null;
  const ideal = TEMP_IDEAL[input.temp];
  if (input.month) {
    const monthly = city.temps[input.month - 1];
    if (!monthly) return null;
    const tempInMonth = pyRound(monthly.avg, 1);
    return {
      tempInMonth,
      fit: clamp(1 - Math.abs(tempInMonth - ideal) / 15, 0, 1),
    };
  }
  const climate = getCityClimateRecord(city.id);
  const bestMonths = climate?.bestMonths[input.temp] ?? [];
  if (bestMonths.length === 0) return null;
  let sum = 0;
  for (const month of bestMonths) {
    const monthly = city.temps[month - 1];
    const temp = monthly ? pyRound(monthly.avg, 1) : 0;
    sum += clamp(1 - Math.abs(temp - ideal) / 15, 0, 1);
  }
  return { tempInMonth: null, fit: sum / bestMonths.length };
}

function recommendationClimate(cityId: string, fit: number, bestMonths: number[]): RecommendationClimate | undefined {
  const climate = getCityClimateRecord(cityId);
  if (!climate) return undefined;
  return {
    climateId: climate.climateId,
    climateName: climate.climateName,
    isNoise: climate.isNoise,
    fit: round6(fit),
    bestMonths,
  };
}

function makeBreakdown(
  input: RecommendInput,
  distance: number,
  interestCount: number,
  budgetRaw: number | null,
  budgetDiff: number | null,
  weatherRaw: number | null,
  tempInMonth: number | null,
  weatherMode: "month" | "best-months" | null,
): RecommendBreakdown {
  const interestRaw = 1 - distance / (4 * Math.sqrt(interestCount));
  const budgetApplied = Boolean(input.budget);
  const weatherApplied = Boolean(input.temp);
  let score = 0;
  let totalWeight = 0;
  if (budgetApplied && budgetRaw !== null) {
    score += budgetRaw;
    totalWeight += 1;
  }
  if (weatherApplied && weatherRaw !== null) {
    score += weatherRaw;
    totalWeight += 1;
  }
  score += 0.5 * interestRaw;
  totalWeight += 0.5;
  const scoreRaw = score / totalWeight;
  return {
    totalWeight,
    scoreRaw: round6(scoreRaw),
    interests: {
      weight: 0.5,
      distance: round6(distance),
      raw: round6(interestRaw),
      weighted: round6(0.5 * interestRaw),
    },
    budget:
      budgetApplied && budgetRaw !== null && budgetDiff !== null
        ? {
            weight: 1,
            diff: budgetDiff,
            raw: round6(budgetRaw),
            weighted: round6(budgetRaw),
          }
        : null,
    weather:
      weatherApplied && weatherRaw !== null && input.temp && weatherMode
        ? {
            weight: 1,
            tempInMonth,
            ideal: TEMP_IDEAL[input.temp],
            raw: round6(weatherRaw),
            weighted: round6(weatherRaw),
            ...(input.engine === "v2" ? { mode: weatherMode } : {}),
          }
        : null,
  };
}

function sortPool(pool: ScoredCity[]): void {
  pool.sort((a, b) => b.score - a.score || a.distOwn - b.distOwn);
  const ranks = new Map<number, number>();
  for (const item of pool) {
    const rank = ranks.get(item.city.typeId) ?? 0;
    item.rankInType = rank;
    ranks.set(item.city.typeId, rank + 1);
  }
  pool.sort(
    (a, b) =>
      b.score - a.score ||
      a.rankInType - b.rankInType ||
      a.distOwn - b.distOwn,
  );
}

function baseWarnings(input: RecommendInput, resultsLength: number, n: number): string[] {
  const warnings: string[] = [];
  if (input.month && !input.temp) {
    warnings.push(
      "A month without a weather preference is ignored, matching the notebook. Choose both to apply weather.",
    );
  }
  if (input.engine !== "v2" && !input.month && input.temp) {
    warnings.push(
      "A weather preference without a month is ignored, matching the notebook. Choose both to apply weather.",
    );
  }
  if (input.budget && resultsLength < n) {
    warnings.push(`Only ${resultsLength} cities are available in the selected types.`);
  }
  if (input.climate !== undefined && resultsLength < n) {
    warnings.push(`Only ${resultsLength} cities match the selected climate.`);
  }
  return warnings;
}

function recommendV1(input: RecommendInput): RecommendResponse {
  const { cities } = getArtifacts();
  const interestEntries = Object.entries(input.interests) as Array<
    [keyof City["ratings"], number]
  >;
  const interestCount = interestEntries.length;
  const { n, tolerance } = input;
  const budgetApplied = Boolean(input.budget);
  const weatherApplied = Boolean(input.month && input.temp);

  const distances = wishDistances(cities, input);
  const quality = qualityByType(cities, distances, n);
  const bestQuality = Math.min(...quality.values());
  const chosen = [...quality.entries()]
    .filter(([, value]) => value <= bestQuality + tolerance)
    .map(([typeId]) => typeId)
    .sort((a, b) => a - b);

  const pool: ScoredCity[] = [];
  for (const city of cities) {
    if (!chosen.includes(city.typeId)) continue;
    if (input.climate !== undefined && getClimateIdForCity(city.id) !== input.climate) continue;

    const distance = distances.get(city.id) ?? 0;
    let budgetRaw: number | null = null;
    let budgetDiff: number | null = null;
    if (input.budget) {
      budgetDiff = city.budgetNum - BUDGET_NUM[input.budget];
      budgetRaw = 1 - 0.5 * Math.max(budgetDiff, 0) - 0.15 * Math.max(-budgetDiff, 0);
    }
    let weatherRaw: number | null = null;
    let tempInMonth: number | null = null;
    if (input.month && input.temp) {
      const monthly = city.temps[input.month - 1];
      if (monthly) {
        tempInMonth = pyRound(monthly.avg, 1);
        weatherRaw = clamp(1 - Math.abs(tempInMonth - TEMP_IDEAL[input.temp]) / 15, 0, 1);
      }
    }

    const breakdown = makeBreakdown(input, distance, interestCount, budgetRaw, budgetDiff, weatherRaw, tempInMonth, weatherApplied ? "month" : null);
    const scoreRaw = breakdown.scoreRaw;
    pool.push({
      city,
      score: pyRound(scoreRaw, 2),
      scoreRaw,
      distOwn: city.distOwn,
      rankInType: 0,
      tempInMonth,
      breakdown,
    });
  }

  sortPool(pool);

  const results: Recommendation[] = pool.slice(0, n).map((item) => ({
    id: item.city.id,
    city: item.city.city,
    country: item.city.country,
    region: item.city.region,
    shortDescription: item.city.shortDescription,
    latitude: item.city.latitude,
    longitude: item.city.longitude,
    budgetLevel: item.city.budgetLevel,
    typeId: item.city.typeId,
    typeName: item.city.typeName,
    score: item.score,
    tempInMonth: item.tempInMonth,
    rankInType: item.rankInType,
    distOwn: item.distOwn,
    ratings: item.city.ratings,
    idealDurations: item.city.idealDurations,
    pca: item.city.pca,
    breakdown: item.breakdown,
  }));

  const typeQualities: TypeQuality[] = [...quality.entries()]
    .sort(([a], [b]) => a - b)
    .map(([id, value]) => ({
      id,
      name: getArtifacts().typeProfiles.types.find((type) => type.id === id)?.name ?? "",
      quality: round6(value),
      chosen: chosen.includes(id),
    }));

  const typesUsed = typeQualities
    .filter((type) => type.chosen)
    .map(({ id, name, quality: value }) => ({ id, name, quality: value }));

  return {
    results,
    typesUsed,
    typeQualities,
    explanation: {
      totalWeight: results[0]?.breakdown.totalWeight ?? 0.5,
      tolerance,
      n,
      bestQuality: round6(bestQuality),
      budgetApplied,
      weatherApplied,
      month: input.month ?? null,
      temp: input.temp ?? null,
      formula:
        "score = (0.5 × interest fit + 1 × budget fit + 1 × weather fit) ÷ total weight",
    },
    warnings: baseWarnings(input, results.length, n),
  };
}

function recommendV2(input: RecommendInput): RecommendResponse {
  const { cities } = getArtifacts();
  const interestEntries = Object.entries(input.interests) as Array<
    [keyof City["ratings"], number]
  >;
  const interestCount = interestEntries.length;
  const { n, tolerance } = input;
  const budgetApplied = Boolean(input.budget);
  const mode: "month" | "best-months" = input.month ? "month" : "best-months";

  const distances = wishDistances(cities, input);
  const quality = qualityByType(cities, distances, n);
  const bestQuality = Math.min(...quality.values());
  const v1Types = [...quality.entries()]
    .filter(([, value]) => value <= bestQuality + tolerance)
    .map(([typeId]) => typeId)
    .sort((a, b) => a - b);

  // Climate fit per city (budget, climate, interests order as v1).
  const partsById = new Map<string, { budgetRaw: number | null; budgetDiff: number | null; climateRaw: number; tempInMonth: number | null; bestMonths: number[] }>();
  for (const city of cities) {
    let budgetRaw: number | null = null;
    let budgetDiff: number | null = null;
    if (input.budget) {
      budgetDiff = city.budgetNum - BUDGET_NUM[input.budget];
      budgetRaw = 1 - 0.5 * Math.max(budgetDiff, 0) - 0.15 * Math.max(-budgetDiff, 0);
    }
    const climateInfo = climateFitForCity(city, input);
    const climateRaw = climateInfo?.fit ?? 0;
    const tempInMonth = climateInfo?.tempInMonth ?? null;
    const climateRecord = getCityClimateRecord(city.id);
    partsById.set(city.id, {
      budgetRaw,
      budgetDiff,
      climateRaw,
      tempInMonth,
      bestMonths: climateRecord?.bestMonths[input.temp!] ?? [],
    });
  }

  const chosen = [...v1Types].sort((a, b) => a - b);

  const pool: ScoredCity[] = [];
  for (const city of cities) {
    if (!chosen.includes(city.typeId)) continue;
    if (input.climate !== undefined && getClimateIdForCity(city.id) !== input.climate) continue;
    const parts = partsById.get(city.id);
    const distance = distances.get(city.id) ?? 0;
    if (!parts) continue;
    const breakdown = makeBreakdown(
      input,
      distance,
      interestCount,
      parts.budgetRaw,
      parts.budgetDiff,
      parts.climateRaw,
      parts.tempInMonth,
      mode,
    );
    const scoreRaw = breakdown.scoreRaw;
    pool.push({
      city,
      score: pyRound(scoreRaw, 2),
      scoreRaw,
      distOwn: city.distOwn,
      rankInType: 0,
      tempInMonth: parts.tempInMonth,
      breakdown,
      climate: recommendationClimate(city.id, parts.climateRaw, parts.bestMonths),
    });
  }

  sortPool(pool);

  const results: Recommendation[] = pool.slice(0, n).map((item) => ({
    id: item.city.id,
    city: item.city.city,
    country: item.city.country,
    region: item.city.region,
    shortDescription: item.city.shortDescription,
    latitude: item.city.latitude,
    longitude: item.city.longitude,
    budgetLevel: item.city.budgetLevel,
    typeId: item.city.typeId,
    typeName: item.city.typeName,
    score: item.score,
    tempInMonth: item.tempInMonth,
    rankInType: item.rankInType,
    distOwn: item.distOwn,
    ratings: item.city.ratings,
    idealDurations: item.city.idealDurations,
    pca: item.city.pca,
    breakdown: item.breakdown,
    climate: item.climate,
  }));

  const typeQualities: TypeQuality[] = [...quality.entries()]
    .sort(([a], [b]) => a - b)
    .map(([id, value]) => ({
      id,
      name: getArtifacts().typeProfiles.types.find((type) => type.id === id)?.name ?? "",
      quality: round6(value),
      chosen: chosen.includes(id),
    }));

  const typesUsed = typeQualities
    .filter((type) => type.chosen)
    .map(({ id, name, quality: value }) => ({ id, name, quality: value }));

  const gate: RecommendGate = { v1Types };

  return {
    results,
    typesUsed,
    typeQualities,
    explanation: {
      totalWeight: results[0]?.breakdown.totalWeight ?? 1.5,
      tolerance,
      n,
      bestQuality: round6(bestQuality),
      budgetApplied,
      weatherApplied: true,
      month: input.month ?? null,
      temp: input.temp ?? null,
      formula:
        "score = (0.5 × interest fit + 1 × budget fit + 1 × climate fit) ÷ total weight",
    },
    warnings: baseWarnings(input, results.length, n),
    engine: "v2",
    mode,
    gate,
  };
}

/**
 * v1: faithful TypeScript port of notebook cell 45 (`recommend_r3`).
 * v2: opt-in engine that incorporates climate fit when temp is set.
 */
export function recommend(input: RecommendInput): RecommendResponse {
  if (input.engine !== "v2" || !input.temp) {
    const response = recommendV1(input);
    if (input.engine === "v2") {
      return {
        ...response,
        results: response.results.map((result) => {
          const climate = getCityClimateRecord(result.id);
          return climate
            ? {
                ...result,
                climate: {
                  climateId: climate.climateId,
                  climateName: climate.climateName,
                  isNoise: climate.isNoise,
                },
              }
            : result;
        }),
        engine: "v2",
        gate: {
          v1Types: response.typesUsed.map((type) => type.id),
        },
      };
    }
    return response;
  }
  return recommendV2(input);
}
