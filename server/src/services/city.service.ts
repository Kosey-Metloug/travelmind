import type { CityListResponse, CityPointsResponse } from "@travelmind/shared";
import type { CityQueryInput } from "../schemas/query.schema.js";
import { listCities, listCityPoints } from "../repositories/city.repository.js";

export function getCities(query: CityQueryInput): CityListResponse {
  return listCities(query);
}

export function getCityPoints(): CityPointsResponse {
  return listCityPoints();
}
