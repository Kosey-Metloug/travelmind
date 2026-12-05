import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type {
  CityQuery,
  ClimateFinderRequest,
  ClimateRulesQuery,
  ModelRulesQuery,
  RecommendRequest,
} from "@travelmind/shared";
import { api } from "../lib/api";

export function useMeta() {
  return useQuery({
    queryKey: ["meta"],
    queryFn: ({ signal }) => api.meta(signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useRecommend(request: RecommendRequest, enabled: boolean) {
  return useQuery({
    queryKey: ["recommend", request],
    queryFn: ({ signal }) => api.recommend(request, signal),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

export function useCities(query: CityQuery) {
  return useQuery({
    queryKey: ["cities", query],
    queryFn: ({ signal }) => api.cities(query, signal),
    placeholderData: keepPreviousData,
  });
}

export function useCityPoints() {
  return useQuery({
    queryKey: ["city-points"],
    queryFn: ({ signal }) => api.cityPoints(signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useCity(id: string | null) {
  return useQuery({
    queryKey: ["city", id],
    queryFn: ({ signal }) => api.city(id!, signal),
    enabled: Boolean(id),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useCityClimate(id: string | null) {
  return useQuery({
    queryKey: ["city-climate", id],
    queryFn: ({ signal }) => api.cityClimate(id!, signal),
    enabled: Boolean(id),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useClimateBands() {
  return useQuery({
    queryKey: ["climate-bands"],
    queryFn: ({ signal }) => api.climateBands(signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useClimateRules(query: ClimateRulesQuery) {
  return useQuery({
    queryKey: ["climate-rules", query],
    queryFn: ({ signal }) => api.climateRules(query as Record<string, unknown>, signal),
    placeholderData: keepPreviousData,
  });
}

export function useClimateFinder(query: ClimateFinderRequest, enabled = true) {
  return useQuery({
    queryKey: ["climate-finder", query],
    queryFn: ({ signal }) => api.climateFinder(query, signal),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useClimateMetrics() {
  return useQuery({
    queryKey: ["climate-metrics"],
    queryFn: ({ signal }) => api.climateMetrics(signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useRulesMetrics() {
  return useQuery({
    queryKey: ["rules-metrics"],
    queryFn: ({ signal }) => api.rulesMetrics(signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useRules(query: ModelRulesQuery) {
  return useQuery({
    queryKey: ["rules", query],
    queryFn: ({ signal }) => api.rules(query, signal),
    placeholderData: keepPreviousData,
  });
}
