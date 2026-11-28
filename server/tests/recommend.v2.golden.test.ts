import { describe, expect, it } from "vitest";
import request from "supertest";
import fs from "node:fs";
import path from "node:path";
import { createApp } from "../src/app.js";
import { getArtifacts } from "../src/repositories/artifact.repository.js";
import type { RecommendResponse } from "@travelmind/shared";
import { goldenCasesV2ArtifactSchema } from "../src/schemas/artifacts.js";

const app = createApp();
const artifacts = getArtifacts();

const goldenV2Path = path.resolve(process.cwd(), "../data/processed/golden_cases_v2.json");
const goldenV2 = goldenCasesV2ArtifactSchema.parse(
  JSON.parse(fs.readFileSync(goldenV2Path, "utf8")),
);

function bodyFor(requestCase: (typeof goldenV2.cases)[number]["request"]) {
  return {
    engine: "v2" as const,
    interests: requestCase.interests,
    ...(requestCase.budget ? { budget: requestCase.budget } : {}),
    ...(requestCase.month ? { month: requestCase.month } : {}),
    ...(requestCase.temp ? { temp: requestCase.temp } : {}),
    ...(requestCase.climate !== undefined && requestCase.climate !== null
      ? { climate: requestCase.climate }
      : {}),
    n: requestCase.n,
    tolerance: requestCase.tolerance,
  };
}

describe("golden parity with Python recommend_v2", () => {
  it("loads the v2 golden suite and records that rescue is off", () => {
    expect(goldenV2.cases.length).toBeGreaterThanOrEqual(45);
    expect(goldenV2.rescueTolerance).toBeNull();
  });

  describe.each(goldenV2.cases.map((testCase) => [testCase.name, testCase] as const))(
    "%s",
    (_name, testCase) => {
      it("matches ids, order, scores, gate and climate fields", async () => {
        const response = await request(app)
          .post("/api/recommend")
          .send(bodyFor(testCase.request))
          .expect(200)
          .expect("Content-Type", /json/);

        const body = response.body as RecommendResponse;
        const expected = testCase.expected;

        expect(body.engine).toBe("v2");
        expect(body.gate?.v1Types).toEqual(expected.gate?.v1Types ?? []);

        expect(body.typesUsed.map((type) => type.id)).toEqual(
          expected.typesUsed.map((type) => type.id),
        );
        expect(body.results.map((result) => result.id)).toEqual(
          (expected.results as Array<{ id: string }>).map((result) => result.id),
        );
        expect(body.results.map((result) => result.score)).toEqual(
          (expected.results as Array<{ score: number }>).map((result) => result.score),
        );
        expect(body.results.map((result) => result.rankInType)).toEqual(
          (expected.results as Array<{ rankInType: number }>).map((result) => result.rankInType),
        );

        for (const [index, result] of body.results.entries()) {
          const exp = expected.results[index] as {
            breakdown: {
              scoreRaw: number;
              interests: { distance: number; raw: number; weighted: number };
              budget?: { diff: number; raw: number } | null;
              weather?: { tempInMonth: number | null; ideal: number; raw: number; mode?: string } | null;
            };
            climate?: {
              climateId: number;
              climateName: string;
              isNoise: boolean;
              fit?: number;
              bestMonths?: number[];
            } | null;
          };
          expect(result.breakdown.scoreRaw).toBeCloseTo(exp.breakdown.scoreRaw, 6);
          expect(result.breakdown.interests.distance).toBeCloseTo(
            exp.breakdown.interests.distance,
            6,
          );
          expect(result.breakdown.interests.raw).toBeCloseTo(exp.breakdown.interests.raw, 6);
          expect(result.breakdown.interests.weighted).toBeCloseTo(
            exp.breakdown.interests.weighted,
            6,
          );
          if (exp.breakdown.budget) {
            expect(result.breakdown.budget?.diff).toBe(exp.breakdown.budget.diff);
            expect(result.breakdown.budget?.raw).toBeCloseTo(exp.breakdown.budget.raw, 6);
          } else {
            expect(result.breakdown.budget).toBeNull();
          }
          if (exp.breakdown.weather) {
            expect(result.breakdown.weather?.tempInMonth).toBe(
              exp.breakdown.weather.tempInMonth,
            );
            expect(result.breakdown.weather?.ideal).toBe(exp.breakdown.weather.ideal);
            expect(result.breakdown.weather?.raw).toBeCloseTo(exp.breakdown.weather.raw, 6);
            if (exp.breakdown.weather.mode) {
              expect(result.breakdown.weather?.mode).toBe(exp.breakdown.weather.mode);
            }
          } else {
            expect(result.breakdown.weather).toBeNull();
          }
          if (exp.climate) {
            expect(result.climate?.climateId).toBe(exp.climate.climateId);
            expect(result.climate?.climateName).toBe(exp.climate.climateName);
            expect(result.climate?.isNoise).toBe(exp.climate.isNoise);
            if (typeof exp.climate.fit === "number") {
              expect(result.climate?.fit).toBeCloseTo(exp.climate.fit, 6);
            }
            if (Array.isArray(exp.climate.bestMonths)) {
              expect(result.climate?.bestMonths).toEqual(exp.climate.bestMonths);
            }
          }
        }
      });
    },
  );

  it("v2 without temp is identical to v1 for the 30 golden requests", async () => {
    const v1Cases = artifacts.goldenCases.cases;
    for (const testCase of v1Cases) {
      const body = {
        interests: testCase.request.interests,
        ...(testCase.request.budget ? { budget: testCase.request.budget } : {}),
        ...(testCase.request.month ? { month: testCase.request.month } : {}),
        ...(testCase.request.temp ? { temp: testCase.request.temp } : {}),
        n: testCase.request.n,
        tolerance: testCase.request.tolerance,
      };
      const v1 = await request(app).post("/api/recommend").send(body).expect(200);
      const v2 = await request(app)
        .post("/api/recommend")
        .send({ ...body, engine: "v2" })
        .expect(200);

      if (body.temp) {
        // temp with no month differs in v2 by design; temp+month should match
        if (body.month) {
          expect(v2.body.results.map((r: { id: string }) => r.id)).toEqual(
            v1.body.results.map((r: { id: string }) => r.id),
          );
        }
      } else {
        expect(v2.body.results.map((r: { id: string }) => r.id)).toEqual(
          v1.body.results.map((r: { id: string }) => r.id),
        );
        expect(v2.body.typesUsed.map((t: { id: number }) => t.id)).toEqual(
          v1.body.typesUsed.map((t: { id: number }) => t.id),
        );
      }
    }
  });

  it("omitted engine gives v1 response shape (no engine/gate)", async () => {
    const response = await request(app)
      .post("/api/recommend")
      .send({ interests: { beaches: 5, culture: 5 } })
      .expect(200);
    expect(response.body.engine).toBeUndefined();
    expect(response.body.gate).toBeUndefined();
    expect(response.body.mode).toBeUndefined();
  });

  it("rejects invalid engine value", async () => {
    const response = await request(app)
      .post("/api/recommend")
      .send({ interests: { culture: 5 }, engine: "v3" })
      .expect(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});
