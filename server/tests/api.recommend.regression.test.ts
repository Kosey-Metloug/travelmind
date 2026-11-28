import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";

const app = createApp();

describe("POST /api/recommend regressions", () => {
  it("accepts the reported month+temp+climate+engine=v2 payload", async () => {
    const response = await request(app)
      .post("/api/recommend")
      .send({
        interests: { culture: 4, beaches: 5, nightlife: 4, cuisine: 4 },
        month: 6,
        temp: "warm",
        climate: 2,
        engine: "v2",
        n: 5,
        tolerance: 0.3,
      })
      .expect(200);

    expect(response.body.results).toHaveLength(5);
    expect(response.body.engine).toBe("v2");
  });

  it("accepts n=20 with budget and climate filter", async () => {
    const response = await request(app)
      .post("/api/recommend")
      .send({
        interests: { culture: 4, beaches: 5 },
        month: 6,
        temp: "warm",
        climate: 2,
        budget: "Mid-range",
        engine: "v2",
        n: 20,
        tolerance: 0.3,
      })
      .expect(200);

    expect(response.body.results.length).toBeGreaterThan(0);
    expect(response.body.results.length).toBeLessThanOrEqual(20);
  });

  it("accepts climate -1 (noise) in v2 path", async () => {
    const response = await request(app)
      .post("/api/recommend")
      .send({
        interests: { nature: 5, adventure: 4 },
        temp: "cool",
        climate: -1,
        engine: "v2",
        n: 5,
      })
      .expect(200);

    expect(response.body.engine).toBe("v2");
    expect(
      response.body.results.every(
        (r: { climate?: { climateId: number } }) => r.climate?.climateId === -1,
      ),
    ).toBe(true);
  });

  it("applies climate hard filter in v2 with warning when fewer than n remain", async () => {
    const response = await request(app)
      .post("/api/recommend")
      .send({
        interests: { culture: 5 },
        temp: "warm",
        climate: 0,
        engine: "v2",
        n: 20,
      })
      .expect(200);

    expect(response.body.results.length).toBeLessThan(20);
    expect(response.body.warnings.join(" ")).toMatch(/Only \d+ cities match/);
  });
});
