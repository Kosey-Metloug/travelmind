import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import { Link } from "react-router-dom";
import { typeColor, typeName } from "../../lib/format";
import { useTheme } from "../../hooks/useTheme";
import { copy } from "../../i18n";
import { TILE_PROVIDERS } from "./tileProviders";
import "leaflet/dist/leaflet.css";

export interface MapPoint {
  id: string;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  typeId: number;
  score?: number;
  typeName?: string;
}

function FitBounds({ points }: { points: MapPoint[] }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      const only = points[0]!;
      map.setView([only.latitude, only.longitude], 5, { animate: false });
      return;
    }
    const latitudes = points.map((point) => point.latitude);
    const longitudes = points.map((point) => point.longitude);
    map.fitBounds(
      [
        [Math.min(...latitudes), Math.min(...longitudes)],
        [Math.max(...latitudes), Math.max(...longitudes)],
      ],
      { padding: [32, 32], maxZoom: 6, animate: false },
    );
  }, [map, points]);

  return null;
}

export default function CityMap({
  points,
  height = 420,
  ariaLabel = copy.recommend.results.mapAria,
  selectedId,
}: {
  points: MapPoint[];
  height?: number;
  ariaLabel?: string;
  selectedId?: string | null;
}) {
  const { isDark } = useTheme();

  const center = useMemo<[number, number]>(() => {
    if (points.length === 0) return [20, 10];
    return [points[0]!.latitude, points[0]!.longitude];
  }, [points]);

  const [providerIndex, setProviderIndex] = useState(0);
  const provider = TILE_PROVIDERS[providerIndex];
  const subdomains = provider?.subdomains ?? "abc";

  // One attempt per provider: failures are counted for the active provider only,
  // so late errors from the layer we just replaced cannot skip a fallback.
  const attempt = useRef({ index: 0, failures: 0 });

  const handleTileLoad = useCallback((index: number) => {
    if (index === attempt.current.index) attempt.current.failures = 0;
  }, []);

  const handleTileError = useCallback((index: number) => {
    if (index !== attempt.current.index) return;
    attempt.current.failures += 1;
    if (attempt.current.failures < 3) return;
    const next = attempt.current.index + 1;
    attempt.current = { index: next, failures: 0 };
    setProviderIndex(next);
  }, []);

  return (
    <div
      style={{ height }}
      className="relative overflow-hidden rounded-2xl border border-line"
      role="region"
      aria-label={ariaLabel}
    >
      <MapContainer
        center={center}
        zoom={points.length > 1 ? 2 : 5}
        scrollWheelZoom={false}
        className="h-full w-full"
        attributionControl
      >
        {provider ? (
          <>
            <TileLayer
              key={`${provider.id}-base-${isDark ? "dark" : "light"}`}
              url={isDark ? provider.dark : provider.light}
              subdomains={subdomains}
              attribution={provider.attribution}
              maxZoom={provider.maxZoom}
              eventHandlers={{
                tileload: () => handleTileLoad(providerIndex),
                tileerror: () => handleTileError(providerIndex),
              }}
            />
            {isDark && provider.labelsDark ? (
              <TileLayer
                key={`${provider.id}-labels-dark`}
                url={provider.labelsDark}
                subdomains={subdomains}
                maxZoom={provider.maxZoom}
                className={provider.invertDarkLabels ? "map-labels-invert" : undefined}
              />
            ) : null}
            {!isDark && provider.labelsLight ? (
              <TileLayer
                key={`${provider.id}-labels-light`}
                url={provider.labelsLight}
                subdomains={subdomains}
                maxZoom={provider.maxZoom}
              />
            ) : null}
          </>
        ) : (
          <p className="pointer-events-none absolute inset-x-3 bottom-3 z-[500] mx-auto w-fit max-w-full rounded-full border border-line bg-surface/95 px-3 py-1.5 text-center text-[11px] font-semibold text-muted">
            {copy.recommend.results.mapNoBasemap}
          </p>
        )}
        <FitBounds points={points} />
        {points.map((point) => {
          const active = selectedId === point.id;
          return (
            <CircleMarker
              key={point.id}
              center={[point.latitude, point.longitude]}
              radius={active ? 11 : 7}
              pathOptions={{
                color: "var(--surface)",
                weight: 2,
                fillColor: typeColor(point.typeId),
                fillOpacity: active ? 1 : 0.82,
              }}
            >
              <Popup>
                <div className="min-w-[9rem]">
                  <p className="font-display text-base leading-tight font-semibold">{point.city}</p>
                  <p className="mt-0.5 text-[11px] text-muted">{point.country}</p>
                  <p className="mt-1.5 text-[11px] font-bold" style={{ color: typeColor(point.typeId) }}>
                    {point.typeName ?? typeName(point.typeId)}
                  </p>
                  {point.score !== undefined ? (
                    <p className="mt-1 text-[11px] font-bold text-ink-soft">
                      {copy.common.score}: {point.score.toFixed(2)}
                    </p>
                  ) : null}
                  <Link
                    to={`/explore?city=${encodeURIComponent(point.id)}`}
                    className="mt-2 inline-block text-[11px] font-bold text-brand underline underline-offset-2"
                  >
                    {copy.explore.detail.title}
                  </Link>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
