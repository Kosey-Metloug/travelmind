import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";

let app: Express;
let firstCityId: string;

beforeAll(async () => {
  const { createApp } = await import("../src/app.js");
  const { getArtifacts } = await import("../src/repositories/artifact.repository.js");
  app = createApp();
  firstCityId = getArtifacts().cities[0]!.id;
});

describe("GET /api/climate/bands", () => {
  it("returns the fixed band definitions and their counts", async () => {
    const response = await request(app).get("/api/climate/bands").expect(200);
    expect(response.body.features).toEqual(["mean", "range", "hot_months", "cold_months"]);
    expect(response.body.bands.length).toBeGreaterThanOrEqual(12);
    expect(response.body.thresholds.hotMonthC).toBe(25);
    expect(response.body.thresholds.coldMonthC).toBe(10);
    const total = response.body.bands
      .filter((band: { feature: string }) => band.feature === "mean")
      .reduce((sum: number, band: { count: number }) => sum + band.count, 0);
    expect(total).toBe(response.body.dataset.cities);
  });
});

describe("GET /api/climate/rules", () => {
  it("paginates and sorts rules by lift", async () => {
    const response = await request(app)
      .get("/api/climate/rules?pageSize=10&sort=lift&order=desc")
      .expect(200);
    expect(response.body.items).toHaveLength(10);
    expect(response.body.total).toBeGreaterThan(10);
    const lifts = response.body.items.map((rule: { lift: number }) => rule.lift);
    expect([...lifts].sort((a, b) => b - a)).toEqual(lifts);
    for (const rule of response.body.items) {
      expect(rule.qValue).toBeLessThanOrEqual(0.05 + 1e-12);
      expect(rule.qValue).toBeGreaterThanOrEqual(rule.pValue - 1e-12);
      expect(rule.lift).toBeGreaterThanOrEqual(1 - 1e-12);
    }
  });

  it("filters by feature, label and consequent", async () => {
    const bands = await request(app).get("/api/climate/bands").expect(200);
    const sample = bands.body.bands[0] as { feature: string; label: string };
    const response = await request(app)
      .get(
        `/api/climate/rules?feature=${sample.feature}&label=${encodeURIComponent(sample.label)}&pageSize=100`,
      )
      .expect(200);
    for (const rule of response.body.items) {
      expect(rule.antecedent.feature).toBe(sample.feature);
      expect(rule.antecedent.label).toBe(sample.label);
    }

    const budget = await request(app)
      .get("/api/climate/rules?consequent=budget&pageSize=100")
      .expect(200);
    for (const rule of budget.body.items) {
      expect(rule.consequent.kind).toBe("budget");
    }
  });

  it("rejects an unknown feature", async () => {
    const response = await request(app)
      .get("/api/climate/rules?feature=weather")
      .expect(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("GET /api/cities/:id/climate", () => {
  it("returns bands, best months and triggered rules", async () => {
    const response = await request(app)
      .get(`/api/cities/${firstCityId}/climate`)
      .expect(200);
    expect(response.body.cityId).toBe(firstCityId);
    expect(Object.keys(response.body.bands)).toEqual([
      "mean",
      "range",
      "hot_months",
      "cold_months",
    ]);
    expect(response.body.temps).toHaveLength(12);
    expect(response.body.months).toHaveLength(12);
    for (const rule of response.body.rules) {
      expect(rule.antecedent.label).toBe(response.body.bands[rule.antecedent.feature]);
    }
  });

  it("returns 404 for an unknown city", async () => {
    const response = await request(app).get("/api/cities/nope/climate").expect(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});

describe("GET /api/climate/finder", () => {
  it("filters by band and orders the matches", async () => {
    const response = await request(app)
      .get("/api/climate/finder?mean=hot&n=8")
      .expect(200);
    expect(response.body.results.length).toBeGreaterThan(0);
    expect(response.body.results.length).toBeLessThanOrEqual(8);
    for (const city of response.body.results) {
      expect(city.bands.mean).toBe("hot");
      expect(Array.isArray(city.matchedRules)).toBe(true);
    }
    expect(response.body.explanation.bands.mean).toBe("hot");
  });

  it("uses the month and weather preference in the fit", async () => {
    const response = await request(app)
      .get("/api/climate/finder?month=7&temp=hot&n=5")
      .expect(200);
    expect(response.body.explanation.month).toBe(7);
    expect(response.body.explanation.temp).toBe("hot");
    expect(response.body.results).toHaveLength(5);
  });

  it("rejects an out-of-range month", async () => {
    await request(app).get("/api/climate/finder?month=13").expect(400);
  });
});

describe("GET /api/model/climate-metrics", () => {
  it("exposes the grid, selection and significance summary", async () => {
    const response = await request(app).get("/api/model/climate-metrics").expect(200);
    expect(response.body.grid.length).toBeGreaterThan(0);
    expect(response.body.selection.rules).toBeGreaterThan(0);
    expect(response.body.significance.test.toLowerCase()).toContain("fisher");
    expect(response.body.significance.correction.toLowerCase()).toContain("benjamini");
    expect(response.body.significance.rulesKept).toBe(response.body.rules.length);
    expect(response.body.stability.mean).toBeGreaterThanOrEqual(0);
    expect(response.body.stability.mean).toBeLessThanOrEqual(1);
    for (const rule of response.body.rules) {
      expect(rule.qValue).toBeLessThanOrEqual(response.body.significance.alpha + 1e-12);
    }
  });
});
