import { CITY_TYPES, type ProjectionPoint } from "@travelmind/shared";
import { copy } from "../../i18n";
import { Skeleton } from "../ui/Skeleton";

const WIDTH = 640;
const HEIGHT = 340;
const PAD = 10;
const LAT_MIN = -58;
const LAT_MAX = 84;

function project(latitude: number, longitude: number): { x: number; y: number } {
  const lat = Math.max(LAT_MIN, Math.min(LAT_MAX, latitude));
  return {
    x: PAD + ((longitude + 180) / 360) * (WIDTH - PAD * 2),
    y: PAD + ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * (HEIGHT - PAD * 2),
  };
}

const labelled = ["Lisbon", "Kyoto", "Cape Town", "Ushuaia"];

export function CityConstellation({
  points,
  loading,
}: {
  points?: ProjectionPoint[];
  loading?: boolean;
}) {
  if (loading || !points) {
    return (
      <div className="card overflow-hidden p-5 sm:p-6">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-4 aspect-[640/340] w-full rounded-2xl" />
        <div className="mt-4 flex gap-2">
          {CITY_TYPES.map((type) => (
            <Skeleton key={type.id} className="h-6 w-24 rounded-full" />
          ))}
        </div>
      </div>
    );
  }

  const byType = CITY_TYPES.map((type) => ({
    type,
    cities: points.filter((point) => point.typeId === type.id),
  }));

  return (
    <figure className="card relative overflow-hidden p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[0.6875rem] font-extrabold tracking-[0.2em] text-brand uppercase">
            {copy.landing.constellation.eyebrow}
          </p>
          <h2 className="mt-1 text-xl font-semibold">{copy.landing.constellation.title}</h2>
        </div>
        <span className="chip hidden bg-surface-2 sm:inline-flex">560</span>
      </div>

      <div className="relative mt-4 overflow-hidden rounded-2xl border border-line bg-surface-2/60">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="h-auto w-full"
          role="img"
          aria-label={copy.landing.constellation.aria}
        >
          <defs>
            <linearGradient id="atlas-fade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--surface)" stopOpacity="0" />
              <stop offset="100%" stopColor="var(--surface)" stopOpacity="0.35" />
            </linearGradient>
          </defs>

          {[-120, -60, 0, 60, 120].map((longitude) => {
            const x = project(0, longitude).x;
            return (
              <line
                key={longitude}
                x1={x}
                y1={PAD}
                x2={x}
                y2={HEIGHT - PAD}
                stroke="var(--line)"
                strokeWidth="0.7"
                strokeDasharray="2 5"
                opacity="0.7"
              />
            );
          })}
          {[-30, 0, 30, 60].map((latitude) => {
            const y = project(latitude, 0).y;
            return (
              <line
                key={latitude}
                x1={PAD}
                y1={y}
                x2={WIDTH - PAD}
                y2={y}
                stroke="var(--line)"
                strokeWidth="0.7"
                strokeDasharray="2 5"
                opacity="0.7"
              />
            );
          })}

          {byType.map(({ type, cities }) =>
            cities.map((city) => {
              const { x, y } = project(city.latitude, city.longitude);
              return (
                <circle
                  key={city.id}
                  cx={x}
                  cy={y}
                  r={2.3}
                  fill={type.color}
                  opacity={0.78}
                  className="transition-opacity duration-200 hover:opacity-100"
                >
                  <title>{`${city.city}, ${city.country} — ${type.shortName}`}</title>
                </circle>
              );
            }),
          )}

          {labelled.map((name) => {
            const city = points.find((point) => point.city === name);
            if (!city) return null;
            const { x, y } = project(city.latitude, city.longitude);
            const align = x > WIDTH * 0.72 ? "end" : x < WIDTH * 0.2 ? "start" : "middle";
            return (
              <g key={name}>
                <circle cx={x} cy={y} r={4} fill="none" stroke="var(--ink)" strokeWidth="1" opacity="0.45" />
                <text
                  x={x}
                  y={y - 8}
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
          <rect
            x="0"
            y={HEIGHT - 46}
            width={WIDTH}
            height="46"
            fill="url(#atlas-fade)"
            pointerEvents="none"
          />
        </svg>
        <p className="pointer-events-none absolute right-3 bottom-2 text-[10px] font-semibold text-muted">
          {copy.landing.constellation.hint}
        </p>
      </div>

      <figcaption className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
        {CITY_TYPES.map((type) => (
          <span key={type.id} className="inline-flex items-center gap-1.5 text-[0.6875rem] font-bold text-ink-soft">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: type.color }}
            />
            {type.shortName}
          </span>
        ))}
      </figcaption>
      <p className="mt-3 text-xs leading-relaxed text-muted">{copy.landing.constellation.body}</p>
    </figure>
  );
}
