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
import { MONTHS, type MonthlyTemp } from "@travelmind/shared";
import { copy } from "../../i18n";

export function TemperatureChart({
  temps,
  cityName,
  height = 180,
}: {
  temps: MonthlyTemp[];
  cityName: string;
  height?: number;
}) {
  const data = temps.map((temp) => ({
    month: MONTHS.find((month) => month.value === temp.month)?.short ?? String(temp.month),
    avg: temp.avg,
    max: temp.max,
    min: temp.min,
  }));

  return (
    <div style={{ height }} role="img" aria-label={copy.explore.detail.temperatureAria(cityName)}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: -18 }}>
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
            width={40}
            unit="°"
          />
          <Tooltip
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--line)",
              borderRadius: 12,
              fontSize: 11,
              color: "var(--ink)",
            }}
            labelStyle={{ color: "var(--muted)", fontWeight: 700 }}
          />
          <Area
            type="monotone"
            dataKey="avg"
            name={copy.explore.columns.temp}
            stroke="var(--brand)"
            strokeWidth={2}
            fill="var(--brand)"
            fillOpacity={0.18}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="max"
            name="Max"
            stroke="var(--accent)"
            strokeWidth={1.2}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="min"
            name="Min"
            stroke="var(--muted)"
            strokeWidth={1.2}
            dot={false}
            strokeDasharray="3 3"
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
