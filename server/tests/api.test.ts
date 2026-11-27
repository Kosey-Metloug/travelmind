import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { getArtifacts } from "../src/repositories/artifact.repository.js";

const app = createApp();
const artifacts = getArtifacts();

describe("GET /api/health", () => {
  it("reports the loaded artifacts", async () => {
    const response = await request(app).get("/api/health").expect(200);
    expect(response.body.status).toBe("ok");
    expect(response.body.artifacts).toEqual({
      cities: 560,
      types: 4,
      goldenCases: 30,
      metricsLoaded: true,
    });
  });
});

describe("GET /api/meta", () => {
  it("returns the canonical vocabulary and real dataset stats", async () => {
    const response = await request(app).get("/api/meta").expect(200);
    expect(response.body.ratings).toHaveLength(9);
    expect(response.body.budgets.map((b: { value: string }) => b.value)).toEqual([
      "Budget",
      "Mid-range",
      "Luxury",
    ]);
    expect(response.body.months).toHaveLength(12);
    expect(response.body.weather.map((w: { value: string }) => w.value)).toEqual([
      "hot",
      "warm",
      "mild",
      "cool",
    ]);
    expect(response.body.types).toHaveLength(4);
    expect(response.body.stats.cities).toBe(560);
    expect(response.body.stats.countries).toBe(167);
    expect(response.body.model).toMatchObject({
      algorithm: "K-Means",
      k: 4,
      seed: 42,
      sklearnVersion: "1.9.0",
    });
  });
});

describe("GET /api/cities", () => {
  it("paginates the full dataset", async () => {
    const response = await request(app)
      .get("/api/cities")
      .query({ page: 2, pageSize: 5 })
      .expect(200);
    expect(response.body.items).toHaveLength(5);
    expect(response.body.total).toBe(560);
    expect(response.body.page).toBe(2);
    expect(response.body.totalPages).toBe(112);
  });

  it("filters by type, region and budget", async () => {
    const wild = await request(app)
      .get("/api/cities")
      .query({ type: "wild-nature", pageSize: 100 })
      .expect(200);
    expect(wild.body.total).toBe(101);
    expect(
      wild.body.items.every((city: { typeId: number }) => city.typeId === 0),
    ).toBe(true);

    const europe = await request(app)
      .get("/api/cities")
      .query({ region: "europe", pageSize: 1 })
      .expect(200);
    expect(europe.body.total).toBe(177);

    const luxury = await request(app)
      .get("/api/cities")
      .query({ budget: "Luxury", pageSize: 1 })
      .expect(200);
    expect(luxury.body.total).toBe(76);
  });

  it("searches accents and descriptions", async () => {
    const response = await request(app)
      .get("/api/cities")
      .query({ search: "zanzibar" })
      .expect(200);
    expect(response.body.total).toBe(2);
    expect(response.body.items.map((city: { city: string }) => city.city)).toEqual(
      expect.arrayContaining(["Zanzibar", "Zanzibar Town"]),
    );

    const accents = await request(app)
      .get("/api/cities")
      .query({ search: "são paulo" })
      .expect(200);
    expect(accents.body.total).toBe(1);
    expect(accents.body.items[0].city).toBe("Sao Paulo");
  });

  it("sorts and rejects bad query parameters", async () => {
    const response = await request(app)
      .get("/api/cities")
      .query({ sort: "city", order: "desc", pageSize: 3 })
      .expect(200);
    const cities = response.body.items.map((city: { city: string }) => city.city);
    const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });
    expect(cities).toEqual([...cities].sort((a, b) => collator.compare(b, a)));

    await request(app).get("/api/cities").query({ page: 0 }).expect(400);
    await request(app).get("/api/cities").query({ pageSize: 101 }).expect(400);
    await request(app).get("/api/cities").query({ sort: "nope" }).expect(400);
    await request(app).get("/api/cities").query({ type: "nope" }).expect(400);
    await request(app).get("/api/cities").query({ region: "mars" }).expect(400);
  });
});

describe("GET /api/cities/:id", () => {
  it("returns a full city record and 404s unknown ids", async () => {
    const city = artifacts.cities[0]!;
    const response = await request(app).get(`/api/cities/${city.id}`).expect(200);
    expect(response.body.city).toBe(city.city);
    expect(response.body.temps).toHaveLength(12);
    expect(response.body.idealDurations.length).toBeGreaterThan(0);
    expect(response.body.ratings).toHaveProperty("culture");

    const missing = await request(app).get("/api/cities/not-a-city").expect(404);
    expect(missing.body.error.code).toBe("NOT_FOUND");
  });
});

describe("GET /api/types", () => {
  it("returns four profiles with real sizes and typical cities", async () => {
    const response = await request(app).get("/api/types").expect(200);
    expect(response.body.types).toHaveLength(4);
    expect(
      response.body.types.map((type: { size: number }) => type.size),
    ).toEqual([101, 192, 163, 104]);
    for (const type of response.body.types) {
      expect(type.typicalCities).toHaveLength(6);
      expect(Object.keys(type.profile)).toHaveLength(9);
    }
  });

  it("accepts a slug or an id and 404s unknown types", async () => {
    const bySlug = await request(app).get("/api/types/coastal-island").expect(200);
    expect(bySlug.body.type.id).toBe(3);
    expect(bySlug.body.cities).toHaveLength(12);

    const byId = await request(app).get("/api/types/0").expect(200);
    expect(byId.body.type.name).toBe("Wild nature and adventure escapes");

    await request(app).get("/api/types/atlantis").expect(404);
  });
});

describe("GET /api/model/*", () => {
  it("serves real evaluation metrics", async () => {
    const response = await request(app).get("/api/model/metrics").expect(200);
    expect(response.body.finalFeatureSet.rows).toHaveLength(9);
    expect(response.body.exploratoryAllFeatures.rows).toHaveLength(9);
    expect(response.body.kSelection.chosenK).toBe(4);
    expect(response.body.stability.scores).toHaveLength(7);
    expect(response.body.correlation.matrix).toHaveLength(9);
    expect(response.body.pca.explainedVariance2d).toHaveLength(2);
    expect(response.body.dataset.cities).toBe(560);
    expect(response.body.dataQuality.citiesWithMissingTemperatures).toBe(0);
  });

  it("serves all 560 PCA points", async () => {
    const response = await request(app).get("/api/model/projection").expect(200);
    expect(response.body.points).toHaveLength(560);
    expect(response.body.explainedVariance).toHaveLength(2);
    expect(response.body.points[0]).toMatchObject({
      id: expect.any(String),
      typeId: expect.any(Number),
      x: expect.any(Number),
      y: expect.any(Number),
    });
  });

  it("serves borderline and unusual cities with a limit", async () => {
    const borderline = await request(app)
      .get("/api/model/borderline")
      .query({ limit: 5 })
      .expect(200);
    expect(borderline.body.items).toHaveLength(5);
    expect(borderline.body.items[0].margin).toBeLessThanOrEqual(
      borderline.body.items[1].margin,
    );

    const unusual = await request(app)
      .get("/api/model/unusual")
      .query({ limit: 3 })
      .expect(200);
    expect(unusual.body.items).toHaveLength(3);
    expect(unusual.body.items[0].unusual).toBeGreaterThanOrEqual(
      unusual.body.items[1].unusual,
    );

    await request(app).get("/api/model/unusual").query({ limit: 0 }).expect(400);
  });
});

describe("POST /api/recommend validation", () => {
  const invalidBodies: Array<[string, Record<string, unknown>]> = [
    ["missing interests", {}],
    ["empty interests", { interests: {} }],
    ["interest out of range", { interests: { culture: 6 } }],
    ["interest below range", { interests: { culture: 0 } }],
    ["fractional interest", { interests: { culture: 4.5 } }],
    ["unknown interest", { interests: { museums: 5 } }],
    ["unknown budget", { interests: { culture: 5 }, budget: "Cheap" }],
    ["bad month", { interests: { culture: 5 }, month: 13 }],
    ["bad weather", { interests: { culture: 5 }, month: 7, temp: "boiling" }],
    ["n too small", { interests: { culture: 5 }, n: 0 }],
    ["n too large", { interests: { culture: 5 }, n: 21 }],
    ["negative tolerance", { interests: { culture: 5 }, tolerance: -0.1 }],
    ["unknown top-level key", { interests: { culture: 5 }, foo: "bar" }],
  ];

  it.each(invalidBodies)("rejects %s with a clear 400", async (_label, body) => {
    const response = await request(app)
      .post("/api/recommend")
      .send(body)
      .expect(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.message).toBe("Invalid request body");
    expect(Array.isArray(response.body.error.details)).toBe(true);
    expect(response.body.error.details.length).toBeGreaterThan(0);
  });

  it("rejects invalid JSON", async () => {
    const response = await request(app)
      .post("/api/recommend")
      .set("Content-Type", "application/json")
      .send('{"interests":')
      .expect(400);
    expect(response.body.error.code).toBe("INVALID_JSON");
  });

  it("warns when weather is only half specified", async () => {
    const monthOnly = await request(app)
      .post("/api/recommend")
      .send({ interests: { culture: 5 }, month: 7 })
      .expect(200);
    expect(monthOnly.body.explanation.weatherApplied).toBe(false);
    expect(monthOnly.body.warnings[0]).toMatch(/month without a weather/i);

    const tempOnly = await request(app)
      .post("/api/recommend")
      .send({ interests: { culture: 5 }, temp: "warm" })
      .expect(200);
    expect(tempOnly.body.explanation.weatherApplied).toBe(false);
    expect(tempOnly.body.warnings[0]).toMatch(/weather preference without a month/i);
  });
});

describe("cross-cutting behaviour", () => {
  it("returns structured 404s for unknown API routes", async () => {
    const response = await request(app).get("/api/nope").expect(404);
    expect(response.body.error).toMatchObject({
      code: "NOT_FOUND",
      message: expect.stringContaining("/api/nope"),
    });
  });

  it("allows the configured client origin and rejects others", async () => {
    const allowed = await request(app)
      .get("/api/health")
      .set("Origin", "http://localhost:5173")
      .expect(200);
    expect(allowed.headers["access-control-allow-origin"]).toBe(
      "http://localhost:5173",
    );

    await request(app)
      .get("/api/health")
      .set("Origin", "https://evil.example")
      .expect(403);
  });
});
