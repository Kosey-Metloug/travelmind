import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import { RATING_META, type CityRatings } from "@travelmind/shared";
import { copy } from "../../i18n";

export function CityRadar({
  ratings,
  wishes,
  cityName,
  height = 260,
}: {
  ratings: CityRatings;
  wishes: Partial<CityRatings>;
  cityName: string;
  height?: number;
}) {
  const data = RATING_META.map((rating) => ({
    rating: rating.label,
    city: ratings[rating.id],
    you: wishes[rating.id] ?? null,
  }));

  return (
    <div style={{ height }} role="img" aria-label={copy.recommend.card.radarAria(cityName)}>
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke="var(--line)" />
          <PolarAngleAxis
            dataKey="rating"
            tick={{ fill: "var(--muted)", fontSize: 10, fontWeight: 700 }}
          />
          <PolarRadiusAxis domain={[1, 5]} tick={false} axisLine={false} />
          <Radar
            name={copy.recommend.card.cityLegend}
            dataKey="city"
            stroke="var(--brand)"
            fill="var(--brand)"
            fillOpacity={0.28}
            strokeWidth={2}
          />
          <Radar
            name={copy.recommend.card.youLegend}
            dataKey="you"
            stroke="var(--accent)"
            fill="var(--accent)"
            fillOpacity={0.12}
            strokeWidth={2}
            strokeDasharray="4 3"
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
