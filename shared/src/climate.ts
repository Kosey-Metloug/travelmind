import type { CitySummary } from "./index";

export const CLIMATE_NOISE_ID = -1;

export interface ClimateCluster {
  id: number;
  name: string;
  size: number;
  share: number;
  meanCurve: number[];
  minCurve: number[];
  maxCurve: number[];
  avgMean: number;
  avgRange: number;
  regions: Record<string, number>;
  typicalCities: Array<{ id: string; city: string; country: string }>;
}

export type BestMonths = Record<"hot" | "warm" | "mild" | "cool", number[]>;

export interface CityClimate {
  climateId: number;
  climateName: string;
  isNoise: boolean;
  seasonality: number;
  seasonalityNorm: number;
  bestMonths: BestMonths;
}

export interface ClimateCrosstab {
  travelTypes: number[];
  climateIds: number[];
  counts: number[][];
  rowShare: number[][];
}

export interface ClimateOverviewResponse {
  algorithm: string;
  params: { eps: number; minSamples: number };
  clusters: ClimateCluster[];
  noise: {
    size: number;
    share: number;
    cities: ClimateCluster["typicalCities"];
  };
  crosstab: ClimateCrosstab;
  cities: Record<string, CityClimate>;
}

export interface ClimateDetailResponse {
  cluster: ClimateCluster;
  cities: CitySummary[];
}

export interface CityClimateResponse extends CityClimate {
  cityId: string;
}

// --------------------------------------------------------------------- metrics
// Typed view of `data/processed/climate_metrics.json`, used by the methodology page.

export interface ClimateKMeansRow {
  k: number;
  kmeansSilhouette: number;
  kmeansDaviesBouldin: number;
  kmeansInertia: number;
  wardSilhouette: number;
  wardDaviesBouldin: number;
}

export interface ClimateDbscanRow {
  eps: number;
  minSamples: number;
  clusters: number;
  noise: number;
  noiseShare: number;
  largest: number;
  largestShare: number;
  silhouette: number | null;
}

export interface ClimateAttempt {
  name: string;
  features: string[];
  passing: number;
  bestPassing: ClimateDbscanRow | null;
  note: string;
}

export interface ClimateBestKMeans {
  bestK: number;
  silhouette: number;
  daviesBouldin: number;
}

export interface ClimateFeatureSetSummary {
  features: string[];
  note: string;
}

export interface ClimateMetricsResponse {
  generatedAt: string;
  sklearnVersion: string;
  pythonVersion: string;
  seed: number;
  dataset: {
    cities: number;
    missingTemperatureCells: number;
    yearMeanMin: number;
    yearMeanMax: number;
    citiesBelowMinus5: number;
    citiesAbove32: number;
  };
  featureSets: {
    compactSix: ClimateFeatureSetSummary;
    compactFour: ClimateFeatureSetSummary;
    rawCurves: ClimateFeatureSetSummary;
  };
  kmeansWard: ClimateKMeansRow[];
  dbscanGrid: ClimateDbscanRow[];
  kDistance: {
    minSamples: number;
    distances: number[];
    quantiles: Record<string, number>;
  };
  selectionRule: string[];
  chosen: {
    eps: number;
    minSamples: number;
    clusters: number;
    noise: number;
    noiseShare: number;
    largestShare: number;
    silhouette: number;
    reason: string;
  };
  attempts: ClimateAttempt[];
  stability: {
    subsamples: number;
    fraction: number;
    scores: number[];
    mean: number;
    worst: number;
  };
  featureSetComparison: {
    compactSix: ClimateBestKMeans;
    compactFour: ClimateBestKMeans;
    rawCurves: ClimateBestKMeans;
    hemisphereMix: Array<{
      cluster: number;
      northern: number;
      southern: number;
      northernShare: number;
    }>;
    note: string;
  };
  clusterSanity: Array<{
    id: number;
    name: string;
    size: number;
    meanLatitude: number;
    minLatitude: number;
    maxLatitude: number;
    avgMean: number;
    avgRange: number;
    regions: Record<string, number>;
  }>;
  crosstab: ClimateCrosstab & {
    chiSquare: number;
    dof: number;
    pValue: number;
  };
  climate_golden: Array<{
    cityId: string;
    city: string;
    country: string;
    climateId: number;
    climateName: string;
    isNoise: boolean;
    seasonality: number;
    bestMonths: BestMonths;
  }>;
}
