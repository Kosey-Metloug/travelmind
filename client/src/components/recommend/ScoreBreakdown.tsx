import type { RecommendBreakdown } from "@travelmind/shared";
import { copy } from "../../i18n";
import { formatTemp } from "../../lib/format";

function Row({
  label,
  raw,
  weight,
  detail,
  applied = true,
}: {
  label: string;
  raw: number | null;
  weight: number;
  detail?: string;
  applied?: boolean;
}) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr_3.5rem] items-center gap-2.5 py-1.5">
      <span className="text-[0.6875rem] font-extrabold tracking-wide text-ink-soft uppercase">
        {label}
      </span>
      <div>
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
          {applied && raw !== null ? (
            <div
              className="h-full rounded-full bg-brand"
              style={{ width: `${Math.max(0, Math.min(1, raw)) * 100}%` }}
            />
          ) : null}
        </div>
        <span className="mt-1 block text-[0.625rem] leading-snug text-muted">
          {applied ? (detail ?? "") : copy.recommend.breakdown.notApplied}
        </span>
      </div>
      <span className="text-right text-[0.6875rem] font-bold tabular-nums text-ink-soft">
        {applied && raw !== null ? raw.toFixed(2) : "—"}
        <span className="block text-[0.5625rem] font-semibold text-muted">×{weight}</span>
      </span>
    </div>
  );
}

export function ScoreBreakdown({
  breakdown,
  month,
}: {
  breakdown: RecommendBreakdown;
  month?: number;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface-2/40 p-3.5">
      <Row
        label={copy.recommend.breakdown.interests}
        raw={breakdown.interests.raw}
        weight={breakdown.interests.weight}
        detail={copy.recommend.breakdown.interestDetail(breakdown.interests.distance)}
      />
      <Row
        label={copy.recommend.breakdown.budget}
        raw={breakdown.budget?.raw ?? null}
        weight={breakdown.budget?.weight ?? 1}
        applied={Boolean(breakdown.budget)}
        detail={
          breakdown.budget ? copy.recommend.breakdown.budgetDiff(breakdown.budget.diff) : undefined
        }
      />
      <Row
        label={copy.recommend.breakdown.weather}
        raw={breakdown.weather?.raw ?? null}
        weight={breakdown.weather?.weight ?? 1}
        applied={Boolean(breakdown.weather)}
        detail={
          breakdown.weather
            ? breakdown.weather.tempInMonth !== null
              ? `${copy.recommend.breakdown.weatherDetail(
                  breakdown.weather.tempInMonth,
                  breakdown.weather.ideal,
                )}${month ? ` · ${formatTemp(breakdown.weather.tempInMonth)}` : ""}`
              : `${copy.recommend.breakdown.bestMonthsMode} · ideal ${breakdown.weather.ideal} °C`
            : undefined
        }
      />
      <div className="mt-2 flex items-center justify-between border-t border-line pt-2.5">
        <span className="text-[0.6875rem] font-bold text-muted">
          {copy.recommend.breakdown.total}: {breakdown.totalWeight}
        </span>
        <span className="text-sm font-extrabold tabular-nums text-ink">
          {copy.recommend.breakdown.score}: {breakdown.scoreRaw.toFixed(3)}
        </span>
      </div>
      <p className="mt-1.5 text-[0.625rem] leading-relaxed text-muted">
        {copy.recommend.breakdown.formula}
      </p>
    </div>
  );
}
