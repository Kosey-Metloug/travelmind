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
      types: artifacts.typeProfiles.types.length,
      goldenCases: artifacts.goldenCases.cases.length,
      metricsLoaded: Boolean(artifacts.metrics),
    },
  };
  res.json(body);
}
