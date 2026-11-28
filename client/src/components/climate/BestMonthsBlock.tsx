import {
  MONTHS,
  WEATHER_META,
  WEATHER_OPTIONS,
  type CityClimate,
  type Weather,
} from "@travelmind/shared";
import { copy } from "../../i18n";
import { formatTemp } from "../../lib/format";

function monthLabels(months: number[]): string[] {
  return months.map(
    (month) => MONTHS.find((option) => option.value === month)?.short ?? String(month),
  );
}

export function BestMonthsBlock({
  climate,
  temp,
  compact = false,
}: {
  climate: CityClimate;
  temp?: Weather;
  compact?: boolean;
}) {
  if (compact) {
    if (!temp) return null;
    return (
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
          {copy.recommend.card.bestMonthsFor(WEATHER_META[temp].label)}
        </span>
        {monthLabels(climate.bestMonths[temp]).map((label) => (
          <span key={label} className="chip bg-surface-2 text-[0.6875rem]">
            {label}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase">
            {copy.explore.detail.climateType}
          </p>
          <p
            className="mt-0.5 text-sm font-bold"
            style={climate.isNoise ? { color: "var(--muted)" } : undefined}
          >
            {climate.climateName}
          </p>
        </div>
        {climate.isNoise ? (
          <span
            className="chip border-line bg-surface-2 text-[0.625rem] text-muted"
            title={copy.explore.detail.climateNoise}
          >
            {copy.explore.detail.climateNoiseBadge}
          </span>
        ) : null}
      </div>

      <p className="mt-3 text-[0.6875rem] font-semibold text-muted">
        {copy.explore.detail.bestMonths}
      </p>
      <dl className="mt-2 space-y-1.5">
        {WEATHER_OPTIONS.map((weather) => {
          const selected = temp === weather;
          return (
            <div
              key={weather}
              className="grid grid-cols-[4.5rem_1fr] items-center gap-2 rounded-lg px-1.5 py-1"
              style={
                selected
                  ? { backgroundColor: "color-mix(in srgb, var(--brand) 8%, transparent)" }
                  : undefined
              }
            >
              <dt className="text-[0.6875rem] font-bold text-ink-soft">
                {WEATHER_META[weather].label}
                <span className="ml-1 font-normal text-muted">
                  {WEATHER_META[weather].ideal}°
                </span>
              </dt>
              <dd className="flex flex-wrap gap-1">
                {monthLabels(climate.bestMonths[weather]).map((label) => (
                  <span
                    key={label}
                    className="chip bg-surface-2 text-[0.625rem]"
                    style={
                      selected
                        ? {
                            borderColor:
                              "color-mix(in srgb, var(--brand) 35%, transparent)",
                            color: "var(--brand)",
                          }
                        : undefined
                    }
                  >
                    {label}
                  </span>
                ))}
              </dd>
            </div>
          );
        })}
      </dl>

      <div
        className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5"
        title={copy.explore.detail.seasonalityHint}
      >
        <span className="text-[0.6875rem] font-semibold text-muted">
          {copy.explore.detail.seasonality}
        </span>
        <span className="text-[0.6875rem] font-extrabold tabular-nums">
          {formatTemp(climate.seasonality)}
        </span>
      </div>
    </div>
  );
}
