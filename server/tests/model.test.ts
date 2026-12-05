import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";

let app: Express;

beforeAll(async () => {
  const { createApp } = await import("../src/app.js");
  app = createApp();
});

describe("GET /api/model/rules-metrics", () => {
  it("documents the 54-configuration study and the selected model", async () => {
    const response = await request(app).get("/api/model/rules-metrics").expect(200);
    expect(response.body.configurations).toHaveLength(54);
    expect(response.body.selected).toBeDefined();
    expect(response.body.selected.algorithm).toBe(response.body.algorithm);
    expect(response.body.parameters.highRatingThreshold).toBe(
      response.body.selected.high_threshold,
    );
    expect(response.body.rulesCount).toBeGreaterThan(0);
    expect(response.body.itemsets).toBeGreaterThan(0);
    expect(response.body.selectionCriterion).toContain("F1");
    expect(response.body.recommender.weights.interests).toBe(0.55);
    expect(response.body.recommender.weights.rules).toBe(0.25);
    expect(response.body.recommender.weights.budget).toBe(0.1);
    expect(response.body.recommender.weights.weather).toBe(0.1);
    const algorithms = new Set(
      response.body.configurations.map((row: { algorithm: string }) => row.algorithm),
    );
    expect(algorithms).toEqual(new Set(["Apriori", "FP-Growth"]));
  });
});

describe("GET /api/model/rules", () => {
  it("paginates rules and keeps lift above the minimum", async () => {
    const response = await request(app)
      .get("/api/model/rules?pageSize=10&sort=lift&order=desc")
      .expect(200);
    expect(response.body.items).toHaveLength(10);
    expect(response.body.total).toBeGreaterThan(10);
    const lifts = response.body.items.map((rule: { lift: number }) => rule.lift);
    expect([...lifts].sort((a, b) => b - a)).toEqual(lifts);
    for (const rule of response.body.items) {
      expect(rule.lift).toBeGreaterThanOrEqual(1);
    }
  });

  it("filters by consequent rating", async () => {
    const response = await request(app)
      .get("/api/model/rules?rating=cuisine&minLift=0&pageSize=100")
      .expect(200);
    for (const rule of response.body.items) {
      expect(rule.consequent).toContain("cuisine_high");
    }
  });

  it("rejects an unknown sort field", async () => {
    await request(app).get("/api/model/rules?sort=random").expect(400);
  });
});

describe("GET /api/cities", () => {
  it("filters and paginates the catalogue", async () => {
    const response = await request(app)
      .get("/api/cities?region=europe&pageSize=5")
      .expect(200);
    expect(response.body.items).toHaveLength(5);
    expect(response.body.page).toBe(1);
    expect(response.body.totalPages).toBeGreaterThan(1);
    for (const city of response.body.items) {
      expect(city.region).toBe("europe");
    }
  });

  it("filters by a-priori climate band", async () => {
    const response = await request(app)
      .get("/api/cities?band=mean&bandValue=hot&pageSize=100")
      .expect(200);
    expect(response.body.items.length).toBeGreaterThan(0);
    for (const city of response.body.items) {
      expect(city.climate.bands.mean).toBe("hot");
    }
  });

  it("requires band and bandValue together", async () => {
    await request(app).get("/api/cities?band=mean").expect(400);
  });

  it("returns one city by id", async () => {
    const list = await request(app).get("/api/cities?pageSize=1").expect(200);
    const id = list.body.items[0].id as string;
    const response = await request(app).get(`/api/cities/${id}`).expect(200);
    expect(response.body.id).toBe(id);
    expect(response.body.temps).toHaveLength(12);
  });
});
