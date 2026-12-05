import type { Request, Response } from "express";
import type {
  ClimateBandResponse,
  ClimateFinderResponse,
  ClimateMetricsResponse,
  ClimateRulesResponse,
} from "@travelmind/shared";
import type {
  ClimateFinderQueryInput,
  ClimateRulesQueryInput,
} from "../schemas/query.schema.js";
import {
  findClimate,
  getBands,
  getMetrics,
  listRules,
} from "../services/climate.service.js";

export function climateBandsController(_req: Request, res: Response): void {
  const body: ClimateBandResponse = getBands();
  res.json(body);
}

export function climateRulesController(_req: Request, res: Response): void {
  const query = res.locals.validatedQuery as ClimateRulesQueryInput;
  const body: ClimateRulesResponse = listRules(query);
  res.json(body);
}

export function climateFinderController(_req: Request, res: Response): void {
  const query = res.locals.validatedQuery as ClimateFinderQueryInput;
  const body: ClimateFinderResponse = findClimate(query);
  res.json(body);
}

export function climateMetricsController(_req: Request, res: Response): void {
  const body: ClimateMetricsResponse = getMetrics();
  res.json(body);
}
