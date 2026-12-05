import type { Request, Response } from "express";
import type { CityListResponse, CityPointsResponse } from "@travelmind/shared";
import type { CityQueryInput } from "../schemas/query.schema.js";
import { getCities, getCityPoints } from "../services/city.service.js";
import { getCity } from "../repositories/city.repository.js";

export function citiesController(_req: Request, res: Response): void {
  const query = res.locals.validatedQuery as CityQueryInput;
  const body: CityListResponse = getCities(query);
  res.json(body);
}

export function cityPointsController(_req: Request, res: Response): void {
  const body: CityPointsResponse = getCityPoints();
  res.json(body);
}

export function cityController(req: Request, res: Response): void {
  const city = getCity(String(req.params.id));
  res.json(city);
}
