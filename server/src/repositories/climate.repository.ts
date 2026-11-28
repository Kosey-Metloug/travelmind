import fs from "node:fs";
import path from "node:path";
import {
  CLIMATE_NOISE_ID,
  type CityClimate,
  type CityClimateResponse,
  type CitySummary,
  type ClimateCluster,
  type ClimateDetailResponse,
  type ClimateMetricsResponse,
  type ClimateOverviewResponse,
} from "@travelmind/shared";
import { env } from "../config/env.js";
import { NotFoundError } from "../lib/errors.js";
import {
  climateProfilesArtifactSchema,
  type ClimateProfilesArtifact,
} from "../schemas/climate.js";
import { getArtifacts } from "./artifact.repository.js";
import { toSummary } from "./city.repository.js";

export interface ClimateArtifacts {
  profiles: ClimateProfilesArtifact;
  metrics: ClimateMetricsResponse;
  cityClimateById: Map<string, CityClimate>;
}

let cache: ClimateArtifacts | null = null;

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

function readJson(file: string): unknown {
  const fullPath = path.join(env.artifactsDir, file);
  if (!fs.existsSync(fullPath)) {
    throw new Error(
      `Missing artifact ${fullPath}. Run "npm run export:climate" to regenerate data/processed.`,
    );
  }
  try {
    return JSON.parse(fs.readFileSync(fullPath, "utf8")) as unknown;
  } catch (error) {
    throw new Error(`Could not parse ${fullPath}: ${(error as Error).message}`);
  }
}

function validate<T>(
  file: string,
  schema: {
    safeParse: (
      value: unknown,
    ) =>
      | { success: true; data: T }
      | { success: false; error: { issues: unknown } };
  },
  value: unknown,
): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new Error(
      `Artifact ${file} failed validation: ${JSON.stringify(result.error.issues, null, 2)}`,
    );
  }
  return result.data;
}

export function loadClimate(): ClimateArtifacts {
  if (cache) return cache;

  const profiles = validate(
    "climate_profiles.json",
    climateProfilesArtifactSchema,
    readJson("climate_profiles.json"),
  );
  const metrics = readJson("climate_metrics.json") as ClimateMetricsResponse;

  const { cities, cityById } = getArtifacts();
  const climateCityIds = Object.keys(profiles.cities);

  if (climateCityIds.length !== cities.length) {
    throw new Error(
      `climate_profiles.json covers ${climateCityIds.length} cities but cities_final.json has ${cities.length}`,
    );
  }
  for (const cityId of climateCityIds) {
    if (!cityById.has(cityId)) {
      throw new Error(
        `climate_profiles.json references unknown city id ${cityId}`,
      );
    }
  }

  const clusterTotal =
    profiles.clusters.reduce((total, cluster) => total + cluster.size, 0) +
    profiles.noise.size;
  if (clusterTotal !== cities.length) {
    throw new Error(
      `Climate cluster sizes add up to ${clusterTotal}, expected ${cities.length}`,
    );
  }
  if (profiles.noise.cities.length !== profiles.noise.size) {
    throw new Error(
      `climate_profiles.json noise.size is ${profiles.noise.size} but lists ${profiles.noise.cities.length} cities`,
    );
  }

  cache = {
    profiles,
    metrics,
    cityClimateById: new Map(Object.entries(profiles.cities)),
  };
  return cache;
}

export function getClimateMetrics(): ClimateMetricsResponse {
  return loadClimate().metrics;
}

export function listClimate(): ClimateOverviewResponse {
  const { profiles } = loadClimate();
  return {
    algorithm: profiles.algorithm,
    params: profiles.params,
    clusters: profiles.clusters,
    noise: profiles.noise,
    crosstab: profiles.crosstab,
    cities: profiles.cities,
  };
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function clusterCities(climateId: number): CitySummary[] {
  const { cities } = getArtifacts();
  return cities
    .filter((city) => loadClimate().cityClimateById.get(city.id)?.climateId === climateId)
    .sort((a, b) => collator.compare(a.city, b.city))
    .map(toSummary);
}

function noiseCluster(): ClimateCluster {
  const { profiles } = loadClimate();
  const { cityById } = getArtifacts();
  const members = profiles.noise.cities
    .map((reference) => cityById.get(reference.id))
    .filter((city) => city !== undefined);

  const average = (values: number[]): number =>
    values.length === 0
      ? 0
      : round(values.reduce((total, value) => total + value, 0) / values.length, 2);

  const regions: Record<string, number> = {};
  for (const city of members) {
    regions[city.region] = (regions[city.region] ?? 0) + 1;
  }

  return {
    id: CLIMATE_NOISE_ID,
    name: "Unusual climate",
    size: profiles.noise.size,
    share: profiles.noise.share,
    meanCurve: Array.from({ length: 12 }, (_, month) =>
      average(members.map((city) => city.temps[month]?.avg ?? 0)),
    ),
    minCurve: Array.from({ length: 12 }, (_, month) =>
      average(members.map((city) => city.temps[month]?.min ?? 0)),
    ),
    maxCurve: Array.from({ length: 12 }, (_, month) =>
      average(members.map((city) => city.temps[month]?.max ?? 0)),
    ),
    avgMean: average(members.map((city) => city.tempYear)),
    avgRange: average(members.map((city) => city.tempRange)),
    regions,
    typicalCities: profiles.noise.cities.slice(0, 6),
  };
}

function parseClimateId(value: string | number): number | null {
  if (typeof value === "number") {
    return Number.isInteger(value) ? value : null;
  }
  if (!/^-?\d+$/.test(value)) return null;
  return Number(value);
}

export function getClimateCluster(value: string | number): ClimateDetailResponse {
  const { profiles } = loadClimate();
  const id = parseClimateId(value);
  if (id === null) {
    throw new NotFoundError(`Climate cluster "${value}" was not found`);
  }
  if (id === CLIMATE_NOISE_ID) {
    return { cluster: noiseCluster(), cities: clusterCities(CLIMATE_NOISE_ID) };
  }
  const cluster = profiles.clusters.find((item) => item.id === id);
  if (!cluster) {
    throw new NotFoundError(`Climate cluster "${value}" was not found`);
  }
  return { cluster, cities: clusterCities(id) };
}

export function getCityClimate(cityId: string): CityClimateResponse {
  const climate = loadClimate().cityClimateById.get(cityId);
  if (!climate) {
    throw new NotFoundError(`Climate for city "${cityId}" was not found`);
  }
  return { cityId, ...climate };
}

export function getClimateIdForCity(cityId: string): number | undefined {
  return loadClimate().cityClimateById.get(cityId)?.climateId;
}

export function getCityClimateRecord(cityId: string): CityClimate | undefined {
  return loadClimate().cityClimateById.get(cityId);
}
