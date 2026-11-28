import { lazy, Suspense, useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Rating } from "@travelmind/shared";
import { copy } from "../i18n";
import { Seo } from "../hooks/useSeo";
import { useBorderline, useClimateMetrics, useMetrics, useRecommend, useUnusual } from "../hooks/useApi";
import { formatNumber, formatShare, typeColor } from "../lib/format";
import { Deferred } from "../components/Deferred";
import { Skeleton } from "../components/ui/Skeleton";
import { ErrorState } from "../components/ui/States";
import { ButtonLink } from "../components/ui/Button";
import { ScoreBreakdown } from "../components/recommend/ScoreBreakdown";
import { CityRadar } from "../components/charts/CityRadar";

const KSelectionChart = lazy(() =>
  import("../components/methodology/MethodologyCharts").then((module) => ({
    default: module.KSelectionChart,
  })),
);
const StabilityChart = lazy(() =>
  import("../components/methodology/MethodologyCharts").then((module) => ({
    default: module.StabilityChart,
  })),
);
const DistributionChart = lazy(() =>
  import("../components/methodology/MethodologyCharts").then((module) => ({
    default: module.DistributionChart,
  })),
);
const CorrelationHeatmap = lazy(() =>
  import("../components/methodology/MethodologyCharts").then((module) => ({
    default: module.CorrelationHeatmap,
  })),
);
const ClimateComparisonChart = lazy(() =>
  import("../components/methodology/MethodologyCharts").then((module) => ({
    default: module.ClimateComparisonChart,
  })),
);
const ClimateKDistanceChart = lazy(() =>
  import("../components/methodology/MethodologyCharts").then((module) => ({
    default: module.ClimateKDistanceChart,
  })),
);
const ClimateGridHeatmap = lazy(() =>
  import("../components/methodology/MethodologyCharts").then((module) => ({
    default: module.ClimateGridHeatmap,
  })),
);

const TOC = [
  ["pipeline", copy.methodology.sections.pipeline],
  ["k", copy.methodology.sections.k],
  ["algorithms", copy.methodology.sections.algorithms],
  ["stability", copy.methodology.sections.stability],
  ["correlation", copy.methodology.sections.correlation],
  ["distributions", copy.methodology.sections.distributions],
  ["projection", copy.methodology.sections.projection],
  ["borderline", copy.methodology.sections.borderline],
  ["unusual", copy.methodology.sections.unusual],
  ["scoring", copy.methodology.sections.scoring],
  ["history", copy.methodology.sections.history],
  ["climate", copy.methodology.sections.climate],
] as const;

const WORKED_REQUEST = {
  interests: { beaches: 5, culture: 5 },
  n: 5,
  tolerance: 0.3,
} as const;

export default function MethodologyPage() {
  const metrics = useMetrics();
  const climateMetrics = useClimateMetrics();
  const borderline = useBorderline(10);
  const unusual = useUnusual(10);
  const worked = useRecommend(WORKED_REQUEST, true);

  const strongest = useMemo(() => {
    const correlation = metrics.data?.correlation;
    if (!correlation) return [];
    const pairs: Array<{ a: Rating; b: Rating; value: number }> = [];
    for (let row = 0; row < correlation.labels.length; row += 1) {
      for (let column = row + 1; column < correlation.labels.length; column += 1) {
        const a = correlation.labels[row];
        const b = correlation.labels[column];
        const value = correlation.matrix[row]?.[column];
        if (a && b && value !== undefined) pairs.push({ a, b, value });
      }
    }
    return pairs.sort((x, y) => Math.abs(y.value) - Math.abs(x.value)).slice(0, 4);
  }, [metrics.data]);

  const data = metrics.data;
  const climate = climateMetrics.data;
  const top = worked.data?.results[0];
  const finalAtK = data?.finalFeatureSet.rows.find((row) => row.k === 4);
  const exploratoryAtK = data?.exploratoryAllFeatures.rows.find((row) => row.k === 4);

  return (
    <>
      <Seo
        title={`${copy.methodology.eyebrow} — ${copy.meta.siteName}`}
        description={copy.methodology.description}
        path="/methodology"
      />

      <section className="border-b border-line bg-surface-2/35">
        <div className="container-page py-10 sm:py-14">
          <p className="text-[0.6875rem] font-extrabold tracking-[0.2em] text-brand uppercase">
            {copy.methodology.eyebrow}
          </p>
          <h1 className="text-balance mt-3 max-w-4xl text-4xl leading-[1.02] font-semibold sm:text-5xl">
            {copy.methodology.title}
          </h1>
          <p className="text-pretty mt-4 max-w-3xl text-[0.9375rem] leading-relaxed text-ink-soft">
            {copy.methodology.description}
          </p>
        </div>
      </section>

      <div className="container-page grid gap-10 py-10 xl:grid-cols-[13rem_minmax(0,1fr)] xl:gap-14">
        <aside className="hidden xl:block">
          <nav aria-label={copy.methodology.onThisPage} className="sticky top-24">
            <p className="text-[0.625rem] font-extrabold tracking-[0.18em] text-muted uppercase">
              {copy.methodology.onThisPage}
            </p>
            <ol className="mt-3 space-y-1 border-l border-line">
              {TOC.map(([id, label], index) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    className="block border-l-2 border-transparent py-1.5 pl-3 text-[0.75rem] font-semibold text-muted transition-colors hover:border-brand hover:text-ink"
                  >
                    <span className="mr-1.5 text-[0.625rem] tabular-nums opacity-60">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {label}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <div className="min-w-0 space-y-14">
          {metrics.isError ? <ErrorState onRetry={() => void metrics.refetch()} /> : null}

          <Section id="pipeline" index="01" title={copy.methodology.pipeline.title} body={copy.methodology.pipeline.body}>
            <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {copy.methodology.pipeline.steps.map((step, index) => (
                <li key={step.title} className="card p-4">
                  <span className="text-[0.625rem] font-extrabold tabular-nums text-brand">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3 className="mt-1.5 text-sm font-bold">{step.title}</h3>
                  <p className="mt-1 text-[0.75rem] leading-relaxed text-muted">{step.body}</p>
                </li>
              ))}
            </ol>
            <p className="mt-3 rounded-xl border border-accent/30 bg-accent-soft/50 px-3.5 py-2.5 text-[0.75rem] leading-relaxed font-semibold text-ink-soft">
              {copy.methodology.pipeline.note}
            </p>
          </Section>

          <Section id="k" index="02" title={copy.methodology.k.title} body={copy.methodology.k.body}>
            {!data ? (
              <Skeleton className="h-[340px] w-full" />
            ) : (
              <div className="grid gap-4 lg:grid-cols-[1fr_15rem]">
                <div className="card p-4 sm:p-5">
                  <Deferred minHeight={300}>
                    <Suspense fallback={<Skeleton className="h-[300px] w-full" />}>
                      <KSelectionChart
                        rows={data.finalFeatureSet.rows}
                        chosenK={data.kSelection.chosenK}
                      />
                    </Suspense>
                  </Deferred>
                </div>
                <dl className="grid grid-cols-2 gap-2 lg:grid-cols-1">
                  <Stat label={copy.methodology.k.chosen} value={`K = ${data.kSelection.chosenK}`} />
                  <Stat label={copy.methodology.k.silhouette} value={data.kSelection.chosenSilhouette.toFixed(3)} />
                  <Stat label={copy.methodology.k.davies} value={data.kSelection.chosenDaviesBouldin.toFixed(2)} />
                  <Stat
                    label={`${copy.methodology.k.best} · K=${data.kSelection.bestSilhouetteK}`}
                    value={data.kSelection.bestSilhouette.toFixed(3)}
                  />
                </dl>
              </div>
            )}
          </Section>

          <Section
            id="algorithms"
            index="03"
            title={copy.methodology.algorithms.title}
            body={copy.methodology.algorithms.body}
          >
            {!data || !finalAtK || !exploratoryAtK ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="card overflow-hidden">
                  <div className="border-b border-line px-4 py-3">
                    <h3 className="text-sm font-bold">{copy.methodology.algorithms.finalTitle}</h3>
                    <p className="text-[0.625rem] text-muted">{copy.methodology.algorithms.atK}</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[22rem] text-sm">
                      <thead>
                        <tr className="border-b border-line bg-surface-2/40">
                          {[
                            copy.methodology.algorithms.columns.model,
                            copy.methodology.algorithms.columns.silhouette,
                            copy.methodology.algorithms.columns.davies,
                          ].map((label) => (
                            <th key={label} scope="col" className="px-3 py-2 text-left text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase">
                              {label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-line bg-brand/5">
                          <th scope="row" className="px-3 py-2.5 text-left text-[0.75rem] font-bold">
                            {copy.methodology.algorithms.models.kmeans}
                            <span className="ml-2 chip border-brand/30 bg-brand/10 text-[0.5rem] text-brand">
                              {copy.methodology.k.chosen}
                            </span>
                          </th>
                          <td className="px-3 py-2.5 text-[0.75rem] font-bold tabular-nums">
                            {finalAtK.kmeansSilhouette.toFixed(3)}
                          </td>
                          <td className="px-3 py-2.5 text-[0.75rem] font-bold tabular-nums">
                            {finalAtK.kmeansDaviesBouldin.toFixed(3)}
                          </td>
                        </tr>
                        <tr className="border-b border-line last:border-0">
                          <th scope="row" className="px-3 py-2.5 text-left text-[0.75rem] font-bold">
                            {copy.methodology.algorithms.models.ward}
                          </th>
                          <td className="px-3 py-2.5 text-[0.75rem] tabular-nums">
                            {finalAtK.hierarchicalSilhouette.toFixed(3)}
                          </td>
                          <td className="px-3 py-2.5 text-[0.75rem] tabular-nums">
                            {finalAtK.hierarchicalDaviesBouldin.toFixed(3)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="card overflow-hidden">
                  <div className="border-b border-line px-4 py-3">
                    <h3 className="text-sm font-bold">{copy.methodology.algorithms.exploratoryTitle}</h3>
                    <p className="text-[0.625rem] text-muted">{copy.methodology.algorithms.note}</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[24rem] text-sm">
                      <thead>
                        <tr className="border-b border-line bg-surface-2/40">
                          {[
                            copy.methodology.algorithms.columns.model,
                            copy.methodology.algorithms.columns.silhouette,
                            copy.methodology.algorithms.columns.davies,
                            copy.methodology.algorithms.columns.bic,
                          ].map((label) => (
                            <th key={label} scope="col" className="px-3 py-2 text-left text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase">
                              {label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {[
                          {
                            model: copy.methodology.algorithms.models.kmeans,
                            silhouette: exploratoryAtK.kmeansSilhouette,
                            davies: exploratoryAtK.kmeansDaviesBouldin,
                            bic: "—",
                          },
                          {
                            model: copy.methodology.algorithms.models.ward,
                            silhouette: exploratoryAtK.hierarchicalSilhouette,
                            davies: exploratoryAtK.hierarchicalDaviesBouldin,
                            bic: "—",
                          },
                          {
                            model: copy.methodology.algorithms.models.gmm,
                            silhouette: exploratoryAtK.gmmSilhouette,
                            davies: exploratoryAtK.gmmDaviesBouldin,
                            bic: formatNumber(exploratoryAtK.gmmBic),
                          },
                        ].map((row) => (
                          <tr key={row.model} className="border-b border-line last:border-0">
                            <th scope="row" className="px-3 py-2.5 text-left text-[0.75rem] font-bold">
                              {row.model}
                            </th>
                            <td className="px-3 py-2.5 text-[0.75rem] tabular-nums">
                              {row.silhouette.toFixed(3)}
                            </td>
                            <td className="px-3 py-2.5 text-[0.75rem] tabular-nums">
                              {row.davies.toFixed(3)}
                            </td>
                            <td className="px-3 py-2.5 text-[0.75rem] tabular-nums">{row.bic}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </Section>

          <Section
            id="stability"
            index="04"
            title={copy.methodology.stability.title}
            body={copy.methodology.stability.body}
          >
            {!data ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <div className="grid gap-4 lg:grid-cols-[1fr_15rem]">
                <div className="card p-4 sm:p-5">
                  <Deferred minHeight={240}>
                    <Suspense fallback={<Skeleton className="h-[240px] w-full" />}>
                      <StabilityChart seeds={data.stability.seeds} scores={data.stability.scores} />
                    </Suspense>
                  </Deferred>
                </div>
                <dl className="grid grid-cols-2 gap-2 lg:grid-cols-1">
                  <Stat label={copy.methodology.stability.mean} value={data.stability.mean.toFixed(3)} />
                  <Stat label={copy.methodology.stability.worst} value={data.stability.worst.toFixed(3)} />
                  <Stat label={copy.methodology.stability.seedCount} value={`${data.stability.seeds.length}`} />
                  <Stat label={copy.methodology.stability.metricLabel} value={data.stability.metric} />
                </dl>
              </div>
            )}
          </Section>

          <Section
            id="correlation"
            index="05"
            title={copy.methodology.correlation.title}
            body={copy.methodology.correlation.body}
          >
            {!data ? (
              <Skeleton className="h-80 w-full" />
            ) : (
              <div className="grid gap-4 lg:grid-cols-[1fr_16rem]">
                <div className="card p-3 sm:p-4">
                  <Deferred minHeight={360}>
                    <Suspense fallback={<Skeleton className="h-[360px] w-full" />}>
                      <CorrelationHeatmap labels={data.correlation.labels} matrix={data.correlation.matrix} />
                    </Suspense>
                  </Deferred>
                </div>
                <div className="card p-4">
                  <h3 className="text-sm font-bold">{copy.methodology.correlation.together}</h3>
                  <ul className="mt-2 space-y-2">
                    {strongest.map((pair) => (
                      <li key={`${pair.a}-${pair.b}`} className="text-[0.75rem]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold capitalize">
                            {pair.a} × {pair.b}
                          </span>
                          <span
                            className="font-extrabold tabular-nums"
                            style={{ color: pair.value >= 0 ? "var(--brand)" : "var(--type-lively)" }}
                          >
                            {pair.value.toFixed(2)}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-3">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.abs(pair.value) * 100}%`,
                              backgroundColor: pair.value >= 0 ? "var(--brand)" : "var(--type-lively)",
                            }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </Section>

          <Section
            id="distributions"
            index="06"
            title={copy.methodology.distributions.title}
            body={copy.methodology.distributions.body}
          >
            {!data ? (
              <Skeleton className="h-80 w-full" />
            ) : (
              <div className="card p-4 sm:p-5">
                <Deferred minHeight={320}>
                  <Suspense fallback={<Skeleton className="h-[320px] w-full" />}>
                    <DistributionChart distributions={data.ratingDistributions} />
                  </Suspense>
                </Deferred>
              </div>
            )}
          </Section>

          <Section id="projection" index="07" title={copy.methodology.projection.title}>
            {!data ? (
              <Skeleton className="h-28 w-full" />
            ) : (
              <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="max-w-2xl">
                  <p className="text-sm leading-relaxed text-ink-soft">
                    {copy.methodology.projection.body(
                      data.pca.explainedVariance2d[0] ?? 0,
                      data.pca.explainedVariance2d[1] ?? 0,
                    )}
                  </p>
                </div>
                <ButtonLink to="/explore" variant="secondary" size="sm">
                  {copy.methodology.projection.open}
                </ButtonLink>
              </div>
            )}
          </Section>

          <Section
            id="borderline"
            index="08"
            title={copy.methodology.borderline.title}
            body={copy.methodology.borderline.body}
          >
            {borderline.isError ? (
              <ErrorState onRetry={() => void borderline.refetch()} />
            ) : !borderline.data ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <div className="card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[26rem] text-sm" aria-label={copy.methodology.borderline.aria}>
                    <thead>
                      <tr className="border-b border-line bg-surface-2/40">
                        {[copy.methodology.borderline.city, copy.methodology.borderline.type, copy.methodology.borderline.margin].map((label) => (
                          <th key={label} scope="col" className="px-3 py-2 text-left text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase">
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {borderline.data.items.map((city) => (
                        <tr key={city.id} className="border-b border-line last:border-0">
                          <th scope="row" className="px-3 py-2 text-left text-[0.75rem] font-bold">
                            <Link to={`/explore?city=${encodeURIComponent(city.id)}`} className="hover:text-brand hover:underline">
                              {city.city}
                            </Link>
                            <span className="ml-1.5 font-normal text-muted">{city.country}</span>
                          </th>
                          <td className="px-3 py-2">
                            <span className="inline-flex items-center gap-1.5 text-[0.6875rem] font-bold" style={{ color: typeColor(city.typeId) }}>
                              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: typeColor(city.typeId) }} />
                              {city.typeName}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-[0.75rem] font-bold tabular-nums">{city.margin.toFixed(3)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </Section>

          <Section
            id="unusual"
            index="09"
            title={copy.methodology.unusual.title}
            body={copy.methodology.unusual.body}
          >
            {unusual.isError ? (
              <ErrorState onRetry={() => void unusual.refetch()} />
            ) : !unusual.data ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <div className="card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[26rem] text-sm" aria-label={copy.methodology.unusual.aria}>
                    <thead>
                      <tr className="border-b border-line bg-surface-2/40">
                        {[copy.methodology.unusual.city, copy.methodology.unusual.type, copy.methodology.unusual.score].map((label) => (
                          <th key={label} scope="col" className="px-3 py-2 text-left text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase">
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {unusual.data.items.map((city) => (
                        <tr key={city.id} className="border-b border-line last:border-0">
                          <th scope="row" className="px-3 py-2 text-left text-[0.75rem] font-bold">
                            <Link to={`/explore?city=${encodeURIComponent(city.id)}`} className="hover:text-brand hover:underline">
                              {city.city}
                            </Link>
                            <span className="ml-1.5 font-normal text-muted">{city.country}</span>
                          </th>
                          <td className="px-3 py-2">
                            <span className="inline-flex items-center gap-1.5 text-[0.6875rem] font-bold" style={{ color: typeColor(city.typeId) }}>
                              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: typeColor(city.typeId) }} />
                              {city.typeName}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-[0.75rem] font-bold tabular-nums">{city.unusual.toFixed(3)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </Section>

          <Section
            id="scoring"
            index="10"
            title={copy.methodology.scoring.title}
            body={copy.methodology.scoring.body}
          >
            <div className="grid gap-3 md:grid-cols-2">
              <div className="card p-5">
                <h3 className="text-base font-semibold">{copy.methodology.scoring.stage1}</h3>
                <p className="mt-2 text-[0.8125rem] leading-relaxed text-muted">
                  {copy.methodology.scoring.stage1Body}
                </p>
              </div>
              <div className="card p-5">
                <h3 className="text-base font-semibold">{copy.methodology.scoring.stage2}</h3>
                <p className="mt-2 text-[0.8125rem] leading-relaxed text-muted">
                  {copy.methodology.scoring.stage2Body}
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.1fr]">
              <div className="card p-5">
                <h3 className="text-sm font-bold">{copy.methodology.scoring.typeQualities}</h3>
                <p className="mt-1 text-[0.6875rem] text-muted">{copy.methodology.scoring.workedBody}</p>
                {!worked.data ? (
                  <Skeleton className="mt-3 h-36 w-full" />
                ) : (
                  <ul className="mt-3 space-y-2">
                    {worked.data.typeQualities.map((quality) => (
                      <li key={quality.id} className="grid grid-cols-[1fr_3.5rem] items-center gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: typeColor(quality.id) }} />
                            <span className="text-[0.6875rem] font-semibold">{quality.name}</span>
                            {quality.chosen ? (
                              <span className="chip border-brand/30 bg-brand/10 text-[0.5rem] text-brand">
                                {copy.recommend.explanation.chosen}
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-3">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(100, (quality.quality / Math.max(...worked.data!.typeQualities.map((item) => item.quality), 0.001)) * 100)}%`,
                                backgroundColor: typeColor(quality.id),
                                opacity: quality.chosen ? 1 : 0.4,
                              }}
                            />
                          </div>
                        </div>
                        <span className="text-right text-[0.6875rem] font-extrabold tabular-nums">
                          {quality.quality.toFixed(2)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold">{copy.methodology.scoring.topResult}</h3>
                    <p className="text-[0.6875rem] text-muted">{copy.methodology.scoring.liveNote}</p>
                  </div>
                  {top ? <span className="chip bg-surface-2">{top.score.toFixed(2)}</span> : null}
                </div>
                {!top ? (
                  <Skeleton className="mt-3 h-40 w-full" />
                ) : (
                  <div className="mt-3">
                    <p className="font-display text-xl font-semibold">
                      {top.city}
                      <span className="ml-2 text-xs font-sans font-semibold text-muted">{top.country}</span>
                    </p>
                    <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_10rem] sm:items-center">
                      <ScoreBreakdown breakdown={top.breakdown} month={undefined} />
                      <CityRadar ratings={top.ratings} wishes={WORKED_REQUEST.interests} cityName={top.city} height={170} />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </Section>

          <Section id="history" index="11" title={copy.methodology.history.title} body={copy.methodology.history.body}>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="card border-brand/40 p-5">
                <span className="chip border-brand/40 bg-brand/10 text-brand">{copy.methodology.history.shipped}</span>
                <p className="mt-3 text-[0.8125rem] leading-relaxed text-ink-soft">
                  {copy.methodology.history.shippedBody}
                </p>
              </div>
              <div className="card p-5">
                <span className="chip bg-surface-2 text-muted">{copy.methodology.history.superseded}</span>
                <p className="mt-3 text-[0.8125rem] leading-relaxed text-muted">
                  {copy.methodology.history.supersededBody}
                </p>
              </div>
            </div>
            <div className="card mt-3 flex flex-wrap items-center justify-between gap-3 p-5">
              <div>
                <h3 className="text-sm font-bold">{copy.methodology.history.parity}</h3>
                <p className="mt-1 max-w-xl text-[0.75rem] leading-relaxed text-muted">
                  {copy.methodology.history.parityBody}
                </p>
              </div>
              <ButtonLink to="/recommend" size="sm">
                {copy.nav.cta}
              </ButtonLink>
            </div>
          </Section>

          <Section
            id="climate"
            index="12"
            title={copy.methodology.climate.title}
            body={copy.methodology.climate.body}
          >
            {climateMetrics.isError ? (
              <ErrorState onRetry={() => void climateMetrics.refetch()} />
            ) : !climate ? (
              <Skeleton className="h-80 w-full" />
            ) : (
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="card p-5">
                    <h3 className="text-sm font-bold">
                      {copy.methodology.climate.compactTitle}
                    </h3>
                    <p className="mt-1.5 text-[0.75rem] leading-relaxed text-muted">
                      {copy.methodology.climate.compactBody}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1">
                      {climate.featureSets.compactSix.features.map((feature) => (
                        <span key={feature} className="chip bg-surface-2 text-[0.625rem]">
                          {feature}
                        </span>
                      ))}
                    </div>
                    <p className="mt-3 text-[0.6875rem] font-semibold text-muted">
                      {copy.methodology.climate.featureLabel}:{" "}
                      {climate.featureSets.compactFour.features.join(", ")}
                    </p>
                  </div>
                  <div className="card p-5">
                    <h3 className="text-sm font-bold">{copy.methodology.climate.rawTitle}</h3>
                    <p className="mt-1.5 text-[0.75rem] leading-relaxed text-muted">
                      {copy.methodology.climate.rawBody}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1">
                      {climate.featureSets.rawCurves.features.map((feature) => (
                        <span key={feature} className="chip bg-surface-2 text-[0.625rem]">
                          {feature}
                        </span>
                      ))}
                    </div>
                    <p className="mt-3 text-[0.6875rem] font-semibold text-muted">
                      {copy.methodology.climate.kmeans}: K ={" "}
                      {climate.featureSetComparison.compactFour.bestK} ·{" "}
                      {copy.methodology.climate.silhouette}{" "}
                      {climate.featureSetComparison.compactFour.silhouette.toFixed(3)} ·{" "}
                      {copy.methodology.climate.rawCurves}: K ={" "}
                      {climate.featureSetComparison.rawCurves.bestK} ·{" "}
                      {climate.featureSetComparison.rawCurves.silhouette.toFixed(3)}
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 lg:grid-cols-[1fr_15rem]">
                  <div className="card p-4 sm:p-5">
                    <h3 className="text-sm font-bold">
                      {copy.methodology.climate.comparisonTitle}
                    </h3>
                    <p className="mt-1 text-[0.6875rem] leading-relaxed text-muted">
                      {copy.methodology.climate.comparisonBody}
                    </p>
                    <Deferred minHeight={280}>
                      <Suspense fallback={<Skeleton className="h-[280px] w-full" />}>
                        <ClimateComparisonChart rows={climate.kmeansWard} />
                      </Suspense>
                    </Deferred>
                  </div>
                  <dl className="grid grid-cols-2 gap-2 lg:grid-cols-1">
                    <Stat
                      label={copy.methodology.climate.chosenParams}
                      value={`${climate.chosen.eps} / ${climate.chosen.minSamples}`}
                    />
                    <Stat
                      label={copy.methodology.climate.clusters}
                      value={String(climate.chosen.clusters)}
                    />
                    <Stat
                      label={copy.methodology.climate.noise}
                      value={`${climate.chosen.noise} (${formatShare(
                        climate.chosen.noiseShare,
                      )})`}
                    />
                    <Stat
                      label={copy.methodology.climate.largest}
                      value={formatShare(climate.chosen.largestShare)}
                    />
                    <Stat
                      label={copy.methodology.climate.silhouette}
                      value={climate.chosen.silhouette.toFixed(3)}
                    />
                    <Stat
                      label={copy.methodology.climate.stability}
                      value={climate.stability.mean.toFixed(3)}
                    />
                  </dl>
                </div>

                <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
                  <div className="card p-4 sm:p-5">
                    <h3 className="text-sm font-bold">
                      {copy.methodology.climate.kdistanceTitle}
                    </h3>
                    <p className="mt-1 text-[0.6875rem] leading-relaxed text-muted">
                      {copy.methodology.climate.kdistanceBody(
                        climate.kDistance.minSamples,
                      )}
                    </p>
                    <Deferred minHeight={260}>
                      <Suspense fallback={<Skeleton className="h-[260px] w-full" />}>
                        <ClimateKDistanceChart
                          distances={climate.kDistance.distances}
                          minSamples={climate.kDistance.minSamples}
                        />
                      </Suspense>
                    </Deferred>
                  </div>
                  <div className="card p-5">
                    <h3 className="text-sm font-bold">
                      {copy.methodology.climate.stability}
                    </h3>
                    <p className="mt-1 text-[0.6875rem] leading-relaxed text-muted">
                      {copy.methodology.climate.stabilityBody}
                    </p>
                    <dl className="mt-4 space-y-2">
                      <Stat
                        label={copy.methodology.climate.stability}
                        value={climate.stability.mean.toFixed(3)}
                      />
                      <Stat
                        label={copy.methodology.climate.worst}
                        value={climate.stability.worst.toFixed(3)}
                      />
                      <Stat
                        label={copy.methodology.climate.subsamples}
                        value={String(climate.stability.subsamples)}
                      />
                    </dl>
                  </div>
                </div>

                <div className="card p-4 sm:p-5">
                  <h3 className="text-sm font-bold">{copy.methodology.climate.gridTitle}</h3>
                  <p className="mt-1 text-[0.6875rem] leading-relaxed text-muted">
                    {copy.methodology.climate.gridBody}
                  </p>
                  <div className="mt-3">
                    <ClimateGridHeatmap
                      rows={climate.dbscanGrid}
                      chosen={climate.chosen}
                    />
                  </div>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="card p-5">
                    <h3 className="text-sm font-bold">
                      {copy.methodology.climate.fallbacksTitle}
                    </h3>
                    <p className="mt-1 text-[0.6875rem] leading-relaxed text-muted">
                      {copy.methodology.climate.fallbacksBody}
                    </p>
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full min-w-[24rem] text-sm">
                        <thead>
                          <tr className="border-b border-line">
                            {[
                              copy.methodology.climate.attempt,
                              copy.methodology.climate.passing,
                              copy.methodology.climate.bestPassing,
                            ].map((label) => (
                              <th
                                key={label}
                                scope="col"
                                className="px-2 py-2 text-left text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase"
                              >
                                {label}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {climate.attempts.map((attempt) => (
                            <tr key={attempt.name} className="border-b border-line last:border-0">
                              <th scope="row" className="px-2 py-2 text-left text-[0.6875rem] font-bold">
                                {attempt.name}
                                <span className="mt-0.5 block text-[0.625rem] font-normal text-muted">
                                  {attempt.features.length} {copy.climate.features.toLowerCase()}
                                </span>
                              </th>
                              <td className="px-2 py-2 text-[0.75rem] font-extrabold tabular-nums">
                                {attempt.passing}
                              </td>
                              <td className="px-2 py-2 text-[0.6875rem] font-semibold tabular-nums">
                                {attempt.bestPassing
                                  ? `eps ${attempt.bestPassing.eps} · min ${attempt.bestPassing.minSamples}`
                                  : copy.methodology.climate.none}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="card p-5">
                    <h3 className="text-sm font-bold">{copy.methodology.climate.whyTitle}</h3>
                    <p className="mt-1.5 text-[0.75rem] leading-relaxed text-muted">
                      {copy.methodology.climate.whyBody}
                    </p>
                    <dl className="mt-4 grid grid-cols-2 gap-2">
                      <Stat
                        label={copy.methodology.climate.chiSquare}
                        value={climate.crosstab.chiSquare.toFixed(2)}
                      />
                      <Stat
                        label={copy.methodology.climate.pValue}
                        value={climate.crosstab.pValue.toExponential(2)}
                      />
                    </dl>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <ButtonLink to="/climate" variant="secondary" size="sm">
                        {copy.nav.climate}
                      </ButtonLink>
                    </div>
                    <p className="mt-4 border-t border-line pt-3 text-[0.6875rem] leading-relaxed text-muted">
                      {copy.methodology.climate.limitsBody}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </Section>

          {data ? (
            <p className="border-t border-line pt-4 text-[0.625rem] leading-relaxed text-muted">
              {copy.methodology.algorithms.footnote(
                data.sklearnVersion,
                data.pythonVersion,
                data.seed,
              )}
            </p>
          ) : null}
        </div>
      </div>
    </>
  );
}

function Section({
  id,
  index,
  title,
  body,
  children,
}: {
  id: string;
  index: string;
  title: string;
  body?: string;
  children?: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24">
      <div className="flex items-baseline gap-3">
        <span className="font-display text-sm font-semibold text-brand/60 tabular-nums">{index}</span>
        <h2 className="text-balance text-2xl leading-tight font-semibold sm:text-[1.75rem]">
          {title}
        </h2>
      </div>
      {body ? (
        <p className="text-pretty mt-2.5 max-w-3xl text-[0.875rem] leading-relaxed text-ink-soft">
          {body}
        </p>
      ) : null}
      {children ? <div className="mt-5">{children}</div> : null}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card px-3.5 py-3">
      <dt className="text-[0.5625rem] leading-snug font-extrabold tracking-wide text-muted uppercase">
        {label}
      </dt>
      <dd className="mt-1 font-display text-lg leading-none font-semibold">{value}</dd>
    </div>
  );
}
