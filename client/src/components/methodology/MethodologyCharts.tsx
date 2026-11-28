import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  RATING_META,
  type ClimateDbscanRow,
  type ClimateKMeansRow,
  type ModelMetricRow,
  type ModelMetrics,
} from "@travelmind/shared";
import { copy } from "../../i18n";

const tooltipStyle = {
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: 12,
  fontSize: 11,
  color: "var(--ink)",
} as const;

export function KSelectionChart({
  rows,
  chosenK,
}: {
  rows: ModelMetricRow[];
  chosenK: number;
}) {
  return (
    <div
      className="h-[300px]"
      role="img"
      aria-label={copy.methodology.k.chartAria}
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="var(--line)" strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="k"
            tick={{ fill: "var(--muted)", fontSize: 10 }}
            stroke="var(--line)"
            tickLine={false}
            label={{
              value: "K",
              position: "insideBottomRight",
              offset: -2,
              fill: "var(--muted)",
              fontSize: 10,
            }}
          />
          <YAxis
            yAxisId="silhouette"
            domain={[0, 0.35]}
            tick={{ fill: "var(--muted)", fontSize: 10 }}
            stroke="var(--line)"
            tickLine={false}
          />
          <YAxis
            yAxisId="db"
            orientation="right"
            domain={[0, 3]}
            tick={{ fill: "var(--muted)", fontSize: 10 }}
            stroke="var(--line)"
            tickLine={false}
          />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={(value) => `K = ${value}`} />
          <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700 }} />
          <ReferenceLine
            yAxisId="silhouette"
            x={chosenK}
            stroke="var(--accent)"
            strokeDasharray="4 4"
            label={{ value: `K=${chosenK}`, fill: "var(--accent)", fontSize: 10, position: "top" }}
          />
          <Line
            yAxisId="silhouette"
            type="monotone"
            dataKey="kmeansSilhouette"
            name={copy.methodology.k.silhouette}
            stroke="var(--brand)"
            strokeWidth={2.2}
            dot={{ r: 2.5, fill: "var(--brand)" }}
            isAnimationActive={false}
          />
          <Line
            yAxisId="db"
            type="monotone"
            dataKey="kmeansDaviesBouldin"
            name={copy.methodology.k.davies}
            stroke="var(--accent)"
            strokeWidth={2}
            strokeDasharray="5 3"
            dot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StabilityChart({
  seeds,
  scores,
}: {
  seeds: number[];
  scores: number[];
}) {
  const data = seeds.map((seed, index) => ({ seed: String(seed), ari: scores[index] ?? 0 }));
  return (
    <div
      className="h-[240px]"
      role="img"
      aria-label={copy.methodology.stability.chartAria}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid stroke="var(--line)" strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="seed"
            tick={{ fill: "var(--muted)", fontSize: 10 }}
            stroke="var(--line)"
            tickLine={false}
          />
          <YAxis
            domain={[0, 1]}
            tick={{ fill: "var(--muted)", fontSize: 10 }}
            stroke="var(--line)"
            tickLine={false}
            tickFormatter={(value: number) => value.toFixed(1)}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value) => [Number(value).toFixed(3), "ARI"]}
            labelFormatter={(value) => `${copy.methodology.stability.seed} ${value}`}
          />
          <Bar
            dataKey="ari"
            fill="var(--brand)"
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
            maxBarSize={34}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ClimateComparisonChart({
  rows,
}: {
  rows: ClimateKMeansRow[];
}) {
  const best = Math.max(
    0.1,
    ...rows.map((row) => Math.max(row.kmeansSilhouette, row.wardSilhouette)),
  );
  return (
    <div
      className="h-[280px]"
      role="img"
      aria-label={copy.methodology.climate.comparisonAria}
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="var(--line)" strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="k"
            tick={{ fill: "var(--muted)", fontSize: 10 }}
            stroke="var(--line)"
            tickLine={false}
            label={{
              value: copy.methodology.climate.k,
              position: "insideBottomRight",
              offset: -2,
              fill: "var(--muted)",
              fontSize: 10,
            }}
          />
          <YAxis
            domain={[0, Math.ceil((best + 0.05) * 10) / 10]}
            tick={{ fill: "var(--muted)", fontSize: 10 }}
            stroke="var(--line)"
            tickLine={false}
            tickFormatter={(value: number) => value.toFixed(2)}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelFormatter={(value) => `K = ${value}`}
            formatter={(value) => Number(value).toFixed(3)}
          />
          <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700 }} />
          <Line
            type="monotone"
            dataKey="kmeansSilhouette"
            name={copy.methodology.climate.kmeans}
            stroke="var(--brand)"
            strokeWidth={2.2}
            dot={{ r: 2.5, fill: "var(--brand)" }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="wardSilhouette"
            name={copy.methodology.climate.ward}
            stroke="var(--accent)"
            strokeWidth={2}
            strokeDasharray="5 3"
            dot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ClimateKDistanceChart({
  distances,
  minSamples,
}: {
  distances: number[];
  minSamples: number;
}) {
  const data = distances.map((distance, index) => ({
    rank: index + 1,
    distance,
  }));
  return (
    <div
      className="h-[260px]"
      role="img"
      aria-label={copy.methodology.climate.kdistanceAria}
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="var(--line)" strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="rank"
            tick={{ fill: "var(--muted)", fontSize: 10 }}
            stroke="var(--line)"
            tickLine={false}
            tickFormatter={(value: number) => String(value)}
          />
          <YAxis
            tick={{ fill: "var(--muted)", fontSize: 10 }}
            stroke="var(--line)"
            tickLine={false}
            tickFormatter={(value: number) => value.toFixed(1)}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelFormatter={(value) => `City ${value}`}
            formatter={(value) => [`${Number(value).toFixed(3)}`, `k = ${minSamples}`]}
          />
          <Line
            type="monotone"
            dataKey="distance"
            stroke="var(--brand)"
            strokeWidth={2.2}
            dot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ClimateGridHeatmap({
  rows,
  chosen,
}: {
  rows: ClimateDbscanRow[];
  chosen: { eps: number; minSamples: number };
}) {
  const epsValues = [...new Set(rows.map((row) => row.eps))].sort((a, b) => a - b);
  const sampleValues = [...new Set(rows.map((row) => row.minSamples))].sort(
    (a, b) => a - b,
  );
  const byKey = new Map(rows.map((row) => [`${row.eps}-${row.minSamples}`, row]));
  const maxSilhouette = Math.max(
    0.01,
    ...rows.map((row) => row.silhouette ?? 0),
  );

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
      <table className="w-full min-w-[56rem] border-collapse text-sm">
        <caption className="sr-only">{copy.methodology.climate.gridAria}</caption>
        <thead>
          <tr className="border-b border-line">
            <th
              scope="col"
              className="sticky left-0 z-10 bg-surface px-2 py-2 text-left text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase"
            >
              {copy.methodology.climate.minSamples}
            </th>
            {epsValues.map((eps) => (
              <th
                key={eps}
                scope="col"
                className="px-0.5 py-2 text-center text-[0.5rem] font-extrabold tracking-wide text-muted tabular-nums"
              >
                {eps.toFixed(2)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sampleValues.map((minSamples) => (
            <tr key={minSamples} className="border-b border-line last:border-0">
              <th
                scope="row"
                className="sticky left-0 z-10 bg-surface px-2 py-1 text-left text-[0.625rem] font-extrabold tabular-nums"
              >
                {minSamples}
              </th>
              {epsValues.map((eps) => {
                const row = byKey.get(`${eps}-${minSamples}`);
                const silhouette = row?.silhouette ?? null;
                const isChosen =
                  eps === chosen.eps && minSamples === chosen.minSamples;
                const intensity =
                  silhouette === null
                    ? 0
                    : 10 + (Math.max(0, silhouette) / maxSilhouette) * 78;
                return (
                  <td key={eps} className="px-0.5 py-0.5 text-center">
                    <span
                      className="mx-auto grid h-7 w-full min-w-7 place-items-center rounded text-[0.5625rem] font-extrabold tabular-nums"
                      style={{
                        backgroundColor:
                          silhouette === null
                            ? "var(--surface-2)"
                            : `color-mix(in srgb, var(--brand) ${intensity}%, var(--surface))`,
                        color:
                          silhouette !== null && intensity > 52
                            ? "#ffffff"
                            : "var(--ink)",
                        boxShadow: isChosen ? "0 0 0 2px var(--brand)" : undefined,
                      }}
                      title={
                        row
                          ? `eps ${row.eps} · min_samples ${row.minSamples}: ${
                              row.clusters
                            } clusters, ${(row.noiseShare * 100).toFixed(1)}% noise, ${
                              row.silhouette === null
                                ? copy.methodology.climate.none
                                : row.silhouette.toFixed(3)
                            } silhouette`
                          : copy.methodology.climate.none
                      }
                    >
                      {silhouette === null ? "—" : silhouette.toFixed(2)}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const DIST_COLORS = [
  "color-mix(in srgb, var(--brand) 22%, var(--surface))",
  "color-mix(in srgb, var(--brand) 40%, var(--surface))",
  "color-mix(in srgb, var(--brand) 58%, var(--surface))",
  "color-mix(in srgb, var(--brand) 76%, var(--surface))",
  "var(--brand)",
];

export function DistributionChart({
  distributions,
}: {
  distributions: ModelMetrics["ratingDistributions"];
}) {
  const data = RATING_META.map((rating) => {
    const counts = distributions[rating.id] ?? {};
    return {
      rating: rating.label,
      "1": counts["1"] ?? 0,
      "2": counts["2"] ?? 0,
      "3": counts["3"] ?? 0,
      "4": counts["4"] ?? 0,
      "5": counts["5"] ?? 0,
    };
  });

  return (
    <div
      className="h-[320px]"
      role="img"
      aria-label={copy.methodology.distributions.aria}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: -16 }}>
          <CartesianGrid stroke="var(--line)" strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="rating"
            tick={{ fill: "var(--muted)", fontSize: 9 }}
            stroke="var(--line)"
            tickLine={false}
            interval={0}
            angle={-25}
            textAnchor="end"
            height={54}
          />
          <YAxis
            tick={{ fill: "var(--muted)", fontSize: 10 }}
            stroke="var(--line)"
            tickLine={false}
          />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700 }} />
          {(["1", "2", "3", "4", "5"] as const).map((value, index) => (
            <Bar
              key={value}
              dataKey={value}
              name={`${copy.methodology.distributions.rating} ${value}`}
              stackId="ratings"
              fill={DIST_COLORS[index]}
              isAnimationActive={false}
              maxBarSize={52}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CorrelationHeatmap({
  labels,
  matrix,
}: {
  labels: string[];
  matrix: number[][];
}) {
  return (
    <div className="overflow-x-auto">
      <table
        className="w-full min-w-[32rem] border-collapse"
        aria-label={copy.methodology.correlation.aria}
      >
        <thead>
          <tr>
            <th scope="col" className="p-1" />
            {labels.map((label) => (
              <th
                key={label}
                scope="col"
                className="p-1 text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase"
              >
                {label.slice(0, 4)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, rowIndex) => (
            <tr key={labels[rowIndex] ?? rowIndex}>
              <th
                scope="row"
                className="p-1 pr-2 text-right text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase"
              >
                {labels[rowIndex]}
              </th>
              {row.map((value, columnIndex) => {
                const intensity = Math.min(1, Math.abs(value)) * 80;
                const color = value >= 0 ? "var(--brand)" : "var(--type-lively)";
                return (
                  <td key={`${rowIndex}-${columnIndex}`} className="p-0.5">
                    <span
                      className="grid h-8 w-full min-w-7 place-items-center rounded text-[0.5625rem] font-bold tabular-nums"
                      style={{
                        backgroundColor: `color-mix(in srgb, ${color} ${intensity}%, transparent)`,
                      }}
                      title={`${labels[rowIndex]} × ${labels[columnIndex]}: ${value.toFixed(3)}`}
                    >
                      {value.toFixed(2)}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-[0.625rem] text-muted">
        {copy.methodology.correlation.scale} {copy.methodology.correlation.value} ∈ [−1, 1].
      </p>
    </div>
  );
}
