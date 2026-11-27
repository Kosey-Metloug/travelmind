import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  BUDGET_LEVELS,
  CITY_TYPES,
  REGIONS,
  TYPE_BY_SLUG,
  regionLabel,
  type BudgetLevel,
  type CityQuery,
  type CitySort,
} from "@travelmind/shared";
import { copy } from "../i18n";
import { Seo } from "../hooks/useSeo";
import { useCities, useProjection } from "../hooks/useApi";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { formatNumber, formatTemp } from "../lib/format";
import { Deferred } from "../components/Deferred";
import { Skeleton } from "../components/ui/Skeleton";
import { EmptyState, ErrorState } from "../components/ui/States";
import { Button } from "../components/ui/Button";
import { TypeBadge } from "../components/ui/TypeBadge";
import { CityDetailPanel } from "../components/explore/CityDetailPanel";

const ProjectionScatter = lazy(() => import("../components/explore/ProjectionScatter"));

const PAGE_SIZE = 24;
const SORTABLE: Array<{ key: CitySort; label: string }> = [
  { key: "city", label: copy.explore.columns.city },
  { key: "country", label: copy.explore.columns.country },
  { key: "region", label: copy.explore.columns.region },
  { key: "type", label: copy.explore.columns.type },
  { key: "budget", label: copy.explore.columns.budget },
];

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export default function ExplorePage() {
  const [params, setParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(params.get("q") ?? "");
  const debouncedSearch = useDebouncedValue(searchInput, 320);

  const rawType = params.get("type") ?? "";
  const typeSlug = TYPE_BY_SLUG[rawType] ? rawType : "";
  const rawRegion = params.get("region") ?? "";
  const region = (REGIONS as readonly string[]).includes(rawRegion) ? rawRegion : "";
  const rawBudget = params.get("budget") ?? "";
  const budget = (BUDGET_LEVELS as readonly string[]).includes(rawBudget)
    ? (rawBudget as BudgetLevel)
    : "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const sort = (SORTABLE.some((column) => column.key === params.get("sort"))
    ? params.get("sort")
    : "city") as CitySort;
  const order = params.get("order") === "desc" ? "desc" : "asc";
  const cityId = params.get("city");

  const query: CityQuery = {
    ...(typeSlug ? { type: typeSlug } : {}),
    ...(region ? { region } : {}),
    ...(budget ? { budget } : {}),
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
    page,
    pageSize: PAGE_SIZE,
    sort,
    order,
  };

  const cities = useCities(query);
  const projection = useProjection();

  useEffect(() => {
    if (cities.data && cities.data.totalPages > 0 && page > cities.data.totalPages) {
      const next = new URLSearchParams(params);
      next.set("page", String(cities.data.totalPages));
      setParams(next, { replace: true });
    }
  }, [cities.data, page, params, setParams]);

  const update = (patch: Record<string, string | undefined>, resetPage = true) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (resetPage && !("page" in patch)) next.delete("page");
    setParams(next, { replace: true });
  };

  const clearFilters = () => {
    setSearchInput("");
    const next = new URLSearchParams();
    if (cityId) next.set("city", cityId);
    setParams(next, { replace: true });
  };

  const hasFilters = Boolean(typeSlug || region || budget || debouncedSearch);

  const filteredPoints = useMemo(() => {
    const points = projection.data?.points ?? [];
    const typeId = typeSlug ? TYPE_BY_SLUG[typeSlug]?.id : undefined;
    const needle = normalize(debouncedSearch.trim());
    return points.filter((point) => {
      if (typeId !== undefined && point.typeId !== typeId) return false;
      if (region && point.region !== region) return false;
      if (budget && point.budgetLevel !== budget) return false;
      if (needle && !normalize(`${point.city} ${point.country}`).includes(needle)) return false;
      return true;
    });
  }, [projection.data, typeSlug, region, budget, debouncedSearch]);

  const explained = projection.data?.explainedVariance ?? [0, 0];

  return (
    <>
      <Seo
        title={`${copy.explore.eyebrow} — ${copy.meta.siteName}`}
        description={copy.explore.description}
        path="/explore"
      />

      <section className="border-b border-line bg-surface-2/35">
        <div className="container-page py-10 sm:py-14">
          <p className="text-[0.6875rem] font-extrabold tracking-[0.2em] text-brand uppercase">
            {copy.explore.eyebrow}
          </p>
          <h1 className="text-balance mt-3 max-w-4xl text-4xl leading-[1.02] font-semibold sm:text-5xl">
            {copy.explore.title}
          </h1>
          <p className="text-pretty mt-4 max-w-2xl text-[0.9375rem] leading-relaxed text-ink-soft">
            {copy.explore.description}
          </p>
        </div>
      </section>

      <section className="container-page py-8">
        <div className="card p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div>
              <label htmlFor="explore-search" className="label">
                {copy.explore.search}
              </label>
              <div className="relative">
                <svg
                  viewBox="0 0 20 20"
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle cx="9" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.7" />
                  <path d="m13.5 13.5 3 3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
                <input
                  id="explore-search"
                  type="search"
                  className="field pl-9"
                  placeholder={copy.explore.searchPlaceholder}
                  value={searchInput}
                  onChange={(event) => {
                    setSearchInput(event.target.value);
                    update({ q: event.target.value || undefined });
                  }}
                />
              </div>
            </div>

            <div>
              <label htmlFor="explore-type" className="label">
                {copy.explore.type}
              </label>
              <select
                id="explore-type"
                className="field"
                value={typeSlug}
                onChange={(event) => update({ type: event.target.value || undefined })}
              >
                <option value="">{copy.explore.allTypes}</option>
                {CITY_TYPES.map((type) => (
                  <option key={type.slug} value={type.slug}>
                    {type.shortName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="explore-region" className="label">
                {copy.explore.region}
              </label>
              <select
                id="explore-region"
                className="field"
                value={region}
                onChange={(event) => update({ region: event.target.value || undefined })}
              >
                <option value="">{copy.explore.allRegions}</option>
                {REGIONS.map((item) => (
                  <option key={item} value={item}>
                    {regionLabel(item)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="explore-budget" className="label">
                {copy.explore.budget}
              </label>
              <select
                id="explore-budget"
                className="field"
                value={budget}
                onChange={(event) => update({ budget: event.target.value || undefined })}
              >
                <option value="">{copy.explore.allBudgets}</option>
                {BUDGET_LEVELS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {hasFilters ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-[0.625rem] font-extrabold tracking-wide text-muted uppercase">
                {formatNumber(filteredPoints.length)} /{" "}
                {formatNumber(projection.data?.points.length ?? 560)}
              </span>
              <button
                type="button"
                onClick={clearFilters}
                className="chip text-muted transition-colors hover:border-danger/40 hover:text-danger"
              >
                {copy.common.clearAll}
              </button>
            </div>
          ) : null}
        </div>
      </section>

      <section className="container-page pb-10">
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="text-lg font-semibold">{copy.explore.scatterTitle}</h2>
              <p className="mt-0.5 text-xs text-muted">
                {copy.explore.scatterBody(explained[0] ?? 0, explained[1] ?? 0)}
              </p>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1.5">
              {CITY_TYPES.map((type) => (
                <span
                  key={type.id}
                  className="inline-flex items-center gap-1.5 text-[0.625rem] font-bold text-ink-soft"
                >
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: type.color }}
                  />
                  {type.shortName}
                </span>
              ))}
            </div>
          </div>
          <div className="p-3 sm:p-4">
            <Deferred minHeight={420}>
              <Suspense fallback={<Skeleton className="h-[420px] w-full rounded-2xl" />}>
                <ProjectionScatter
                  points={filteredPoints}
                  height={420}
                  onSelect={(id) => update({ city: id }, false)}
                />
              </Suspense>
            </Deferred>
            <p className="mt-2 text-[0.625rem] font-semibold text-muted">
              {copy.explore.hoverHint}
            </p>
          </div>
        </div>
      </section>

      <section className="container-page pb-14">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold">{copy.explore.tableTitle}</h2>
            <p className="mt-0.5 text-xs text-muted">{copy.explore.tableBody}</p>
          </div>
          <p className="text-xs font-semibold text-muted" aria-live="polite">
            {cities.data
              ? copy.explore.pagination.showing(
                  (cities.data.page - 1) * cities.data.pageSize + 1,
                  Math.min(cities.data.page * cities.data.pageSize, cities.data.total),
                  cities.data.total,
                )
              : copy.common.loading}
          </p>
        </div>

        {cities.isError ? (
          <ErrorState onRetry={() => void cities.refetch()} />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[44rem] border-collapse text-sm">
                <caption className="sr-only">{copy.explore.tableBody}</caption>
                <thead>
                  <tr className="border-b border-line bg-surface-2/50">
                    {SORTABLE.map((column) => {
                      const active = sort === column.key;
                      return (
                        <th key={column.key} scope="col" className="px-3 py-2.5 text-left">
                          <button
                            type="button"
                            onClick={() =>
                              update({
                                sort: column.key,
                                order: active && order === "asc" ? "desc" : "asc",
                              })
                            }
                            className={`inline-flex items-center gap-1 text-[0.625rem] font-extrabold tracking-wide uppercase transition-colors ${
                              active ? "text-brand" : "text-muted hover:text-ink"
                            }`}
                            aria-sort={
                              active ? (order === "asc" ? "ascending" : "descending") : "none"
                            }
                          >
                            {column.label}
                            <span aria-hidden="true" className="text-[0.5rem]">
                              {active ? (order === "asc" ? "▲" : "▼") : "↕"}
                            </span>
                          </button>
                        </th>
                      );
                    })}
                    <th scope="col" className="px-3 py-2.5 text-right">
                      <span className="text-[0.625rem] font-extrabold tracking-wide text-muted uppercase">
                        {copy.explore.columns.temp}
                      </span>
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right">
                      <span className="text-[0.625rem] font-extrabold tracking-wide text-muted uppercase">
                        {copy.explore.columns.score}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {cities.isLoading
                    ? Array.from({ length: 8 }, (_, index) => (
                        <tr key={index} className="border-b border-line last:border-0">
                          <td colSpan={7} className="px-3 py-2">
                            <Skeleton className="h-6 w-full" />
                          </td>
                        </tr>
                      ))
                    : cities.data?.items.map((city) => (
                        <tr
                          key={city.id}
                          className="border-b border-line transition-colors last:border-0 hover:bg-surface-2/50"
                        >
                          <td className="px-3 py-2">
                            <button
                              type="button"
                              onClick={() => update({ city: city.id }, false)}
                              className="text-left font-bold text-ink underline-offset-2 hover:text-brand hover:underline"
                            >
                              {city.city}
                            </button>
                          </td>
                          <td className="px-3 py-2 text-ink-soft">{city.country}</td>
                          <td className="px-3 py-2 text-[0.75rem] text-muted">
                            {regionLabel(city.region)}
                          </td>
                          <td className="px-3 py-2">
                            <TypeBadge typeId={city.typeId} />
                          </td>
                          <td className="px-3 py-2 text-[0.75rem] font-semibold text-ink-soft">
                            {city.budgetLevel}
                          </td>
                          <td className="px-3 py-2 text-right text-[0.75rem] font-semibold tabular-nums text-ink-soft">
                            {formatTemp(city.tempYear)}
                          </td>
                          <td className="px-3 py-2 text-right text-[0.75rem] font-semibold tabular-nums text-muted">
                            {city.distOwn.toFixed(3)}
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>

            {cities.data && cities.data.items.length === 0 ? (
              <div className="p-5">
                <EmptyState title={copy.common.emptyTitle} message={copy.explore.noResults}>
                  <Button variant="secondary" onClick={clearFilters}>
                    {copy.common.clearAll}
                  </Button>
                </EmptyState>
              </div>
            ) : null}

            {cities.data && cities.data.totalPages > 1 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
                <p className="text-xs font-semibold text-muted">
                  {copy.common.page} {cities.data.page} {copy.common.of} {cities.data.totalPages}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={cities.data.page <= 1}
                    onClick={() => update({ page: String(cities.data!.page - 1) }, false)}
                  >
                    {copy.common.previous}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={cities.data.page >= cities.data.totalPages}
                    onClick={() => update({ page: String(cities.data!.page + 1) }, false)}
                  >
                    {copy.common.next}
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </section>

      {cityId ? (
        <CityDetailPanel cityId={cityId} onClose={() => update({ city: undefined }, false)} />
      ) : null}

      <section className="container-page pb-14">
        <div className="card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
          <div>
            <h2 className="text-lg font-semibold">{copy.landing.ctaBand.title}</h2>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted">
              {copy.landing.ctaBand.body}
            </p>
          </div>
          <Link to="/recommend" className="btn btn-primary btn-sm">
            {copy.landing.ctaBand.cta}
          </Link>
        </div>
      </section>
    </>
  );
}
