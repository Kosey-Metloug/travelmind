import { describe, expect, it } from "vitest";
import request from "supertest";
import type {
  CityClimateResponse,
  ClimateDetailResponse,
  ClimateMetricsResponse,
  ClimateOverviewResponse,
  RecommendResponse,
} from "@travelmind/shared";
import { createApp } from "../src/app.js";
import { getArtifacts } from "../src/repositories/artifact.repository.js";
import { loadClimate } from "../src/repositories/climate.repository.js";

const app = createApp();
const artifacts = getArtifacts();
const climate = loadClimate();

function bodyFor(goldenRequest: {
  interests: Record<string, number>;
  budget: string | null;
  month: number | null;
  temp: string | null;
  n: number;
  tolerance: number;
}) {
  return {
    interests: goldenRequest.interests,
    ...(goldenRequest.budget ? { budget: goldenRequest.budget } : {}),
    ...(goldenRequest.month ? { month: goldenRequest.month } : {}),
    ...(goldenRequest.temp ? { temp: goldenRequest.temp } : {}),
    n: goldenRequest.n,
    tolerance: goldenRequest.tolerance,
  };
}

describe("GET /api/climate", () => {
  it("returns every cluster and the noise group", async () => {
    const response = await request(app).get("/api/climate").expect(200);
    const body = response.body as ClimateOverviewResponse;

    expect(body.algorithm).toBe("DBSCAN");
    expect(body.params.eps).toBeGreaterThan(0);
    expect(body.params.minSamples).toBeGreaterThan(0);
    expect(body.clusters.length).toBeGreaterThanOrEqual(3);
    expect(body.clusters.length).toBeLessThanOrEqual(8);

    const covered =
      body.clusters.reduce((total, cluster) => total + cluster.size, 0) +
      body.noise.size;
    expect(covered).toBe(560);
    expect(body.crosstab.travelTypes).toEqual([0, 1, 2, 3]);
    expect(body.crosstab.climateIds).toContain(-1);
    expect(body.crosstab.counts).toHaveLength(4);
    expect(body.crosstab.rowShare).toHaveLength(4);
  });
});

describe("GET /api/climate/:id", () => {
  it("returns every cluster, including noise as -1", async () => {
    for (const cluster of climate.profiles.clusters) {
      const response = await request(app)
        .get(`/api/climate/${cluster.id}`)
        .expect(200);
      const body = response.body as ClimateDetailResponse;
      expect(body.cluster.id).toBe(cluster.id);
      expect(body.cluster.name).toBe(cluster.name);
      expect(body.cities).toHaveLength(cluster.size);
      expect(body.cities.every((city) => typeof city.id === "string")).toBe(true);
    }

    const noise = await request(app).get("/api/climate/-1").expect(200);
    const noiseBody = noise.body as ClimateDetailResponse;
    expect(noiseBody.cluster.id).toBe(-1);
    expect(noiseBody.cluster.name).toBe("Unusual climate");
    expect(noiseBody.cities).toHaveLength(climate.profiles.noise.size);
    expect(noiseBody.cluster.meanCurve).toHaveLength(12);
  });

  it("rejects malformed ids and reports unknown ids as 404", async () => {
    const malformed = await request(app).get("/api/climate/abc").expect(400);
    expect(malformed.body.error.code).toBe("VALIDATION_ERROR");

    await request(app).get("/api/climate/999").expect(404);
    await request(app).get("/api/climate/-2").expect(404);
  });
});

describe("GET /api/cities/:id/climate", () => {
  it("returns the climate block for a real city", async () => {
    const golden = climate.metrics.climate_golden[0]!;
    const response = await request(app)
      .get(`/api/cities/${golden.cityId}/climate`)
      .expect(200);
    const body = response.body as CityClimateResponse;

    expect(body.cityId).toBe(golden.cityId);
    expect(body.climateId).toBe(golden.climateId);
    expect(body.bestMonths).toEqual(golden.bestMonths);
    expect(Object.keys(body.bestMonths)).toEqual(["hot", "warm", "mild", "cool"]);
    for (const months of Object.values(body.bestMonths)) {
      expect(months).toHaveLength(3);
      expect(new Set(months).size).toBe(3);
    }
  });

  it("returns 404 for an unknown city", async () => {
    await request(app)
      .get("/api/cities/00000000-0000-4000-8000-000000000000/climate")
      .expect(404);
  });
});

describe("GET /api/model/climate-metrics", () => {
  it("serves the exported comparison, grid and stability data", async () => {
    const response = await request(app)
      .get("/api/model/climate-metrics")
      .expect(200);
    const body = response.body as ClimateMetricsResponse;

    expect(body.kmeansWard).toHaveLength(7);
    expect(body.dbscanGrid).toHaveLength(200);
    expect(body.kDistance.distances).toHaveLength(560);
    expect(body.selectionRule.length).toBeGreaterThanOrEqual(3);
    expect(body.stability.scores).toHaveLength(10);
    expect(body.climate_golden.length).toBeGreaterThanOrEqual(5);
    expect(body.climate_golden.length).toBeLessThanOrEqual(8);
  });
});

describe("POST /api/recommend climate filter", () => {
  it("keeps the golden order when climate is absent", async () => {
    for (const testCase of [
      artifacts.goldenCases.cases[0]!,
      artifacts.goldenCases.cases[5]!,
    ]) {
      const response = await request(app)
        .post("/api/recommend")
        .send(bodyFor(testCase.request))
        .expect(200);
      const body = response.body as RecommendResponse;
      expect(body.results.map((result) => result.id)).toEqual(
        testCase.expected.results.map((result) => result.id),
      );
      expect(body.warnings).toEqual([]);
    }
  });

  it("keeps only cities in the selected climate", async () => {
    const testCase = artifacts.goldenCases.cases[0]!;
    const response = await request(app)
      .post("/api/recommend")
      .send({ ...bodyFor(testCase.request), climate: 1, n: 5 })
      .expect(200);
    const body = response.body as RecommendResponse;

    expect(body.results.length).toBeGreaterThan(0);
    for (const result of body.results) {
      expect(climate.cityClimateById.get(result.id)?.climateId).toBe(1);
      expect(result).not.toHaveProperty("climateId");
      expect(result).not.toHaveProperty("bestMonths");
    }
  });

  it("warns when the filter leaves fewer cities than requested", async () => {
    const testCase = artifacts.goldenCases.cases[0]!;
    const response = await request(app)
      .post("/api/recommend")
      .send({ ...bodyFor(testCase.request), climate: 0, n: 5 })
      .expect(200);
    const body = response.body as RecommendResponse;

    expect(body.results.length).toBeLessThan(5);
    expect(
      body.warnings.some((warning) => warning.includes("selected climate")),
    ).toBe(true);
  });
});

describe("climate golden cases", () => {
  it("matches every exported city climate block", async () => {
    for (const golden of climate.metrics.climate_golden) {
      const response = await request(app)
        .get(`/api/cities/${golden.cityId}/climate`)
        .expect(200);
      const body = response.body as CityClimateResponse;

      expect(body.climateId).toBe(golden.climateId);
      expect(body.climateName).toBe(golden.climateName);
      expect(body.isNoise).toBe(golden.isNoise);
      expect(body.seasonality).toBe(golden.seasonality);
      expect(body.bestMonths).toEqual(golden.bestMonths);
    }
  });
});
