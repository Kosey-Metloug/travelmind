import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { CITY_TYPES, type ProjectionPoint } from "@travelmind/shared";
import { copy } from "../../i18n";
import { typeColor } from "../../lib/format";

function ScatterTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: ProjectionPoint }>;
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2 shadow-[var(--shadow-lift)]">
      <p className="font-display text-sm leading-tight font-semibold">{point.city}</p>
      <p className="text-[0.625rem] text-muted">{point.country}</p>
      <p className="mt-1 text-[0.625rem] font-bold" style={{ color: typeColor(point.typeId) }}>
        {point.typeName}
      </p>
      <p className="text-[0.625rem] text-muted">
        {copy.explore.columns.score}: {point.distOwn.toFixed(3)}
      </p>
    </div>
  );
}

export default function ProjectionScatter({
  points,
  onSelect,
  height = 420,
}: {
  points: ProjectionPoint[];
  onSelect: (id: string) => void;
  height?: number;
}) {
  const grouped = CITY_TYPES.map((type) => ({
    type,
    data: points.filter((point) => point.typeId === type.id),
  }));

  const openPoint = (data: unknown) => {
    const point = (data as { payload?: ProjectionPoint } | undefined)?.payload;
    if (point) onSelect(point.id);
  };

  return (
    <div style={{ height }} role="img" aria-label={copy.explore.scatterAria}>
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 12, right: 16, bottom: 8, left: 0 }}>
          <CartesianGrid stroke="var(--line)" strokeDasharray="2 4" />
          <XAxis
            type="number"
            dataKey="x"
            name="PC1"
            tick={{ fill: "var(--muted)", fontSize: 10 }}
            stroke="var(--line)"
            tickLine={false}
          />
          <YAxis
            type="number"
            dataKey="y"
            name="PC2"
            width={38}
            tick={{ fill: "var(--muted)", fontSize: 10 }}
            stroke="var(--line)"
            tickLine={false}
          />
          <ZAxis range={[28, 60]} />
          <ReferenceLine x={0} stroke="var(--line)" strokeDasharray="4 4" />
          <ReferenceLine y={0} stroke="var(--line)" strokeDasharray="4 4" />
          <Tooltip content={<ScatterTooltip />} cursor={{ strokeDasharray: "3 3" }} />
          {grouped.map(({ type, data }) => (
            <Scatter
              key={type.id}
              name={type.shortName}
              data={data}
              fill={type.color}
              fillOpacity={0.76}
              shape="circle"
              isAnimationActive={false}
              onClick={openPoint}
              cursor="pointer"
            />
          ))}
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}
