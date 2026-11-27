import type { Request, Response } from "express";
import type { TypeDetailResponse, TypeProfilesResponse } from "@travelmind/shared";
import { getType, listTypes } from "../services/type.service.js";

export function typesController(_req: Request, res: Response): void {
  const body: TypeProfilesResponse = listTypes();
  res.json(body);
}

export function typeController(req: Request, res: Response): void {
  const body: TypeDetailResponse = getType(String(req.params.id));
  res.json(body);
}
