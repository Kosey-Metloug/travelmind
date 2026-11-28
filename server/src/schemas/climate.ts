import { z } from "zod";
import { CLIMATE_NOISE_ID } from "@travelmind/shared";

const monthListSchema = z
  .array(z.number().int().min(1).max(12))
  .length(3)
  .refine((months) => new Set(months).size === 3, {
    message: "Best months must be three distinct months",
  });

export const bestMonthsSchema = z.object({
  hot: monthListSchema,
  warm: monthListSchema,
  mild: monthListSchema,
  cool: monthListSchema,
});

export const cityClimateSchema = z.object({
  climateId: z.number().int().min(CLIMATE_NOISE_ID),
  climateName: z.string().min(1),
  isNoise: z.boolean(),
  seasonality: z.number(),
  seasonalityNorm: z.number().min(0).max(1),
  bestMonths: bestMonthsSchema,
});

const cityRefSchema = z.object({
  id: z.string().min(1),
  city: z.string().min(1),
  country: z.string().min(1),
});

const curveSchema = z.array(z.number()).length(12);

export const climateClusterSchema = z.object({
  id: z.number().int().min(CLIMATE_NOISE_ID),
  name: z.string().min(1),
  size: z.number().int().positive(),
  share: z.number().min(0).max(1),
  meanCurve: curveSchema,
  minCurve: curveSchema,
  maxCurve: curveSchema,
  avgMean: z.number(),
  avgRange: z.number(),
  regions: z.record(z.string(), z.number().int().min(0)),
  typicalCities: z.array(cityRefSchema),
});

export const climateCrosstabSchema = z.object({
  travelTypes: z.array(z.number().int().min(0)),
  climateIds: z.array(z.number().int().min(CLIMATE_NOISE_ID)),
  counts: z.array(z.array(z.number().int().min(0))),
  rowShare: z.array(z.array(z.number().min(0).max(1))),
});

export const climateProfilesArtifactSchema = z.object({
  generatedAt: z.string().min(1),
  algorithm: z.string().min(1),
  params: z.object({
    eps: z.number().positive(),
    minSamples: z.number().int().positive(),
  }),
  features: z.array(z.string().min(1)).min(1),
  noiseId: z.literal(CLIMATE_NOISE_ID),
  clusters: z.array(climateClusterSchema).min(1),
  noise: z.object({
    size: z.number().int().min(0),
    share: z.number().min(0).max(1),
    cities: z.array(cityRefSchema),
  }),
  crosstab: climateCrosstabSchema,
  cities: z.record(z.string(), cityClimateSchema),
});

export type ClimateProfilesArtifact = z.infer<
  typeof climateProfilesArtifactSchema
>;

export const climateIdSchema = z
  .string()
  .regex(/^-?\d+$/, "Climate id must be an integer");

export const climateIdParamSchema = z.object({ id: climateIdSchema });
