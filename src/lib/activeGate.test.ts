import { describe, expect, it } from "vitest";
import { canMoveToActive, missingActiveGateFields, requiresOutcomeReason, type ActiveGateInput } from "./activeGate";

const ready: ActiveGateInput = {
  costOfStatusQuo: "The same sites fail every month.",
  challengerInsight: "New hardware alone will not change the operating model.",
  whyWeWouldLose: "The incumbent is already on the buying path.",
  nextMove: "Hold a workshop with the network director.",
  nextMoveDate: "2026-08-01",
};

describe("missingActiveGateFields", () => {
  it("returns nothing when every Active field is present", () => {
    expect(missingActiveGateFields(ready)).toEqual([]);
    expect(canMoveToActive(ready)).toBe(true);
  });

  it("lists each missing field and treats blank text as missing", () => {
    const play: ActiveGateInput = {
      ...ready,
      costOfStatusQuo: "   ",
      challengerInsight: "",
      whyWeWouldLose: "",
      nextMove: " ",
      nextMoveDate: null,
    };
    expect(missingActiveGateFields(play)).toEqual([
      "costOfStatusQuo",
      "challengerInsight",
      "whyWeWouldLose",
      "nextMove",
      "nextMoveDate",
    ]);
  });

  it("rejects an unreadable next move date and does not fill the play in", () => {
    const play = Object.freeze({ ...ready, nextMoveDate: "2026-02-31" });
    const before = JSON.stringify(play);
    expect(missingActiveGateFields(play)).toEqual(["nextMoveDate"]);
    expect(canMoveToActive(play)).toBe(false);
    expect(JSON.stringify(play)).toBe(before);
  });

  it("asks for an outcome reason only when a play is won or lost", () => {
    expect(requiresOutcomeReason("Won")).toBe(true);
    expect(requiresOutcomeReason("Lost")).toBe(true);
    expect(requiresOutcomeReason("Active")).toBe(false);
    expect(requiresOutcomeReason("Parked")).toBe(false);
  });
});
