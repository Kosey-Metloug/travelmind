import { MONTHS, type ClimateCluster } from "@travelmind/shared";
import { copy } from "../../i18n";
import { climateColor } from "../../lib/format";

export function ClimateHeatmap({ clusters }: { clusters: ClimateCluster[] }) {
  const values = clusters.flatMap((cluster) => cluster.meanCurve);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
      <table className="w-full min-w-[46rem] border-collapse text-sm">
        <caption className="sr-only">{copy.climate.heatmapAria}</caption>
        <thead>
          <tr className="border-b border-line">
            <th
              scope="col"
              className="sticky left-0 z-10 bg-surface px-3 py-2 text-left text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase"
            >
              {copy.climate.climateColumn}
            </th>
            {MONTHS.map((month) => (
              <th
                key={month.value}
                scope="col"
                className="px-1 py-2 text-center text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase"
              >
                {month.short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {clusters.map((cluster) => {
            const color = climateColor(cluster.id);
            return (
              <tr key={cluster.id} className="border-b border-line last:border-0">
                <th
                  scope="row"
                  className="sticky left-0 z-10 bg-surface px-3 py-2 text-left text-[0.6875rem] font-bold whitespace-nowrap"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    {cluster.name}
                  </span>
                </th>
                {cluster.meanCurve.map((value, index) => {
                  const intensity = 12 + ((value - min) / span) * 73;
                  return (
                    <td key={index} className="px-0.5 py-1 text-center">
                      <span
                        className="mx-auto grid h-8 w-full min-w-8 place-items-center rounded-md text-[0.6875rem] font-extrabold tabular-nums"
                        style={{
                          backgroundColor: `color-mix(in srgb, ${color} ${intensity}%, var(--surface))`,
                          color: intensity > 55 ? "#ffffff" : "var(--ink)",
                        }}
                        title={`${cluster.name} · ${
                          MONTHS[index]?.label ?? index + 1
                        }: ${value.toFixed(1)} °C`}
                      >
                        {value.toFixed(0)}
                      </span>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
