import type { Request, Response } from "express";
import { AppError } from "../lib/errors.js";
import { formatZodIssues } from "../lib/zod.js";
import { climateIdParamSchema } from "../schemas/climate.js";
import {
  getCityClimate,
  getClimateCluster,
  getClimateMetrics,
  listClimate,
} from "../services/climate.service.js";

function climateId(req: Request): number {
  const result = climateIdParamSchema.safeParse({ id: req.params.id });
  if (!result.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Invalid climate id",
      formatZodIssues(result.error),
    );
  }
  return Number(result.data.id);
}

export function climateOverviewController(_req: Request, res: Response): void {
  res.json(listClimate());
}

export function climateClusterController(req: Request, res: Response): void {
  res.json(getClimateCluster(climateId(req)));
}

export function cityClimateController(req: Request, res: Response): void {
  res.json(getCityClimate(String(req.params.id)));
}

export function climateMetricsController(_req: Request, res: Response): void {
  res.json(getClimateMetrics());
}
