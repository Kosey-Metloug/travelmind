import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CITY_TYPES, TEMP_IDEAL, type CityRatings } from "@travelmind/shared";
import { copy } from "../i18n";
import { Seo } from "../hooks/useSeo";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { useMeta, useProjection, useRecommend, useClimate } from "../hooks/useApi";
import { ApiError } from "../lib/api";
import {
  DEFAULT_RECOMMEND_STATE,
  MONTH_LABEL,
  parseRecommendState,
  toRequest,
  toSearchParams,
  type RecommendState,
} from "../lib/recommendState";
import { InterestPanel } from "../components/recommend/InterestPanel";
import { ResultCard } from "../components/recommend/ResultCard";
import { TypeQualityPanel } from "../components/recommend/TypeQualityPanel";
import { Button, ButtonLink } from "../components/ui/Button";
import { CardSkeleton } from "../components/ui/Skeleton";
import { EmptyState, ErrorState } from "../components/ui/States";
import { Deferred } from "../components/Deferred";
import { Skeleton } from "../components/ui/Skeleton";
import { typeColor } from "../lib/format";

const CityMap = lazy(() => import("../components/map/CityMap"));

type MapMode = "matches" | "all";

export default function RecommendPage() {
  const [params, setParams] = useSearchParams();
  const state = useMemo(() => parseRecommendState(params), [params]);
  const debounced = useDebouncedValue(state, 280);
  const meta = useMeta();
  const activeCount = Object.keys(state.interests).length;
  const request = useMemo(() => toRequest(debounced), [debounced]);
  const query = useRecommend(request, Object.keys(debounced.interests).length > 0);
  const projection = useProjection();
  const climate = useClimate();
  const [mapMode, setMapMode] = useState<MapMode>("matches");
  const [shareMessage, setShareMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!shareMessage) return;
    const timer = window.setTimeout(() => setShareMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [shareMessage]);

  const update = (patch: Partial<RecommendState>) => {
    const next: RecommendState = { ...state, ...patch };
    setParams(toSearchParams(next), { replace: true });
  };

  const onShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareMessage(copy.recommend.results.shareSuccess);
    } catch {
      setShareMessage(copy.recommend.results.shareError);
    }
  };

  const results = query.data?.results ?? [];
  const wishes = state.interests as Partial<CityRatings>;
  const validationDetail =
    query.error instanceof ApiError && query.error.status < 500 && query.error.details
      ? (Array.isArray(query.error.details)
          ? (query.error.details as Array<{ path?: string; message?: string }>)
              .map((d) => (d.path ? `${d.path}: ${d.message}` : d.message))
              .filter(Boolean)
              .join("; ")
          : null)
      : null;
  const errorMessage =
    query.error instanceof Error
      ? validationDetail
        ? `${query.error.message}: ${validationDetail}`
        : query.error.message
      : copy.common.errorBody;
  const climateFilteredCount =
    state.climate !== undefined && query.data ? query.data.results.length : null;
  const showClimateCallout =
    climateFilteredCount !== null && climateFilteredCount < state.n;
  const mapPoints =
    mapMode === "matches"
      ? results.map((result) => ({
          id: result.id,
          city: result.city,
          country: result.country,
          latitude: result.latitude,
          longitude: result.longitude,
          typeId: result.typeId,
          typeName: result.typeName,
          score: result.score,
        }))
      : (projection.data?.points ?? []).map((point) => ({
          id: point.id,
          city: point.city,
          country: point.country,
          latitude: point.latitude,
          longitude: point.longitude,
          typeId: point.typeId,
          typeName: point.typeName,
        }));

  return (
    <>
      <Seo
        title={`${copy.recommend.eyebrow} — ${copy.meta.siteName}`}
        description={copy.recommend.description}
        path="/recommend"
      />

      <section className="border-b border-line bg-surface-2/35">
        <div className="container-page py-10 sm:py-14">
          <p className="text-[0.6875rem] font-extrabold tracking-[0.2em] text-brand uppercase">
            {copy.recommend.eyebrow}
          </p>
          <h1 className="text-balance mt-3 max-w-3xl text-4xl leading-[1.02] font-semibold sm:text-5xl">
            {copy.recommend.title}
          </h1>
          <p className="text-pretty mt-4 max-w-2xl text-[0.9375rem] leading-relaxed text-ink-soft">
            {copy.recommend.description}
          </p>
          {shareMessage ? (
            <p
              role="status"
              className="mt-4 inline-flex rounded-full border border-brand/30 bg-brand/10 px-3 py-1.5 text-xs font-bold text-brand"
            >
              {shareMessage}
            </p>
          ) : null}
        </div>
      </section>

      <section className="container-page py-8 sm:py-10">
        <div className="grid items-start gap-6 lg:grid-cols-[23rem_1fr] xl:grid-cols-[25rem_1fr]">
          <div className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:overscroll-contain lg:pr-1 -mx-1 px-1">
            <InterestPanel
              state={state}
              meta={meta.data}
              climates={climate.data?.clusters}
              noiseCount={climate.data?.noise.size}
              onChange={update}
              onReset={() => {
                setParams(toSearchParams(DEFAULT_RECOMMEND_STATE), { replace: true });
              }}
              onShare={onShare}
              shareMessage={shareMessage}
            />
          </div>

          <div className="min-w-0">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-2xl font-semibold sm:text-3xl">
                    {activeCount === 0
                      ? copy.recommend.results.eyebrow
                      : results.length === 1
                        ? copy.recommend.results.titleOne
                        : copy.recommend.results.title(results.length || state.n)}
                  </h2>
                  {query.isFetching && activeCount > 0 ? (
                    <span className="chip border-brand/30 bg-brand/10 text-[0.5625rem] text-brand">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />
                      {copy.recommend.results.updating}
                    </span>
                  ) : null}
                </div>
                {activeCount > 0 && query.data ? (
                  <p className="mt-1 text-xs font-semibold text-muted">
                    {copy.recommend.results.countNote(query.data.results.length)}
                  </p>
                ) : null}
              </div>
              {query.data ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {state.temp ? (
                    <span className="chip bg-brand/10 text-brand border-brand/30">
                      {copy.recommend.results.weatherChip(
                        state.month ? MONTH_LABEL(state.month) : null,
                        TEMP_IDEAL[state.temp],
                      )}
                    </span>
                  ) : null}
                  <span className="text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
                    {copy.recommend.results.typesUsed}
                  </span>
                  {query.data.typesUsed.map((type) => (
                    <span
                      key={type.id}
                      className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[0.625rem] font-bold"
                      style={{
                        borderColor: `color-mix(in srgb, ${typeColor(type.id)} 35%, transparent)`,
                        color: typeColor(type.id),
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: typeColor(type.id) }}
                      />
                      {CITY_TYPES.find((item) => item.id === type.id)?.shortName}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            <div aria-live="polite" className="sr-only">
              {query.isFetching && activeCount > 0 ? copy.recommend.results.updating : ""}
            </div>

            {showClimateCallout ? (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent/40 bg-accent-soft/60 px-3.5 py-2.5 text-[0.75rem] font-semibold text-ink-soft">
                <span>{copy.recommend.results.climateWarning(climateFilteredCount ?? 0)}</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => update({ climate: undefined })}
                >
                  {copy.recommend.results.clearClimate}
                </button>
              </div>
            ) : null}

            {activeCount > 0 && query.data && query.data.warnings.length > 0 ? (
              <div className="mb-3 space-y-2">
                {query.data.warnings.map((warning) => (
                  <p
                    key={warning}
                    className="rounded-xl border border-accent/40 bg-accent-soft/60 px-3.5 py-2.5 text-[0.75rem] leading-relaxed font-semibold text-ink-soft"
                  >
                    <span className="font-extrabold">{copy.recommend.results.warnings}: </span>
                    {warning}
                  </p>
                ))}
              </div>
            ) : null}

            {activeCount === 0 ? (
              <EmptyState
                title={copy.recommend.results.noInterestsTitle}
                message={copy.recommend.results.noInterestsBody}
              >
                <Button
                  onClick={() => {
                    setParams(toSearchParams(DEFAULT_RECOMMEND_STATE), { replace: true });
                  }}
                >
                  {copy.recommend.panel.presetsList.coast}
                </Button>
              </EmptyState>
            ) : query.isError && results.length === 0 ? (
              <ErrorState
                title={copy.recommend.results.errorTitle}
                message={errorMessage}
                onRetry={() => void query.refetch()}
              />
            ) : query.isLoading ? (
              <div className="space-y-3" aria-busy="true" aria-live="polite">
                <span className="sr-only">{copy.common.loading}</span>
                {[0, 1, 2].map((index) => (
                  <CardSkeleton key={index} />
                ))}
              </div>
            ) : results.length === 0 ? (
              <EmptyState
                title={copy.recommend.results.noResultsTitle}
                message={copy.recommend.results.noResultsBody}
              >
                {state.climate !== undefined ? (
                  <Button
                    variant="secondary"
                    onClick={() => update({ climate: undefined })}
                  >
                    {copy.recommend.results.clearClimate}
                  </Button>
                ) : null}
              </EmptyState>
            ) : (
              <div className="space-y-3">
                {query.isError ? (
                  <div className="rounded-xl border border-danger/30 bg-danger/5 px-3.5 py-3 text-[0.8125rem] text-danger">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">{errorMessage}</p>
                      <Button variant="secondary" size="sm" onClick={() => void query.refetch()}>
                        {copy.common.retry}
                      </Button>
                    </div>
                  </div>
                ) : null}
                <div
                  className={
                    query.isFetching
                      ? "space-y-3 opacity-60 transition-opacity"
                      : "space-y-3 transition-opacity"
                  }
                >
                  {results.map((result, index) => (
                    <ResultCard
                      key={result.id}
                      result={result}
                      rank={index + 1}
                      wishes={wishes}
                      month={state.month}
                      temp={state.temp}
                      climate={climate.data?.cities[result.id]}
                    />
                  ))}
                </div>
              </div>
            )}

            {query.data && results.length > 0 ? (
              <div className="mt-6 space-y-6">
                <TypeQualityPanel
                  qualities={query.data.typeQualities}
                  bestQuality={query.data.explanation.bestQuality}
                  tolerance={query.data.explanation.tolerance}
                />

                <div className="card overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
                    <div>
                      <h3 className="text-lg font-semibold">{copy.recommend.results.mapTitle}</h3>
                      <p className="mt-0.5 text-xs text-muted">{copy.recommend.results.mapBody}</p>
                    </div>
                    <div className="flex rounded-full border border-line bg-surface-2 p-0.5">
                      {(
                        [
                          ["matches", copy.recommend.results.mapResults],
                          ["all", copy.recommend.results.mapAll],
                        ] as const
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setMapMode(mode)}
                          aria-pressed={mapMode === mode}
                          className={`rounded-full px-3 py-1.5 text-[0.6875rem] font-bold transition-colors ${
                            mapMode === mode
                              ? "bg-surface text-ink shadow-sm"
                              : "text-muted hover:text-ink"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="p-3 sm:p-4">
                    <Deferred minHeight={420} className="h-[420px]">
                      <Suspense fallback={<Skeleton className="h-[420px] w-full rounded-2xl" />}>
                        <CityMap
                          points={mapPoints}
                          height={420}
                          ariaLabel={copy.recommend.results.mapAria}
                        />
                      </Suspense>
                    </Deferred>
                  </div>
                </div>

                <div className="card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
                  <div>
                    <p className="text-[0.6875rem] font-extrabold tracking-[0.18em] text-brand uppercase">
                      {copy.recommend.explanation.workedTitle}
                    </p>
                    <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted">
                      {copy.recommend.explanation.workedBody}
                    </p>
                  </div>
                  <ButtonLink to="/methodology#scoring" variant="secondary" size="sm">
                    {copy.recommend.explanation.formulaTitle}
                  </ButtonLink>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </>
  );
}
