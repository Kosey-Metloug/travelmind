import {
  CLIMATE_FEATURE_META,
  TEMP_IDEAL,
  regionLabel,
  type City,
  type CityClimateBands,
  type CityClimateResponse,
  type ClimateBandResponse,
  type ClimateBands,
  type ClimateFinderCity,
  type ClimateFinderResponse,
  type ClimateMetricsResponse,
  type ClimateRule,
  type ClimateRulesResponse,
} from "@travelmind/shared";
import { NotFoundError } from "../lib/errors.js";
import { getArtifacts } from "../repositories/artifact.repository.js";
import { getCity } from "../repositories/city.repository.js";
import type {
  ClimateFinderQueryInput,
  ClimateRulesQueryInput,
} from "../schemas/query.schema.js";

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

function sortRules(
  rules: ClimateRule[],
  sort: "lift" | "confidence" | "support" | "qValue",
  order: "asc" | "desc",
): ClimateRule[] {
  const direction = order === "desc" ? -1 : 1;
  return rules.slice().sort((a, b) => {
    const difference = (a[sort] - b[sort]) * direction;
    if (difference !== 0) return difference;
    return (
      collator.compare(a.antecedent.item, b.antecedent.item) ||
      collator.compare(a.consequent.item, b.consequent.item)
    );
  });
}

export function getBands(): ClimateBandResponse {
  const { climate } = getArtifacts();
  return {
    model: climate.model,
    version: climate.version,
    dataset: climate.dataset,
    thresholds: climate.thresholds,
    features: climate.features,
    bands: climate.bands,
  };
}

export function getMetrics(): ClimateMetricsResponse {
  const { climate } = getArtifacts();
  return {
    model: climate.model,
    version: climate.version,
    seed: climate.seed,
    versions: climate.versions,
    dataset: climate.dataset,
    thresholds: climate.thresholds,
    bands: climate.bands,
    bandsSpec: climate.bandsSpec,
    grid: climate.grid,
    selection: climate.selection,
    significance: climate.significance,
    stability: climate.stability,
    coverage: climate.coverage,
    rules: climate.rules,
    features: climate.features,
  };
}

export function listRules(query: ClimateRulesQueryInput): ClimateRulesResponse {
  const { climate } = getArtifacts();
  const consequentItem = query.consequent
    ? query.consequent === "budget"
      ? null
      : `${query.consequent}_high`
    : undefined;

  const filtered = climate.rules.filter((rule) => {
    if (query.feature && rule.antecedent.feature !== query.feature) return false;
    if (query.label && rule.antecedent.label !== query.label) return false;
    if (query.consequent === "budget" && rule.consequent.kind !== "budget") return false;
    if (consequentItem && rule.consequent.item !== consequentItem) return false;
    if (rule.lift < query.minLift) return false;
    if (rule.qValue > query.maxQ) return false;
    return true;
  });

  const sorted = sortRules(filtered, query.sort, query.order);
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
  const start = (query.page - 1) * query.pageSize;
  return {
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages,
    items: sorted.slice(start, start + query.pageSize),
  };
}

function rulesForCity(city: City): ClimateRule[] {
  const { climate } = getArtifacts();
  return climate.rules.filter(
    (rule) => city.climate.bands[rule.antecedent.feature] === rule.antecedent.label,
  );
}

export function getCityClimate(cityId: string): CityClimateResponse {
  const city = getCity(cityId);
  return {
    cityId: city.id,
    city: city.city,
    country: city.country,
    region: city.region,
    bands: city.climate.bands,
    seasonality: city.climate.seasonality,
    bestMonths: city.climate.bestMonths,
    temps: city.temps,
    rules: rulesForCity(city).slice(0, 20),
    months: city.temps.map((entry) => ({
      month: entry.month,
      avg: entry.avg,
      max: entry.max,
      min: entry.min,
    })),
  };
}

function climateFit(
  city: City,
  month: number | undefined,
  temp: ClimateFinderQueryInput["temp"],
): number | null {
  if (!temp) return null;
  const ideal = TEMP_IDEAL[temp];
  if (month) {
    const average = city.temps[month - 1]?.avg ?? 0;
    return Math.min(1, Math.max(0, 1 - Math.abs(average - ideal) / 15));
  }
  const months = city.climate.bestMonths[temp] ?? [];
  if (months.length === 0) return null;
  const fits = months.map((index) =>
    Math.min(1, Math.max(0, 1 - Math.abs((city.temps[index - 1]?.avg ?? 0) - ideal) / 15)),
  );
  return fits.reduce((total, value) => total + value, 0) / fits.length;
}

export function findClimate(query: ClimateFinderQueryInput): ClimateFinderResponse {
  const { cities, climate } = getArtifacts();
  const bands: ClimateBands = {};
  for (const feature of climate.features) {
    const value = query[feature];
    if (value) bands[feature] = value;
  }

  const matching: Array<{ city: City; rules: ClimateRule[]; fit: number | null }> = [];
  for (const city of cities) {
    if (
      Object.entries(bands).some(
        ([feature, label]) => city.climate.bands[feature as keyof CityClimateBands] !== label,
      )
    ) {
      continue;
    }
    const rules = rulesForCity(city).filter((rule) => rule.lift >= query.minLift);
    matching.push({ city, rules, fit: climateFit(city, query.month, query.temp) });
  }

  matching.sort((a, b) => {
    const aRule = a.rules.reduce((total, rule) => total + rule.lift, 0);
    const bRule = b.rules.reduce((total, rule) => total + rule.lift, 0);
    return (
      (b.fit ?? 0) - (a.fit ?? 0) ||
      bRule - aRule ||
      collator.compare(a.city.city, b.city.city)
    );
  });

  const results: ClimateFinderCity[] = matching.slice(0, query.n).map(({ city, rules }) => ({
    id: city.id,
    city: city.city,
    country: city.country,
    region: city.region,
    latitude: city.latitude,
    longitude: city.longitude,
    bands: city.climate.bands,
    score: Math.round(
      rules.reduce((total, rule) => total + rule.lift, 0) * 1000,
    ) / 1000,
    bestMonths: city.climate.bestMonths,
    temps: city.temps,
    matchedRules: rules.slice(0, 5),
  }));

  const usedRules = new Map<string, ClimateRule>();
  for (const { rules } of matching) {
    for (const rule of rules) usedRules.set(rule.antecedent.item + rule.consequent.item, rule);
  }

  return {
    results,
    rules: [...usedRules.values()].slice(0, 30),
    explanation: {
      bands,
      month: query.month ?? null,
      temp: query.temp ?? null,
      total: matching.length,
      note:
        "Cities are filtered by a-priori bands, then ordered by weather fit and the lift of the rules their bands trigger.",
    },
  };
}

export function bandText(feature: keyof typeof CLIMATE_FEATURE_META, label: string): string {
  return (
    CLIMATE_FEATURE_META[feature].bands.find((band) => band.label === label)?.text ?? label
  );
}

export function regionName(region: string): string {
  return regionLabel(region);
}

export function getCityOrThrow(id: string): City {
  const city = getArtifacts().cityById.get(id);
  if (!city) throw new NotFoundError(`City "${id}" was not found`);
  return city;
}
