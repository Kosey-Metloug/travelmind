import { copy } from "../i18n";
import { Seo } from "../hooks/useSeo";
import { useMetrics } from "../hooks/useApi";
import { Skeleton } from "../components/ui/Skeleton";
import { ButtonLink } from "../components/ui/Button";
import { SectionHeading } from "../components/ui/SectionHeading";

export default function LimitationsPage() {
  const metrics = useMetrics();
  const quality = metrics.data?.dataQuality;

  return (
    <>
      <Seo
        title={`${copy.limitations.eyebrow} — ${copy.meta.siteName}`}
        description={copy.limitations.description}
        path="/limitations"
      />

      <section className="border-b border-line bg-surface-2/35">
        <div className="container-page py-10 sm:py-14">
          <p className="text-[0.6875rem] font-extrabold tracking-[0.2em] text-brand uppercase">
            {copy.limitations.eyebrow}
          </p>
          <h1 className="text-balance mt-3 max-w-4xl text-4xl leading-[1.02] font-semibold sm:text-5xl">
            {copy.limitations.title}
          </h1>
          <p className="text-pretty mt-4 max-w-2xl text-[0.9375rem] leading-relaxed text-ink-soft">
            {copy.limitations.description}
          </p>
        </div>
      </section>

      <section className="container-page py-10 sm:py-14">
        <ol className="grid gap-3 md:grid-cols-2">
          {copy.limitations.items.map((item, index) => (
            <li key={item.title} className="card p-5 sm:p-6">
              <div className="flex items-baseline gap-2.5">
                <span className="font-display text-sm font-semibold text-brand/60 tabular-nums">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h2 className="text-lg leading-tight font-semibold">{item.title}</h2>
              </div>
              <p className="mt-2 text-[0.8125rem] leading-relaxed text-ink-soft">{item.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-line bg-surface-2/45">
        <div className="container-page py-12 sm:py-16">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="card p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-brand/12 text-brand">
                  <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" aria-hidden="true">
                    <path
                      d="m4.5 10 3.5 3.5 7.5-7.5"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                {copy.limitations.goodTitle}
              </h2>
              <ul className="mt-4 space-y-2">
                {copy.limitations.good.map((item) => (
                  <li key={item} className="flex gap-2 text-[0.8125rem] leading-relaxed text-ink-soft">
                    <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="card p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-danger/10 text-danger">
                  <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" aria-hidden="true">
                    <path
                      d="m5.5 5.5 9 9M14.5 5.5l-9 9"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                {copy.limitations.notTitle}
              </h2>
              <ul className="mt-4 space-y-2">
                {copy.limitations.not.map((item) => (
                  <li key={item} className="flex gap-2 text-[0.8125rem] leading-relaxed text-muted">
                    <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="container-page py-12 sm:py-16">
        <SectionHeading
          eyebrow={copy.limitations.auditEyebrow}
          title={copy.limitations.qualityTitle}
          description={copy.limitations.qualityBody}
        />

        <dl className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {!quality
            ? Array.from({ length: 5 }, (_, index) => (
                <div key={index} className="card p-4">
                  <Skeleton className="h-8 w-14" />
                  <Skeleton className="mt-2 h-3 w-full" />
                </div>
              ))
            : [
                [copy.limitations.checks.missingTemps, quality.citiesWithMissingTemperatures],
                [copy.limitations.checks.duplicates, quality.duplicateCityCountry],
                [copy.limitations.checks.invalidJson, quality.invalidTemperatureJson],
                [copy.limitations.checks.outOfRange, quality.ratingsOutOfRange],
                [copy.limitations.checks.missing, quality.missingValues],
              ].map(([label, value]) => (
                <div key={String(label)} className="card p-4">
                  <dd className="font-display text-3xl leading-none font-semibold">
                    {String(value)}
                  </dd>
                  <dt className="mt-2 text-[0.625rem] leading-snug font-bold tracking-wide text-muted uppercase">
                    {label}
                  </dt>
                </div>
              ))}
        </dl>

        {quality ? (
          <p className="mt-4 rounded-xl border border-line bg-surface px-4 py-3 text-[0.75rem] leading-relaxed text-muted">
            {quality.note}
          </p>
        ) : null}

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-brand p-6 text-on-brand">
          <div>
            <p className="text-[0.6875rem] font-extrabold tracking-[0.18em] uppercase opacity-75">
              {copy.landing.ctaBand.eyebrow}
            </p>
            <h2 className="text-balance mt-1.5 text-2xl font-semibold">
              {copy.landing.ctaBand.title}
            </h2>
          </div>
          <ButtonLink
            to="/recommend"
            className="bg-on-brand text-brand hover:bg-on-brand/90"
          >
            {copy.landing.ctaBand.cta}
          </ButtonLink>
        </div>
      </section>
    </>
  );
}
