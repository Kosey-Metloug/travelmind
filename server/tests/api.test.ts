import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";

let app: Express;

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  const { createApp } = await import("../src/app.js");
  app = createApp();
});

describe("health and metadata", () => {
  it("reports the loaded artefacts", async () => {
    const response = await request(app).get("/api/health").expect(200);
    expect(response.body.status).toBe("ok");
    expect(response.body.artifacts.cities).toBeGreaterThan(500);
    expect(response.body.artifacts.rules).toBeGreaterThan(0);
    expect(response.body.artifacts.climateRules).toBeGreaterThan(0);
    expect(response.body.artifacts.goldenCases).toBeGreaterThanOrEqual(40);
  });

  it("serves the catalogue metadata", async () => {
    const response = await request(app).get("/api/meta").expect(200);
    expect(response.body.ratings).toHaveLength(9);
    expect(response.body.budgets).toHaveLength(3);
    expect(response.body.months).toHaveLength(12);
    expect(response.body.stats.cities).toBeGreaterThan(500);
    expect(response.body.model.rules).toBeGreaterThan(0);
    expect(response.body.model.configurations).toBe(54);
    expect(response.body.model.goldenCases).toBeGreaterThanOrEqual(40);
    expect(response.body.model.climate.rules).toBeGreaterThan(0);
  });

  it("returns a structured 404 for unknown routes", async () => {
    const response = await request(app).get("/api/does-not-exist").expect(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("rejects malformed JSON with a 400", async () => {
    const response = await request(app)
      .post("/api/recommend")
      .set("Content-Type", "application/json")
      .send("{not json")
      .expect(400);
    expect(response.body.error.code).toBe("INVALID_JSON");
  });
});

describe("city points", () => {
  it("returns every city as a lightweight map point", async () => {
    const response = await request(app).get("/api/cities/points").expect(200);
    expect(response.body.total).toBeGreaterThan(500);
    expect(response.body.points).toHaveLength(response.body.total);

    const point = response.body.points[0] as {
      id: string;
      city: string;
      country: string;
      latitude: number;
      longitude: number;
      tempYear: number;
      bands: Record<string, string>;
    };
    expect(typeof point.id).toBe("string");
    expect(typeof point.city).toBe("string");
    expect(typeof point.country).toBe("string");
    expect(typeof point.latitude).toBe("number");
    expect(typeof point.longitude).toBe("number");
    expect(typeof point.tempYear).toBe("number");
    expect(Object.keys(point.bands)).toEqual(["mean", "range", "hot_months", "cold_months"]);

    const meanBands: Record<string, number> = {};
    for (const item of response.body.points as Array<{ bands: { mean: string } }>) {
      meanBands[item.bands.mean] = (meanBands[item.bands.mean] ?? 0) + 1;
    }
    expect(Object.values(meanBands).reduce((sum, count) => sum + count, 0)).toBe(
      response.body.total,
    );
  });
});
