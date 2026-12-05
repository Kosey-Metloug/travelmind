import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { CLIMATE_FEATURE_META, CLIMATE_FEATURES, RATING_META } from "@travelmind/shared";
import { Seo } from "../hooks/useSeo";
import { useClimateMetrics, useRulesMetrics } from "../hooks/useApi";
import { SectionHeading } from "../components/ui/SectionHeading";
import { Button } from "../components/ui/Button";
import { Skeleton } from "../components/ui/Skeleton";
import { ErrorState } from "../components/ui/States";
import { formatNumber, formatPercent, formatPValue } from "../lib/format";

export default function MethodologyPage() {
  const metrics = useRulesMetrics();
  const climate = useClimateMetrics();
  const [algorithm, setAlgorithm] = useState<"all" | "Apriori" | "FP-Growth">("all");
  const [sort, setSort] = useState<"f1" | "coverage" | "lift">("f1");

  const rows = useMemo(() => {
    const list = (metrics.data?.configurations ?? []).filter(
      (row) => algorithm === "all" || row.algorithm === algorithm,
    );
    return list.slice().sort((a, b) => b[sort] - a[sort]);
  }, [metrics.data, algorithm, sort]);

  const scatter = useMemo(
    () =>
      (metrics.data?.configurations ?? []).map((row) => ({
        x: row.min_support,
        y: row.f1,
        z: row.rules,
        algorithm: row.algorithm,
        threshold: row.high_threshold,
      })),
    [metrics.data],
  );

  return (
    <>
      <Seo
        title="Methodology — TravelMind"
        description="How the association-rule recommender and the climate-band model are trained, selected, tested and explained."
        path="/methodology"
      />

      <section className="border-b border-line bg-surface-2/35">
        <div className="container-page py-10 sm:py-14">
          <p className="text-[0.6875rem] font-extrabold tracking-[0.2em] text-brand uppercase">
            Methodology
          </p>
          <h1 className="mt-3 max-w-3xl text-4xl leading-[1.02] font-semibold sm:text-5xl">
            Two models, every constant in the open.
          </h1>
          <p className="mt-4 max-w-2xl text-[0.9375rem] leading-relaxed text-ink-soft">
            Clustering was explicitly dropped. Model 1 mines association rules over city traits;
            Model 2 mines rules over fixed climate bands. This page documents the transactions,
            the metrics, the selection criteria and the scoring formula.
          </p>
        </div>
      </section>

      <section className="container-page py-10" id="transactions">
        <SectionHeading
          eyebrow="Model 1 · transactions"
          title="What a city basket contains"
          description="Each city is one transaction. The basket has a budget item and one item per rating at or above the high-rating threshold. Nothing is learned to build the basket."
        />
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="card p-4">
            <h3 className="text-sm font-semibold">Items</h3>
            <ul className="mt-2 space-y-1 text-[0.8125rem] text-ink-soft">
              <li>• budget_budget / budget_mid_range / budget_luxury</li>
              {RATING_META.slice(0, 4).map((rating) => (
                <li key={rating.id}>• {rating.id}_high</li>
              ))}
              <li>• … one item per rating at ≥ {metrics.data?.parameters.highRatingThreshold ?? 4}</li>
            </ul>
          </div>
          <div className="card p-4">
            <h3 className="text-sm font-semibold">Example basket</h3>
            <p className="mt-2 rounded-lg bg-surface-2 px-3 py-2 font-mono text-[0.75rem] leading-relaxed">
              {"{ budget_mid_range,"}
              <br />
              {"  beaches_high, cuisine_high,"}
              <br />
              {"  culture_high }"}
            </p>
            <p className="mt-2 text-[0.6875rem] leading-relaxed text-muted">
              A mid-range city rated 4+ for beaches, cuisine and culture.
            </p>
          </div>
          <div className="card p-4">
            <h3 className="text-sm font-semibold">Threshold</h3>
            <p className="mt-2 text-[0.8125rem] leading-relaxed text-ink-soft">
              The high-rating threshold is selected as part of the 54-configuration study. The
              shipped model uses{" "}
              <span className="font-bold">{metrics.data?.parameters.highRatingThreshold ?? 4}</span>.
            </p>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-surface-2/30" id="metrics">
        <div className="container-page py-10">
          <SectionHeading
            eyebrow="Definitions"
            title="Support, confidence and lift"
            description="All three are computed from counts on the training split, never from a learned partition."
          />
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              {
                name: "Support(X → Y)",
                formula: "count(X ∪ Y) / number of baskets",
                body: "How often the antecedent and the consequent appear together. Low support means a rare pattern.",
              },
              {
                name: "Confidence(X → Y)",
                formula: "support(X ∪ Y) / support(X)",
                body: "Among baskets that contain X, the share that also contain Y.",
              },
              {
                name: "Lift(X → Y)",
                formula: "confidence(X → Y) / support(Y)",
                body: "How much more likely Y is when X is present. Lift > 1 is a positive association.",
              },
            ].map((item) => (
              <div key={item.name} className="card p-4">
                <h3 className="text-sm font-semibold">{item.name}</h3>
                <p className="mt-1 rounded-lg bg-surface-2 px-2.5 py-1.5 font-mono text-[0.6875rem]">
                  {item.formula}
                </p>
                <p className="mt-2 text-[0.75rem] leading-relaxed text-muted">{item.body}</p>
              </div>
            ))}
          </div>
          <div className="card mt-4 p-4">
            <h3 className="text-sm font-semibold">Worked example</h3>
            <p className="mt-1 text-[0.8125rem] leading-relaxed text-ink-soft">
              Suppose 120 of 560 cities contain <span className="font-mono">cuisine_high</span>,
              80 contain <span className="font-mono">culture_high</span>, and 60 contain both.
              Support = 60/560 = 0.107. Confidence(cuisine → culture) = 60/120 = 0.50.
              Lift = 0.50 / (80/560) = 3.5. The pair is positively associated, but the rule is
              not causal.
            </p>
          </div>
        </div>
      </section>

      <section className="container-page py-10" id="configurations">
        <SectionHeading
          eyebrow="The 54-configuration study"
          title="Apriori vs FP-Growth, three supports, three confidences, three thresholds"
          description="3 algorithms × 3 supports × 3 confidences × 3 thresholds = 54 sessions. The split is 80/20 with seed 42; F1, coverage, precision, recall and lift are measured on the holdout."
        />

        {metrics.isError ? (
          <ErrorState onRetry={() => void metrics.refetch()} />
        ) : !metrics.data ? (
          <Skeleton className="mt-6 h-72 w-full rounded-2xl" />
        ) : (
          <>
            <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_1.1fr]">
              <div className="card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Holdout F1 by support</h3>
                  <div className="flex gap-1">
                    {(["all", "Apriori", "FP-Growth"] as const).map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setAlgorithm(value)}
                        className={`rounded-full border px-2 py-1 text-[0.5625rem] font-bold ${
                          algorithm === value
                            ? "border-brand bg-brand/10 text-brand"
                            : "border-line text-muted"
                        }`}
                      >
                        {value === "all" ? "All" : value}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-2 h-[280px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 10, right: 10, bottom: 0, left: -18 }}>
                      <CartesianGrid stroke="var(--line)" strokeDasharray="2 4" />
                      <XAxis
                        type="number"
                        dataKey="x"
                        name="Min support"
                        tick={{ fill: "var(--muted)", fontSize: 10 }}
                        stroke="var(--line)"
                      />
                      <YAxis
                        type="number"
                        dataKey="y"
                        name="Holdout F1"
                        tick={{ fill: "var(--muted)", fontSize: 10 }}
                        stroke="var(--line)"
                      />
                      <ZAxis type="number" dataKey="z" range={[30, 220]} />
                      <Tooltip
                        contentStyle={{
                          background: "var(--surface)",
                          border: "1px solid var(--line)",
                          borderRadius: 12,
                          fontSize: 11,
                        }}
                        formatter={(value, name) => [Number(value).toFixed(3), String(name)]}
                      />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      {(["Apriori", "FP-Growth"] as const).map((name) => (
                        <Scatter
                          key={name}
                          name={name}
                          data={scatter.filter(
                            (point) =>
                              point.algorithm === name &&
                              (algorithm === "all" || algorithm === name),
                          )}
                          fill={name === "Apriori" ? "var(--brand)" : "var(--accent)"}
                        />
                      ))}
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-[0.625rem] text-muted">
                  Point size is the number of rules. The best model maximises F1, then coverage,
                  then lift.
                </p>
              </div>

              <div className="card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
                  <h3 className="text-sm font-semibold">Configuration table</h3>
                  <div className="flex gap-1">
                    {(["f1", "coverage", "lift"] as const).map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setSort(value)}
                        className={`rounded-full border px-2 py-1 text-[0.5625rem] font-bold uppercase ${
                          sort === value
                            ? "border-brand bg-brand/10 text-brand"
                            : "border-line text-muted"
                        }`}
                      >
                        {value}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="max-h-[330px] overflow-auto">
                  <table className="w-full text-left text-[0.6875rem]">
                    <thead className="sticky top-0 bg-surface-2 text-[0.5625rem] tracking-wide text-muted uppercase">
                      <tr>
                        <th className="px-2 py-1.5 font-extrabold">Algo</th>
                        <th className="px-2 py-1.5 text-right font-extrabold">Sup</th>
                        <th className="px-2 py-1.5 text-right font-extrabold">Conf</th>
                        <th className="px-2 py-1.5 text-right font-extrabold">Thr</th>
                        <th className="px-2 py-1.5 text-right font-extrabold">Rules</th>
                        <th className="px-2 py-1.5 text-right font-extrabold">F1</th>
                        <th className="px-2 py-1.5 text-right font-extrabold">Cov</th>
                        <th className="px-2 py-1.5 text-right font-extrabold">Lift</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr
                          key={`${row.algorithm}-${row.min_support}-${row.min_confidence}-${row.high_threshold}`}
                          className="border-b border-line/60 last:border-0"
                        >
                          <td className="px-2 py-1.5 font-bold">{row.algorithm}</td>
                          <td className="px-2 py-1.5 text-right tabular-nums">{row.min_support}</td>
                          <td className="px-2 py-1.5 text-right tabular-nums">{row.min_confidence}</td>
                          <td className="px-2 py-1.5 text-right tabular-nums">{row.high_threshold}</td>
                          <td className="px-2 py-1.5 text-right tabular-nums">{row.rules}</td>
                          <td className="px-2 py-1.5 text-right font-bold tabular-nums text-brand">
                            {row.f1.toFixed(3)}
                          </td>
                          <td className="px-2 py-1.5 text-right tabular-nums">
                            {row.coverage.toFixed(2)}
                          </td>
                          <td className="px-2 py-1.5 text-right tabular-nums">{row.lift.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["Selected algorithm", metrics.data.algorithm],
                ["Min support", metrics.data.parameters.minSupport.toFixed(2)],
                ["Min confidence", metrics.data.parameters.minConfidence.toFixed(2)],
                ["High threshold", String(metrics.data.parameters.highRatingThreshold)],
                ["Holdout F1", metrics.data.selectionMetrics.f1.toFixed(3)],
                ["Coverage", formatPercent(metrics.data.selectionMetrics.coverage, 1)],
                ["Precision", formatPercent(metrics.data.selectionMetrics.precision, 1)],
                ["Rules shipped", formatNumber(metrics.data.rulesCount)],
              ].map(([label, value]) => (
                <div key={label} className="card p-4">
                  <p className="text-[0.625rem] font-extrabold tracking-[0.14em] text-muted uppercase">
                    {label}
                  </p>
                  <p className="mt-1 font-display text-2xl font-semibold">{value}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[0.6875rem] leading-relaxed text-muted">
              Selection criterion: {metrics.data.selectionCriterion}. Full-data rules are re-mined
              with the selected parameters after the comparison.
            </p>
          </>
        )}
      </section>

      <section className="border-y border-line bg-surface-2/30" id="scoring">
        <div className="container-page py-10">
          <SectionHeading
            eyebrow="Scoring"
            title="How the recommender turns rules into a score"
            description="The TypeScript service is a faithful port of scripts/recommend_rules.py; golden cases assert identical cities, order and scores."
          />
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="card p-4">
              <h3 className="text-sm font-semibold">Components and weights</h3>
              <ul className="mt-2 space-y-1.5 text-[0.8125rem] text-ink-soft">
                <li>• Interests: 0.55 · normalised Euclidean distance over chosen ratings.</li>
                <li>• Rules: 0.25 · fired rules weighted by confidence × lift × overlap.</li>
                <li>• Budget: 0.10 · asymmetric penalty (−0.10 per level below, −0.30 per level above).</li>
                <li>• Weather: 0.10 · 1 − |temperature − ideal| / 15.</li>
              </ul>
              <p className="mt-2 rounded-lg bg-surface-2 px-2.5 py-1.5 font-mono text-[0.6875rem]">
                score = Σ(weight × component) / Σ(weights)
              </p>
            </div>
            <div className="card p-4">
              <h3 className="text-sm font-semibold">Explanation contract</h3>
              <p className="mt-2 text-[0.8125rem] leading-relaxed text-ink-soft">
                The API returns the component values and up to five fired rules per city, each with
                antecedent, consequent, support, confidence, lift and the overlap with the
                traveller's wishes. When no rule fires, the response says so and the city is ranked
                from the other components.
              </p>
              <p className="mt-2 text-[0.75rem] leading-relaxed text-muted">
                Tie-break: higher rule score, then smaller interest distance, then city name, then
                id. Rounding is half away from zero at six decimals, matching the Python reference.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="container-page py-10" id="climate">
        <SectionHeading
          eyebrow="Model 2 · climate"
          title="Fixed bands, Fisher tests and FDR"
          description="Climate rules are single-antecedent associations: one band implies one interest or budget level."
        />
        <div className="mt-6 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          <div className="card p-4">
            <h3 className="text-sm font-semibold">A-priori bands</h3>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {CLIMATE_FEATURES.map((feature) => (
                <div key={feature}>
                  <p className="text-[0.6875rem] font-bold text-ink-soft">
                    {CLIMATE_FEATURE_META[feature].label}
                  </p>
                  <ul className="mt-1 space-y-0.5 text-[0.6875rem] text-muted">
                    {CLIMATE_FEATURE_META[feature].bands.map((band) => (
                      <li key={band.label}>
                        • {band.label}: {band.text}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
          <div className="card p-4">
            <h3 className="text-sm font-semibold">Significance</h3>
            {climate.data ? (
              <ul className="mt-2 space-y-1.5 text-[0.8125rem] text-ink-soft">
                <li>• {climate.data.significance.test}</li>
                <li>• {climate.data.significance.correction}</li>
                <li>• {formatNumber(climate.data.significance.pairsTested)} pairs tested</li>
                <li>• {formatNumber(climate.data.significance.rulesKept)} rules kept</li>
                <li>• Max q-value {formatPValue(climate.data.significance.maxQ)}</li>
                <li>• Bootstrap Jaccard stability {climate.data.stability.mean.toFixed(2)}</li>
                <li>• Coverage {formatPercent(climate.data.coverage, 1)}</li>
              </ul>
            ) : (
              <Skeleton className="mt-2 h-40 w-full" />
            )}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="secondary" size="sm">
            <a href="/climate#rules">Open the rules explorer</a>
          </Button>
          <Button variant="ghost" size="sm">
            <a href="/climate#reliability">Reliability panel</a>
          </Button>
        </div>
      </section>
    </>
  );
}
