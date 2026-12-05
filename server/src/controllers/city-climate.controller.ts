import type { Request, Response } from "express";
import type { CityClimateResponse } from "@travelmind/shared";
import { getCityClimate } from "../services/climate.service.js";

export function cityClimateController(req: Request, res: Response): void {
  const body: CityClimateResponse = getCityClimate(String(req.params.id));
  res.json(body);
}
