import { describe, expect, it } from "vitest";
import { DEFAULT_THRESHOLDS } from "../types";
import { attackBand, attackScore, bandDescription, deriveAttack, thresholdErrors } from "./scoring";

const defaults = DEFAULT_THRESHOLDS;

describe("attackScore", () => {
  it("multiplies vulnerability, access, and prize", () => {
    expect(attackScore(5, 4, 3)).toBe(60);
    expect(attackScore(4, 4, 4)).toBe(64);
    expect(attackScore(3, 3, 3)).toBe(27);
    expect(attackScore(3, 3, 2)).toBe(18);
    expect(attackScore(1, 1, 1)).toBe(1);
  });
});

describe("attackBand", () => {
  it("uses the default cutoffs of 60 and 27", () => {
    expect(attackBand(60, defaults)).toBe("Attack Now");
    expect(attackBand(64, defaults)).toBe("Attack Now");
    expect(attackBand(59, defaults)).toBe("Develop");
    expect(attackBand(27, defaults)).toBe("Develop");
    expect(attackBand(26, defaults)).toBe("Plant the Flag");
    expect(attackBand(0, defaults)).toBe("Plant the Flag");
  });

  it("reads editable thresholds and does not change the factors", () => {
    const factors = Object.freeze({ vulnerability: 3, access: 3, prize: 3 });
    const before = JSON.stringify(factors);
    const tight = { attackNowMin: 27, developMin: 10 };
    expect(deriveAttack(factors, tight)).toEqual({
      vulnerability: 3,
      access: 3,
      prize: 3,
      attackScore: 27,
      band: "Attack Now",
    });
    expect(deriveAttack(factors, defaults).band).toBe("Develop");
    expect(JSON.stringify(factors)).toBe(before);
  });
});

describe("thresholdErrors", () => {
  it("accepts the defaults", () => {
    expect(thresholdErrors(defaults)).toEqual([]);
  });

  it("rejects an Attack Now cutoff that is not above Develop", () => {
    expect(thresholdErrors({ ...defaults, attackNowMin: 27, developMin: 27 })).toContain(
      "Attack Now cutoff must be higher than the Develop cutoff.",
    );
  });

  it("rejects fractional and too-small day counts", () => {
    expect(thresholdErrors({ ...defaults, stalledDays: 0 }).length).toBeGreaterThan(0);
    expect(thresholdErrors({ ...defaults, staleIntelDays: 1.5 }).length).toBeGreaterThan(0);
  });
});

describe("bandDescription", () => {
  it("describes the stored cutoffs", () => {
    expect(bandDescription(defaults)).toBe(
      "A score of 60 or more is Attack Now. A score of 27 to 59 is Develop. A score under 27 is Plant the Flag.",
    );
  });
});
