import { lazy, Suspense, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import {
  RATING_META,
  RATINGS,
  regionLabel,
  type City,
  type Rating,
} from "@travelmind/shared";
import { copy } from "../../i18n";
import { useCity, useCityClimate } from "../../hooks/useApi";
import { formatTemp, typeColor, typeName } from "../../lib/format";
import { Skeleton } from "../ui/Skeleton";
import { ErrorState } from "../ui/States";
import { TypeBadge } from "../ui/TypeBadge";
import { BestMonthsBlock } from "../climate/BestMonthsBlock";
import { Deferred } from "../Deferred";

const TemperatureChart = lazy(() =>
  import("./TemperatureChart").then((module) => ({ default: module.TemperatureChart })),
);
const CityMap = lazy(() => import("../map/CityMap"));

function recommendLink(city: City): string {
  const ranked = RATINGS.map((rating) => ({ rating, value: city.ratings[rating] })).sort(
    (a, b) => b.value - a.value,
  );
  const params = new URLSearchParams();
  for (const item of ranked.slice(0, 3)) params.set(item.rating, String(item.value));
  return `/recommend?${params.toString()}`;
}

export function CityDetailPanel({ cityId, onClose }: { cityId: string; onClose: () => void }) {
  const query = useCity(cityId);
  const climateQuery = useCityClimate(cityId);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const city = query.data;
  const mapPoint = useMemo(
    () =>
      city
        ? [
            {
              id: city.id,
              city: city.city,
              country: city.country,
              latitude: city.latitude,
              longitude: city.longitude,
              typeId: city.typeId,
            },
          ]
        : [],
    [city],
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
        aria-label={copy.explore.detail.close}
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="city-detail-title"
        className="relative flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-line bg-bg shadow-[var(--shadow-lift)]"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line bg-bg/95 px-5 py-4 backdrop-blur">
          <div>
            <p className="text-[0.625rem] font-extrabold tracking-[0.18em] text-brand uppercase">
              {copy.explore.detail.title}
            </p>
            <h2 id="city-detail-title" className="mt-1 text-2xl leading-tight font-semibold">
              {city?.city ?? copy.explore.detail.loading}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted transition-colors hover:text-ink"
            aria-label={copy.explore.detail.close}
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" aria-hidden="true">
              <path
                d="m5 5 10 10M15 5 5 15"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <div className="flex-1 px-5 py-5">
          {query.isError ? (
            <ErrorState onRetry={() => void query.refetch()} />
          ) : !city ? (
            <div className="space-y-3" aria-busy="true">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-5/6" />
              <Skeleton className="h-40 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <TypeBadge typeId={city.typeId} short={false} />
                  <span className="chip bg-surface-2">{city.budgetLevel}</span>
                  <span className="chip bg-surface-2">{regionLabel(city.region)}</span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                  {city.shortDescription}
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <Fact label={copy.explore.detail.type} value={typeName(city.typeId)} />
                <Fact label={copy.explore.detail.budget} value={city.budgetLevel} />
                <Fact label={copy.explore.columns.temp} value={formatTemp(city.tempYear)} />
                <Fact
                  label={copy.explore.detail.margin}
                  value={city.margin.toFixed(3)}
                  hint={copy.explore.detail.marginHint}
                />
                <Fact
                  label={copy.explore.detail.unusual}
                  value={city.unusual.toFixed(3)}
                  hint={copy.explore.detail.unusualHint}
                />
                <Fact
                  label={copy.explore.detail.coordinates}
                  value={`${city.latitude.toFixed(2)}, ${city.longitude.toFixed(2)}`}
                />
              </dl>

              <section aria-labelledby="city-ratings">
                <h3 id="city-ratings" className="text-base font-semibold">
                  {copy.explore.detail.ratings}
                </h3>
                <ul className="mt-2.5 space-y-1.5">
                  {RATING_META.map((rating) => (
                    <li key={rating.id} className="grid grid-cols-[5rem_1fr_2rem] items-center gap-2">
                      <span className="text-[0.6875rem] font-semibold text-ink-soft">
                        {rating.label}
                      </span>
                      <span className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                        <span
                          className="block h-full rounded-full"
                          style={{
                            width: `${(city.ratings[rating.id as Rating] / 5) * 100}%`,
                            backgroundColor: typeColor(city.typeId),
                          }}
                        />
                      </span>
                      <span className="text-right text-[0.6875rem] font-bold tabular-nums text-muted">
                        {city.ratings[rating.id].toFixed(1)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>

              <section aria-labelledby="city-temperature">
                <h3 id="city-temperature" className="text-base font-semibold">
                  {copy.explore.detail.temperature}
                </h3>
                <div className="mt-2">
                  <Deferred minHeight={180}>
                    <Suspense fallback={<Skeleton className="h-[180px] w-full" />}>
                      <TemperatureChart temps={city.temps} cityName={city.city} />
                    </Suspense>
                  </Deferred>
                </div>
              </section>

              <section aria-labelledby="city-climate">
                <h3 id="city-climate" className="text-base font-semibold">
                  {copy.explore.detail.climate}
                </h3>
                <div className="mt-2">
                  {climateQuery.isError ? (
                    <p className="rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-[0.75rem] font-semibold text-muted">
                      {copy.explore.detail.climateError}
                    </p>
                  ) : !climateQuery.data ? (
                    <Skeleton className="h-52 w-full" />
                  ) : (
                    <BestMonthsBlock climate={climateQuery.data} />
                  )}
                </div>
              </section>

              <section aria-labelledby="city-durations">
                <h3 id="city-durations" className="text-base font-semibold">
                  {copy.explore.detail.durations}
                </h3>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {city.idealDurations.map((duration) => (
                    <li key={duration} className="chip bg-surface-2">
                      {duration}
                    </li>
                  ))}
                </ul>
              </section>

              <section aria-label={copy.common.viewOnMap}>
                <Deferred minHeight={200}>
                  <Suspense fallback={<Skeleton className="h-[200px] w-full" />}>
                    <CityMap points={mapPoint} height={200} ariaLabel={`${city.city} on the map`} />
                  </Suspense>
                </Deferred>
              </section>

              <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                <Link to={recommendLink(city)} className="btn btn-primary btn-sm">
                  {copy.explore.detail.openRecommender}
                </Link>
                <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
                  {copy.common.close}
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

function Fact({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2" title={hint}>
      <dt className="text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase">{label}</dt>
      <dd className="mt-0.5 text-[0.75rem] font-bold leading-snug">{value}</dd>
    </div>
  );
}
