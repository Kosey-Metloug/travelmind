import type { Request, Response } from "express";
import type { HealthResponse } from "@travelmind/shared";
import { getArtifacts } from "../repositories/artifact.repository.js";

const startedAt = Date.now();

export function healthController(_req: Request, res: Response): void {
  const artifacts = getArtifacts();
  const body: HealthResponse = {
    status: "ok",
    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    version: process.env.npm_package_version ?? "1.0.0",
    timestamp: new Date().toISOString(),
    artifacts: {
      cities: artifacts.cities.length,
      rules: artifacts.rules.rules.length,
      climateRules: artifacts.climate.rules.length,
      goldenCases: artifacts.goldenCases.cases.length,
    },
  };
  res.json(body);
}
