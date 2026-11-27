import { Link } from "react-router-dom";
import { CITY_TYPES, type CityTypeProfile } from "@travelmind/shared";
import { copy } from "../i18n";
import { useMeta, useMetrics, useProjection, useTypes } from "../hooks/useApi";
import { Seo } from "../hooks/useSeo";
import { Reveal } from "../components/Reveal";
import { ButtonLink } from "../components/ui/Button";
import { SectionHeading } from "../components/ui/SectionHeading";
import { CityConstellation } from "../components/landing/CityConstellation";
import { MiniCurve } from "../components/landing/MiniCurve";
import { formatNumber, formatShare } from "../lib/format";
import { Skeleton } from "../components/ui/Skeleton";

export default function LandingPage() {
  const meta = useMeta();
  const projection = useProjection();
  const types = useTypes();
  const metrics = useMetrics();

  const stats = meta.data?.stats;

  return (
    <>
      <Seo title={copy.meta.title} description={copy.meta.description} path="/" />

      <section className="relative overflow-hidden border-b border-line">
        <div
          aria-hidden="true"
          className="grid-paper pointer-events-none absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent_88%)]"
        />
        <div className="container-page relative grid gap-12 pt-14 pb-16 lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:gap-14 lg:pt-20 lg:pb-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1.5 text-[0.6875rem] font-extrabold tracking-[0.16em] text-brand uppercase backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
              {copy.landing.eyebrow}
            </span>
            <h1 className="text-balance mt-6 text-[2.85rem] leading-[0.97] font-semibold sm:text-6xl lg:text-[4.5rem]">
              {copy.landing.titleBefore}{" "}
              <em className="font-display font-light text-brand italic">{copy.landing.titleAccent}</em>{" "}
              {copy.landing.titleAfter}
            </h1>
            <p className="text-pretty mt-6 max-w-xl text-[1.0625rem] leading-relaxed text-ink-soft">
              {copy.landing.description}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <ButtonLink to="/recommend">
                {copy.landing.ctaPrimary}
                <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" aria-hidden="true">
                  <path
                    d="M4 10h12m-4.5-4.5L16 10l-4.5 4.5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </ButtonLink>
              <ButtonLink to="/methodology" variant="secondary">
                {copy.landing.ctaSecondary}
              </ButtonLink>
            </div>
            <p className="mt-5 flex items-center gap-2 text-xs font-semibold text-muted">
              <svg viewBox="0 0 20 20" className="h-4 w-4 text-brand" fill="none" aria-hidden="true">
                <path
                  d="m5 10 3.2 3.2L15 6.5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.4" />
              </svg>
              {copy.landing.trust}
            </p>
          </div>

          <div className="lg:pl-4">
            <CityConstellation
              points={projection.data?.points}
              loading={projection.isLoading}
            />
          </div>
        </div>

        <div className="container-page relative pb-10">
          <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-surface/85 backdrop-blur sm:grid-cols-4">
            <Stat
              label={copy.landing.stats.cities}
              value={stats ? formatNumber(stats.cities) : null}
              loading={meta.isLoading}
            />
            <Stat
              label={copy.landing.stats.countries}
              value={stats ? formatNumber(stats.countries) : null}
              loading={meta.isLoading}
            />
            <Stat
              label={copy.landing.stats.ratings}
              value={meta.data ? String(meta.data.ratings.length) : null}
              loading={meta.isLoading}
            />
            <Stat
              label={copy.landing.stats.types}
              value={meta.data ? String(meta.data.types.length) : null}
              loading={meta.isLoading}
            />
          </dl>
        </div>
      </section>

      <section className="container-page py-20 sm:py-28">
        <Reveal>
          <SectionHeading
            eyebrow={copy.landing.steps.eyebrow}
            title={copy.landing.steps.title}
            description={copy.landing.steps.body}
          />
        </Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {copy.landing.steps.items.map((step, index) => (
            <Reveal key={step.number} delay={index * 90}>
              <article className="card relative h-full overflow-hidden p-6 sm:p-7">
                <span className="font-display text-5xl leading-none font-light text-brand/25">
                  {step.number}
                </span>
                <h3 className="mt-5 text-xl font-semibold">{step.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">{step.body}</p>
                {index < 2 ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-7 right-6 hidden h-px w-10 bg-line md:block"
                  />
                ) : null}
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-surface-2/45">
        <div className="container-page py-20 sm:py-28">
          <Reveal>
            <SectionHeading
              eyebrow={copy.landing.types.eyebrow}
              title={copy.landing.types.title}
              description={copy.landing.types.body}
              action={
                <ButtonLink to="/types" variant="secondary">
                  {copy.landing.types.cta}
                </ButtonLink>
              }
            />
          </Reveal>

          <div className="mt-12 grid gap-4 sm:grid-cols-2">
            {types.isLoading
              ? CITY_TYPES.map((type) => (
                  <div key={type.id} className="card p-6">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="mt-4 h-7 w-3/4" />
                    <Skeleton className="mt-3 h-3 w-full" />
                    <Skeleton className="mt-2 h-3 w-4/5" />
                  </div>
                ))
              : types.data?.types.map((type, index) => (
                  <Reveal key={type.id} delay={index * 70}>
                    <TypePreview type={type} />
                  </Reveal>
                ))}
          </div>
        </div>
      </section>

      <section className="container-page py-20 sm:py-28">
        <div className="grid gap-10 lg:grid-cols-[1fr_0.95fr] lg:items-center lg:gap-16">
          <Reveal>
            <div>
              <p className="mb-3 text-[0.6875rem] font-extrabold tracking-[0.2em] text-brand uppercase">
                {copy.landing.model.eyebrow}
              </p>
              <h2 className="text-balance text-3xl leading-[1.05] font-semibold sm:text-4xl lg:text-[2.75rem]">
                {copy.landing.model.title}
              </h2>
              <p className="text-pretty mt-5 max-w-xl text-[0.9375rem] leading-relaxed text-ink-soft">
                {copy.landing.model.body}
              </p>
              <div className="mt-7">
                <ButtonLink to="/methodology" variant="secondary">
                  {copy.landing.model.cta}
                </ButtonLink>
              </div>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <div className="card overflow-hidden">
              <div className="grid grid-cols-2 divide-x divide-y divide-line border-b border-line">
                <ModelStat
                  label={copy.landing.model.stats.silhouette}
                  value={metrics.data ? metrics.data.kSelection.chosenSilhouette.toFixed(3) : null}
                  loading={metrics.isLoading}
                />
                <ModelStat
                  label={copy.landing.model.stats.ari}
                  value={metrics.data ? metrics.data.stability.mean.toFixed(3) : null}
                  loading={metrics.isLoading}
                />
                <ModelStat
                  label={copy.landing.model.stats.golden}
                  value={meta.data ? String(meta.data.model.goldenCases) : null}
                  loading={meta.isLoading}
                />
                <ModelStat
                  label={copy.landing.model.stats.features}
                  value={meta.data ? String(meta.data.model.features.length) : null}
                  loading={meta.isLoading}
                />
              </div>
              <div className="p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[0.6875rem] font-extrabold tracking-[0.16em] text-muted uppercase">
                    {copy.methodology.k.silhouette}
                  </p>
                  <span className="chip bg-surface-2">K = 4</span>
                </div>
                <div className="mt-3">
                  {metrics.data ? (
                    <MiniCurve
                      values={metrics.data.finalFeatureSet.rows.map((row) => ({
                        k: row.k,
                        value: row.kmeansSilhouette,
                      }))}
                      chosenK={metrics.data.kSelection.chosenK}
                    />
                  ) : (
                    <Skeleton className="h-20 w-full" />
                  )}
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-muted">
                  {copy.methodology.k.body}
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="container-page pb-20 sm:pb-28">
        <Reveal>
          <div className="relative overflow-hidden rounded-[1.75rem] bg-brand px-6 py-12 text-on-brand sm:px-10 sm:py-14 lg:px-14">
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-[0.14]"
              style={{
                backgroundImage:
                  "radial-gradient(currentColor 1px, transparent 1px)",
                backgroundSize: "22px 22px",
              }}
            />
            <div className="relative grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
              <div>
                <p className="text-[0.6875rem] font-extrabold tracking-[0.2em] uppercase opacity-75">
                  {copy.landing.ctaBand.eyebrow}
                </p>
                <h2 className="text-balance mt-3 text-3xl leading-[1.02] font-semibold sm:text-4xl lg:text-[2.9rem]">
                  {copy.landing.ctaBand.title}
                </h2>
                <p className="mt-4 max-w-xl text-sm leading-relaxed opacity-80">
                  {copy.landing.ctaBand.body}
                </p>
              </div>
              <div className="flex lg:justify-end">
                <Link
                  to="/recommend"
                  className="btn bg-on-brand text-brand hover:bg-on-brand/90"
                >
                  {copy.landing.ctaBand.cta}
                  <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" aria-hidden="true">
                    <path
                      d="M4 10h12m-4.5-4.5L16 10l-4.5 4.5"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}

function Stat({
  label,
  value,
  loading,
}: {
  label: string;
  value: string | null;
  loading: boolean;
}) {
  return (
    <div className="border-line px-5 py-4 not-last:border-r sm:px-6 sm:py-5 [&:nth-child(-n+2)]:border-b sm:[&:nth-child(-n+2)]:border-b-0">
      {loading || value === null ? (
        <Skeleton className="h-8 w-16" />
      ) : (
        <dd className="font-display text-2xl leading-none font-semibold sm:text-[1.75rem]">{value}</dd>
      )}
      <dt className="mt-1.5 text-[0.6875rem] font-bold tracking-wide text-muted uppercase">{label}</dt>
    </div>
  );
}

function ModelStat({
  label,
  value,
  loading,
}: {
  label: string;
  value: string | null;
  loading: boolean;
}) {
  return (
    <div className="p-5 sm:p-6">
      {loading || value === null ? (
        <Skeleton className="h-8 w-20" />
      ) : (
        <p className="font-display text-3xl leading-none font-semibold">{value}</p>
      )}
      <p className="mt-2 text-[0.6875rem] leading-snug font-bold tracking-wide text-muted uppercase">
        {label}
      </p>
    </div>
  );
}

function TypePreview({ type }: { type: CityTypeProfile }) {
  const meta = CITY_TYPES.find((item) => item.id === type.id);
  if (!meta) return null;
  const budget =
    type.averageBudgetNum < 0.5
      ? "Budget"
      : type.averageBudgetNum < 1.5
        ? "Mid-range"
        : "Luxury";
  return (
    <article className="card group h-full p-6 transition-transform duration-300 hover:-translate-y-0.5">
      <div className="flex items-center justify-between gap-3">
        <span
          className="inline-flex items-center gap-2 text-[0.6875rem] font-extrabold tracking-[0.14em] uppercase"
          style={{ color: meta.color }}
        >
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: meta.color }}
          />
          {meta.tagline}
        </span>
        <span className="text-xs font-bold text-muted">{formatShare(type.share)}</span>
      </div>
      <h3 className="mt-4 text-2xl leading-tight font-semibold">{meta.shortName}</h3>
      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted">{meta.description}</p>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <span className="chip bg-surface-2">{copy.landing.types.size(type.size)}</span>
        <span className="chip bg-surface-2">
          {copy.types.budget}: {budget}
        </span>
      </div>
      <div className="mt-5 border-t border-line pt-4">
        <p className="text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
          {copy.types.typical}
        </p>
        <p className="mt-1.5 text-sm font-semibold text-ink-soft">
          {type.typicalCities.slice(0, 3).map((city) => city.city).join(" · ")}
        </p>
      </div>
    </article>
  );
}
