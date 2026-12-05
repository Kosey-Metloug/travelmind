import fs from "node:fs";
import path from "node:path";
import type { City } from "@travelmind/shared";
import { env } from "../config/env.js";
import {
  citiesArtifactSchema,
  climateArtifactSchema,
  goldenCasesArtifactSchema,
  rulesArtifactSchema,
  type ClimateArtifact,
  type GoldenCasesArtifact,
  type RulesArtifact,
} from "../schemas/artifacts.js";

export interface Artifacts {
  cities: City[];
  cityById: Map<string, City>;
  rules: RulesArtifact;
  climate: ClimateArtifact;
  goldenCases: GoldenCasesArtifact;
}

let cache: Artifacts | null = null;

function readJson(file: string): unknown {
  const fullPath = path.join(env.artifactsDir, file);
  if (!fs.existsSync(fullPath)) {
    throw new Error(
      `Missing artifact ${fullPath}. Run "npm run export:all" to regenerate data/processed.`,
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
    ) => { success: true; data: T } | { success: false; error: { issues: unknown } };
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

export function loadArtifacts(): Artifacts {
  if (cache) return cache;

  const citiesArtifact = validate(
    "cities.json",
    citiesArtifactSchema,
    readJson("cities.json"),
  );
  const rules = validate(
    "association_rules_model.json",
    rulesArtifactSchema,
    readJson("association_rules_model.json"),
  );
  const climate = validate(
    "climate_model.json",
    climateArtifactSchema,
    readJson("climate_model.json"),
  );
  const goldenCases = validate(
    "golden_cases_rules.json",
    goldenCasesArtifactSchema,
    readJson("golden_cases_rules.json"),
  );

  const cities = citiesArtifact.cities as City[];
  if (citiesArtifact.count !== cities.length) {
    throw new Error("cities.json count does not match cities.length");
  }

  const cityById = new Map<string, City>();
  for (const city of cities) {
    if (cityById.has(city.id)) {
      throw new Error(`Duplicate city id in artifact: ${city.id}`);
    }
    cityById.set(city.id, city);
  }

  if (goldenCases.caseCount !== goldenCases.cases.length) {
    throw new Error("golden_cases_rules.json caseCount does not match cases.length");
  }
  if (climate.dataset.cities !== cities.length) {
    throw new Error(
      `climate_model.json covers ${climate.dataset.cities} cities but cities.json has ${cities.length}`,
    );
  }
  if (rules.dataset.cities !== cities.length) {
    throw new Error(
      `association_rules_model.json covers ${rules.dataset.cities} cities but cities.json has ${cities.length}`,
    );
  }

  cache = { cities, cityById, rules, climate, goldenCases };
  return cache;
}

export function getArtifacts(): Artifacts {
  return cache ?? loadArtifacts();
}
