import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { CityRatings } from "@travelmind/shared";
import { copy } from "../i18n";
import { Seo } from "../hooks/useSeo";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { useMeta, useRecommend } from "../hooks/useApi";
import { ApiError } from "../lib/api";
import {
  DEFAULT_RECOMMEND_STATE,
  parseRecommendState,
  toRequest,
  toSearchParams,
  type RecommendState,
} from "../lib/recommendState";
import { InterestPanel } from "../components/recommend/InterestPanel";
import { ResultCard } from "../components/recommend/ResultCard";
import { Button } from "../components/ui/Button";
import { CardSkeleton, Skeleton } from "../components/ui/Skeleton";
import { EmptyState, ErrorState } from "../components/ui/States";
import { Deferred } from "../components/Deferred";

const CityMap = lazy(() => import("../components/map/CityMap"));

export default function RecommendPage() {
  const [params, setParams] = useSearchParams();
  const state = useMemo(() => parseRecommendState(params), [params]);
  const debounced = useDebouncedValue(state, 260);
  const meta = useMeta();
  const activeCount = Object.keys(state.interests).length;
  const request = useMemo(() => toRequest(debounced), [debounced]);
  const query = useRecommend(request, activeCount > 0);
  const [shareMessage, setShareMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!shareMessage) return;
    const timer = window.setTimeout(() => setShareMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [shareMessage]);

  const update = (patch: Partial<RecommendState>) => {
    setParams(toSearchParams({ ...state, ...patch }), { replace: true });
  };

  const onShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareMessage(copy.common.copied);
    } catch {
      setShareMessage("Could not copy the link.");
    }
  };

  const results = query.data?.results ?? [];
  const wishes = state.interests as Partial<CityRatings>;
  const errorMessage =
    query.error instanceof ApiError
      ? query.error.message
      : query.error instanceof Error
        ? query.error.message
        : copy.common.errorBody;

  const mapPoints = results.map((result) => ({
    id: result.id,
    city: result.city,
    country: result.country,
    latitude: result.latitude,
    longitude: result.longitude,
    score: result.score,
  }));

  return (
    <>
      <Seo
        title={`Recommender — ${copy.meta.siteName}`}
        description="Turn nine travel interests, a budget and a weather preference into an explainable shortlist powered by association rules."
        path="/recommend"
      />

      <section className="border-b border-line bg-surface-2/35">
        <div className="container-page py-10 sm:py-14">
          <p className="text-[0.6875rem] font-extrabold tracking-[0.2em] text-brand uppercase">
            Association-rule recommender
          </p>
          <h1 className="text-balance mt-3 max-w-3xl text-4xl leading-[1.02] font-semibold sm:text-5xl">
            Find the city that fits the way you travel.
          </h1>
          <p className="text-pretty mt-4 max-w-2xl text-[0.9375rem] leading-relaxed text-ink-soft">
            Every result is scored from your interests, your budget, the weather you want and the
            association rules the city triggers. No hidden grouping: the rules are shown.
          </p>
        </div>
      </section>

      <section className="container-page py-8 sm:py-10">
        <div className="grid items-start gap-6 lg:grid-cols-[23rem_1fr] xl:grid-cols-[25rem_1fr]">
          <div className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:overscroll-contain lg:pr-1">
            <InterestPanel
              state={state}
              meta={meta.data}
              onChange={update}
              onReset={() => setParams(toSearchParams(DEFAULT_RECOMMEND_STATE), { replace: true })}
              onShare={onShare}
              shareMessage={shareMessage}
            />
          </div>

          <div className="min-w-0">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-semibold sm:text-3xl">
                  {results.length === 1 ? "1 city" : `Top ${results.length || state.n} cities`}
                </h2>
                {query.data ? (
                  <p className="mt-1 text-xs font-semibold text-muted">
                    {results.length} of {state.n} requested · {query.data.explanation.formula}
                  </p>
                ) : null}
              </div>
              {query.isFetching && activeCount > 0 ? (
                <span className="chip border-brand/30 bg-brand/10 text-[0.5625rem] text-brand">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />
                  Updating
                </span>
              ) : null}
            </div>

            {query.data?.warnings.length ? (
              <div className="mb-3 space-y-2">
                {query.data.warnings.map((warning) => (
                  <p
                    key={warning}
                    className="rounded-xl border border-accent/40 bg-accent-soft/60 px-3.5 py-2.5 text-[0.75rem] leading-relaxed font-semibold text-ink-soft"
                  >
                    {warning}
                  </p>
                ))}
              </div>
            ) : null}

            {activeCount === 0 ? (
              <EmptyState
                title="Choose at least one interest"
                message="Pick the dimensions that matter, set their importance, then the shortlist appears."
              >
                <Button onClick={() => setParams(toSearchParams(DEFAULT_RECOMMEND_STATE), { replace: true })}>
                  Try beach & food
                </Button>
              </EmptyState>
            ) : query.isError && results.length === 0 ? (
              <ErrorState message={errorMessage} onRetry={() => void query.refetch()} />
            ) : query.isLoading ? (
              <div className="space-y-3" aria-busy="true" aria-live="polite">
                <span className="sr-only">{copy.common.loading}</span>
                {[0, 1, 2].map((index) => (
                  <CardSkeleton key={index} />
                ))}
              </div>
            ) : results.length === 0 ? (
              <EmptyState
                title="No city matches these filters"
                message="The climate band filter may be too narrow. Remove a band or widen your interests."
              >
                <Button
                  variant="secondary"
                  onClick={() => update({ climate: {} })}
                >
                  Clear climate bands
                </Button>
              </EmptyState>
            ) : (
              <div className="space-y-3">
                {results.map((result) => (
                  <ResultCard
                    key={result.id}
                    result={result}
                    wishes={wishes}
                    temp={state.temp}
                  />
                ))}
              </div>
            )}

            {results.length > 0 ? (
              <div className="card mt-6 overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
                  <div>
                    <h3 className="text-lg font-semibold">Your shortlist on the map</h3>
                    <p className="mt-0.5 text-xs text-muted">
                      One marker per recommended city. Zoom out to see the spread.
                    </p>
                  </div>
                </div>
                <div className="p-3 sm:p-4">
                  <Deferred minHeight={420} className="h-[420px]">
                    <Suspense fallback={<Skeleton className="h-[420px] w-full rounded-2xl" />}>
                      <CityMap
                        points={mapPoints}
                        height={420}
                        ariaLabel="Map of the recommended cities."
                      />
                    </Suspense>
                  </Deferred>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </>
  );
}
