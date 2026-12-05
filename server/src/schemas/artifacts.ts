import { z } from "zod";
import {
  BUDGET_LEVELS,
  CLIMATE_FEATURES,
  RATINGS,
  WEATHER_OPTIONS,
  type City,
} from "@travelmind/shared";

const monthlyTempSchema = z
  .object({
    month: z.number().int().min(1).max(12),
    avg: z.number(),
    max: z.number(),
    min: z.number(),
  })
  .strict();

const climateSchema = z
  .object({
    bands: z.record(z.enum(CLIMATE_FEATURES), z.string()),
    seasonality: z.number(),
    seasonalityNorm: z.number(),
    bestMonths: z.record(z.enum(WEATHER_OPTIONS), z.array(z.number().int().min(1).max(12))),
  })
  .strict();

const citySchema = z
  .object({
    id: z.string().min(1),
    city: z.string().min(1),
    country: z.string().min(1),
    region: z.string().min(1),
    shortDescription: z.string(),
    latitude: z.number(),
    longitude: z.number(),
    budgetLevel: z.enum(BUDGET_LEVELS),
    budgetNum: z.number().int().min(0).max(2),
    ratings: z.record(z.enum(RATINGS), z.number().int().min(1).max(5)),
    idealDurations: z.array(z.string()),
    temps: z.array(monthlyTempSchema).length(12),
    tempYear: z.number(),
    tempRange: z.number(),
    climate: climateSchema,
  })
  .strict();

export const citiesArtifactSchema = z
  .object({
    model: z.literal("city_catalogue"),
    version: z.number().int(),
    highRatingThreshold: z.number().int().min(1).max(5),
    count: z.number().int().positive(),
    cities: z.array(citySchema),
  })
  .strict();

export type CitiesArtifact = z.infer<typeof citiesArtifactSchema> & {
  cities: City[];
};

const ruleSchema = z
  .object({
    antecedent: z.array(z.string().min(1)).min(1),
    consequent: z.array(z.string().min(1)).min(1),
    support: z.number().min(0).max(1),
    confidence: z.number().min(0).max(1),
    lift: z.number().min(0),
  })
  .strict();

const configSchema = z
  .object({
    algorithm: z.enum(["Apriori", "FP-Growth"]),
    min_support: z.number(),
    min_confidence: z.number(),
    high_threshold: z.number().int(),
    frequent_itemsets: z.number().int(),
    rules: z.number().int(),
    coverage: z.number(),
    precision: z.number(),
    recall: z.number(),
    f1: z.number(),
    lift: z.number(),
  })
  .strict();

export const rulesArtifactSchema = z
  .object({
    model: z.literal("association_rules"),
    version: z.number().int(),
    algorithm: z.enum(["Apriori", "FP-Growth"]),
    parameters: z
      .object({
        minSupport: z.number(),
        minConfidence: z.number(),
        highRatingThreshold: z.number().int().min(1).max(5),
      })
      .strict(),
    dataset: z.object({ cities: z.number().int(), items: z.number().int() }).strict(),
    selectionMetrics: z
      .object({
        coverage: z.number(),
        precision: z.number(),
        recall: z.number(),
        f1: z.number(),
        lift: z.number(),
      })
      .strict(),
    selectionCriterion: z.string(),
    configurations: z.array(configSchema),
    selected: configSchema,
    itemsets: z.number().int(),
    rules: z.array(ruleSchema),
  })
  .strict();

export type RulesArtifact = z.infer<typeof rulesArtifactSchema>;

const bandSchema = z
  .object({
    feature: z.enum(CLIMATE_FEATURES),
    label: z.string(),
    item: z.string(),
    lower: z.number().nullable(),
    upper: z.number().nullable(),
    text: z.string(),
    count: z.number().int(),
    share: z.number(),
  })
  .strict();

const climateRuleSchema = z
  .object({
    antecedent: z
      .object({
        item: z.string(),
        feature: z.enum(CLIMATE_FEATURES),
        label: z.string(),
        text: z.string(),
      })
      .strict(),
    consequent: z
      .object({
        kind: z.enum(["rating", "budget"]),
        item: z.string(),
        label: z.string(),
        text: z.string(),
      })
      .strict(),
    count: z.number().int(),
    support: z.number(),
    confidence: z.number(),
    lift: z.number(),
    leverage: z.number(),
    pValue: z.number(),
    qValue: z.number(),
  })
  .strict();

const stabilitySchema = z
  .object({
    runs: z.number(),
    mean: z.number(),
    min: z.number(),
    max: z.number(),
  })
  .strict();

const gridSchema = z
  .object({
    minSupport: z.number(),
    minConfidence: z.number(),
    minLift: z.number(),
    minCount: z.number().int(),
    pairsTested: z.number().int(),
    rules: z.number().int(),
    coverage: z.number(),
    meanLift: z.number(),
    maxQ: z.number(),
    eligible: z.boolean(),
    stability: stabilitySchema.nullable(),
  })
  .strict();

export const climateArtifactSchema = z
  .object({
    model: z.literal("climate_bands_rules"),
    version: z.number().int(),
    seed: z.number().int(),
    versions: z.record(z.string(), z.string()),
    dataset: z
      .object({
        cities: z.number().int(),
        ratings: z.number().int(),
        budgetLevels: z.number().int(),
      })
      .strict(),
    thresholds: z
      .object({
        hotMonthC: z.number(),
        coldMonthC: z.number(),
        highRatingThreshold: z.number().int(),
        alpha: z.number(),
      })
      .strict(),
    bands: z.array(bandSchema),
    bandsSpec: z.record(
      z.enum(CLIMATE_FEATURES),
      z.array(
        z
          .object({
            label: z.string(),
            lower: z.number().nullable(),
            upper: z.number().nullable(),
          })
          .strict(),
      ),
    ),
    consequents: z.array(
      z
        .object({
          kind: z.enum(["rating", "budget"]),
          item: z.string(),
          label: z.string(),
          text: z.string(),
        })
        .strict(),
    ),
    grid: z.array(gridSchema),
    selection: z
      .object({
        minSupport: z.number(),
        minConfidence: z.number(),
        minLift: z.number(),
        minCount: z.number().int(),
        rules: z.number().int(),
        coverage: z.number(),
        meanLift: z.number(),
        criterion: z.string(),
      })
      .strict(),
    significance: z
      .object({
        test: z.string(),
        correction: z.string(),
        alpha: z.number(),
        pairsTested: z.number().int(),
        rulesKept: z.number().int(),
        maxQ: z.number(),
      })
      .strict(),
    stability: stabilitySchema,
    coverage: z.number(),
    rules: z.array(climateRuleSchema),
    features: z.array(z.enum(CLIMATE_FEATURES)),
  })
  .strict();

export type ClimateArtifact = z.infer<typeof climateArtifactSchema>;

export const goldenCasesArtifactSchema = z
  .object({
    model: z.literal("association_rules"),
    reference: z.string(),
    seed: z.number().int(),
    caseCount: z.number().int().positive(),
    cases: z.array(
      z
        .object({
          id: z.string(),
          input: z
            .object({
              interests: z.partialRecord(
                z.enum(RATINGS),
                z.number().int().min(1).max(5),
              ),
              budget: z.enum(BUDGET_LEVELS).optional(),
              month: z.number().int().min(1).max(12).optional(),
              temp: z.enum(WEATHER_OPTIONS).optional(),
              climate: z
                .partialRecord(z.enum(CLIMATE_FEATURES), z.string())
                .optional(),
              n: z.number().int().min(1).max(20),
            })
            .strict(),
          expected: z.array(
            z
              .object({
                id: z.string(),
                score: z.number(),
                ruleRaw: z.number(),
                interestDistance: z.number(),
              })
              .strict(),
          ),
        })
        .strict(),
    ),
  })
  .strict();

export type GoldenCasesArtifact = z.infer<typeof goldenCasesArtifactSchema>;
