import { z } from "zod";
import {
  BUDGET_LEVELS,
  REGIONS,
  TYPE_BY_SLUG,
} from "@travelmind/shared";

const cityTypeFilter = z
  .string()
  .refine(
    (value) => value in TYPE_BY_SLUG || /^[0-3]$/.test(value),
    "Unknown city type; use a type slug or id 0-3",
  );

export const cityQuerySchema = z
  .object({
    region: z.enum(REGIONS).optional(),
    budget: z.enum(BUDGET_LEVELS).optional(),
    type: cityTypeFilter.optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(24),
    sort: z.enum(["city", "country", "region", "budget", "type"]).default("city"),
    order: z.enum(["asc", "desc"]).default("asc"),
  })
  .strict();

export type CityQueryInput = z.infer<typeof cityQuerySchema>;

export const limitQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

export type LimitQueryInput = z.infer<typeof limitQuerySchema>;
