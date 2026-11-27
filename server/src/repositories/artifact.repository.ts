import fs from "node:fs";
import path from "node:path";
import { CITY_TYPES, type City, type ModelMetrics, type TypeProfilesResponse } from "@travelmind/shared";
import { env } from "../config/env.js";
import {
  citiesArtifactSchema,
  goldenCasesArtifactSchema,
  modelMetricsArtifactSchema,
  typeProfilesArtifactSchema,
  type GoldenCasesArtifact,
} from "../schemas/artifacts.js";

export interface Artifacts {
  cities: City[];
  cityById: Map<string, City>;
  typeProfiles: TypeProfilesResponse;
  metrics: ModelMetrics;
  goldenCases: GoldenCasesArtifact;
}

let cache: Artifacts | null = null;

function readJson(file: string): unknown {
  const fullPath = path.join(env.artifactsDir, file);
  if (!fs.existsSync(fullPath)) {
    throw new Error(
      `Missing artifact ${fullPath}. Run "npm run export" to regenerate data/processed.`,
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
  schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false; error: { issues: unknown } } },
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

export function loadArtifacts(): Artifacts {
  if (cache) return cache;

  const cities = validate(
    "cities_final.json",
    citiesArtifactSchema,
    readJson("cities_final.json"),
  );
  const typeProfiles = validate(
    "type_profiles.json",
    typeProfilesArtifactSchema,
    readJson("type_profiles.json"),
  );
  const metrics = validate(
    "model_metrics.json",
    modelMetricsArtifactSchema,
    readJson("model_metrics.json"),
  );
  const goldenCases = validate(
    "golden_cases.json",
    goldenCasesArtifactSchema,
    readJson("golden_cases.json"),
  );

  const cityById = new Map<string, City>();
  for (const city of cities) {
    if (cityById.has(city.id)) {
      throw new Error(`Duplicate city id in artifact: ${city.id}`);
    }
    cityById.set(city.id, city);
  }

  if (goldenCases.caseCount !== goldenCases.cases.length) {
    throw new Error("golden_cases.json caseCount does not match cases.length");
  }

  for (const meta of CITY_TYPES) {
    const profile = typeProfiles.types.find((type) => type.id === meta.id);
    if (!profile) throw new Error(`Missing type profile for type ${meta.id}`);
    if (profile.name !== meta.name) {
      throw new Error(
        `Type name mismatch for type ${meta.id}: artifact "${profile.name}" vs shared "${meta.name}"`,
      );
    }
  }

  for (const city of cities) {
    if (!typeProfiles.types.some((type) => type.id === city.typeId)) {
      throw new Error(`City ${city.city} references unknown type ${city.typeId}`);
    }
  }

  cache = { cities, cityById, typeProfiles, metrics, goldenCases };
  return cache;
}

export function getArtifacts(): Artifacts {
  return cache ?? loadArtifacts();
}
