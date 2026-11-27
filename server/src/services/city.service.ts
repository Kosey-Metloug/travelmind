import type { CityListResponse } from "@travelmind/shared";
import type { CityQueryInput } from "../schemas/query.schema.js";
import { listCities } from "../repositories/city.repository.js";

export function getCities(query: CityQueryInput): CityListResponse {
  return listCities(query);
}
