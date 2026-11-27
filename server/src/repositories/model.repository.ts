import type {
  BorderlineResponse,
  ModelMetrics,
  ProjectionResponse,
  UnusualResponse,
} from "@travelmind/shared";
import { getArtifacts } from "./artifact.repository.js";

export function getMetrics(): ModelMetrics {
  return getArtifacts().metrics;
}

export function getProjection(): ProjectionResponse {
  const { cities, metrics } = getArtifacts();
  return {
    points: cities.map((city) => ({
      id: city.id,
      city: city.city,
      country: city.country,
      region: city.region,
      budgetLevel: city.budgetLevel,
      typeId: city.typeId,
      typeName: city.typeName,
      x: city.pca.x,
      y: city.pca.y,
      latitude: city.latitude,
      longitude: city.longitude,
      distOwn: city.distOwn,
    })),
    explainedVariance: metrics.pca.explainedVariance2d,
  };
}

export function getBorderline(limit: number): BorderlineResponse {
  return { items: getArtifacts().metrics.borderline.slice(0, limit) };
}

export function getUnusual(limit: number): UnusualResponse {
  return { items: getArtifacts().metrics.unusual.slice(0, limit) };
}
