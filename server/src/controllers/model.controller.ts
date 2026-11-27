import type { Request, Response } from "express";
import type {
  BorderlineResponse,
  ModelMetrics,
  ProjectionResponse,
  UnusualResponse,
} from "@travelmind/shared";
import type { LimitQueryInput } from "../schemas/query.schema.js";
import {
  getBorderline,
  getMetrics,
  getProjection,
  getUnusual,
} from "../services/model.service.js";

export function metricsController(_req: Request, res: Response): void {
  const body: ModelMetrics = getMetrics();
  res.json(body);
}

export function projectionController(_req: Request, res: Response): void {
  const body: ProjectionResponse = getProjection();
  res.json(body);
}

export function borderlineController(_req: Request, res: Response): void {
  const query = res.locals.validatedQuery as LimitQueryInput;
  const body: BorderlineResponse = getBorderline(query.limit);
  res.json(body);
}

export function unusualController(_req: Request, res: Response): void {
  const query = res.locals.validatedQuery as LimitQueryInput;
  const body: UnusualResponse = getUnusual(query.limit);
  res.json(body);
}
