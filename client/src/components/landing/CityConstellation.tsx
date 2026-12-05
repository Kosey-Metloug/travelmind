import { Link } from "react-router-dom";
import { CLIMATE_FEATURE_META, type CityPoint } from "@travelmind/shared";
import { useCityPoints } from "../../hooks/useApi";
import { formatNumber } from "../../lib/format";
import { Skeleton } from "../ui/Skeleton";

const WIDTH = 640;
const HEIGHT = 340;
const PAD = 12;
const LAT_MIN = -58;
const LAT_MAX = 84;

const MEAN_BANDS = ["cold", "cool", "mild", "hot"] as const;
type MeanBand = (typeof MEAN_BANDS)[number];

const BAND_COLORS: Record<MeanBand, string> = {
  cold: "#2E7C9B",
  cool: "#3F7D58",
  mild: "#A67C2E",
  hot: "#C0563F",
};

const BAND_LABELS: Record<MeanBand, string> = {
  cold: "Cold",
  cool: "Cool",
  mild: "Mild",
  hot: "Hot",
};

const LABELLED = ["Lisbon", "Kyoto", "Cape Town", "Ushuaia"];

function project(latitude: number, longitude: number): { x: number; y: number } {
  const lat = Math.max(LAT_MIN, Math.min(LAT_MAX, latitude));
  return {
    x: PAD + ((longitude + 180) / 360) * (WIDTH - PAD * 2),
    y: PAD + ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * (HEIGHT - PAD * 2),
  };
}

function meanBand(point: CityPoint): MeanBand {
  const band = point.bands.mean as MeanBand;
  return MEAN_BANDS.includes(band) ? band : "mild";
}

function bandCount(points: CityPoint[], band: MeanBand): number {
  return points.filter((point) => meanBand(point) === band).length;
}

export function CityConstellation() {
  const { data, isLoading } = useCityPoints();
  const points = data?.points ?? [];

  if (isLoading || points.length === 0) {
    return (
      <figure className="card p-5 sm:p-6">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="mt-3 h-6 w-64" />
        <Skeleton className="mt-4 aspect-[640/340] w-full rounded-2xl" />
        <div className="mt-4 flex flex-wrap gap-2">
          {MEAN_BANDS.map((band) => (
            <Skeleton key={band} className="h-6 w-20 rounded-full" />
          ))}
        </div>
      </figure>
    );
  }

  return (
    <figure className="card overflow-hidden">
      <div className="flex items-start justify-between gap-4 p-5 pb-0 sm:p-6 sm:pb-0">
        <div>
          <p className="text-[0.625rem] font-extrabold tracking-[0.2em] text-brand uppercase">
            The catalogue, plotted
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold sm:text-2xl">
            Every city is one dot.
          </h2>
        </div>
        <span className="chip shrink-0 bg-surface-2">
          {formatNumber(points.length)} cities
        </span>
      </div>

      <div className="relative mt-4 overflow-hidden border-y border-line bg-surface-2/50">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="h-auto w-full"
          role="img"
          aria-label={`World map plotting ${points.length} cities, coloured by fixed yearly mean temperature band.`}
        >
          {[-120, -60, 0, 60, 120].map((longitude) => {
            const x = project(0, longitude).x;
            return (
              <line
                key={`lon-${longitude}`}
                x1={x}
                y1={PAD}
                x2={x}
                y2={HEIGHT - PAD}
                stroke="var(--line)"
                strokeWidth="0.7"
                strokeDasharray="2 5"
                opacity="0.65"
              />
            );
          })}
          {[-30, 0, 30, 60].map((latitude) => {
            const y = project(latitude, 0).y;
            return (
              <line
                key={`lat-${latitude}`}
                x1={PAD}
                y1={y}
                x2={WIDTH - PAD}
                y2={y}
                stroke="var(--line)"
                strokeWidth="0.7"
                strokeDasharray="2 5"
                opacity="0.65"
              />
            );
          })}

          {MEAN_BANDS.map((band) =>
            points
              .filter((point) => meanBand(point) === band)
              .map((point) => {
                const { x, y } = project(point.latitude, point.longitude);
                return (
                  <circle
                    key={point.id}
                    cx={x}
                    cy={y}
                    r={2.4}
                    fill={BAND_COLORS[band]}
                    opacity={0.82}
                    className="transition-opacity duration-200 hover:opacity-100"
                  >
                    <title>{`${point.city}, ${point.country} — mean ${point.tempYear.toFixed(1)} °C (${band})`}</title>
                  </circle>
                );
              }),
          )}

          {LABELLED.map((name) => {
            const point = points.find((candidate) => candidate.city === name);
            if (!point) return null;
            const { x, y } = project(point.latitude, point.longitude);
            const align = x > WIDTH * 0.74 ? "end" : x < WIDTH * 0.18 ? "start" : "middle";
            return (
              <g key={name}>
                <circle
                  cx={x}
                  cy={y}
                  r={4.5}
                  fill="none"
                  stroke="var(--ink)"
                  strokeWidth="1"
                  opacity="0.35"
                />
                <text
                  x={x}
                  y={y - 9}
                  textAnchor={align}
                  fontSize="10"
                  fontWeight="700"
                  fill="var(--ink)"
                  stroke="var(--surface-2)"
                  strokeWidth="3"
                  paintOrder="stroke"
                >
                  {name}
                </text>
              </g>
            );
          })}
        </svg>
        <p className="pointer-events-none absolute right-3 bottom-2 text-[10px] font-semibold text-muted">
          Colour = fixed yearly mean band
        </p>
      </div>

      <figcaption className="p-5 pt-4 sm:p-6 sm:pt-4">
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {MEAN_BANDS.map((band) => (
            <span
              key={band}
              className="inline-flex items-center gap-1.5 text-[0.6875rem] font-bold text-ink-soft"
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: BAND_COLORS[band] }}
              />
              {BAND_LABELS[band]}
              <span className="font-semibold text-muted">{bandCount(points, band)}</span>
            </span>
          ))}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted">
          Four bands, fixed before the first run. The mean band follows{" "}
          {CLIMATE_FEATURE_META.mean.bands
            .map((band) => `${band.label} (${band.text})`)
            .join(", ")}
          .
        </p>
        <Link
          to="/explore"
          className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-brand underline underline-offset-4"
        >
          Explore all cities
          <span aria-hidden="true">→</span>
        </Link>
      </figcaption>
    </figure>
  );
}
