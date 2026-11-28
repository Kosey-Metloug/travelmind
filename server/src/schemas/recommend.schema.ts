import { z } from "zod";
import {
  BUDGET_LEVELS,
  DEFAULT_N,
  DEFAULT_TOLERANCE,
  MAX_N,
  RATINGS,
  WEATHER_OPTIONS,
} from "@travelmind/shared";

export const interestsSchema = z
  .partialRecord(z.enum(RATINGS), z.number().int().min(1).max(5))
  .refine((value) => Object.keys(value).length > 0, {
    message: "Choose at least one interest",
  });

export const recommendSchema = z
  .object({
    interests: interestsSchema,
    budget: z.enum(BUDGET_LEVELS).optional(),
    month: z.number().int().min(1).max(12).optional(),
    temp: z.enum(WEATHER_OPTIONS).optional(),
    climate: z.number().int().min(-1).optional(),
    engine: z.enum(["v1", "v2"]).default("v1"),
    n: z.number().int().min(1).max(MAX_N).default(DEFAULT_N),
    tolerance: z.number().min(0).max(5).default(DEFAULT_TOLERANCE),
  })
  .strict();

export type RecommendInput = z.infer<typeof recommendSchema>;
