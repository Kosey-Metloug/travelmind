import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  CLIMATE_FEATURE_META,
  CLIMATE_FEATURES,
  MONTHS,
  WEATHER_META,
  WEATHER_OPTIONS,
  type ClimateBands,
  type ClimateFeature,
  type ClimateRule,
  type Weather,
} from "@travelmind/shared";
import { Seo } from "../hooks/useSeo";
import {
  useCities,
  useCityClimate,
  useClimateBands,
  useClimateFinder,
  useClimateMetrics,
  useClimateRules,
} from "../hooks/useApi";
import { formatNumber, formatPValue, formatPercent, formatShare } from "../lib/format";
import { TemperatureChart } from "../components/charts/TemperatureChart";
import { Button } from "../components/ui/Button";
import { SectionHeading } from "../components/ui/SectionHeading";
import { Skeleton } from "../components/ui/Skeleton";
import { EmptyState, ErrorState } from "../components/ui/States";

const RATING_ORDER = [
  "Culture",
  "Adventure",
  "Nature",
  "Beaches",
  "Nightlife",
  "Cuisine",
  "Wellness",
  "Urban",
  "Seclusion",
  "Budget",
];

function useCitySearch() {
  const [term, setTerm] = useState("");
  const query = useCities({ search: term || undefined, pageSize: 8, sort: "city" });
  return { term, setTerm, query };
}

export default function ClimatePage() {
  const [params, setParams] = useSearchParams();
  const cityId = params.get("city");
  const bands = useClimateBands();
  const metrics = useClimateMetrics();

  return (
    <>
      <Seo
        title="Climate model — TravelMind"
        description="A-priori temperature bands, association rules with Fisher exact tests and Benjamini-Hochberg correction, bootstrap stability and a climate finder."
        path="/climate"
      />

      <section className="border-b border-line bg-surface-2/35">
        <div className="container-page py-10 sm:py-14">
          <p className="text-[0.6875rem] font-extrabold tracking-[0.2em] text-brand uppercase">
            Model 2 · climate association rules
          </p>
          <h1 className="mt-3 max-w-3xl text-4xl leading-[1.02] font-semibold sm:text-5xl">
            A climate you can describe with four fixed bands.
          </h1>
          <p className="mt-4 max-w-2xl text-[0.9375rem] leading-relaxed text-ink-soft">
            No hidden grouping: every city is labelled with a-priori bands for its mean, range, hot
            months and cold months. Rules then link a band to a travel interest or a budget level.
          </p>
        </div>
      </section>

      <section className="container-page py-10" id="bands">
        <SectionHeading
          eyebrow="1 · How we describe a climate"
          title="Four bands, fixed before the first run"
          description="A value belongs to a band when lower ≤ value < upper. The counts are the real number of cities in the catalogue."
        />
        {bands.isError ? (
          <ErrorState onRetry={() => void bands.refetch()} />
        ) : bands.isLoading ? (
          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-56 w-full rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {CLIMATE_FEATURES.map((feature) => {
              const meta = CLIMATE_FEATURE_META[feature];
              const rows = bands.data?.bands.filter((band) => band.feature === feature) ?? [];
              return (
                <article key={feature} className="card p-4">
                  <h3 className="text-base font-semibold">{meta.label}</h3>
                  <p className="mt-1 text-[0.6875rem] leading-relaxed text-muted">
                    {meta.description}
                  </p>
                  <div className="mt-3 space-y-2">
                    {rows.map((band) => (
                      <div key={band.label}>
                        <div className="flex items-center justify-between gap-2 text-[0.6875rem] font-bold">
                          <span>{band.label}</span>
                          <span className="text-muted">
                            {formatNumber(band.count)} · {formatShare(band.share)}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-3">
                          <div
                            className="h-full rounded-full bg-brand"
                            style={{ width: `${Math.max(2, band.share * 100)}%` }}
                          />
                        </div>
                        <p className="mt-0.5 text-[0.5625rem] text-muted">{band.text}</p>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {bands.data ? (
          <p className="mt-4 text-[0.6875rem] text-muted">
            {bands.data.dataset.cities} cities · hot month ≥ {bands.data.thresholds.hotMonthC} °C ·
            cold month ≤ {bands.data.thresholds.coldMonthC} °C · high-rating threshold{" "}
            {bands.data.thresholds.highRatingThreshold} · α {bands.data.thresholds.alpha}
          </p>
        ) : null}
      </section>

      <RulesExplorer />

      <CityProfile
        cityId={cityId}
        onSelect={(id) => {
          const next = new URLSearchParams(params);
          next.set("city", id);
          setParams(next, { replace: true });
        }}
      />

      <Finder />

      <Reliability rules={metrics.data?.rules ?? []} />
    </>
  );
}

function RulesExplorer() {
  const [feature, setFeature] = useState<ClimateFeature | "">("");
  const [label, setLabel] = useState("");
  const [consequent, setConsequent] = useState("");
  const [minLift, setMinLift] = useState(1);
  const [maxQ, setMaxQ] = useState(0.05);
  const [page, setPage] = useState(1);

  const query = useClimateRules({
    feature: feature || undefined,
    label: label || undefined,
    consequent: (consequent || undefined) as never,
    minLift,
    maxQ,
    sort: "lift",
    order: "desc",
    page,
    pageSize: 10,
  });

  const allRules = useClimateRules({ minLift: 0, maxQ: 1, pageSize: 100 });
  const heatmap = useMemo(() => {
    const map = new Map<string, ClimateRule>();
    for (const rule of allRules.data?.items ?? []) {
      const key = `${rule.antecedent.feature}:${rule.antecedent.label}|${rule.consequent.label}`;
      const current = map.get(key);
      if (!current || rule.lift > current.lift) map.set(key, rule);
    }
    return map;
  }, [allRules.data]);

  return (
    <section className="border-y border-line bg-surface-2/30" id="rules">
      <div className="container-page py-10">
        <SectionHeading
          eyebrow="2 · Rules explorer"
          title="Every band → interest association, with its significance"
          description="Fisher exact tests are corrected with Benjamini-Hochberg. Only rules with q ≤ α are kept in the shipped artefact."
        />

        <div className="card mt-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <label className="block">
            <span className="mb-1 block text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
              Band feature
            </span>
            <select
              className="w-full rounded-xl border border-line bg-surface px-2.5 py-2 text-sm font-semibold"
              value={feature}
              onChange={(event) => {
                setFeature(event.target.value as ClimateFeature | "");
                setLabel("");
                setPage(1);
              }}
            >
              <option value="">All features</option>
              {CLIMATE_FEATURES.map((item) => (
                <option key={item} value={item}>
                  {CLIMATE_FEATURE_META[item].short}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
              Band label
            </span>
            <select
              className="w-full rounded-xl border border-line bg-surface px-2.5 py-2 text-sm font-semibold"
              value={label}
              onChange={(event) => {
                setLabel(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All labels</option>
              {(feature ? CLIMATE_FEATURE_META[feature].bands : []).map((band) => (
                <option key={band.label} value={band.label}>
                  {band.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
              Consequent
            </span>
            <select
              className="w-full rounded-xl border border-line bg-surface px-2.5 py-2 text-sm font-semibold"
              value={consequent}
              onChange={(event) => {
                setConsequent(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All interests</option>
              {RATING_ORDER.map((item) => (
                <option key={item} value={item.toLowerCase()}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
              Min lift · {minLift.toFixed(1)}
            </span>
            <input
              type="range"
              min={0}
              max={3}
              step={0.1}
              value={minLift}
              onChange={(event) => {
                setMinLift(Number(event.target.value));
                setPage(1);
              }}
              className="w-full accent-[var(--brand)]"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
              Max q-value
            </span>
            <select
              className="w-full rounded-xl border border-line bg-surface px-2.5 py-2 text-sm font-semibold"
              value={maxQ}
              onChange={(event) => {
                setMaxQ(Number(event.target.value));
                setPage(1);
              }}
            >
              {[0.05, 0.01, 0.1, 1].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_22rem]">
          <div className="card min-w-0 overflow-hidden">
            {query.isError ? (
              <div className="p-4">
                <ErrorState onRetry={() => void query.refetch()} />
              </div>
            ) : query.isLoading ? (
              <div className="space-y-2 p-4">
                {[0, 1, 2, 3, 4].map((index) => (
                  <Skeleton key={index} className="h-10 w-full" />
                ))}
              </div>
            ) : (query.data?.items.length ?? 0) === 0 ? (
              <div className="p-4">
                <EmptyState
                  title="No rule matches"
                  message="Raise the maximum q-value or lower the minimum lift."
                />
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[0.75rem]">
                    <thead className="border-b border-line bg-surface-2/60 text-[0.625rem] tracking-wide text-muted uppercase">
                      <tr>
                        <th className="px-3 py-2 font-extrabold">Rule</th>
                        <th className="px-3 py-2 text-right font-extrabold">Support</th>
                        <th className="px-3 py-2 text-right font-extrabold">Confidence</th>
                        <th className="px-3 py-2 text-right font-extrabold">Lift</th>
                        <th className="px-3 py-2 text-right font-extrabold">q-value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {query.data?.items.map((rule) => (
                        <tr
                          key={`${rule.antecedent.item}-${rule.consequent.item}`}
                          className="border-b border-line/70 last:border-0"
                        >
                          <td className="px-3 py-2">
                            <p className="font-bold text-ink-soft">
                              {rule.antecedent.text} → {rule.consequent.text}
                            </p>
                            <p className="text-[0.625rem] text-muted">
                              {rule.antecedent.item} → {rule.consequent.item}
                            </p>
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatPercent(rule.support, 1)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatPercent(rule.confidence, 1)}
                          </td>
                          <td className="px-3 py-2 text-right font-extrabold tabular-nums text-brand">
                            {rule.lift.toFixed(2)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-muted">
                            {formatPValue(rule.qValue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-line px-3 py-2.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                  >
                    Previous
                  </Button>
                  <span className="text-[0.6875rem] font-bold text-muted">
                    Page {query.data?.page} / {query.data?.totalPages} · {query.data?.total} rules
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page >= (query.data?.totalPages ?? 1)}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    Next
                  </Button>
                </div>
              </>
            )}
          </div>

          <div className="card min-w-0 p-4">
            <h3 className="text-sm font-semibold">Lift heatmap</h3>
            <p className="mt-1 text-[0.625rem] leading-relaxed text-muted">
              Strongest lift per band × interest. Empty cells mean no rule survived the FDR
              filter.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-[0.5rem]">
                <thead>
                  <tr>
                    <th />
                    {RATING_ORDER.map((label) => (
                      <th key={label} className="px-0.5 pb-1 text-center font-bold text-muted">
                        {label.slice(0, 3)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {CLIMATE_FEATURES.flatMap((feature) =>
                    CLIMATE_FEATURE_META[feature].bands.map((band) => (
                      <tr key={`${feature}-${band.label}`}>
                        <th className="pr-1 text-right font-bold whitespace-nowrap text-muted">
                          {CLIMATE_FEATURE_META[feature].short}:{band.label}
                        </th>
                        {RATING_ORDER.map((consequent) => {
                          const rule = heatmap.get(
                            `${feature}:${band.label}|${consequent}`,
                          );
                          const intensity = rule ? Math.min(1, (rule.lift - 1) / 1.5) : 0;
                          return (
                            <td key={consequent} className="p-0.5">
                              <span
                                className="grid h-5 w-6 place-items-center rounded-sm text-[0.4375rem] font-bold"
                                style={{
                                  backgroundColor: rule
                                    ? `color-mix(in srgb, var(--brand) ${Math.round(
                                        15 + intensity * 75,
                                      )}%, transparent)`
                                    : "var(--surface-2)",
                                  color: rule ? "var(--on-brand)" : "var(--muted)",
                                }}
                                title={
                                  rule
                                    ? `${rule.antecedent.text} → ${rule.consequent.text} · lift ${rule.lift.toFixed(2)}`
                                    : "No rule"
                                }
                              >
                                {rule ? rule.lift.toFixed(1) : "·"}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    )),
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function CityProfile({
  cityId,
  onSelect,
}: {
  cityId: string | null;
  onSelect: (id: string) => void;
}) {
  const search = useCitySearch();
  const detail = useCityClimate(cityId);
  const city = detail.data;

  return (
    <section className="container-page py-10" id="city">
      <SectionHeading
        eyebrow="3 · City climate profile"
        title="Pick a city, read its year"
        description="The profile shows the monthly curve, the four band labels, the best months for each weather preference and the significant rules its bands trigger."
      />
      <div className="mt-6 grid gap-5 lg:grid-cols-[20rem_1fr]">
        <div className="card p-4">
          <label className="block">
            <span className="mb-1 block text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
              Search a city
            </span>
            <input
              type="search"
              value={search.term}
              onChange={(event) => search.setTerm(event.target.value)}
              placeholder="e.g. Lisbon"
              className="w-full rounded-xl border border-line bg-surface px-2.5 py-2 text-sm"
            />
          </label>
          <div className="mt-3 space-y-1.5">
            {search.query.data?.items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[0.75rem] ${
                  cityId === item.id
                    ? "border-brand/40 bg-brand/5 font-bold"
                    : "border-line bg-surface hover:border-brand/30"
                }`}
              >
                <span>
                  {item.city}
                  <span className="ml-1 text-muted">{item.country}</span>
                </span>
                <span className="text-[0.625rem] text-muted">{item.climate.bands.mean}</span>
              </button>
            ))}
            {search.query.data?.items.length === 0 ? (
              <p className="text-[0.6875rem] text-muted">No city found.</p>
            ) : null}
          </div>
        </div>

        <div className="card p-4 sm:p-5">
          {!cityId ? (
            <EmptyState
              title="No city selected"
              message="Search on the left or open a city from the recommender."
            />
          ) : detail.isError ? (
            <ErrorState onRetry={() => void detail.refetch()} />
          ) : !city ? (
            <Skeleton className="h-72 w-full rounded-2xl" />
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
                    {city.country} · {city.region.replaceAll("_", " ")}
                  </p>
                  <h3 className="mt-0.5 text-2xl font-semibold">{city.city}</h3>
                  <p className="mt-1 text-[0.6875rem] font-semibold text-muted">
                    Seasonality {city.seasonality.toFixed(1)} °C
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {CLIMATE_FEATURES.map((feature) => (
                    <span key={feature} className="chip bg-surface-2 text-[0.625rem]">
                      {CLIMATE_FEATURE_META[feature].short}: {city.bands[feature]}
                    </span>
                  ))}
                </div>
              </div>
              <TemperatureChart temps={city.temps} cityName={city.city} height={230} />
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-line bg-surface p-3">
                  <p className="text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
                    Best months
                  </p>
                  <dl className="mt-1.5 space-y-1">
                    {WEATHER_OPTIONS.map((weather) => (
                      <div key={weather} className="flex justify-between gap-2 text-[0.6875rem]">
                        <dt className="font-semibold text-ink-soft">
                          {WEATHER_META[weather].label}
                        </dt>
                        <dd className="font-bold text-muted">
                          {city.bestMonths[weather].join(", ")}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div className="rounded-xl border border-line bg-surface p-3">
                  <p className="text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
                    Rules triggered
                  </p>
                  {city.rules.length === 0 ? (
                    <p className="mt-1.5 text-[0.6875rem] text-muted">
                      No significant rule for these bands.
                    </p>
                  ) : (
                    <ul className="mt-1.5 space-y-1">
                      {city.rules.slice(0, 5).map((rule) => (
                        <li key={`${rule.antecedent.item}-${rule.consequent.item}`} className="text-[0.6875rem]">
                          <span className="font-semibold text-ink-soft">
                            {rule.consequent.label}
                          </span>{" "}
                          <span className="text-muted">
                            lift {rule.lift.toFixed(2)} · q {formatPValue(rule.qValue)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function Finder() {
  const [bands, setBands] = useState<ClimateBands>({});
  const [month, setMonth] = useState<number | undefined>();
  const [temp, setTemp] = useState<Weather | undefined>();
  const query = useClimateFinder(
    { bands, month, temp, minLift: 1, n: 12 },
    Object.keys(bands).length > 0 || Boolean(month) || Boolean(temp),
  );

  return (
    <section className="border-y border-line bg-surface-2/30" id="finder">
      <div className="container-page py-10">
        <SectionHeading
          eyebrow="4 · Climate finder"
          title="Choose a climate, get cities and the rules behind them"
          description="The finder filters on the a-priori bands, then orders by weather fit and the lift of the rules the city's bands trigger."
        />
        <div className="mt-6 grid gap-5 lg:grid-cols-[20rem_1fr]">
          <div className="card space-y-3 p-4">
            {CLIMATE_FEATURES.map((feature) => (
              <label key={feature} className="block">
                <span className="mb-1 block text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
                  {CLIMATE_FEATURE_META[feature].short}
                </span>
                <select
                  className="w-full rounded-xl border border-line bg-surface px-2.5 py-2 text-sm font-semibold"
                  value={bands[feature] ?? ""}
                  onChange={(event) => {
                    const next = { ...bands };
                    if (event.target.value) next[feature] = event.target.value;
                    else delete next[feature];
                    setBands(next);
                  }}
                >
                  <option value="">Any</option>
                  {CLIMATE_FEATURE_META[feature].bands.map((band) => (
                    <option key={band.label} value={band.label}>
                      {band.label} — {band.text}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1 block text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
                  Month
                </span>
                <select
                  className="w-full rounded-xl border border-line bg-surface px-2 py-1.5 text-sm font-semibold"
                  value={month ?? ""}
                  onChange={(event) =>
                    setMonth(event.target.value ? Number(event.target.value) : undefined)
                  }
                >
                  <option value="">Any</option>
                  {MONTHS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.short}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
                  Weather
                </span>
                <select
                  className="w-full rounded-xl border border-line bg-surface px-2 py-1.5 text-sm font-semibold"
                  value={temp ?? ""}
                  onChange={(event) =>
                    setTemp((event.target.value || undefined) as Weather | undefined)
                  }
                >
                  <option value="">Any</option>
                  {WEATHER_OPTIONS.map((weather) => (
                    <option key={weather} value={weather}>
                      {WEATHER_META[weather].label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setBands({});
                setMonth(undefined);
                setTemp(undefined);
              }}
            >
              Clear
            </Button>
          </div>

          <div className="min-w-0">
            {!Object.keys(bands).length && !month && !temp ? (
              <EmptyState
                title="Pick at least one preference"
                message="Choose a band, a month or a weather preference to see matching cities."
              />
            ) : query.isError ? (
              <ErrorState onRetry={() => void query.refetch()} />
            ) : query.isLoading ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {[0, 1, 2, 3].map((index) => (
                  <Skeleton key={index} className="h-40 w-full rounded-2xl" />
                ))}
              </div>
            ) : (query.data?.results.length ?? 0) === 0 ? (
              <EmptyState
                title="No city matches"
                message="These bands may not co-occur in the catalogue. Remove one band and try again."
              />
            ) : (
              <>
                <p className="mb-3 text-[0.75rem] font-semibold text-muted">
                  {query.data?.explanation.total} matching cities · showing{" "}
                  {query.data?.results.length}
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {query.data?.results.map((city) => (
                    <article key={city.id} className="card p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
                            {city.country}
                          </p>
                          <h3 className="text-lg leading-tight font-semibold">{city.city}</h3>
                        </div>
                        <span className="chip bg-surface-2 text-[0.625rem]">
                          score {city.score.toFixed(1)}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {CLIMATE_FEATURES.map((feature) => (
                          <span key={feature} className="chip bg-surface-2 text-[0.5625rem]">
                            {CLIMATE_FEATURE_META[feature].short}: {city.bands[feature]}
                          </span>
                        ))}
                      </div>
                      {city.matchedRules.length > 0 ? (
                        <ul className="mt-2 space-y-1">
                          {city.matchedRules.slice(0, 2).map((rule) => (
                            <li
                              key={`${rule.antecedent.item}-${rule.consequent.item}`}
                              className="text-[0.625rem] text-muted"
                            >
                              {rule.consequent.text} · lift {rule.lift.toFixed(2)}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-[0.625rem] text-muted">No significant rule.</p>
                      )}
                    </article>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Reliability({ rules }: { rules: ClimateRule[] }) {
  const metrics = useClimateMetrics();
  const data = metrics.data;
  const bestGrid = useMemo(
    () =>
      [...(data?.grid ?? [])]
        .sort(
          (a, b) =>
            Number(b.eligible) - Number(a.eligible) ||
            (b.stability?.mean ?? 0) - (a.stability?.mean ?? 0),
        )
        .slice(0, 5),
    [data],
  );

  return (
    <section className="container-page py-10" id="reliability">
      <SectionHeading
        eyebrow="5 · Reliability"
        title="What the numbers do and do not prove"
        description="Significance after FDR, bootstrap stability of the rule set, coverage, and the limits of a temperature-only dataset."
      />
      {metrics.isError ? (
        <ErrorState onRetry={() => void metrics.refetch()} />
      ) : !data ? (
        <Skeleton className="mt-6 h-64 w-full rounded-2xl" />
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["Pairs tested", formatNumber(data.significance.pairsTested)],
              ["Rules kept", formatNumber(data.significance.rulesKept)],
              ["Max q-value", formatPValue(data.significance.maxQ)],
              ["Bootstrap stability", data.stability.mean.toFixed(2)],
              ["Coverage", formatPercent(data.coverage)],
              ["Selected support", data.selection.minSupport.toFixed(2)],
              ["Selected confidence", data.selection.minConfidence.toFixed(2)],
              ["Selected lift", data.selection.minLift.toFixed(2)],
            ].map(([label, value]) => (
              <div key={label} className="card p-4">
                <p className="text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
                  {label}
                </p>
                <p className="mt-1 font-display text-2xl font-semibold">{value}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div className="card p-4">
              <h3 className="text-sm font-semibold">Selected configuration</h3>
              <p className="mt-1 text-[0.75rem] leading-relaxed text-ink-soft">
                {data.selection.criterion}
              </p>
              <p className="mt-2 text-[0.6875rem] text-muted">
                {data.significance.test} · {data.significance.correction} · α{" "}
                {data.significance.alpha}
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-[0.6875rem]">
                  <thead className="text-[0.5625rem] tracking-wide text-muted uppercase">
                    <tr>
                      <th className="py-1 font-extrabold">Support</th>
                      <th className="py-1 font-extrabold">Confidence</th>
                      <th className="py-1 font-extrabold">Lift</th>
                      <th className="py-1 font-extrabold">Rules</th>
                      <th className="py-1 font-extrabold">Stability</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bestGrid.map((row) => (
                      <tr key={`${row.minSupport}-${row.minConfidence}-${row.minLift}`}>
                        <td className="py-1 tabular-nums">{row.minSupport.toFixed(2)}</td>
                        <td className="py-1 tabular-nums">{row.minConfidence.toFixed(2)}</td>
                        <td className="py-1 tabular-nums">{row.minLift.toFixed(2)}</td>
                        <td className="py-1 tabular-nums">{row.rules}</td>
                        <td className="py-1 tabular-nums">
                          {row.stability ? row.stability.mean.toFixed(2) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card p-4">
              <h3 className="text-sm font-semibold">Limitations</h3>
              <ul className="mt-2 space-y-2 text-[0.8125rem] leading-relaxed text-ink-soft">
                <li>
                  • The dataset has monthly temperatures only. Rainfall, humidity and wind are not
                  modelled.
                </li>
                <li>
                  • Rules are associations, not causes. A band → interest rule does not mean the
                  climate creates the interest.
                </li>
                <li>
                  • Bands are fixed cut-offs chosen by us. They are interpretable, but a different
                  cut-off would change the counts.
                </li>
                <li>
                  • The significance test treats cities as independent observations; nearby
                  cities are correlated.
                </li>
                <li>• {rules.length} rules are shipped in the artefact used by this page.</li>
              </ul>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
