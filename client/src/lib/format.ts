import { TYPE_BY_ID } from "@travelmind/shared";

export function formatScore(score: number): string {
  return score.toFixed(2);
}

export function formatScorePercent(score: number): string {
  return `${Math.round(score * 100)}%`;
}

export function formatTemp(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `${value.toFixed(1)} °C`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en").format(value);
}

export function formatPercent(value: number, digits = 0): string {
  return `${(value * 100).toFixed(digits)}%`;
}

export function formatShare(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function typeColor(typeId: number): string {
  return TYPE_BY_ID[typeId]?.color ?? "var(--brand)";
}

export function typeName(typeId: number): string {
  return TYPE_BY_ID[typeId]?.name ?? "Unknown type";
}

export function typeShortName(typeId: number): string {
  return TYPE_BY_ID[typeId]?.shortName ?? "Unknown";
}

const CLIMATE_COLORS = [
  "#2E7C9B",
  "#C0563F",
  "#3F7D58",
  "#A67C2E",
  "#7A5C9E",
  "#B56576",
  "#4F6D7A",
  "#8A6F3E",
];

/** Stable palette indexed by climate id; noise is always grey. */
export function climateColor(climateId: number): string {
  if (climateId === -1) return "var(--muted)";
  const index = ((climateId % CLIMATE_COLORS.length) + CLIMATE_COLORS.length) % CLIMATE_COLORS.length;
  return CLIMATE_COLORS[index] ?? "var(--brand)";
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return count === 1 ? singular : plural;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function titleCase(value: string): string {
  return value.replace(/\b\w/g, (character) => character.toUpperCase());
}
