import { useEffect, useRef, type CSSProperties } from "react";
import {
  CLIMATE_NOISE_ID,
  RATING_META,
  TEMP_IDEAL,
  WEATHER_OPTIONS,
  WEATHER_META,
  type BudgetLevel,
  type ClimateCluster,
  type MetaResponse,
  type Rating,
} from "@travelmind/shared";
import type { RecommendState } from "../../lib/recommendState";
import { MONTH_LABEL } from "../../lib/recommendState";
import { copy } from "../../i18n";

const PRESETS: Array<{
  id: keyof typeof copy.recommend.panel.presetsList;
  interests: Partial<Record<Rating, number>>;
  budget?: BudgetLevel;
}> = [
  {
    id: "coast",
    interests: { beaches: 5, cuisine: 4 },
    budget: "Mid-range",
  },
  {
    id: "hiker",
    interests: { nature: 5, adventure: 5 },
  },
  {
    id: "city",
    interests: { urban: 5, nightlife: 4, culture: 4 },
  },
  {
    id: "heritage",
    interests: { culture: 5, wellness: 4, seclusion: 3 },
  },
];

export function InterestPanel({
  state,
  meta,
  climates,
  noiseCount,
  onChange,
  onReset,
  onShare,
  shareMessage,
}: {
  state: RecommendState;
  meta?: MetaResponse;
  climates?: ClimateCluster[];
  noiseCount?: number;
  onChange: (patch: Partial<RecommendState>) => void;
  onReset: () => void;
  onShare: () => void;
  shareMessage: string | null;
}) {
  const climateDetailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (state.climate !== undefined && climateDetailsRef.current) {
      climateDetailsRef.current.open = true;
    }
  }, [state.climate]);
  const activeCount = Object.keys(state.interests).length;

  const setInterest = (rating: Rating, value: number) => {
    onChange({ interests: { ...state.interests, [rating]: value } });
  };

  const unsetInterest = (rating: Rating) => {
    const next = { ...state.interests };
    delete next[rating];
    onChange({ interests: next });
  };

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    onChange({
      interests: preset.interests,
      budget: preset.budget,
    });
  };

  const monthSummary = state.month ? MONTH_LABEL(state.month) : null;
  const weatherSummary = !state.temp
    ? state.month
      ? copy.recommend.panel.weatherSummary.monthWithoutWeather
      : copy.recommend.panel.weatherSummary.noWeather
    : state.month
      ? copy.recommend.panel.weatherSummary.monthTemp(monthSummary!, TEMP_IDEAL[state.temp])
      : copy.recommend.panel.weatherSummary.bestMonths(TEMP_IDEAL[state.temp]);

  const climateOptions = [...(climates ?? [])]
    .sort((a, b) => a.avgMean - b.avgMean)
    .map((cluster) => ({ ...cluster, optionLabel: copy.recommend.panel.climateOption(cluster.name, cluster.size) }));

  return (
    <div className="card overflow-hidden">
      <div className="border-b border-line px-5 py-4 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{copy.recommend.panel.interests}</h2>
          <span className="chip bg-surface-2">{copy.recommend.panel.activeCount(activeCount)}</span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">
          {copy.recommend.panel.interestsHint}
        </p>
      </div>

      <div className="px-5 py-4 sm:px-6">
        <p className="label">{copy.recommend.panel.presets}</p>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="chip transition-colors hover:border-brand/50 hover:bg-brand/5 hover:text-brand"
              onClick={() => applyPreset(preset)}
            >
              {copy.recommend.panel.presetsList[preset.id]}
            </button>
          ))}
          <button
            type="button"
            className="chip text-muted transition-colors hover:border-danger/40 hover:text-danger"
            onClick={() => onChange({ interests: {} })}
          >
            {copy.recommend.panel.presetsList.reset}
          </button>
        </div>
      </div>

      <fieldset className="border-t border-line px-5 py-4 sm:px-6">
        <legend className="sr-only">{copy.recommend.panel.interests}</legend>
        <div className="space-y-3.5">
          {RATING_META.map((rating) => {
            const value = state.interests[rating.id];
            const isSet = value !== undefined;
            const sliderValue = value ?? 3;
            const progress = ((sliderValue - 1) / 4) * 100;

            return (
              <div key={rating.id}>
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor={`interest-${rating.id}`}
                    className="text-[0.8125rem] font-bold text-ink"
                  >
                    {rating.label}
                  </label>
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 text-right text-[0.8125rem] font-extrabold tabular-nums"
                      style={{ color: isSet ? "var(--brand)" : "var(--muted)" }}
                      aria-hidden="true"
                    >
                      {isSet ? value : "–"}
                    </span>
                    <button
                      type="button"
                      onClick={() => (isSet ? unsetInterest(rating.id) : setInterest(rating.id, 3))}
                      className="rounded-full px-1.5 py-0.5 text-[0.625rem] font-extrabold tracking-wide text-muted uppercase transition-colors hover:bg-surface-2 hover:text-ink"
                      aria-label={`${isSet ? copy.recommend.panel.unset : copy.recommend.panel.set} ${rating.label}`}
                    >
                      {isSet ? copy.recommend.panel.unset : copy.recommend.panel.set}
                    </button>
                  </div>
                </div>
                <input
                  id={`interest-${rating.id}`}
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={sliderValue}
                  data-unset={!isSet}
                  className="range mt-1"
                  style={{ "--range-progress": `${progress}%` } as CSSProperties}
                  aria-valuetext={
                    isSet ? `${rating.label}: ${value} of 5` : `${rating.label}: not set`
                  }
                  onChange={(event) => setInterest(rating.id, Number(event.target.value))}
                />
                <p className="mt-0.5 text-[0.6875rem] leading-snug text-muted">
                  {rating.description}
                </p>
              </div>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="border-t border-line px-5 py-4 sm:px-6">
        <div className="flex items-center justify-between gap-2">
          <legend className="label mb-0">{copy.recommend.panel.weather}</legend>
          {state.temp ? (
            <button
              type="button"
              className="text-[0.6875rem] font-bold text-muted transition-colors hover:text-danger"
              onClick={() => onChange({ temp: undefined, month: undefined })}
            >
              {copy.recommend.panel.clearWeather}
            </button>
          ) : null}
        </div>
        <div
          role="radiogroup"
          aria-label={copy.recommend.panel.weather}
          className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4"
        >
          {WEATHER_OPTIONS.map((weather) => (
            <WeatherOption
              key={weather}
              label={`${WEATHER_META[weather].label} ${TEMP_IDEAL[weather]}°`}
              checked={state.temp === weather}
              onSelect={() => onChange({ temp: weather })}
            />
          ))}
        </div>

        <div className="mt-4">
          <label htmlFor="month" className="label">
            {copy.recommend.panel.month}
          </label>
          <select
            id="month"
            className="field"
            value={state.month ?? ""}
            disabled={!state.temp}
            onChange={(event) =>
              onChange({ month: event.target.value ? Number(event.target.value) : undefined })
            }
          >
            <option value="">{copy.recommend.panel.anyMonth}</option>
            {meta?.months.map((month) => (
              <option key={month.value} value={month.value}>
                {month.label}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-[0.6875rem] leading-relaxed text-muted">
            {!state.temp ? copy.recommend.panel.pickWeatherFirst : weatherSummary}
          </p>
        </div>

        <div className="mt-4">
          <label htmlFor="budget" className="label">
            {copy.recommend.panel.budget}
          </label>
          <select
            id="budget"
            className="field"
            value={state.budget ?? ""}
            onChange={(event) =>
              onChange({
                budget: (event.target.value || undefined) as BudgetLevel | undefined,
              })
            }
          >
            <option value="">{copy.recommend.panel.anyBudget}</option>
            {meta?.budgets.map((budget) => (
              <option key={budget.value} value={budget.value}>
                {budget.label}
              </option>
            ))}
          </select>
        </div>
      </fieldset>

      <details
        ref={climateDetailsRef}
        className="group border-t border-line"
        open={state.climate !== undefined}
      >
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-5 py-4 text-[0.8125rem] font-bold sm:px-6">
          {copy.recommend.panel.climate}
          <svg
            viewBox="0 0 20 20"
            className="h-4 w-4 text-muted transition-transform group-open:rotate-180"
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
        <div className="px-5 pb-5 sm:px-6">
          <label htmlFor="climate" className="label">
            {copy.recommend.panel.climate}
          </label>
          <select
            id="climate"
            className="field"
            value={state.climate ?? ""}
            onChange={(event) =>
              onChange({
                climate: event.target.value ? Number(event.target.value) : undefined,
              })
            }
          >
            <option value="">{copy.recommend.panel.anyClimate}</option>
            {climateOptions.map((cluster) => (
              <option key={cluster.id} value={cluster.id}>
                {cluster.optionLabel}
              </option>
            ))}
            {typeof noiseCount === "number" ? (
              <option value={CLIMATE_NOISE_ID}>
                {copy.recommend.panel.climateNoise(noiseCount)}
              </option>
            ) : null}
          </select>
          <p className="mt-2 text-[0.6875rem] leading-relaxed text-muted">
            {copy.recommend.panel.climateHint}
          </p>
        </div>
      </details>

      <details className="group border-t border-line">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-5 py-4 text-[0.8125rem] font-bold sm:px-6">
          {copy.recommend.panel.advanced}
          <svg
            viewBox="0 0 20 20"
            className="h-4 w-4 text-muted transition-transform group-open:rotate-180"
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
        <div className="space-y-4 px-5 pb-5 sm:px-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="tolerance" className="label mb-0">
                {copy.recommend.panel.tolerance}
              </label>
              <span className="text-xs font-extrabold tabular-nums text-brand">
                {state.tolerance.toFixed(2)}
              </span>
            </div>
            <input
              id="tolerance"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={state.tolerance}
              className="range mt-1"
              style={
                {
                  "--range-progress": `${state.tolerance * 100}%`,
                } as CSSProperties
              }
              onChange={(event) => onChange({ tolerance: Number(event.target.value) })}
            />
            <p className="mt-1 text-[0.6875rem] leading-relaxed text-muted">
              {copy.recommend.panel.toleranceHint}
            </p>
          </div>
          <div>
            <label htmlFor="result-count" className="label">
              {copy.recommend.panel.n}
            </label>
            <select
              id="result-count"
              className="field"
              value={state.n}
              onChange={(event) => onChange({ n: Number(event.target.value) })}
            >
              {[3, 5, 8, 10, 15, 20].map((count) => (
                <option key={count} value={count}>
                  {count}
                </option>
              ))}
            </select>
          </div>
        </div>
      </details>

      <div className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-4 sm:px-6">
        <button type="button" className="btn btn-secondary btn-sm" onClick={onShare}>
          <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
            <path
              d="M10 3v10m0 0 3.5-3.5M10 13 6.5 9.5M4 14v2a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-2"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {copy.recommend.panel.share}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onReset}>
          {copy.recommend.panel.reset}
        </button>
        <span className="sr-only" role="status" aria-live="polite">
          {shareMessage}
        </span>
      </div>
    </div>
  );
}

function WeatherOption({
  label,
  checked,
  onSelect,
}: {
  label: string;
  checked: boolean;
  onSelect: () => void;
}) {
  return (
    <label
      className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center transition-colors ${
        checked
          ? "border-brand bg-brand/10 text-brand"
          : "border-line bg-surface text-ink-soft hover:border-brand/40 hover:bg-surface-2"
      }`}
    >
      <input
        type="radio"
        name="weather"
        className="sr-only"
        checked={checked}
        onChange={onSelect}
      />
      <span className="text-[0.75rem] font-bold">{label}</span>
    </label>
  );
}
