import { describe, expect, it } from "vitest";
import { parseRecommendState, toRequest } from "../../client/src/lib/recommendState.js";
import { recommendSchema } from "../src/schemas/recommend.schema.js";

describe("recommend state URL parsing", () => {
  it("parses the reported URL and produces a schema-valid v2 payload", () => {
    const params = new URLSearchParams(
      "culture=4&beaches=5&nightlife=4&cuisine=4&month=6&temp=warm&climate=2",
    );
    const state = parseRecommendState(params);
    const request = toRequest(state);

    expect(request.engine).toBe("v2");
    expect(request).toMatchObject({
      interests: { culture: 4, beaches: 5, nightlife: 4, cuisine: 4 },
      month: 6,
      temp: "warm",
      climate: 2,
      n: 5,
      tolerance: 0.3,
    });

    const parsed = recommendSchema.safeParse(request);
    expect(parsed.success).toBe(true);
  });

  it("always sends engine v2, even without weather", () => {
    const request = toRequest(parseRecommendState(new URLSearchParams("culture=5")));
    expect(request.engine).toBe("v2");
    expect(recommendSchema.safeParse(request).success).toBe(true);
  });
});
