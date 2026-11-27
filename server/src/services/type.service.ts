import type { TypeDetailResponse, TypeProfilesResponse } from "@travelmind/shared";
import { getType as getTypeFromRepository, listTypes as listTypesFromRepository } from "../repositories/type.repository.js";

export function listTypes(): TypeProfilesResponse {
  return listTypesFromRepository();
}

export function getType(value: string): TypeDetailResponse {
  return getTypeFromRepository(value);
}
