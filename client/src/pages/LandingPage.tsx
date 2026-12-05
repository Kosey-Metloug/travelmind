import { useMeta } from "../hooks/useApi";
import { Seo } from "../hooks/useSeo";
import { ButtonLink } from "../components/ui/Button";
import { SectionHeading } from "../components/ui/SectionHeading";
import { CityConstellation } from "../components/landing/CityConstellation";
import { formatNumber, formatPercent } from "../lib/format";
import { copy } from "../i18n";

export default function LandingPage() {
  const meta = useMeta();
  const model = meta.data?.model;
  const stats = meta.data?.stats;

  return (
    <>
      <Seo title={copy.meta.title} description={copy.meta.description} path="/" />

      <section className="relative overflow-hidden border-b border-line">
        <div className="grid-paper absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="container-page relative grid gap-12 pt-14 pb-16 lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:gap-14 lg:pt-20 lg:pb-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1.5 text-[0.6875rem] font-extrabold tracking-[0.16em] text-brand uppercase backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
              Two explainable models · no hidden grouping
            </span>
            <h1 className="text-balance mt-6 max-w-2xl font-display text-5xl leading-[0.98] font-semibold sm:text-6xl lg:text-[4.25rem]">
              Travel advice you can <span className="text-brand">read</span>, rule by rule.
            </h1>
            <p className="text-pretty mt-6 max-w-xl text-base leading-relaxed text-ink-soft">
              TravelMind pairs an association-rule recommender with a climate model built on fixed,
              interpretable temperature bands. Every match lists the rules behind it, with support,
              confidence and lift.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink to="/recommend">Find my city</ButtonLink>
              <ButtonLink to="/methodology" variant="secondary">
                Read the method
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
              Apriori and FP-Growth · Fisher exact · Benjamini–Hochberg
            </p>
          </div>

          <div className="lg:pl-4">
            <CityConstellation />
          </div>
        </div>

        <div className="container-page relative pb-10">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4">
            {[
              ["Cities", stats ? formatNumber(stats.cities) : "560"],
              ["Model 1 rules", model ? formatNumber(model.rules) : "—"],
              ["Climate rules", model ? String(model.climate.rules) : "—"],
              ["Golden cases", model ? String(model.goldenCases) : "—"],
            ].map(([label, value]) => (
              <div key={label} className="bg-surface/90 p-4 backdrop-blur">
                <dt className="text-[0.625rem] font-extrabold tracking-[0.16em] text-muted uppercase">
                  {label}
                </dt>
                <dd className="mt-1 font-display text-3xl font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="container-page py-16 sm:py-20">
        <SectionHeading
          eyebrow="The two models"
          title="One recommender. One climate explorer."
          description="Both models are association rules over fixed, human-readable items. Neither assigns a city to a group learned from the data."
        />

        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          <article className="card overflow-hidden">
            <div className="h-1 bg-brand" aria-hidden="true" />
            <div className="p-6">
              <p className="text-[0.625rem] font-extrabold tracking-[0.18em] text-brand uppercase">
                Model 1 · recommender
              </p>
              <h3 className="mt-2 text-2xl font-semibold">Association rules over city traits</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                Each city becomes a basket: its budget level plus every rating at 4 or more. The
                model mines rules such as{" "}
                <span className="font-semibold text-ink">
                  cuisine + culture → urban
                </span>{" "}
                across 54 Apriori / FP-Growth configurations and selects the best held-out F1.
              </p>
              <ul className="mt-4 space-y-1.5 text-[0.8125rem] text-ink-soft">
                <li>• {model ? formatNumber(model.rules) : "—"} rules mined on all 560 cities</li>
                <li>• {model ? formatPercent(model.f1) : "—"} held-out F1, {model ? formatPercent(model.coverage) : "—"} coverage</li>
                <li>• Explanation panel with the exact fired rules</li>
              </ul>
              <ButtonLink to="/recommend" size="sm" className="mt-5">
                Open the recommender
              </ButtonLink>
            </div>
          </article>

          <article className="card overflow-hidden">
            <div className="h-1 bg-accent" aria-hidden="true" />
            <div className="p-6">
              <p className="text-[0.625rem] font-extrabold tracking-[0.18em] text-accent uppercase">
                Model 2 · climate
              </p>
              <h3 className="mt-2 text-2xl font-semibold">A-priori temperature bands</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                Four fixed bands describe each city: yearly mean, annual range, hot months and
                cold months. Rules link a band to a travel interest, with Fisher exact p-values
                corrected by Benjamini-Hochberg.
              </p>
              <ul className="mt-4 space-y-1.5 text-[0.8125rem] text-ink-soft">
                <li>• {model ? model.climate.rules : "—"} climate rules kept after FDR</li>
                <li>• Bootstrap Jaccard stability {model ? model.climate.stability.toFixed(2) : "—"}</li>
                <li>• Band explorer, rules table and climate finder</li>
              </ul>
              <ButtonLink to="/climate" size="sm" variant="secondary" className="mt-5">
                Explore the climate model
              </ButtonLink>
            </div>
          </article>
        </div>
      </section>

      <section className="border-y border-line bg-surface-2/40">
        <div className="container-page py-16 sm:py-20">
          <SectionHeading
            eyebrow="How it works"
            title="From a basket to a shortlist"
            description="The pipeline is deliberately small enough to audit end to end."
          />
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Describe the cities",
                body: "Ratings become high items at a fixed threshold; budget becomes one item. No learned labels.",
              },
              {
                step: "02",
                title: "Mine and test rules",
                body: "Apriori and FP-Growth are compared across 54 configurations. Fisher and FDR keep the climate rules honest.",
              },
              {
                step: "03",
                title: "Score and explain",
                body: "Interest fit, fired rules, budget and weather are weighted. Every card lists the rules that contributed.",
              },
            ].map((item) => (
              <li key={item.step} className="card p-5">
                <span className="font-display text-3xl font-light text-brand/50">{item.step}</span>
                <h3 className="mt-2 text-lg font-semibold">{item.title}</h3>
                <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-muted">{item.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
