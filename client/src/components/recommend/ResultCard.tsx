import {
  CLIMATE_FEATURE_META,
  MONTHS,
  WEATHER_META,
  type CityRatings,
  type Recommendation,
  type Weather,
} from "@travelmind/shared";
import { Link } from "react-router-dom";
import { formatScore, formatTemp, ruleText } from "../../lib/format";
import { CityRadar } from "../charts/CityRadar";
import { ScoreRing } from "../ui/ScoreRing";

const COMPONENT_LABEL: Record<string, string> = {
  interests: "Interest fit",
  rules: "Rules fired",
  budget: "Budget fit",
  weather: "Weather fit",
};

export function ResultCard({
  result,
  wishes,
  temp,
}: {
  result: Recommendation;
  wishes: Partial<CityRatings>;
  temp?: Weather;
}) {
  const components = Object.entries(result.components).filter(
    (entry): entry is [string, { weight: number; raw: number }] => entry[1] !== null,
  );
  const bestMonths = temp ? result.climate.bestMonths[temp] : [];

  return (
    <article className="card overflow-hidden">
      <div className="grid gap-4 p-4 sm:grid-cols-[1fr_auto] sm:p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip border-brand/30 bg-brand/10 text-[0.625rem] text-brand">
              #{result.rank}
            </span>
            <span className="chip bg-surface-2 text-[0.625rem]">{result.budgetLevel}</span>
            {result.climate.bands.mean ? (
              <span className="chip bg-surface-2 text-[0.625rem]">
                {CLIMATE_FEATURE_META.mean.short}: {result.climate.bands.mean}
              </span>
            ) : null}
          </div>
          <h3 className="mt-2 text-2xl leading-tight font-semibold">
            {result.city}
            <span className="ml-2 text-base font-normal text-muted">{result.country}</span>
          </h3>
          <p className="mt-1.5 max-w-2xl text-[0.8125rem] leading-relaxed text-ink-soft">
            {result.shortDescription}
          </p>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {result.idealDurations.map((duration) => (
              <span key={duration} className="chip bg-surface-2 text-[0.625rem]">
                {duration}
              </span>
            ))}
            <span className="chip bg-surface-2 text-[0.625rem]">
              Year mean{" "}
              {formatTemp(
                result.temps.reduce((total, month) => total + month.avg, 0) /
                  Math.max(1, result.temps.length),
              )}
            </span>
          </div>

          {bestMonths.length > 0 && temp ? (
            <p className="mt-3 text-[0.6875rem] font-semibold text-muted">
              Best months for {WEATHER_META[temp].label.toLowerCase()}:{" "}
              <span className="text-ink-soft">
                {bestMonths
                  .map((month) => MONTHS.find((option) => option.value === month)?.short)
                  .join(", ")}
              </span>
            </p>
          ) : null}
        </div>

        <div className="flex items-start gap-3 sm:flex-col sm:items-end">
          <ScoreRing score={result.score} />
          <span className="text-xs font-bold text-muted">{formatScore(result.score)} / 1</span>
        </div>
      </div>

      <div className="grid gap-4 border-t border-line bg-surface-2/40 p-4 sm:grid-cols-[16rem_1fr] sm:p-5">
        <div className="min-w-0">
          <p className="mb-1 text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
            City profile vs your wishes
          </p>
          <CityRadar
            ratings={result.ratings}
            wishes={wishes}
            cityName={result.city}
            height={210}
          />
        </div>

        <div className="min-w-0 space-y-3">
          <div>
            <p className="mb-1.5 text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
              Score components
            </p>
            <div className="space-y-1.5">
              {components.map(([key, component]) => (
                <div key={key} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-2">
                  <span className="text-[0.6875rem] font-bold text-ink-soft">
                    {COMPONENT_LABEL[key] ?? key}
                  </span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                    <span
                      className="block h-full rounded-full bg-brand"
                      style={{ width: `${Math.round(component.raw * 100)}%` }}
                    />
                  </span>
                  <span className="text-right text-[0.625rem] font-extrabold tabular-nums text-muted">
                    {Math.round(component.raw * 100)}%
                  </span>
                </div>
              ))}
            </div>
          </div>

          <details className="rounded-xl border border-line bg-surface px-3 py-2.5">
            <summary className="cursor-pointer text-[0.75rem] font-bold text-ink-soft">
              Why this city? {result.firedRules.length} rule
              {result.firedRules.length === 1 ? "" : "s"} fired
            </summary>
            {result.firedRules.length === 0 ? (
              <p className="mt-2 text-[0.75rem] leading-relaxed text-muted">
                No association rule fired for this city. It is ranked from the interest, budget
                and weather components only — the score is not driven by a rule.
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {result.firedRules.map((rule) => (
                  <li key={`${rule.antecedent.join("-")}-${rule.consequent.join("-")}`}>
                    <p className="text-[0.75rem] font-bold text-ink-soft">
                      {ruleText(rule.antecedent, rule.consequent)}
                    </p>
                    <p className="text-[0.6875rem] text-muted">
                      support {rule.support.toFixed(3)} · confidence{" "}
                      {rule.confidence.toFixed(3)} · lift {rule.lift.toFixed(2)} · matched{" "}
                      {rule.overlap.join(", ")}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </details>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/explore?city=${encodeURIComponent(result.id)}`}
              className="btn btn-secondary btn-sm"
            >
              Open city profile
            </Link>
            <Link to={`/climate?city=${encodeURIComponent(result.id)}`} className="btn btn-ghost btn-sm">
              Climate detail
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
