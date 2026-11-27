import type { Request, Response } from "express";
import type { MetaResponse } from "@travelmind/shared";
import { getMeta } from "../services/meta.service.js";

export function metaController(_req: Request, res: Response): void {
  const body: MetaResponse = getMeta();
  res.json(body);
}
