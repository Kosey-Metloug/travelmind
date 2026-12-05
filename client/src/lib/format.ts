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

export function formatPValue(value: number): string {
  if (value < 0.0001) return "< 0.0001";
  return value.toFixed(4);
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

export function ruleText(antecedent: string[], consequent: string[]): string {
  const label = (item: string) =>
    item
      .replace("budget_", "")
      .replace("_high", "")
      .replaceAll("_", " ")
      .replace(/\b\w/g, (character) => character.toUpperCase());
  return `${antecedent.map(label).join(" + ")} → ${consequent.map(label).join(" + ")}`;
}
