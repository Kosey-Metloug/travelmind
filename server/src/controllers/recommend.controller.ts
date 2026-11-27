import type { Request, Response } from "express";
import type { RecommendResponse } from "@travelmind/shared";
import type { RecommendInput } from "../schemas/recommend.schema.js";
import { recommend } from "../services/recommender.service.js";

export function recommendController(_req: Request, res: Response): void {
  const body = res.locals.validatedBody as RecommendInput;
  const result: RecommendResponse = recommend(body);
  res.json(result);
}
