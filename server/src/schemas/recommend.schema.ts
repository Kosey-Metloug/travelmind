import { z } from "zod";
import {
  BUDGET_LEVELS,
  CLIMATE_FEATURES,
  DEFAULT_N,
  MAX_N,
  RATINGS,
  WEATHER_OPTIONS,
} from "@travelmind/shared";

export const interestsSchema = z
  .partialRecord(z.enum(RATINGS), z.number().int().min(1).max(5))
  .refine((value) => Object.keys(value).length > 0, {
    message: "Choose at least one interest",
  });

export const climateBandsSchema = z
  .object({
    mean: z.string().trim().max(20).optional(),
    range: z.string().trim().max(20).optional(),
    hot_months: z.string().trim().max(20).optional(),
    cold_months: z.string().trim().max(20).optional(),
  })
  .strict()
  .refine((value) => Object.values(value).some(Boolean), {
    message: "Choose at least one climate band",
  });

export const recommendSchema = z
  .object({
    interests: interestsSchema,
    budget: z.enum(BUDGET_LEVELS).optional(),
    month: z.number().int().min(1).max(12).optional(),
    temp: z.enum(WEATHER_OPTIONS).optional(),
    climate: climateBandsSchema.optional(),
    n: z.number().int().min(1).max(MAX_N).default(DEFAULT_N),
  })
  .strict();

export type RecommendInput = z.infer<typeof recommendSchema>;

export const climateFeatures = CLIMATE_FEATURES;
