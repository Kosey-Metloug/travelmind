import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { getArtifacts } from "../src/repositories/artifact.repository.js";
import type { RecommendResponse } from "@travelmind/shared";

const app = createApp();
const artifacts = getArtifacts();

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

describe("golden parity with Python recommend_r3", () => {
  it("loaded the exported golden suite", () => {
    expect(artifacts.goldenCases.cases.length).toBeGreaterThanOrEqual(20);
    expect(artifacts.goldenCases.caseCount).toBe(artifacts.goldenCases.cases.length);
  });

  describe.each(artifacts.goldenCases.cases.map((testCase) => [testCase.name, testCase] as const))(
    "%s",
    (_name, testCase) => {
      it("returns the same cities, order, scores, types and temperatures", async () => {
        const response = await request(app)
          .post("/api/recommend")
          .send(bodyFor(testCase.request))
          .expect(200)
          .expect("Content-Type", /json/);

        const body = response.body as RecommendResponse;
        const expected = testCase.expected;

        expect(body.typesUsed.map((type) => type.id)).toEqual(
          expected.typesUsed.map((type) => type.id),
        );
        expect(body.typesUsed.map((type) => type.name)).toEqual(
          expected.typesUsed.map((type) => type.name),
        );
        expect(body.typeQualities.map((type) => type.id)).toEqual(
          expected.typeQualities.map((type) => type.id),
        );
        expect(body.typeQualities.map((type) => type.chosen)).toEqual(
          expected.typeQualities.map((type) => type.chosen),
        );
        expect(body.results).toHaveLength(expected.results.length);

        expect(body.results.map((result) => result.id)).toEqual(
          expected.results.map((result) => result.id),
        );
        expect(body.results.map((result) => result.city)).toEqual(
          expected.results.map((result) => result.city),
        );
        expect(body.results.map((result) => result.typeId)).toEqual(
          expected.results.map((result) => result.typeId),
        );
        expect(body.results.map((result) => result.typeName)).toEqual(
          expected.results.map((result) => result.typeName),
        );
        expect(body.results.map((result) => result.budgetLevel)).toEqual(
          expected.results.map((result) => result.budgetLevel),
        );
        expect(body.results.map((result) => result.score)).toEqual(
          expected.results.map((result) => result.score),
        );
        expect(body.results.map((result) => result.tempInMonth)).toEqual(
          expected.results.map((result) => result.tempInMonth),
        );
        expect(body.results.map((result) => result.rankInType)).toEqual(
          expected.results.map((result) => result.rankInType),
        );

        for (const [index, result] of body.results.entries()) {
          const expectedResult = expected.results[index]!;
          const expectedBreakdown = expectedResult.breakdown as {
            totalWeight: number;
            scoreRaw: number;
            interests: { distance: number; raw: number; weighted: number };
            budget: { diff: number; raw: number; weighted: number } | null;
            weather: { tempInMonth: number; ideal: number; raw: number } | null;
          };

          expect(result.breakdown.totalWeight).toBe(expectedBreakdown.totalWeight);
          expect(result.breakdown.scoreRaw).toBeCloseTo(
            expectedBreakdown.scoreRaw,
            6,
          );
          expect(result.breakdown.interests.distance).toBeCloseTo(
            expectedBreakdown.interests.distance,
            6,
          );
          expect(result.breakdown.interests.raw).toBeCloseTo(
            expectedBreakdown.interests.raw,
            6,
          );
          expect(result.breakdown.interests.weighted).toBeCloseTo(
            expectedBreakdown.interests.weighted,
            6,
          );

          if (expectedBreakdown.budget) {
            expect(result.breakdown.budget?.diff).toBe(expectedBreakdown.budget.diff);
            expect(result.breakdown.budget?.raw).toBeCloseTo(
              expectedBreakdown.budget.raw,
              6,
            );
          } else {
            expect(result.breakdown.budget).toBeNull();
          }

          if (expectedBreakdown.weather) {
            expect(result.breakdown.weather?.tempInMonth).toBe(
              expectedBreakdown.weather.tempInMonth,
            );
            expect(result.breakdown.weather?.ideal).toBe(
              expectedBreakdown.weather.ideal,
            );
            expect(result.breakdown.weather?.raw).toBeCloseTo(
              expectedBreakdown.weather.raw,
              6,
            );
          } else {
            expect(result.breakdown.weather).toBeNull();
          }
        }
      });
    },
  );
});

describe("notebook examples", () => {
  it("beach + culture returns the notebook's interleaved top five", async () => {
    const response = await request(app)
      .post("/api/recommend")
      .send({ interests: { beaches: 5, culture: 5 } })
      .expect(200);
    expect(response.body.results.map((result: { city: string }) => result.city)).toEqual([
      "Mombasa",
      "Cartagena",
      "Antalya",
      "San Juan",
      "Zanzibar Town",
    ]);
  });

  it("hiker returns the notebook's wild-nature cities", async () => {
    const response = await request(app)
      .post("/api/recommend")
      .send({ interests: { nature: 5, adventure: 5 } })
      .expect(200);
    expect(response.body.results.map((result: { city: string }) => result.city)).toEqual([
      "Livingstone",
      "Ushuaia",
      "Namibia",
      "Iguazu Falls",
      "Maun",
    ]);
  });

  it("beach foodie with July/warm returns the notebook's coastal order", async () => {
    const response = await request(app)
      .post("/api/recommend")
      .send({
        interests: { beaches: 5, cuisine: 4 },
        budget: "Mid-range",
        month: 7,
        temp: "warm",
      })
      .expect(200);
    expect(response.body.results.map((result: { city: string }) => result.city)).toEqual([
      "Mombasa",
      "Puerto Vallarta",
      "Algarve",
      "Vilamoura",
      "Menorca",
    ]);
  });
});
