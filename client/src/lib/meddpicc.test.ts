import { describe, expect, it } from "vitest";
import { meddpiccGaps } from "./meddpicc";
import type { Meddpicc } from "../types";

const empty: Meddpicc = {
  metrics: "",
  economicBuyer: "",
  decisionCriteria: "",
  decisionProcess: "",
  paperProcess: "",
  identifyPain: "",
  champion: "",
  competition: "",
};

describe("meddpiccGaps", () => {
  it("lists every blank field and ignores filled ones", () => {
    expect(meddpiccGaps({ ...empty, metrics: "Fewer truck rolls", champion: "  " })).toEqual([
      "Economic buyer",
      "Decision criteria",
      "Decision process",
      "Paper process",
      "Identify pain",
      "Champion",
      "Competition",
    ]);
    expect(meddpiccGaps({ ...empty, metrics: "A", economicBuyer: "B", decisionCriteria: "C", decisionProcess: "D", paperProcess: "E", identifyPain: "F", champion: "G", competition: "H" })).toEqual([]);
  });
});
