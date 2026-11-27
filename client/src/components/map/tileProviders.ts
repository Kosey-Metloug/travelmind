/**
 * Basemap providers for the Leaflet map.
 *
 * Both providers are key-free and allow attribution-only use. They are tried in
 * order: if enough tiles fail to load (blocked network, CDN outage, rate limit),
 * `CityMap` automatically falls back to the next provider and, in the worst case,
 * renders the markers on the plain theme background.
 *
 * OpenStreetMap's own tile server is intentionally not used: its usage policy
 * blocks browser apps that are not a registered OSM project.
 */
export interface TileProvider {
  id: string;
  /** Base layer for the light theme. */
  light: string;
  /** Base layer for the dark theme. */
  dark: string;
  /** Optional transparent label overlay drawn above the light base layer. */
  labelsLight?: string;
  /** Optional transparent label overlay drawn above the dark base layer. */
  labelsDark?: string;
  /** True when the dark label overlay is drawn for a light background (dark text). */
  invertDarkLabels?: boolean;
  attribution: string;
  maxZoom: number;
  /** Leaflet subdomains, only meaningful when the URL contains `{s}`. */
  subdomains?: string;
}

export const TILE_PROVIDERS: TileProvider[] = [
  {
    id: "esri-canvas",
    light:
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    dark: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    labelsLight:
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
    labelsDark:
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
    invertDarkLabels: true,
    attribution:
      'Tiles &copy; <a href="https://www.esri.com/">Esri</a> — Esri, HERE, Garmin, &copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
  {
    id: "carto-positron",
    light: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
    dark: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    maxZoom: 20,
    subdomains: "abcd",
  },
];
