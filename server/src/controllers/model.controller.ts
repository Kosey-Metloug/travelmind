import type { Request, Response } from "express";
import type { RulesMetricsResponse, RulesResponse } from "@travelmind/shared";
import type { ModelRulesQueryInput } from "../schemas/query.schema.js";
import { getRules, getRulesMetrics } from "../services/model.service.js";

export function rulesMetricsController(_req: Request, res: Response): void {
  const body: RulesMetricsResponse = getRulesMetrics();
  res.json(body);
}

export function rulesController(_req: Request, res: Response): void {
  const query = res.locals.validatedQuery as ModelRulesQueryInput;
  const body: RulesResponse = getRules(query);
  res.json(body);
}
