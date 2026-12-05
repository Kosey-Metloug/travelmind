import {
  regionLabel,
  type City,
  type CityListResponse,
  type CityPoint,
  type CityPointsResponse,
  type CitySort,
  type CitySummary,
} from "@travelmind/shared";
import { NotFoundError } from "../lib/errors.js";
import { normalise } from "../lib/text.js";
import type { CityQueryInput } from "../schemas/query.schema.js";
import { getArtifacts } from "./artifact.repository.js";

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

let searchIndex: Map<string, string> | null = null;

function searchText(city: City): string {
  return normalise(
    [
      city.city,
      city.country,
      city.region,
      regionLabel(city.region),
      city.budgetLevel,
      city.shortDescription,
      ...Object.values(city.climate.bands),
    ].join(" "),
  );
}

function getSearchIndex(): Map<string, string> {
  if (!searchIndex) {
    searchIndex = new Map(getArtifacts().cities.map((city) => [city.id, searchText(city)]));
  }
  return searchIndex;
}

export function toSummary(city: City): CitySummary {
  const { temps: _temps, idealDurations: _durations, ...summary } = city;
  void _temps;
  void _durations;
  return summary;
}

function sortValue(city: City, sort: CitySort): string | number {
  switch (sort) {
    case "country":
      return normalise(city.country);
    case "region":
      return normalise(regionLabel(city.region));
    case "budget":
      return city.budgetNum;
    case "mean":
      return city.tempYear;
    case "city":
      return normalise(city.city);
  }
}

export function listCities(query: CityQueryInput): CityListResponse {
  const { cities } = getArtifacts();
  const index = getSearchIndex();
  const search = query.search ? normalise(query.search) : null;

  let filtered = cities.filter((city) => {
    if (query.region && city.region !== query.region) return false;
    if (query.budget && city.budgetLevel !== query.budget) return false;
    if (query.band && query.bandValue && city.climate.bands[query.band] !== query.bandValue) {
      return false;
    }
    if (search) {
      const haystack = index.get(city.id) ?? "";
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  filtered = filtered.slice().sort((a, b) => {
    const av = sortValue(a, query.sort);
    const bv = sortValue(b, query.sort);
    let result: number;
    if (typeof av === "number" && typeof bv === "number") {
      result = av - bv;
    } else {
      result = collator.compare(String(av), String(bv));
    }
    if (result === 0) result = collator.compare(a.city, b.city);
    if (result === 0) result = a.id.localeCompare(b.id);
    return query.order === "desc" ? -result : result;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
  const start = (query.page - 1) * query.pageSize;
  const items = filtered.slice(start, start + query.pageSize).map(toSummary);

  return { items, page: query.page, pageSize: query.pageSize, total, totalPages };
}

export function getCity(id: string): City {
  const city = getArtifacts().cityById.get(id);
  if (!city) throw new NotFoundError(`City "${id}" was not found`);
  return city;
}

export function listCityPoints(): CityPointsResponse {
  const points: CityPoint[] = getArtifacts().cities.map((city) => ({
    id: city.id,
    city: city.city,
    country: city.country,
    region: city.region,
    latitude: city.latitude,
    longitude: city.longitude,
    tempYear: city.tempYear,
    bands: city.climate.bands,
  }));
  return { total: points.length, points };
}

export function allCities(): City[] {
  return getArtifacts().cities;
}
