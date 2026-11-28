import { Link } from "react-router-dom";
import { useClimate, useClimateMetrics } from "../hooks/useApi";
import { copy } from "../i18n";
import { Seo } from "../hooks/useSeo";
import { climateColor, formatShare } from "../lib/format";
import { ButtonLink } from "../components/ui/Button";
import { Skeleton } from "../components/ui/Skeleton";
import { ErrorState } from "../components/ui/States";
import { ClimateCurves } from "../components/climate/ClimateCurves";
import { ClimateHeatmap } from "../components/climate/ClimateHeatmap";
import { CrosstabTable } from "../components/climate/CrosstabTable";

export default function ClimatePage() {
  const climate = useClimate();
  const metrics = useClimateMetrics();
  const overview = climate.data;
  const chosen = metrics.data?.chosen;

  return (
    <>
      <Seo
        title={`${copy.climate.eyebrow} — ${copy.meta.siteName}`}
        description={copy.climate.description}
        path="/climate"
      />

      <section className="border-b border-line bg-surface-2/35">
        <div className="container-page py-10 sm:py-14">
          <p className="text-[0.6875rem] font-extrabold tracking-[0.2em] text-brand uppercase">
            {copy.climate.eyebrow}
          </p>
          <h1 className="text-balance mt-3 max-w-4xl text-4xl leading-[1.02] font-semibold sm:text-5xl">
            {copy.climate.title}
          </h1>
          <p className="text-pretty mt-4 max-w-3xl text-[0.9375rem] leading-relaxed text-ink-soft">
            {copy.climate.description}
          </p>
          <p className="mt-3 max-w-3xl rounded-xl border border-accent/30 bg-accent-soft/50 px-3.5 py-2.5 text-[0.75rem] leading-relaxed font-semibold text-ink-soft">
            {copy.climate.modelNote}
          </p>
        </div>
      </section>

      <section className="container-page py-10 sm:py-14">
        {climate.isError ? (
          <ErrorState onRetry={() => void climate.refetch()} />
        ) : !overview ? (
          <div className="space-y-6" aria-busy="true" aria-label={copy.climate.loadingAria}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-64 w-full rounded-2xl" />
              ))}
            </div>
            <Skeleton className="h-80 w-full rounded-2xl" />
          </div>
        ) : overview.clusters.length === 0 ? (
          <div className="card p-8 text-center">
            <h2 className="text-xl font-semibold">{copy.climate.emptyTitle}</h2>
            <p className="mt-2 text-sm text-muted">{copy.climate.emptyBody}</p>
          </div>
        ) : (
          <div className="space-y-12">
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              <Stat label={copy.climate.algorithm} value={overview.algorithm} />
              <Stat
                label={copy.climate.params}
                value={`${overview.params.eps} / ${overview.params.minSamples}`}
              />
              <Stat label={copy.climate.clusterCount} value={String(overview.clusters.length)} />
              <Stat label={copy.climate.noiseShare} value={formatShare(overview.noise.share)} />
              <Stat
                label={copy.climate.silhouette}
                value={chosen ? chosen.silhouette.toFixed(3) : copy.common.notSet}
              />
              <Stat
                label={copy.climate.stability}
                value={
                  metrics.data ? metrics.data.stability.mean.toFixed(3) : copy.common.notSet
                }
              />
            </dl>

            <section aria-labelledby="climate-curves">
              <div className="max-w-3xl">
                <h2 id="climate-curves" className="text-2xl font-semibold sm:text-3xl">
                  {copy.climate.curvesTitle}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                  {copy.climate.curvesBody}
                </p>
              </div>
              <div className="mt-5">
                <ClimateCurves clusters={overview.clusters} />
              </div>
            </section>

            <section aria-labelledby="climate-heatmap">
              <div className="max-w-3xl">
                <h2 id="climate-heatmap" className="text-2xl font-semibold sm:text-3xl">
                  {copy.climate.heatmapTitle}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                  {copy.climate.heatmapBody}
                </p>
              </div>
              <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_18rem]">
                <ClimateHeatmap clusters={overview.clusters} />
                <aside className="card flex flex-col justify-between gap-4 p-5">
                  <div>
                    <p className="text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase">
                      {copy.climate.noiseTitle}
                    </p>
                    <p className="mt-1 text-3xl font-semibold tabular-nums">
                      {overview.noise.size}
                    </p>
                    <p className="text-[0.6875rem] font-semibold text-muted">
                      {formatShare(overview.noise.share)} · {copy.common.cities}
                    </p>
                    <p className="mt-2 text-[0.75rem] leading-relaxed text-ink-soft">
                      {copy.climate.noiseBody(overview.noise.size)}
                    </p>
                  </div>
                  <div className="max-h-48 overflow-y-auto">
                    <div className="flex flex-wrap gap-1">
                      {overview.noise.cities.map((city) => (
                        <Link
                          key={city.id}
                          to={`/explore?city=${encodeURIComponent(city.id)}`}
                          className="chip bg-surface-2 text-[0.625rem] hover:text-brand"
                        >
                          {city.city}
                        </Link>
                      ))}
                    </div>
                  </div>
                </aside>
              </div>
            </section>

            <section aria-labelledby="climate-typical">
              <div className="max-w-3xl">
                <h2 id="climate-typical" className="text-2xl font-semibold sm:text-3xl">
                  {copy.climate.typicalTitle}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                  {copy.climate.typicalBody}
                </p>
              </div>
              <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {overview.clusters.map((cluster) => (
                  <article key={cluster.id} className="card p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-semibold">{cluster.name}</h3>
                        <p className="mt-0.5 text-[0.6875rem] font-semibold text-muted">
                          {cluster.size} {copy.common.cities} · {formatShare(cluster.share)}
                        </p>
                      </div>
                      <span
                        aria-hidden="true"
                        className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: climateColor(cluster.id) }}
                      />
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-[0.6875rem]">
                      <div className="rounded-lg bg-surface-2 px-2.5 py-1.5">
                        <dt className="font-semibold text-muted">{copy.climate.mean}</dt>
                        <dd className="font-extrabold tabular-nums">
                          {cluster.avgMean.toFixed(1)} °C
                        </dd>
                      </div>
                      <div className="rounded-lg bg-surface-2 px-2.5 py-1.5">
                        <dt className="font-semibold text-muted">{copy.climate.seasonality}</dt>
                        <dd className="font-extrabold tabular-nums">
                          {cluster.avgRange.toFixed(1)} °C
                        </dd>
                      </div>
                    </dl>
                    <ul className="mt-3 flex flex-wrap gap-1">
                      {cluster.typicalCities.map((city) => (
                        <li key={city.id}>
                          <Link
                            to={`/explore?city=${encodeURIComponent(city.id)}`}
                            className="chip bg-surface-2 text-[0.625rem] hover:text-brand"
                          >
                            {city.city}
                            <span className="ml-1 font-normal text-muted">{city.country}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            </section>

            <section aria-labelledby="climate-crosstab">
              <div className="max-w-3xl">
                <h2 id="climate-crosstab" className="text-2xl font-semibold sm:text-3xl">
                  {copy.climate.crosstabTitle}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                  {copy.climate.crosstabBody}
                </p>
              </div>
              <div className="mt-5">
                <CrosstabTable
                  crosstab={overview.crosstab}
                  clusters={overview.clusters}
                  noiseName={copy.climate.noiseLabel}
                />
              </div>
            </section>

            <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
              <p className="max-w-2xl text-sm leading-relaxed text-ink-soft">
                {copy.climate.seasonalityBody} {copy.climate.bestMonthsBody}
              </p>
              <ButtonLink to="/methodology" variant="secondary" size="sm">
                {copy.climate.openMethodology}
              </ButtonLink>
            </div>
          </div>
        )}
      </section>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2">
      <dt className="text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase">
        {label}
      </dt>
      <dd className="mt-0.5 text-[0.8125rem] font-bold tabular-nums">{value}</dd>
    </div>
  );
}
