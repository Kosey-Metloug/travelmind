import {
  WEATHER_META,
  type CityClimate,
  type CityRatings,
  type Recommendation,
  type Weather,
} from "@travelmind/shared";
import { copy } from "../../i18n";
import { formatTemp, typeColor, typeName } from "../../lib/format";
import { MONTH_LABEL } from "../../lib/recommendState";
import { ScoreRing } from "../ui/ScoreRing";
import { ScoreBreakdown } from "./ScoreBreakdown";
import { CityRadar } from "../charts/CityRadar";
import { BestMonthsBlock } from "../climate/BestMonthsBlock";

export function ResultCard({
  result,
  rank,
  wishes,
  month,
  temp,
  climate,
}: {
  result: Recommendation;
  rank: number;
  wishes: Partial<CityRatings>;
  month?: number;
  temp?: Weather;
  climate?: CityClimate;
}) {
  const color = typeColor(result.typeId);

  return (
    <article
      className="card overflow-hidden transition-shadow duration-300 hover:shadow-[var(--shadow-lift)]"
      style={{ borderLeft: `3px solid ${color}` }}
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="grid h-6 w-6 place-items-center rounded-full text-[0.6875rem] font-extrabold"
                style={{
                  backgroundColor: `color-mix(in srgb, ${color} 16%, transparent)`,
                  color,
                }}
                aria-label={`${copy.recommend.card.rank} ${rank}`}
              >
                {rank}
              </span>
              <h3 className="text-2xl leading-tight font-semibold">{result.city}</h3>
            </div>
            <p className="mt-1 text-[0.8125rem] font-semibold text-muted">
              {result.country} · {result.region.replaceAll("_", " ")}
            </p>
            <p className="mt-2.5 line-clamp-2 text-[0.8125rem] leading-relaxed text-ink-soft">
              {result.shortDescription}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span
                className="chip"
                style={{
                  borderColor: `color-mix(in srgb, ${color} 36%, transparent)`,
                  backgroundColor: `color-mix(in srgb, ${color} 10%, transparent)`,
                  color,
                }}
                title={typeName(result.typeId)}
              >
                {result.typeName}
              </span>
              <span className="chip bg-surface-2">{result.budgetLevel}</span>
              {(result.climate ?? climate) ? (
                <span
                  className="chip bg-surface-2"
                  title={(result.climate ?? climate)!.climateName}
                  style={(result.climate ?? climate)!.isNoise ? { color: "var(--muted)" } : undefined}
                >
                  {(result.climate ?? climate)!.climateName}
                  {(result.climate ?? climate)!.isNoise ? ` · ${copy.recommend.card.climateNoise}` : ""}
                </span>
              ) : null}
              {result.tempInMonth !== null ? (
                <span className="chip bg-surface-2">
                  {formatTemp(result.tempInMonth)}
                  {month ? ` · ${MONTH_LABEL(month)}` : ""}
                </span>
              ) : null}
              <span className="chip bg-surface-2">
                {copy.recommend.card.inType(result.rankInType)}
              </span>
            </div>
          </div>
          <ScoreRing score={result.score} />
        </div>

        {result.idealDurations.length > 0 ? (
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <span className="text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
              {copy.recommend.card.durations}
            </span>
            {result.idealDurations.map((duration) => (
              <span key={duration} className="chip bg-surface-2 text-[0.6875rem]">
                {duration}
              </span>
            ))}
          </div>
        ) : null}

        {temp && !month && result.climate?.bestMonths?.length ? (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
              {copy.recommend.card.bestMonthsFor(WEATHER_META[temp].label)}
            </span>
            {result.climate.bestMonths.map((m) => (
              <span key={m} className="chip bg-surface-2 text-[0.6875rem]">
                {MONTH_LABEL(m)}
              </span>
            ))}
          </div>
        ) : climate ? (
          <BestMonthsBlock climate={climate} temp={temp} compact />
        ) : null}

        <details className="group mt-4 border-t border-line pt-3">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[0.75rem] font-bold text-brand">
            {copy.recommend.card.why}
            <svg
              viewBox="0 0 20 20"
              className="h-3.5 w-3.5 transition-transform group-open:rotate-180"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="m5 8 5 5 5-5"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </summary>
          <div className="mt-3 grid gap-4 md:grid-cols-[1fr_15rem] md:items-center">
            <ScoreBreakdown breakdown={result.breakdown} month={month} />
            <div>
              <CityRadar
                ratings={result.ratings}
                wishes={wishes}
                cityName={result.city}
                height={210}
              />
              <div className="mt-1 flex justify-center gap-4 text-[0.625rem] font-bold text-muted">
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-4 rounded-full bg-brand" aria-hidden="true" />
                  {copy.recommend.card.cityLegend}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-4 rounded-full bg-accent" aria-hidden="true" />
                  {copy.recommend.card.youLegend}
                </span>
              </div>
            </div>
          </div>
        </details>
      </div>
    </article>
  );
}
