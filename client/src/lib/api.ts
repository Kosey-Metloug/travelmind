import type {
  ApiErrorBody,
  BorderlineResponse,
  City,
  CityClimateResponse,
  CityListResponse,
  CityQuery,
  ClimateDetailResponse,
  ClimateMetricsResponse,
  ClimateOverviewResponse,
  MetaResponse,
  ModelMetrics,
  ProjectionResponse,
  RecommendRequest,
  RecommendResponse,
  TypeDetailResponse,
  TypeProfilesResponse,
  UnusualResponse,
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

function queryString(query: CityQuery): string {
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
    apiFetch<CityListResponse>(`/cities${queryString(query)}`, { signal }),

  city: (id: string, signal?: AbortSignal) =>
    apiFetch<City>(`/cities/${encodeURIComponent(id)}`, { signal }),

  types: (signal?: AbortSignal) => apiFetch<TypeProfilesResponse>("/types", { signal }),

  type: (id: string, signal?: AbortSignal) =>
    apiFetch<TypeDetailResponse>(`/types/${encodeURIComponent(id)}`, { signal }),

  climate: (signal?: AbortSignal) =>
    apiFetch<ClimateOverviewResponse>("/climate", { signal }),

  climateCluster: (id: number | string, signal?: AbortSignal) =>
    apiFetch<ClimateDetailResponse>(`/climate/${encodeURIComponent(String(id))}`, {
      signal,
    }),

  cityClimate: (id: string, signal?: AbortSignal) =>
    apiFetch<CityClimateResponse>(`/cities/${encodeURIComponent(id)}/climate`, {
      signal,
    }),

  climateMetrics: (signal?: AbortSignal) =>
    apiFetch<ClimateMetricsResponse>("/model/climate-metrics", { signal }),

  metrics: (signal?: AbortSignal) =>
    apiFetch<ModelMetrics>("/model/metrics", { signal }),

  projection: (signal?: AbortSignal) =>
    apiFetch<ProjectionResponse>("/model/projection", { signal }),

  borderline: (limit = 10, signal?: AbortSignal) =>
    apiFetch<BorderlineResponse>(`/model/borderline?limit=${limit}`, { signal }),

  unusual: (limit = 10, signal?: AbortSignal) =>
    apiFetch<UnusualResponse>(`/model/unusual?limit=${limit}`, { signal }),
};
