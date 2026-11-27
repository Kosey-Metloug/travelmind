import {
  BUDGET_NUM,
  TEMP_IDEAL,
  type City,
  type RecommendBreakdown,
  type RecommendResponse,
  type Recommendation,
  type TypeQuality,
} from "@travelmind/shared";
import { pyRound } from "../lib/round.js";
import { getArtifacts } from "../repositories/artifact.repository.js";
import type { RecommendInput } from "../schemas/recommend.schema.js";

interface ScoredCity {
  city: City;
  score: number;
  scoreRaw: number;
  distOwn: number;
  rankInType: number;
  tempInMonth: number | null;
  breakdown: RecommendBreakdown;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round6(value: number): number {
  return pyRound(value, 6);
}

/**
 * Faithful TypeScript port of notebook cell 45 (`recommend_r3`).
 *
 * Stage 1: wish-distance quality of the top-n of each type; keep every type whose
 * quality is within `tolerance` of the best one.
 * Stage 2: score the pool with interests (weight 0.5), budget (1) and weather (1);
 * the budget penalty is asymmetric. Ordering reproduces pandas' two-pass sort:
 * score desc, then interleave types by per-type rank, then distance to centroid.
 */
export function recommend(input: RecommendInput): RecommendResponse {
  const { cities } = getArtifacts();
  const interestEntries = Object.entries(input.interests) as Array<
    [keyof City["ratings"], number]
  >;
  const interestCount = interestEntries.length;
  const { n, tolerance } = input;
  const budgetApplied = Boolean(input.budget);
  const weatherApplied = Boolean(input.month && input.temp);

  const wishDistance = new Map<string, number>();
  for (const city of cities) {
    let squares = 0;
    for (const [rating, value] of interestEntries) {
      const difference = city.ratings[rating] - value;
      squares += difference * difference;
    }
    wishDistance.set(city.id, Math.sqrt(squares));
  }

  const quality = new Map<number, number>();
  for (const typeId of [0, 1, 2, 3]) {
    const members = cities
      .filter((city) => city.typeId === typeId)
      .map((city) => wishDistance.get(city.id) ?? Number.POSITIVE_INFINITY)
      .sort((a, b) => a - b);
    if (members.length === 0) continue;
    const position = Math.min(n, members.length) - 1;
    quality.set(typeId, members[position] ?? Number.POSITIVE_INFINITY);
  }

  const bestQuality = Math.min(...quality.values());
  const chosen = [...quality.entries()]
    .filter(([, value]) => value <= bestQuality + tolerance)
    .map(([typeId]) => typeId)
    .sort((a, b) => a - b);

  const pool: ScoredCity[] = [];
  for (const city of cities) {
    if (!chosen.includes(city.typeId)) continue;

    let score = 0;
    let totalWeight = 0;
    let budgetRaw: number | null = null;
    let budgetDiff: number | null = null;
    let weatherRaw: number | null = null;
    let tempInMonth: number | null = null;
    const distance = wishDistance.get(city.id) ?? 0;

    if (input.budget) {
      budgetDiff = city.budgetNum - BUDGET_NUM[input.budget];
      budgetRaw =
        1 - 0.5 * Math.max(budgetDiff, 0) - 0.15 * Math.max(-budgetDiff, 0);
      score += budgetRaw;
      totalWeight += 1;
    }

    if (input.month && input.temp) {
      const monthly = city.temps[input.month - 1];
      if (monthly) {
        tempInMonth = pyRound(monthly.avg, 1);
        weatherRaw = clamp(
          1 - Math.abs(tempInMonth - TEMP_IDEAL[input.temp]) / 15,
          0,
          1,
        );
        score += weatherRaw;
        totalWeight += 1;
      }
    }

    const interestRaw = 1 - distance / (4 * Math.sqrt(interestCount));
    score += 0.5 * interestRaw;
    totalWeight += 0.5;

    const scoreRaw = score / totalWeight;
    const breakdown: RecommendBreakdown = {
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
        weatherApplied && weatherRaw !== null && tempInMonth !== null && input.temp
          ? {
              weight: 1,
              tempInMonth,
              ideal: TEMP_IDEAL[input.temp],
              raw: round6(weatherRaw),
              weighted: round6(weatherRaw),
            }
          : null,
    };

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

  // Pass 1: score desc, distance to own centroid asc (pandas cell 45).
  pool.sort((a, b) => b.score - a.score || a.distOwn - b.distOwn);

  // Per-type rank in the current order, then interleave types on tied scores.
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

  const warnings: string[] = [];
  if (input.month && !input.temp) {
    warnings.push(
      "A month without a weather preference is ignored, matching the notebook. Choose both to apply weather.",
    );
  }
  if (!input.month && input.temp) {
    warnings.push(
      "A weather preference without a month is ignored, matching the notebook. Choose both to apply weather.",
    );
  }
  if (input.budget && results.length < n) {
    warnings.push(
      `Only ${results.length} cities are available in the selected types.`,
    );
  }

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
    warnings,
  };
}
