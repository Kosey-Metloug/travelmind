import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { MONTHS, type ClimateCluster } from "@travelmind/shared";
import { copy } from "../../i18n";
import { climateColor, formatShare } from "../../lib/format";

const tooltipStyle = {
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: 12,
  fontSize: 11,
  color: "var(--ink)",
} as const;

function ClimateCurveCard({ cluster }: { cluster: ClimateCluster }) {
  const color = climateColor(cluster.id);
  const data = cluster.meanCurve.map((mean, index) => ({
    month: MONTHS[index]?.short ?? String(index + 1),
    mean,
    band: [cluster.minCurve[index] ?? mean, cluster.maxCurve[index] ?? mean] as [
      number,
      number,
    ],
  }));

  return (
    <article className="card overflow-hidden">
      <div className="h-1 w-full" style={{ backgroundColor: color }} aria-hidden="true" />
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base leading-tight font-semibold">{cluster.name}</h3>
            <p className="mt-0.5 text-[0.6875rem] font-semibold text-muted">
              {cluster.size} {copy.common.cities} · {formatShare(cluster.share)}
            </p>
          </div>
          <span
            aria-hidden="true"
            className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: color }}
          />
        </div>

        <div
          className="mt-2 h-[190px]"
          role="img"
          aria-label={copy.climate.curvesAria(cluster.name)}
        >
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 6, bottom: 0, left: -20 }}>
              <CartesianGrid stroke="var(--line)" strokeDasharray="2 4" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fill: "var(--muted)", fontSize: 9 }}
                stroke="var(--line)"
                tickLine={false}
                interval={0}
              />
              <YAxis
                tick={{ fill: "var(--muted)", fontSize: 9 }}
                stroke="var(--line)"
                tickLine={false}
                width={42}
                unit="°"
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(value, name) =>
                  Array.isArray(value)
                    ? [
                        `${Number(value[0]).toFixed(1)}–${Number(value[1]).toFixed(1)} °C`,
                        String(name),
                      ]
                    : [`${Number(value).toFixed(1)} °C`, String(name)]
                }
              />
              <Area
                type="monotone"
                dataKey="band"
                name={copy.climate.band}
                stroke="none"
                fill={color}
                fillOpacity={0.16}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="mean"
                name={copy.climate.mean}
                stroke={color}
                strokeWidth={2.2}
                dot={{ r: 2, fill: color }}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[0.625rem] font-bold text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-4 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
            {copy.climate.mean}
          </span>
          <span>
            {copy.climate.seasonality}: {cluster.avgRange.toFixed(1)} °C · {copy.climate.mean}:{" "}
            {cluster.avgMean.toFixed(1)} °C
          </span>
        </div>
      </div>
    </article>
  );
}

export function ClimateCurves({ clusters }: { clusters: ClimateCluster[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {clusters.map((cluster) => (
        <ClimateCurveCard key={cluster.id} cluster={cluster} />
      ))}
    </div>
  );
}
