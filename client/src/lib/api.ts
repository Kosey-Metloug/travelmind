import type {
  ApiErrorBody,
  City,
  CityClimateResponse,
  CityListResponse,
  CityPointsResponse,
  CityQuery,
  ClimateBandResponse,
  ClimateFinderRequest,
  ClimateFinderResponse,
  ClimateMetricsResponse,
  ClimateRulesResponse,
  MetaResponse,
  ModelRulesQuery,
  RecommendRequest,
  RecommendResponse,
  RulesMetricsResponse,
  RulesResponse,
} from "@travelmind/shared";

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? "/api";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { Accept: "application/json", ...init?.headers },
    ...init,
  });

  if (!response.ok) {
    let body: ApiErrorBody | null = null;
    try {
      body = (await response.json()) as ApiErrorBody;
    } catch {
      body = null;
    }
    throw new ApiError(
      response.status,
      body?.error.code ?? "HTTP_ERROR",
      body?.error.message ?? `Request failed with status ${response.status}`,
      body?.error.details,
    );
  }

  return (await response.json()) as T;
}

function queryString(query: Record<string, unknown>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

export const api = {
  meta: (signal?: AbortSignal) => apiFetch<MetaResponse>("/meta", { signal }),

  recommend: (body: RecommendRequest, signal?: AbortSignal) =>
    apiFetch<RecommendResponse>("/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    }),

  cities: (query: CityQuery, signal?: AbortSignal) =>
    apiFetch<CityListResponse>(`/cities${queryString(query as Record<string, unknown>)}`, {
      signal,
    }),

  cityPoints: (signal?: AbortSignal) =>
    apiFetch<CityPointsResponse>("/cities/points", { signal }),

  city: (id: string, signal?: AbortSignal) =>
    apiFetch<City>(`/cities/${encodeURIComponent(id)}`, { signal }),

  cityClimate: (id: string, signal?: AbortSignal) =>
    apiFetch<CityClimateResponse>(`/cities/${encodeURIComponent(id)}/climate`, { signal }),

  climateBands: (signal?: AbortSignal) =>
    apiFetch<ClimateBandResponse>("/climate/bands", { signal }),

  climateRules: (query: Record<string, unknown>, signal?: AbortSignal) =>
    apiFetch<ClimateRulesResponse>(`/climate/rules${queryString(query)}`, { signal }),

  climateFinder: (query: ClimateFinderRequest, signal?: AbortSignal) =>
    apiFetch<ClimateFinderResponse>(
      `/climate/finder${queryString({
        ...query.bands,
        month: query.month,
        temp: query.temp,
        minLift: query.minLift,
        n: query.n,
      })}`,
      { signal },
    ),

  climateMetrics: (signal?: AbortSignal) =>
    apiFetch<ClimateMetricsResponse>("/model/climate-metrics", { signal }),

  rulesMetrics: (signal?: AbortSignal) =>
    apiFetch<RulesMetricsResponse>("/model/rules-metrics", { signal }),

  rules: (query: ModelRulesQuery, signal?: AbortSignal) =>
    apiFetch<RulesResponse>(`/model/rules${queryString(query as Record<string, unknown>)}`, {
      signal,
    }),
};
