import { z } from "zod";
import {
  BUDGET_LEVELS,
  RATINGS,
  WEATHER_OPTIONS,
  type City,
  type ModelMetrics,
  type TypeProfilesResponse,
} from "@travelmind/shared";

const ratingValue = z.number().int().min(1).max(5);
const ratingAverage = z.number().min(1).max(5);
const budget = z.enum(BUDGET_LEVELS);

const ratingAveragesSchema = z.object(
  Object.fromEntries(RATINGS.map((rating) => [rating, ratingAverage])) as Record<
    (typeof RATINGS)[number],
    typeof ratingAverage
  >,
);

export const ratingsSchema = z.object(
  Object.fromEntries(RATINGS.map((rating) => [rating, ratingValue])) as Record<
    (typeof RATINGS)[number],
    typeof ratingValue
  >,
);

export const monthlyTempSchema = z.object({
  month: z.number().int().min(1).max(12),
  avg: z.number(),
  max: z.number(),
  min: z.number(),
});

export const citySchema = z.object({
  id: z.string().min(1),
  city: z.string().min(1),
  country: z.string().min(1),
  region: z.string().min(1),
  shortDescription: z.string(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  budgetLevel: budget,
  budgetNum: z.number().int().min(0).max(2),
  ratings: ratingsSchema,
  idealDurations: z.array(z.string()),
  temps: z.array(monthlyTempSchema).length(12),
  tempYear: z.number(),
  tempRange: z.number(),
  cluster: z.number().int().min(0).max(3),
  typeId: z.number().int().min(0).max(3),
  typeName: z.string().min(1),
  distOwn: z.number(),
  margin: z.number(),
  unusual: z.number(),
  pca: z.object({ x: z.number(), y: z.number() }),
});

export const citiesArtifactSchema = z.array(citySchema).min(1);

export const typeProfilesArtifactSchema = z.object({
  typeNames: z.record(z.string(), z.string()),
  types: z
    .array(
      z.object({
        id: z.number().int().min(0).max(3),
        name: z.string(),
        size: z.number().int().positive(),
        share: z.number(),
        profile: ratingAveragesSchema,
        averageBudgetNum: z.number(),
        budgetMix: z.object({
          Budget: z.number().int(),
          "Mid-range": z.number().int(),
          Luxury: z.number().int(),
        }),
        averageTempYear: z.number(),
        typicalCities: z.array(
          z.object({
            id: z.string(),
            city: z.string(),
            country: z.string(),
            distOwn: z.number(),
          }),
        ),
      }),
    )
    .length(4),
});

const metricRowSchema = z.object({
  k: z.number().int(),
  kmeansSilhouette: z.number(),
  hierarchicalSilhouette: z.number(),
  kmeansDaviesBouldin: z.number(),
  hierarchicalDaviesBouldin: z.number(),
  kmeansInertia: z.number(),
});

const allFeaturesRowSchema = z.object({
  k: z.number().int(),
  kmeansSilhouette: z.number(),
  hierarchicalSilhouette: z.number(),
  gmmSilhouette: z.number(),
  kmeansDaviesBouldin: z.number(),
  hierarchicalDaviesBouldin: z.number(),
  gmmDaviesBouldin: z.number(),
  gmmBic: z.number(),
});

const cityRefSchema = z.object({
  id: z.string(),
  city: z.string(),
  country: z.string(),
  typeId: z.number().int(),
  typeName: z.string(),
});

export const modelMetricsArtifactSchema = z.object({
  generatedAt: z.string(),
  sklearnVersion: z.string(),
  pythonVersion: z.string(),
  seed: z.number().int(),
  dataset: z.object({
    cities: z.number().int(),
    countries: z.number().int(),
    regions: z.record(z.string(), z.number()),
    budgetLevels: z.record(z.string(), z.number()),
    ratingMeans: ratingAveragesSchema,
    ratingStds: z.record(z.enum(RATINGS), z.number()),
    temperature: z.object({
      yearMean: z.number(),
      yearMin: z.number(),
      yearMax: z.number(),
      rangeMean: z.number(),
    }),
  }),
  dataQuality: z.object({
    rows: z.number().int(),
    columns: z.number().int(),
    duplicateIds: z.number().int(),
    duplicateCityCountry: z.number().int(),
    duplicateCityNames: z.number().int(),
    citiesWithMissingTemperatures: z.number().int(),
    invalidTemperatureJson: z.number().int(),
    invalidIdealDurations: z.number().int(),
    ratingsOutOfRange: z.number().int(),
    unknownBudgetLevels: z.number().int(),
    invalidCoordinates: z.number().int(),
    missingValues: z.number().int(),
    idealDurationVocabulary: z.record(z.string(), z.number()),
    note: z.string(),
  }),
  finalFeatureSet: z.object({
    features: z.array(z.enum(RATINGS)),
    rows: z.array(metricRowSchema).min(1),
    inertia: z.array(z.object({ k: z.number().int(), inertia: z.number() })),
    note: z.string(),
  }),
  exploratoryAllFeatures: z.object({
    features: z.array(z.string()),
    rows: z.array(allFeaturesRowSchema).min(1),
    note: z.string(),
  }),
  stability: z.object({
    metric: z.string(),
    seeds: z.array(z.number().int()),
    scores: z.array(z.number()),
    mean: z.number(),
    worst: z.number(),
  }),
  pca: z.object({
    explainedVarianceRatio: z.array(z.number()),
    cumulative: z.array(z.number()),
    explainedVariance2d: z.array(z.number()),
  }),
  correlation: z.object({
    labels: z.array(z.enum(RATINGS)),
    matrix: z.array(z.array(z.number())),
  }),
  ratingDistributions: z.record(
    z.enum(RATINGS),
    z.record(z.string(), z.number().int()),
  ),
  clusterSizes: z.array(
    z.object({ id: z.number().int(), name: z.string(), size: z.number().int() }),
  ),
  kSelection: z.object({
    chosenK: z.number().int(),
    bestSilhouetteK: z.number().int(),
    bestSilhouette: z.number(),
    chosenSilhouette: z.number(),
    chosenDaviesBouldin: z.number(),
    note: z.string(),
  }),
  borderline: z.array(cityRefSchema.extend({ margin: z.number() })),
  unusual: z.array(cityRefSchema.extend({ unusual: z.number() })),
});

const goldenResultSchema = z.object({
  id: z.string(),
  city: z.string(),
  country: z.string(),
  typeId: z.number().int(),
  typeName: z.string(),
  budgetLevel: budget,
  score: z.number(),
  tempInMonth: z.number().nullable(),
  rankInType: z.number().int(),
  distOwn: z.number(),
  breakdown: z.unknown(),
});

export const goldenCasesArtifactSchema = z.object({
  generatedBy: z.string(),
  sklearnVersion: z.string(),
  defaultTolerance: z.number(),
  defaultN: z.number(),
  caseCount: z.number().int(),
  cases: z
    .array(
      z.object({
        name: z.string(),
        note: z.string(),
        request: z.object({
          interests: z.partialRecord(z.enum(RATINGS), z.number()),
          budget: budget.nullable(),
          month: z.number().int().nullable(),
          temp: z.enum(WEATHER_OPTIONS).nullable(),
          n: z.number().int(),
          tolerance: z.number(),
        }),
        expected: z.object({
          typesUsed: z.array(
            z.object({ id: z.number().int(), name: z.string(), quality: z.number() }),
          ),
          typeQualities: z.array(
            z.object({
              id: z.number().int(),
              name: z.string(),
              quality: z.number(),
              chosen: z.boolean(),
            }),
          ),
          results: z.array(goldenResultSchema).min(1),
        }),
      }),
    )
    .min(1),
});

export const goldenCasesV2ArtifactSchema = z.object({
  generatedBy: z.string(),
  pythonVersion: z.string().optional(),
  sklearnVersion: z.string(),
  rescueTolerance: z.number().nullable(),
  caseCount: z.number().int(),
  cases: z
    .array(
      z.object({
        name: z.string(),
        note: z.string(),
        request: z.object({
          interests: z.partialRecord(z.enum(RATINGS), z.number()),
          budget: budget.nullable(),
          month: z.number().int().nullable(),
          temp: z.enum(WEATHER_OPTIONS).nullable(),
          climate: z.number().int().nullable().optional(),
          n: z.number().int(),
          tolerance: z.number(),
        }),
        expected: z.object({
          engine: z.string().optional(),
          mode: z.string().nullable().optional(),
          gate: z
            .object({
              v1Types: z.array(z.number().int()),
            })
            .nullable()
            .optional(),
          typesUsed: z.array(
            z.object({
              id: z.number().int(),
              name: z.string(),
              quality: z.number(),
            }),
          ),
          typeQualities: z.array(
            z.object({
              id: z.number().int(),
              name: z.string(),
              quality: z.number(),
              chosen: z.boolean(),
            }),
          ),
          results: z.array(z.unknown()).min(1),
        }),
      }),
    )
    .min(1),
});

export type GoldenCasesArtifact = z.infer<typeof goldenCasesArtifactSchema>;
export type GoldenCase = GoldenCasesArtifact["cases"][number];
export type ValidatedCity = z.infer<typeof citySchema>;
export type ValidatedMetrics = ModelMetrics;
export type ValidatedTypeProfiles = TypeProfilesResponse;

// Compile-time checks: the validated artifacts stay assignable to the shared types.
type CityCompatible = ValidatedCity extends City ? true : never;
type MetricsCompatible = z.infer<typeof modelMetricsArtifactSchema> extends ModelMetrics
  ? true
  : never;
type TypesCompatible = z.infer<
  typeof typeProfilesArtifactSchema
> extends TypeProfilesResponse
  ? true
  : never;
const cityCompatible: CityCompatible = true;
const metricsCompatible: MetricsCompatible = true;
const typesCompatible: TypesCompatible = true;
void cityCompatible;
void metricsCompatible;
void typesCompatible;
