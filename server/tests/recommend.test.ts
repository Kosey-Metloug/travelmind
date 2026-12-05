import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import type { GoldenCasesArtifact } from "../src/schemas/artifacts.js";

let app: Express;
let golden: GoldenCasesArtifact;

beforeAll(async () => {
  const { createApp } = await import("../src/app.js");
  const { getArtifacts } = await import("../src/repositories/artifact.repository.js");
  app = createApp();
  golden = getArtifacts().goldenCases;
});

describe("POST /api/recommend", () => {
  it("returns ranked, explainable recommendations", async () => {
    const response = await request(app)
      .post("/api/recommend")
      .send({ interests: { beaches: 5, cuisine: 4 }, n: 5 })
      .expect(200);

    expect(response.body.results).toHaveLength(5);
    const first = response.body.results[0];
    expect(first.rank).toBe(1);
    expect(typeof first.id).toBe("string");
    expect(first.score).toBeGreaterThan(0);
    expect(first.score).toBeLessThanOrEqual(1);
    expect(first.components.interests.weight).toBe(0.55);
    expect(first.components.rules.weight).toBe(0.25);
    expect(Array.isArray(first.firedRules)).toBe(true);
    expect(first.firedRules.length).toBeLessThanOrEqual(5);
    expect(response.body.explanation.formula).toContain("0.55");
    expect(response.body.warnings).toEqual([]);
  });

  it("applies budget and weather weights only when requested", async () => {
    const response = await request(app)
      .post("/api/recommend")
      .send({
        interests: { culture: 4 },
        budget: "Mid-range",
        month: 6,
        temp: "warm",
        n: 3,
      })
      .expect(200);

    expect(response.body.explanation.budgetApplied).toBe(true);
    expect(response.body.explanation.weatherApplied).toBe(true);
    expect(response.body.explanation.totalWeight).toBeCloseTo(1, 10);
    for (const result of response.body.results) {
      expect(result.components.budget).not.toBeNull();
      expect(result.components.weather.mode).toBe("month");
      expect(result.components.weather.month).toBe(6);
    }
  });

  it("warns about a month without a weather preference", async () => {
    const response = await request(app)
      .post("/api/recommend")
      .send({ interests: { nature: 3 }, month: 4 })
      .expect(200);
    expect(response.body.warnings.join(" ")).toContain("month");
  });

  it("filters on a-priori climate bands", async () => {
    const response = await request(app)
      .post("/api/recommend")
      .send({ interests: { beaches: 5 }, climate: { mean: "hot" }, n: 10 })
      .expect(200);
    expect(response.body.results.length).toBeGreaterThan(0);
    for (const result of response.body.results) {
      expect(result.climate.bands.mean).toBe("hot");
    }
  });

  it("rejects an empty interest set", async () => {
    const response = await request(app)
      .post("/api/recommend")
      .send({ interests: {} })
      .expect(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects unknown fields and out-of-range values", async () => {
    const unknown = await request(app)
      .post("/api/recommend")
      .send({ interests: { beaches: 5 }, surprise: true })
      .expect(400);
    expect(unknown.body.error.code).toBe("VALIDATION_ERROR");

    const outOfRange = await request(app)
      .post("/api/recommend")
      .send({ interests: { beaches: 9 } })
      .expect(400);
    expect(outOfRange.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("matches every Python golden case exactly", async () => {
    expect(golden.cases.length).toBeGreaterThanOrEqual(40);
    for (const testCase of golden.cases) {
      const response = await request(app)
        .post("/api/recommend")
        .send(testCase.input)
        .expect(200);
      const observed = response.body.results.map(
        (result: { id: string; score: number; components: { rules: { raw: number }; interests: { distance: number } } }) => ({
          id: result.id,
          score: result.score,
          ruleRaw: result.components.rules.raw,
          interestDistance: result.components.interests.distance,
        }),
      );
      expect(observed, `golden case ${testCase.id}`).toEqual(testCase.expected);
    }
  });
});
