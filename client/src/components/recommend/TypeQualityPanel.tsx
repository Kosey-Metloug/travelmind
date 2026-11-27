import type { TypeQuality } from "@travelmind/shared";
import { copy } from "../../i18n";
import { typeColor } from "../../lib/format";

export function TypeQualityPanel({
  qualities,
  bestQuality,
  tolerance,
}: {
  qualities: TypeQuality[];
  bestQuality: number;
  tolerance: number;
}) {
  const max = Math.max(...qualities.map((quality) => quality.quality), 0.001);

  return (
    <div className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[0.6875rem] font-extrabold tracking-[0.18em] text-brand uppercase">
            {copy.recommend.explanation.eyebrow}
          </p>
          <h3 className="mt-1 text-lg font-semibold">{copy.recommend.explanation.title}</h3>
        </div>
        <span className="chip bg-surface-2">
          {copy.recommend.explanation.tolerance}: {tolerance.toFixed(2)}
        </span>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted">
        {copy.recommend.explanation.body}
      </p>

      <ul className="mt-4 space-y-2.5">
        {qualities.map((quality) => {
          const color = typeColor(quality.id);
          const withinBand = quality.quality <= bestQuality + tolerance;
          return (
            <li key={quality.id} className="grid grid-cols-[1fr_4.5rem] items-center gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  <span className="truncate text-[0.75rem] font-bold">{quality.name}</span>
                  {quality.chosen ? (
                    <span className="chip border-brand/40 bg-brand/10 text-[0.5625rem] text-brand">
                      {copy.recommend.explanation.chosen}
                    </span>
                  ) : (
                    <span className="chip text-[0.5625rem] text-muted">
                      {copy.recommend.explanation.excluded}
                    </span>
                  )}
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-3">
                  <div
                    className="h-full rounded-full transition-[width] duration-500"
                    style={{
                      width: `${(quality.quality / max) * 100}%`,
                      backgroundColor: withinBand ? color : "var(--surface-3)",
                      opacity: quality.chosen ? 1 : 0.5,
                    }}
                  />
                </div>
              </div>
              <span className="text-right text-[0.75rem] font-extrabold tabular-nums">
                {quality.quality.toFixed(2)}
              </span>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 rounded-xl bg-surface-2/60 p-3 text-[0.6875rem] leading-relaxed text-muted">
        <p>
          <span className="font-bold text-ink-soft">{copy.recommend.explanation.best}:</span>{" "}
          {bestQuality.toFixed(2)}
        </p>
        <p className="mt-1">{copy.recommend.explanation.formulaNote}</p>
      </div>
    </div>
  );
}
