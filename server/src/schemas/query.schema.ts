import { z } from "zod";
import {
  BUDGET_LEVELS,
  CLIMATE_FEATURES,
  RATINGS,
  REGIONS,
} from "@travelmind/shared";

export const cityQuerySchema = z
  .object({
    region: z.enum(REGIONS).optional(),
    budget: z.enum(BUDGET_LEVELS).optional(),
    search: z.string().trim().max(100).optional(),
    band: z.enum(CLIMATE_FEATURES).optional(),
    bandValue: z.string().trim().max(20).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(24),
    sort: z.enum(["city", "country", "region", "budget", "mean"]).default("city"),
    order: z.enum(["asc", "desc"]).default("asc"),
  })
  .strict()
  .refine((value) => Boolean(value.band) === Boolean(value.bandValue), {
    message: "band and bandValue must be provided together",
    path: ["bandValue"],
  });

export type CityQueryInput = z.infer<typeof cityQuerySchema>;

export const climateRulesQuerySchema = z
  .object({
    feature: z.enum(CLIMATE_FEATURES).optional(),
    label: z.string().trim().max(30).optional(),
    consequent: z.union([z.enum(RATINGS), z.literal("budget")]).optional(),
    minLift: z.coerce.number().min(0).default(1),
    maxQ: z.coerce.number().min(0).max(1).default(0.05),
    sort: z.enum(["lift", "confidence", "support", "qValue"]).default("lift"),
    order: z.enum(["asc", "desc"]).default("desc"),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export type ClimateRulesQueryInput = z.infer<typeof climateRulesQuerySchema>;

export const climateFinderQuerySchema = z
  .object({
    mean: z.string().trim().max(20).optional(),
    range: z.string().trim().max(20).optional(),
    hot_months: z.string().trim().max(20).optional(),
    cold_months: z.string().trim().max(20).optional(),
    month: z.coerce.number().int().min(1).max(12).optional(),
    temp: z.enum(["hot", "warm", "mild", "cool"]).optional(),
    minLift: z.coerce.number().min(0).default(1),
    n: z.coerce.number().int().min(1).max(50).default(12),
  })
  .strict();

export type ClimateFinderQueryInput = z.infer<typeof climateFinderQuerySchema>;

export const modelRulesQuerySchema = z
  .object({
    rating: z.enum(RATINGS).optional(),
    minLift: z.coerce.number().min(0).default(1),
    sort: z.enum(["lift", "confidence", "support"]).default("lift"),
    order: z.enum(["asc", "desc"]).default("desc"),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export type ModelRulesQueryInput = z.infer<typeof modelRulesQuerySchema>;
