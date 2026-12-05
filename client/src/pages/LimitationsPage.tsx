import { Seo } from "../hooks/useSeo";
import { SectionHeading } from "../components/ui/SectionHeading";
import { ButtonLink } from "../components/ui/Button";
import { useClimateMetrics, useRulesMetrics } from "../hooks/useApi";
import { formatNumber, formatPercent } from "../lib/format";

export default function LimitationsPage() {
  const rules = useRulesMetrics();
  const climate = useClimateMetrics();

  return (
    <>
      <Seo
        title="Limitations — TravelMind"
        description="What the association-rule recommender and the climate-band model can and cannot claim."
        path="/limitations"
      />

      <section className="border-b border-line bg-surface-2/35">
        <div className="container-page py-10 sm:py-14">
          <p className="text-[0.6875rem] font-extrabold tracking-[0.2em] text-brand uppercase">
            Limits and responsible use
          </p>
          <h1 className="mt-3 max-w-3xl text-4xl leading-[1.02] font-semibold sm:text-5xl">
            Association is not causation.
          </h1>
          <p className="mt-4 max-w-2xl text-[0.9375rem] leading-relaxed text-ink-soft">
            Both models describe co-occurrence in an editorial city dataset. They are useful for
            exploration, not for predicting an individual traveller's satisfaction.
          </p>
        </div>
      </section>

      <section className="container-page py-10">
        <SectionHeading
          eyebrow="Data"
          title="What the dataset contains — and what it does not"
          description="The catalogue is the raw material of every number on this site."
        />
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="card p-4">
            <h3 className="text-sm font-semibold">Present</h3>
            <ul className="mt-2 space-y-1.5 text-[0.8125rem] leading-relaxed text-ink-soft">
              <li>• 560 cities with nine editorial ratings from 1 to 5.</li>
              <li>• A budget level per city (Budget, Mid-range, Luxury).</li>
              <li>• Twelve monthly average, maximum and minimum temperatures.</li>
              <li>• Region, country, coordinates, a short description and ideal durations.</li>
            </ul>
          </div>
          <div className="card p-4">
            <h3 className="text-sm font-semibold">Absent</h3>
            <ul className="mt-2 space-y-1.5 text-[0.8125rem] leading-relaxed text-ink-soft">
              <li>• No rainfall, humidity, wind or air quality.</li>
              <li>• No prices, flight times or seasonality of crowds.</li>
              <li>• No individual traveller behaviour or satisfaction data.</li>
              <li>• No causal experiment: ratings are editorial descriptions.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-surface-2/30">
        <div className="container-page py-10">
          <SectionHeading
            eyebrow="Model 1"
            title="Recommender limitations"
            description="Rules are learned from 560 baskets. Rare combinations are therefore weakly supported."
          />
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              {
                title: "Small sample",
                body: "560 cities is enough for interpretable rules but too small for fine-grained claims about rare interest combinations.",
              },
              {
                title: "Discretisation",
                body: "Ratings become binary items at a fixed threshold. A city rated 3 and a city rated 1 are treated the same unless another item separates them.",
              },
              {
                title: "Holdout noise",
                body: "The 80/20 split is a single random split with seed 42. F1 varies with the split; the table is a comparison, not a confidence interval.",
              },
            ].map((item) => (
              <div key={item.title} className="card p-4">
                <h3 className="text-sm font-semibold">{item.title}</h3>
                <p className="mt-1.5 text-[0.75rem] leading-relaxed text-muted">{item.body}</p>
              </div>
            ))}
          </div>
          {rules.data ? (
            <p className="mt-4 text-[0.6875rem] text-muted">
              Shipped model: {rules.data.algorithm}, support{" "}
              {rules.data.parameters.minSupport.toFixed(2)}, confidence{" "}
              {rules.data.parameters.minConfidence.toFixed(2)}, threshold{" "}
              {rules.data.parameters.highRatingThreshold}. Holdout F1{" "}
              {rules.data.selectionMetrics.f1.toFixed(3)}, coverage{" "}
              {formatPercent(rules.data.selectionMetrics.coverage, 1)}, {formatNumber(rules.data.rulesCount)}{" "}
              full-data rules.
            </p>
          ) : null}
        </div>
      </section>

      <section className="container-page py-10">
        <SectionHeading
          eyebrow="Model 2"
          title="Climate limitations"
          description="The climate model is deliberately simple: four fixed bands and single-antecedent rules."
        />
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="card p-4">
            <h3 className="text-sm font-semibold">Fixed cut-offs</h3>
            <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-soft">
              Bands are chosen by us, not learned. They are interpretable, but moving a cut-off
              changes the counts and can move a city from one band to another. The band definitions
              are shown on the Climate page so the choice is visible.
            </p>
          </div>
          <div className="card p-4">
            <h3 className="text-sm font-semibold">Multiple testing</h3>
            <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-soft">
              Every band × interest pair is tested with a one-sided Fisher exact test. The
              Benjamini-Hochberg correction controls the false discovery rate across all tested
              pairs; it does not turn an association into a causal effect.
            </p>
          </div>
          <div className="card p-4">
            <h3 className="text-sm font-semibold">Independence</h3>
            <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-soft">
              The test treats cities as independent. Nearby cities share climates and cultures, so
              the effective sample size is smaller than 560.
            </p>
          </div>
          <div className="card p-4">
            <h3 className="text-sm font-semibold">Stability</h3>
            <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-soft">
              Bootstrap Jaccard stability measures how much the rule set changes on 90 % subsamples.
              It is a stability indicator, not a guarantee that the rules generalise to new cities.
            </p>
          </div>
        </div>
        {climate.data ? (
          <p className="mt-4 text-[0.6875rem] text-muted">
            {formatNumber(climate.data.significance.pairsTested)} pairs tested ·{" "}
            {formatNumber(climate.data.significance.rulesKept)} rules kept · max q-value{" "}
            {climate.data.significance.maxQ.toExponential(2)} · stability{" "}
            {climate.data.stability.mean.toFixed(2)} · coverage{" "}
            {formatPercent(climate.data.coverage, 1)}.
          </p>
        ) : null}
      </section>

      <section className="border-t border-line bg-surface-2/40">
        <div className="container-page flex flex-col items-start justify-between gap-4 py-10 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-semibold">Use it as a starting point, not a verdict.</h2>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted">
              Check the rules, read the city profile and make the final call yourself.
            </p>
          </div>
          <ButtonLink to="/recommend">Back to the recommender</ButtonLink>
        </div>
      </section>
    </>
  );
}
