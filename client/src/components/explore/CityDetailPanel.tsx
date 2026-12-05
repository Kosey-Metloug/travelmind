import {
  CLIMATE_FEATURE_META,
  CLIMATE_FEATURES,
  RATING_META,
  WEATHER_META,
  WEATHER_OPTIONS,
  type Weather,
} from "@travelmind/shared";
import { useCity, useCityClimate, useCities } from "../../hooks/useApi";
import { formatPValue, formatTemp } from "../../lib/format";
import { TemperatureChart } from "../charts/TemperatureChart";
import { Button } from "../ui/Button";
import { Skeleton } from "../ui/Skeleton";
import { ErrorState } from "../ui/States";
import { Link } from "react-router-dom";

export function CityDetailPanel({
  cityId,
  onClose,
  onSelect,
}: {
  cityId: string | null;
  onClose: () => void;
  onSelect: (id: string) => void;
}) {
  const city = useCity(cityId);
  const climate = useCityClimate(cityId);
  const meanBand = climate.data?.bands.mean;
  const nearby = useCities({
    band: meanBand ? "mean" : undefined,
    bandValue: meanBand,
    pageSize: 8,
    sort: "city",
  });
  const nearbyItems = (nearby.data?.items ?? [])
    .filter((item) => item.id !== cityId)
    .slice(0, 5);

  if (!cityId) {
    return (
      <aside className="card grid-paper flex min-h-[16rem] flex-col items-center justify-center p-6 text-center">
        <p className="font-display text-2xl font-semibold">Pick a city</p>
        <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">
          Open a card to see its ratings, monthly temperatures, climate bands and the rules its
          bands trigger.
        </p>
      </aside>
    );
  }

  if (city.isError || climate.isError) {
    return (
      <aside className="lg:sticky lg:top-24">
        <ErrorState onRetry={() => void city.refetch()} />
      </aside>
    );
  }

  if (city.isLoading || !city.data || climate.isLoading || !climate.data) {
    return (
      <aside className="space-y-3 lg:sticky lg:top-24">
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </aside>
    );
  }

  const data = city.data;
  const detail = climate.data;

  return (
    <aside className="space-y-3 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-1">
      <div className="card overflow-hidden">
        <div className="flex items-start justify-between gap-3 border-b border-line p-4">
          <div>
            <p className="text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
              {data.country} · {data.region.replaceAll("_", " ")}
            </p>
            <h2 className="mt-0.5 text-2xl leading-tight font-semibold">{data.city}</h2>
            <p className="mt-1 text-[0.6875rem] font-semibold text-muted">
              {data.budgetLevel} · mean {formatTemp(data.tempYear)} · range{" "}
              {formatTemp(data.tempRange)}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close city panel">
            ×
          </Button>
        </div>
        <div className="p-4">
          <p className="text-[0.8125rem] leading-relaxed text-ink-soft">{data.shortDescription}</p>
          <div className="mt-3 flex flex-wrap gap-1">
            {data.idealDurations.map((duration) => (
              <span key={duration} className="chip bg-surface-2 text-[0.625rem]">
                {duration}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="card p-4">
        <h3 className="text-sm font-semibold">Climate bands</h3>
        <dl className="mt-2 grid grid-cols-2 gap-2">
          {CLIMATE_FEATURES.map((feature) => (
            <div key={feature} className="rounded-lg border border-line bg-surface px-2.5 py-2">
              <dt className="text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase">
                {CLIMATE_FEATURE_META[feature].short}
              </dt>
              <dd className="mt-0.5 text-sm font-bold">{data.climate.bands[feature]}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
          Best months
        </p>
        <div className="mt-1.5 space-y-1">
          {WEATHER_OPTIONS.map((weather: Weather) => (
            <div key={weather} className="flex items-center justify-between gap-2">
              <span className="text-[0.6875rem] font-semibold text-ink-soft">
                {WEATHER_META[weather].label} ({WEATHER_META[weather].ideal} °C)
              </span>
              <span className="text-[0.6875rem] font-bold text-muted">
                {data.climate.bestMonths[weather].join(", ")}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="card p-4">
        <h3 className="text-sm font-semibold">Monthly temperatures</h3>
        <TemperatureChart temps={data.temps} cityName={data.city} height={190} />
      </div>

      <div className="card p-4">
        <h3 className="text-sm font-semibold">Ratings</h3>
        <div className="mt-2 space-y-1.5">
          {RATING_META.map((rating) => (
            <div key={rating.id} className="grid grid-cols-[6rem_1fr_1.5rem] items-center gap-2">
              <span className="text-[0.6875rem] font-semibold text-ink-soft">{rating.label}</span>
              <span className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                <span
                  className="block h-full rounded-full bg-brand"
                  style={{ width: `${(data.ratings[rating.id] / 5) * 100}%` }}
                />
              </span>
              <span className="text-right text-[0.625rem] font-extrabold text-muted">
                {data.ratings[rating.id]}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="card p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Rules triggered by its bands</h3>
          <Link to={`/climate?city=${encodeURIComponent(data.id)}`} className="text-[0.6875rem] font-bold text-brand">
            Full climate view
          </Link>
        </div>
        {detail.rules.length === 0 ? (
          <p className="mt-2 text-[0.75rem] leading-relaxed text-muted">
            No climate rule has a significant association with this city's bands.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {detail.rules.slice(0, 5).map((rule) => (
              <li key={`${rule.antecedent.item}-${rule.consequent.item}`}>
                <p className="text-[0.6875rem] font-bold text-ink-soft">
                  {rule.antecedent.text} → {rule.consequent.text}
                </p>
                <p className="text-[0.625rem] text-muted">
                  lift {rule.lift.toFixed(2)} · q {formatPValue(rule.qValue)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card p-4">
        <h3 className="text-sm font-semibold">Nearby picks</h3>
        <p className="mt-1 text-[0.6875rem] leading-relaxed text-muted">
          Same mean-temperature band, different city.
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {nearbyItems.length === 0 ? (
            <span className="text-[0.6875rem] text-muted">No other city in this band.</span>
          ) : (
            nearbyItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className="chip bg-surface-2 text-[0.625rem]"
                onClick={() => onSelect(item.id)}
              >
                {item.city} · {item.country}
              </button>
            ))
          )}
        </div>
      </div>
    </aside>
  );
}
