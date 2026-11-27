import { CITY_TYPES, RATING_META, type BudgetLevel, type CityTypeProfile } from "@travelmind/shared";
import { copy } from "../i18n";
import { Seo } from "../hooks/useSeo";
import { useTypes } from "../hooks/useApi";
import { ButtonLink } from "../components/ui/Button";
import { Skeleton } from "../components/ui/Skeleton";
import { ErrorState } from "../components/ui/States";
import { SectionHeading } from "../components/ui/SectionHeading";
import { formatShare, formatTemp } from "../lib/format";
import { Link } from "react-router-dom";

const BUDGET_ORDER: BudgetLevel[] = ["Budget", "Mid-range", "Luxury"];
const BUDGET_FILL = [
  "color-mix(in srgb, var(--brand) 22%, var(--surface))",
  "color-mix(in srgb, var(--brand) 52%, var(--surface))",
  "var(--brand)",
];

function budgetLabel(value: number): string {
  if (value < 0.5) return "Budget";
  if (value < 1.5) return "Mid-range";
  return "Luxury";
}

export default function TypesPage() {
  const types = useTypes();

  return (
    <>
      <Seo
        title={`${copy.types.eyebrow} — ${copy.meta.siteName}`}
        description={copy.types.description}
        path="/types"
      />

      <section className="border-b border-line bg-surface-2/35">
        <div className="container-page py-10 sm:py-14">
          <p className="text-[0.6875rem] font-extrabold tracking-[0.2em] text-brand uppercase">
            {copy.types.eyebrow}
          </p>
          <h1 className="text-balance mt-3 max-w-4xl text-4xl leading-[1.02] font-semibold sm:text-5xl">
            {copy.types.title}
          </h1>
          <p className="text-pretty mt-4 max-w-2xl text-[0.9375rem] leading-relaxed text-ink-soft">
            {copy.types.description}
          </p>
        </div>
      </section>

      <section className="container-page py-10 sm:py-14">
        {types.isError ? (
          <ErrorState onRetry={() => void types.refetch()} />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {types.isLoading
              ? CITY_TYPES.map((type) => (
                  <div key={type.id} className="card space-y-4 p-6">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-8 w-3/4" />
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-5/6" />
                    <Skeleton className="h-28 w-full" />
                  </div>
                ))
              : types.data?.types.map((type) => <TypeCard key={type.id} type={type} />)}
          </div>
        )}
      </section>

      {types.data ? (
        <>
          <section className="border-y border-line bg-surface-2/45">
            <div className="container-page py-12 sm:py-16">
              <SectionHeading
                eyebrow={copy.types.profile}
                title={copy.types.compare}
                description={copy.types.compareBody}
              />
              <div className="mt-7 overflow-x-auto rounded-2xl border border-line bg-surface">
                <table className="w-full min-w-[46rem] border-collapse text-sm">
                  <caption className="sr-only">{copy.types.compareBody}</caption>
                  <thead>
                    <tr className="border-b border-line">
                      <th scope="col" className="px-4 py-3 text-left text-[0.6875rem] font-extrabold tracking-wide text-muted uppercase">
                        {copy.types.rating}
                      </th>
                      {types.data.types.map((type) => {
                        const meta = CITY_TYPES.find((item) => item.id === type.id);
                        return (
                          <th key={type.id} scope="col" className="px-3 py-3 text-center">
                            <span className="inline-flex flex-col items-center gap-1">
                              <span
                                aria-hidden="true"
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: meta?.color }}
                              />
                              <span className="text-[0.6875rem] leading-tight font-extrabold">
                                {meta?.shortName}
                              </span>
                            </span>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {RATING_META.map((rating) => (
                      <tr key={rating.id} className="border-b border-line last:border-0">
                        <th scope="row" className="px-4 py-2 text-left text-[0.75rem] font-bold text-ink-soft">
                          {rating.label}
                        </th>
                        {types.data.types.map((type) => {
                          const value = type.profile[rating.id];
                          const meta = CITY_TYPES.find((item) => item.id === type.id);
                          const intensity = 12 + ((value - 1) / 4) * 73;
                          return (
                            <td key={type.id} className="px-2 py-2 text-center">
                              <span
                                className="mx-auto grid h-8 w-14 place-items-center rounded-md text-[0.75rem] font-extrabold tabular-nums"
                                style={{
                                  backgroundColor: `color-mix(in srgb, ${meta?.color} ${intensity}%, transparent)`,
                                  color: intensity > 55 ? "#ffffff" : "var(--ink)",
                                }}
                                title={`${type.name}: ${value.toFixed(2)}`}
                              >
                                {value.toFixed(1)}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section className="container-page py-12 sm:py-16">
            <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="card p-5 sm:p-6">
                <h2 className="text-xl font-semibold">{copy.types.budgetMix}</h2>
                <div className="mt-5 space-y-4">
                  {types.data.types.map((type) => {
                    const meta = CITY_TYPES.find((item) => item.id === type.id);
                    return (
                      <div key={type.id}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[0.75rem] font-bold">
                            <span
                              aria-hidden="true"
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: meta?.color }}
                            />
                            {meta?.shortName}
                          </span>
                          <span className="text-[0.6875rem] font-semibold text-muted">
                            {formatShare(type.share)} {copy.types.share.toLowerCase()}
                          </span>
                        </div>
                        <div className="mt-1.5 flex h-4 overflow-hidden rounded-full bg-surface-3">
                          {BUDGET_ORDER.map((budget, index) => {
                            const share = type.budgetMix[budget] ?? 0;
                            return (
                              <div
                                key={budget}
                                className="h-full first:rounded-l-full last:rounded-r-full"
                                style={{
                                  width: `${share * 100}%`,
                                  backgroundColor: BUDGET_FILL[index],
                                }}
                                title={`${budget}: ${formatShare(share)}`}
                              />
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-4 flex flex-wrap gap-3 border-t border-line pt-3 text-[0.625rem] font-bold text-muted">
                  {BUDGET_ORDER.map((budget, index) => (
                    <span key={budget} className="inline-flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: BUDGET_FILL[index] }}
                      />
                      {budget}
                    </span>
                  ))}
                </div>
              </div>

              <div className="card flex flex-col justify-between gap-5 bg-brand p-6 text-on-brand">
                <div>
                  <p className="text-[0.6875rem] font-extrabold tracking-[0.2em] uppercase opacity-75">
                    {copy.landing.ctaBand.eyebrow}
                  </p>
                  <h2 className="text-balance mt-2 text-2xl leading-tight font-semibold">
                    {copy.landing.ctaBand.title}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed opacity-80">{copy.landing.ctaBand.body}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link to="/recommend" className="btn bg-on-brand text-brand hover:bg-on-brand/90">
                    {copy.landing.ctaBand.cta}
                  </Link>
                  <Link
                    to="/explore"
                    className="btn border-on-brand/40 text-on-brand hover:bg-on-brand/10"
                  >
                    {copy.explore.eyebrow}
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </>
      ) : null}
    </>
  );
}

function TypeCard({ type }: { type: CityTypeProfile }) {
  const meta = CITY_TYPES.find((item) => item.id === type.id);
  if (!meta) return null;

  return (
    <article className="card flex h-full flex-col overflow-hidden">
      <div className="h-1.5 w-full" style={{ backgroundColor: meta.color }} aria-hidden="true" />
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p
              className="text-[0.6875rem] font-extrabold tracking-[0.16em] uppercase"
              style={{ color: meta.color }}
            >
              {meta.tagline}
            </p>
            <h2 className="mt-2 text-2xl leading-tight font-semibold">{meta.shortName}</h2>
          </div>
          <span className="chip bg-surface-2">{type.size} {copy.common.cities}</span>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-ink-soft">{meta.description}</p>

        <dl className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-surface-2/70 px-3 py-2">
            <dt className="text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase">
              {copy.types.share}
            </dt>
            <dd className="mt-0.5 text-sm font-extrabold">{formatShare(type.share)}</dd>
          </div>
          <div className="rounded-xl bg-surface-2/70 px-3 py-2">
            <dt className="text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase">
              {copy.types.budget}
            </dt>
            <dd className="mt-0.5 text-sm font-extrabold">{budgetLabel(type.averageBudgetNum)}</dd>
          </div>
          <div className="rounded-xl bg-surface-2/70 px-3 py-2">
            <dt className="text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase">
              {copy.types.temp}
            </dt>
            <dd className="mt-0.5 text-sm font-extrabold">{formatTemp(type.averageTempYear)}</dd>
          </div>
        </dl>

        <div className="mt-5">
          <p className="label">{copy.types.profile}</p>
          <ul className="space-y-1.5">
            {RATING_META.map((rating) => (
              <li key={rating.id} className="grid grid-cols-[5rem_1fr_2rem] items-center gap-2">
                <span className="text-[0.6875rem] font-semibold text-ink-soft">{rating.label}</span>
                <span className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                  <span
                    className="block h-full rounded-full"
                    style={{
                      width: `${(type.profile[rating.id] / 5) * 100}%`,
                      backgroundColor: meta.color,
                      opacity: 0.85,
                    }}
                  />
                </span>
                <span className="text-right text-[0.6875rem] font-bold tabular-nums text-muted">
                  {type.profile[rating.id].toFixed(1)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-5 border-t border-line pt-4">
          <p className="label">{copy.types.typical}</p>
          <p className="text-xs leading-relaxed text-muted">{copy.types.typicalBody}</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {type.typicalCities.map((city) => (
              <li key={city.id}>
                <Link
                  to={`/explore?city=${encodeURIComponent(city.id)}`}
                  className="chip bg-surface-2 transition-colors hover:border-brand/40 hover:text-brand"
                >
                  {city.city}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-auto pt-5">
          <ButtonLink
            to={`/explore?type=${meta.slug}`}
            variant="secondary"
            size="sm"
            className="w-full"
          >
            {copy.types.explore}
          </ButtonLink>
        </div>
      </div>
    </article>
  );
}
