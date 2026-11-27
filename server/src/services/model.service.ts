import type {
  BorderlineResponse,
  ModelMetrics,
  ProjectionResponse,
  UnusualResponse,
} from "@travelmind/shared";
import {
  getBorderline as getBorderlineFromRepository,
  getMetrics as getMetricsFromRepository,
  getProjection as getProjectionFromRepository,
  getUnusual as getUnusualFromRepository,
} from "../repositories/model.repository.js";

export function getMetrics(): ModelMetrics {
  return getMetricsFromRepository();
}

export function getProjection(): ProjectionResponse {
  return getProjectionFromRepository();
}

export function getBorderline(limit: number): BorderlineResponse {
  return getBorderlineFromRepository(limit);
}

export function getUnusual(limit: number): UnusualResponse {
  return getUnusualFromRepository(limit);
}
