import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { CityQuery, RecommendRequest } from "@travelmind/shared";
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

export function useCity(id: string | null) {
  return useQuery({
    queryKey: ["city", id],
    queryFn: ({ signal }) => api.city(id!, signal),
    enabled: Boolean(id),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useTypes() {
  return useQuery({
    queryKey: ["types"],
    queryFn: ({ signal }) => api.types(signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useType(id: string) {
  return useQuery({
    queryKey: ["type", id],
    queryFn: ({ signal }) => api.type(id, signal),
    enabled: Boolean(id),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useMetrics() {
  return useQuery({
    queryKey: ["metrics"],
    queryFn: ({ signal }) => api.metrics(signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useClimate() {
  return useQuery({
    queryKey: ["climate"],
    queryFn: ({ signal }) => api.climate(signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useClimateCluster(id: number | string | null) {
  return useQuery({
    queryKey: ["climate-cluster", id],
    queryFn: ({ signal }) => api.climateCluster(id!, signal),
    enabled: id !== null,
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

export function useClimateMetrics() {
  return useQuery({
    queryKey: ["climate-metrics"],
    queryFn: ({ signal }) => api.climateMetrics(signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useProjection() {
  return useQuery({
    queryKey: ["projection"],
    queryFn: ({ signal }) => api.projection(signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useBorderline(limit = 10) {
  return useQuery({
    queryKey: ["borderline", limit],
    queryFn: ({ signal }) => api.borderline(limit, signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useUnusual(limit = 10) {
  return useQuery({
    queryKey: ["unusual", limit],
    queryFn: ({ signal }) => api.unusual(limit, signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
}
