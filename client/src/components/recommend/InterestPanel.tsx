import {
  BUDGET_LEVELS,
  CLIMATE_FEATURE_META,
  CLIMATE_FEATURES,
  MONTHS,
  RATING_META,
  WEATHER_META,
  WEATHER_OPTIONS,
  type ClimateFeature,
  type MetaResponse,
} from "@travelmind/shared";
import type { RecommendState } from "../../lib/recommendState";
import { Button } from "../ui/Button";

const PRESETS: Array<{ id: string; label: string; interests: RecommendState["interests"] }> = [
  { id: "coast", label: "Beach & food", interests: { beaches: 5, cuisine: 4 } },
  { id: "culture", label: "Culture & food", interests: { culture: 5, cuisine: 4 } },
  { id: "hiker", label: "Hiker", interests: { nature: 5, adventure: 5 } },
  { id: "party", label: "City & nightlife", interests: { nightlife: 5, urban: 5 } },
  { id: "wellness", label: "Wellness & nature", interests: { wellness: 5, nature: 4 } },
  { id: "quiet", label: "Quiet beach", interests: { beaches: 4, seclusion: 5 } },
];

export function InterestPanel({
  state,
  meta,
  onChange,
  onReset,
  onShare,
  shareMessage,
}: {
  state: RecommendState;
  meta: MetaResponse | undefined;
  onChange: (patch: Partial<RecommendState>) => void;
  onReset: () => void;
  onShare: () => void;
  shareMessage: string | null;
}) {
  const active = Object.keys(state.interests).length;

  const toggleRating = (rating: (typeof RATING_META)[number]["id"]) => {
    const next = { ...state.interests };
    if (next[rating] === undefined) next[rating] = 4;
    else delete next[rating];
    onChange({ interests: next });
  };

  const setRating = (rating: (typeof RATING_META)[number]["id"], value: number) => {
    onChange({ interests: { ...state.interests, [rating]: value } });
  };

  return (
    <div className="card space-y-5 p-4 sm:p-5">
      <div>
        <p className="text-[0.6875rem] font-extrabold tracking-[0.18em] text-brand uppercase">
          Your priorities
        </p>
        <h2 className="mt-1 text-xl font-semibold">What should the city do for you?</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Pick the dimensions that matter and set how strongly you want them (1 to 5).
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="chip border-line bg-surface-2 text-[0.6875rem] text-ink-soft transition-colors hover:border-brand/40 hover:text-brand"
            onClick={() => onChange({ interests: { ...preset.interests } })}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <fieldset className="space-y-2.5">
        <legend className="sr-only">Travel interests</legend>
        {RATING_META.map((rating) => {
          const value = state.interests[rating.id];
          const enabled = value !== undefined;
          return (
            <div
              key={rating.id}
              className={
                enabled
                  ? "rounded-xl border border-brand/30 bg-brand/5 px-3 py-2.5"
                  : "rounded-xl border border-line bg-surface px-3 py-2.5"
              }
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => toggleRating(rating.id)}
                  aria-pressed={enabled}
                  className="flex min-w-0 items-center gap-2 text-left"
                >
                  <span
                    aria-hidden="true"
                    className={
                      enabled
                        ? "grid h-4 w-4 shrink-0 place-items-center rounded-full bg-brand text-on-brand"
                        : "h-4 w-4 shrink-0 rounded-full border border-line"
                    }
                  >
                    {enabled ? (
                      <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none">
                        <path
                          d="m2.5 6.2 2.2 2.2 4.8-4.8"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : null}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[0.8125rem] font-bold">{rating.label}</span>
                    <span className="block truncate text-[0.6875rem] text-muted">
                      {rating.description}
                    </span>
                  </span>
                </button>
                <span className="shrink-0 text-xs font-extrabold tabular-nums text-ink-soft">
                  {enabled ? `${value}/5` : "—"}
                </span>
              </div>
              {enabled ? (
                <input
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={value}
                  onChange={(event) => setRating(rating.id, Number(event.target.value))}
                  className="mt-2 w-full accent-[var(--brand)]"
                  aria-label={`${rating.label} importance`}
                />
              ) : null}
            </div>
          );
        })}
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
            Budget
          </span>
          <select
            className="w-full rounded-xl border border-line bg-surface px-2.5 py-2 text-[0.8125rem] font-semibold"
            value={state.budget ?? ""}
            onChange={(event) =>
              onChange({
                budget: (event.target.value || undefined) as RecommendState["budget"],
              })
            }
          >
            <option value="">Any</option>
            {BUDGET_LEVELS.map((budget) => (
              <option key={budget} value={budget}>
                {budget}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
            Results
          </span>
          <select
            className="w-full rounded-xl border border-line bg-surface px-2.5 py-2 text-[0.8125rem] font-semibold"
            value={state.n}
            onChange={(event) => onChange({ n: Number(event.target.value) })}
          >
            {[3, 5, 8, 10].map((n) => (
              <option key={n} value={n}>
                Top {n}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
            Month
          </span>
          <select
            className="w-full rounded-xl border border-line bg-surface px-2.5 py-2 text-[0.8125rem] font-semibold"
            value={state.month ?? ""}
            onChange={(event) =>
              onChange({ month: event.target.value ? Number(event.target.value) : undefined })
            }
          >
            <option value="">Any</option>
            {MONTHS.map((month) => (
              <option key={month.value} value={month.value}>
                {month.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
            Weather
          </span>
          <select
            className="w-full rounded-xl border border-line bg-surface px-2.5 py-2 text-[0.8125rem] font-semibold"
            value={state.temp ?? ""}
            onChange={(event) =>
              onChange({
                temp: (event.target.value || undefined) as RecommendState["temp"],
              })
            }
          >
            <option value="">Any</option>
            {WEATHER_OPTIONS.map((weather) => (
              <option key={weather} value={weather}>
                {WEATHER_META[weather].label} · {WEATHER_META[weather].ideal} °C
              </option>
            ))}
          </select>
        </label>
      </div>

      <details className="rounded-xl border border-line bg-surface px-3 py-2.5">
        <summary className="cursor-pointer text-[0.75rem] font-bold text-ink-soft">
          Climate band filters (a-priori bands)
        </summary>
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {CLIMATE_FEATURES.map((feature: ClimateFeature) => (
            <label key={feature} className="block">
              <span className="mb-1 block text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase">
                {CLIMATE_FEATURE_META[feature].short}
              </span>
              <select
                className="w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-[0.75rem] font-semibold"
                value={state.climate[feature] ?? ""}
                onChange={(event) => {
                  const next = { ...state.climate };
                  if (event.target.value) next[feature] = event.target.value;
                  else delete next[feature];
                  onChange({ climate: next });
                }}
              >
                <option value="">Any</option>
                {CLIMATE_FEATURE_META[feature].bands.map((band) => (
                  <option key={band.label} value={band.label}>
                    {band.label} — {band.text}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </details>

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <Button variant="secondary" size="sm" onClick={onReset}>
          Reset
        </Button>
        <Button variant="ghost" size="sm" onClick={onShare}>
          Copy link
        </Button>
        <span className="ml-auto text-[0.6875rem] font-semibold text-muted">
          {active} {active === 1 ? "interest" : "interests"} selected
        </span>
      </div>
      {shareMessage ? (
        <p role="status" className="text-[0.6875rem] font-bold text-brand">
          {shareMessage}
        </p>
      ) : null}
      {meta ? (
        <p className="text-[0.625rem] leading-relaxed text-muted">
          {meta.stats.cities} cities · {meta.model.rules.toLocaleString()} rules · high-rating
          threshold {meta.model.highRatingThreshold}
        </p>
      ) : null}
    </div>
  );
}
