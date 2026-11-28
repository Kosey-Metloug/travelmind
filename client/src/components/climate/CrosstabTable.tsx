import { CITY_TYPES, type ClimateCluster, type ClimateCrosstab } from "@travelmind/shared";
import { copy } from "../../i18n";
import { formatShare } from "../../lib/format";

export function CrosstabTable({
  crosstab,
  clusters,
  noiseName,
}: {
  crosstab: ClimateCrosstab;
  clusters: ClimateCluster[];
  noiseName: string;
}) {
  const names = crosstab.climateIds.map((id) => {
    if (id === -1) return noiseName;
    return clusters.find((cluster) => cluster.id === id)?.name ?? copy.climate.clusterLabel(id);
  });

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
      <table className="w-full min-w-[42rem] border-collapse text-sm">
        <caption className="sr-only">{copy.climate.crosstabAria}</caption>
        <thead>
          <tr className="border-b border-line bg-surface-2/40">
            <th
              scope="col"
              className="px-3 py-2 text-left text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase"
            >
              {copy.climate.travelType}
            </th>
            {names.map((name, index) => (
              <th
                key={`${name}-${index}`}
                scope="col"
                className="px-2 py-2 text-center text-[0.5625rem] font-extrabold tracking-wide text-muted uppercase"
              >
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {crosstab.travelTypes.map((typeId, rowIndex) => {
            const meta = CITY_TYPES.find((type) => type.id === typeId);
            return (
              <tr key={typeId} className="border-b border-line last:border-0">
                <th scope="row" className="px-3 py-2.5 text-left">
                  <span className="inline-flex items-center gap-1.5 text-[0.6875rem] font-bold">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: meta?.color ?? "var(--brand)" }}
                    />
                    {meta?.shortName ?? typeId}
                  </span>
                </th>
                {crosstab.climateIds.map((climateId, columnIndex) => {
                  const count = crosstab.counts[rowIndex]?.[columnIndex] ?? 0;
                  const share = crosstab.rowShare[rowIndex]?.[columnIndex] ?? 0;
                  return (
                    <td
                      key={climateId}
                      className="px-2 py-2.5 text-center"
                      title={`${meta?.name ?? typeId} × ${
                        names[columnIndex]
                      }: ${count} (${formatShare(share)})`}
                    >
                      <span className="block text-[0.75rem] font-extrabold tabular-nums">
                        {count}
                      </span>
                      <span className="block text-[0.5625rem] font-semibold text-muted tabular-nums">
                        {formatShare(share)}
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
