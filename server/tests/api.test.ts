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
