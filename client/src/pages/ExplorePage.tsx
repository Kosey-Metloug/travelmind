import { lazy, Suspense, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  BUDGET_LEVELS,
  CLIMATE_FEATURE_META,
  CLIMATE_FEATURES,
  REGION_LABELS,
  REGIONS,
  type BudgetLevel,
  type CityQuery,
  type ClimateFeature,
} from "@travelmind/shared";
import { Seo } from "../hooks/useSeo";
import { useCities } from "../hooks/useApi";
import { Deferred } from "../components/Deferred";
import { Skeleton } from "../components/ui/Skeleton";
import { EmptyState, ErrorState } from "../components/ui/States";
import { Button } from "../components/ui/Button";
import { formatTemp } from "../lib/format";
import { CityDetailPanel } from "../components/explore/CityDetailPanel";

const CityMap = lazy(() => import("../components/map/CityMap"));

function useQueryState() {
  const [params, setParams] = useSearchParams();
  const query: CityQuery = {
    region: params.get("region") ?? undefined,
    budget: (params.get("budget") as BudgetLevel | null) ?? undefined,
    band: (params.get("band") as ClimateFeature | null) ?? undefined,
    bandValue: params.get("bandValue") ?? undefined,
    search: params.get("search") ?? undefined,
    page: Number(params.get("page") ?? "1"),
    pageSize: 24,
    sort: (params.get("sort") as CityQuery["sort"]) ?? "city",
    order: (params.get("order") as "asc" | "desc") ?? "asc",
  };
  const set = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined || value === "") next.delete(key);
      else next.set(key, value);
    }
    if (!("page" in patch)) next.delete("page");
    setParams(next, { replace: true });
  };
  return { params, query, set };
}

export default function ExplorePage() {
  const { params, query, set } = useQueryState();
  const cities = useCities(query);
  const selectedId = params.get("city");
  const items = useMemo(() => cities.data?.items ?? [], [cities.data]);

  const mapPoints = useMemo(
    () =>
      items.map((city) => ({
        id: city.id,
        city: city.city,
        country: city.country,
        latitude: city.latitude,
        longitude: city.longitude,
      })),
    [items],
  );

  return (
    <>
      <Seo
        title={`Explore the catalogue — TravelMind`}
        description="Browse 560 cities by region, budget and a-priori climate band. Fixed bands, not hidden labels."
        path="/explore"
      />

      <section className="border-b border-line bg-surface-2/35">
        <div className="container-page py-10 sm:py-14">
          <p className="text-[0.6875rem] font-extrabold tracking-[0.2em] text-brand uppercase">
            The catalogue
          </p>
          <h1 className="mt-3 max-w-3xl text-4xl leading-[1.02] font-semibold sm:text-5xl">
            Every city, its ratings and its climate bands.
          </h1>
          <p className="mt-4 max-w-2xl text-[0.9375rem] leading-relaxed text-ink-soft">
            The catalogue is the raw material of both models. Filter it, open a city and read its
            monthly temperatures and band labels.
          </p>
        </div>
      </section>

      <section className="container-page py-8">
        <div className="card mb-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <label className="block">
            <span className="mb-1 block text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
              Search
            </span>
            <input
              type="search"
              defaultValue={query.search ?? ""}
              placeholder="City, country, band…"
              className="w-full rounded-xl border border-line bg-surface px-2.5 py-2 text-sm"
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  set({ search: (event.target as HTMLInputElement).value });
                }
              }}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
              Region
            </span>
            <select
              className="w-full rounded-xl border border-line bg-surface px-2.5 py-2 text-sm font-semibold"
              value={query.region ?? ""}
              onChange={(event) => set({ region: event.target.value || undefined })}
            >
              <option value="">All regions</option>
              {REGIONS.map((region) => (
                <option key={region} value={region}>
                  {REGION_LABELS[region]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
              Budget
            </span>
            <select
              className="w-full rounded-xl border border-line bg-surface px-2.5 py-2 text-sm font-semibold"
              value={query.budget ?? ""}
              onChange={(event) => set({ budget: event.target.value || undefined })}
            >
              <option value="">Any budget</option>
              {BUDGET_LEVELS.map((budget) => (
                <option key={budget} value={budget}>
                  {budget}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
              Climate band
            </span>
            <select
              className="w-full rounded-xl border border-line bg-surface px-2.5 py-2 text-sm font-semibold"
              value={query.band ? `${query.band}:${query.bandValue ?? ""}` : ""}
              onChange={(event) => {
                const [band, bandValue] = event.target.value.split(":");
                set({ band: band || undefined, bandValue: bandValue || undefined });
              }}
            >
              <option value="">Any band</option>
              {CLIMATE_FEATURES.flatMap((feature) =>
                CLIMATE_FEATURE_META[feature].bands.map((band) => (
                  <option key={`${feature}:${band.label}`} value={`${feature}:${band.label}`}>
                    {CLIMATE_FEATURE_META[feature].short}: {band.label}
                  </option>
                )),
              )}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
              Sort
            </span>
            <select
              className="w-full rounded-xl border border-line bg-surface px-2.5 py-2 text-sm font-semibold"
              value={`${query.sort}:${query.order}`}
              onChange={(event) => {
                const [sort, order] = event.target.value.split(":");
                set({ sort, order });
              }}
            >
              <option value="city:asc">City A → Z</option>
              <option value="country:asc">Country A → Z</option>
              <option value="mean:desc">Warmest mean</option>
              <option value="mean:asc">Coolest mean</option>
              <option value="budget:asc">Budget first</option>
            </select>
          </label>
        </div>

        {cities.isError ? (
          <ErrorState onRetry={() => void cities.refetch()} />
        ) : cities.isLoading ? (
          <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
            <Skeleton className="h-[480px] w-full rounded-2xl" />
            <Skeleton className="h-[480px] w-full rounded-2xl" />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="No city matches"
            message="Clear the filters or try a broader search."
          >
            <Button variant="secondary" onClick={() => set({ region: undefined, budget: undefined, band: undefined, bandValue: undefined, search: undefined })}>
              Clear filters
            </Button>
          </EmptyState>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
            <div className="min-w-0 space-y-4">
              <Deferred minHeight={380} className="h-[380px]">
                <Suspense fallback={<Skeleton className="h-[380px] w-full rounded-2xl" />}>
                  <CityMap
                    points={mapPoints}
                    height={380}
                    ariaLabel="Map of the filtered cities."
                    selectedId={selectedId}
                  />
                </Suspense>
              </Deferred>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((city) => {
                  const active = selectedId === city.id;
                  return (
                    <button
                      key={city.id}
                      type="button"
                      onClick={() => set({ city: city.id })}
                      className={`card p-4 text-left transition-colors ${
                        active ? "border-brand/50 bg-brand/5" : "hover:border-brand/30"
                      }`}
                    >
                      <p className="text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
                        {city.country}
                      </p>
                      <h3 className="mt-0.5 text-lg leading-tight font-semibold">{city.city}</h3>
                      <p className="mt-1 text-[0.6875rem] font-semibold text-muted">
                        {city.budgetLevel} · mean {formatTemp(city.tempYear)} · range{" "}
                        {formatTemp(city.tempRange)}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {CLIMATE_FEATURES.map((feature) => (
                          <span key={feature} className="chip bg-surface-2 text-[0.5625rem]">
                            {CLIMATE_FEATURE_META[feature].short}: {city.climate.bands[feature]}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>

              {cities.data && cities.data.totalPages > 1 ? (
                <div className="flex items-center justify-between gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={cities.data.page <= 1}
                    onClick={() => set({ page: String(cities.data!.page - 1) })}
                  >
                    Previous
                  </Button>
                  <span className="text-xs font-bold text-muted">
                    Page {cities.data.page} / {cities.data.totalPages} · {cities.data.total} cities
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={cities.data.page >= cities.data.totalPages}
                    onClick={() => set({ page: String(cities.data!.page + 1) })}
                  >
                    Next
                  </Button>
                </div>
              ) : null}
            </div>

            <CityDetailPanel
              cityId={selectedId}
              onClose={() => set({ city: undefined })}
              onSelect={(id) => set({ city: id })}
            />
          </div>
        )}
      </section>
    </>
  );
}
