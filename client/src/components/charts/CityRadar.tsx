import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import { RATING_META, type CityRatings } from "@travelmind/shared";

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
    <div
      style={{ height }}
      role="img"
      aria-label={`Radar chart comparing ${cityName} ratings with the traveller's wishes.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke="var(--line)" />
          <PolarAngleAxis
            dataKey="rating"
            tick={{ fill: "var(--muted)", fontSize: 9, fontWeight: 700 }}
          />
          <PolarRadiusAxis domain={[1, 5]} tick={false} axisLine={false} />
          <Radar
            name="City"
            dataKey="city"
            stroke="var(--brand)"
            fill="var(--brand)"
            fillOpacity={0.26}
            strokeWidth={2}
          />
          <Radar
            name="You"
            dataKey="you"
            stroke="var(--accent)"
            fill="var(--accent)"
            fillOpacity={0.1}
            strokeWidth={2}
            strokeDasharray="4 3"
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
