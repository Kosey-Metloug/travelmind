import type {
  CityClimateResponse,
  ClimateDetailResponse,
  ClimateMetricsResponse,
  ClimateOverviewResponse,
} from "@travelmind/shared";
import {
  getCityClimate as getCityClimateFromRepository,
  getClimateCluster as getClimateClusterFromRepository,
  getClimateMetrics as getClimateMetricsFromRepository,
  listClimate as listClimateFromRepository,
} from "../repositories/climate.repository.js";

export function listClimate(): ClimateOverviewResponse {
  return listClimateFromRepository();
}

export function getClimateCluster(value: string | number): ClimateDetailResponse {
  return getClimateClusterFromRepository(value);
}

export function getCityClimate(cityId: string): CityClimateResponse {
  return getCityClimateFromRepository(cityId);
}

export function getClimateMetrics(): ClimateMetricsResponse {
  return getClimateMetricsFromRepository();
}
