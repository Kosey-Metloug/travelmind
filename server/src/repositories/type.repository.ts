import {
  TYPE_BY_ID,
  TYPE_BY_SLUG,
  type CityTypeProfile,
  type TypeDetailResponse,
  type TypeProfilesResponse,
} from "@travelmind/shared";
import { NotFoundError } from "../lib/errors.js";
import { getArtifacts } from "./artifact.repository.js";
import { toSummary } from "./city.repository.js";

export function listTypes(): TypeProfilesResponse {
  return getArtifacts().typeProfiles;
}

function resolveType(value: string): CityTypeProfile | undefined {
  const bySlug = TYPE_BY_SLUG[value];
  if (bySlug) {
    return getArtifacts().typeProfiles.types.find((type) => type.id === bySlug.id);
  }
  if (/^[0-3]$/.test(value)) {
    return getArtifacts().typeProfiles.types.find((type) => type.id === Number(value));
  }
  return undefined;
}

export function getType(value: string): TypeDetailResponse {
  const type = resolveType(value);
  if (!type) throw new NotFoundError(`City type "${value}" was not found`);

  const cities = getArtifacts()
    .cities.filter((city) => city.typeId === type.id)
    .sort((a, b) => a.distOwn - b.distOwn)
    .slice(0, 12)
    .map(toSummary);

  return { type, cities };
}

export function typeMeta(typeId: number) {
  return TYPE_BY_ID[typeId];
}
