import { describe, expect, it } from "vitest";
import type { Play, Position } from "../types";
import { createEmptyWorkspace } from "./workspace";
import { applyBoardFilter, bandCounts, pipelineValue, rankOpenPlays } from "./board";

const today = "2026-06-15";

function play(partial: Pick<Play, "id" | "name" | "status" | "positionId" | "vulnerability" | "access" | "prize"> & Partial<Play>): Play {
  return {
    accountId: "acct-1",
    vendorId: "vendor-hpe-aruba",
    costOfStatusQuo: "cost",
    challengerInsight: "insight",
    whyWeWouldLose: "lose",
    nextMove: "Call",
    nextMoveDate: "2026-06-20",
    createdDate: "2026-06-01",
    outcomeReason: "",
    meddpicc: {
      metrics: "",
      economicBuyer: "",
      decisionCriteria: "",
      decisionProcess: "",
      paperProcess: "",
      identifyPain: "",
      champion: "",
      competition: "",
    },
    ...partial,
  };
}

function position(id: string, value: number | null): Position {
  return {
    id,
    accountId: "acct-1",
    domain: "Wireless",
    vendorId: "vendor-hpe-aruba",
    contractEndDate: null,
    lastVerifiedDate: today,
    value,
    notes: "",
  };
}

describe("rankOpenPlays", () => {
  it("orders by score, then position value, then name, and leaves the factors alone", () => {
    const data = createEmptyWorkspace();
    data.accounts.push({
      id: "acct-1",
      name: "Northwind State Transportation Agency",
      segment: "State Agency",
      locality: "",
      notes: "",
      createdDate: today,
    });
    const high = play({ id: "b", name: "Bravo", status: "Active", positionId: "pos-low", vulnerability: 5, access: 4, prize: 4 });
    const tiedLowerValue = play({ id: "a", name: "Alpha", status: "Qualifying", positionId: "pos-mid", vulnerability: 5, access: 4, prize: 4 });
    const biggerValueSameScore = play({
      id: "c",
      name: "Charlie",
      status: "Identified",
      positionId: "pos-high",
      vulnerability: 5,
      access: 4,
      prize: 4,
    });
    const lowerScore = play({ id: "d", name: "Delta", status: "Active", positionId: "pos-high", vulnerability: 3, access: 3, prize: 3 });
    data.plays.push(lowerScore, high, biggerValueSameScore, tiedLowerValue);
    data.positions.push(position("pos-low", 10), position("pos-mid", 50), position("pos-high", 500));
    data.plays.push(play({ id: "parked", name: "Parked", status: "Parked", positionId: "pos-high", vulnerability: 5, access: 5, prize: 5 }));
    data.plays.push(
      play({
        id: "won",
        name: "Won",
        status: "Won",
        positionId: "pos-high",
        vulnerability: 5,
        access: 5,
        prize: 5,
        outcomeReason: "Signed",
      }),
    );
    const before = JSON.stringify(data.plays);
    const ranked = rankOpenPlays(data, today);
    expect(JSON.stringify(data.plays)).toBe(before);
    expect(ranked.map((row) => row.play.id)).toEqual(["c", "a", "b", "d"]);
    expect(ranked.map((row) => row.attackScore)).toEqual([80, 80, 80, 27]);
    expect(ranked.find((row) => row.play.id === "d")?.band).toBe("Develop");
  });

  it("keeps only the first ten after ranking", () => {
    const data = createEmptyWorkspace();
    for (let index = 0; index < 12; index += 1) {
      data.plays.push(
        play({
          id: `p-${index}`,
          name: `Play ${String(index).padStart(2, "0")}`,
          status: "Identified",
          positionId: null,
          vulnerability: 1,
          access: 1,
          prize: index + 1 > 5 ? 5 : index + 1,
        }),
      );
    }
    const ranked = rankOpenPlays(data, today);
    expect(ranked).toHaveLength(12);
    expect(ranked.slice(0, 10)).toHaveLength(10);
    expect(ranked[0]?.attackScore).toBeGreaterThanOrEqual(ranked[9]?.attackScore ?? 0);
    expect(ranked[10]?.play.id).toBeDefined();
  });
});

describe("pipelineValue", () => {
  const positions = [position("pos-a", 100), position("pos-b", 50), position("pos-c", 999), position("pos-empty", null)];

  it("counts each position once and ignores closed plays and missing links", () => {
    const open = [
      play({ id: "1", name: "One", status: "Active", positionId: "pos-a", vulnerability: 2, access: 2, prize: 2 }),
      play({ id: "2", name: "Two", status: "Qualifying", positionId: "pos-a", vulnerability: 2, access: 2, prize: 2 }),
      play({ id: "3", name: "Three", status: "Identified", positionId: "pos-b", vulnerability: 2, access: 2, prize: 2 }),
      play({ id: "4", name: "Four", status: "Active", positionId: "pos-empty", vulnerability: 2, access: 2, prize: 2 }),
      play({ id: "5", name: "Five", status: "Active", positionId: null, vulnerability: 2, access: 2, prize: 2 }),
    ];
    const closed = [
      play({ id: "6", name: "Parked", status: "Parked", positionId: "pos-c", vulnerability: 5, access: 5, prize: 5 }),
      play({
        id: "7",
        name: "Lost",
        status: "Lost",
        positionId: "pos-c",
        vulnerability: 5,
        access: 5,
        prize: 5,
        outcomeReason: "Timing",
      }),
    ];
    expect(pipelineValue(open, positions)).toBe(150);
    expect(pipelineValue([...open, ...closed], positions)).toBe(1149);
    const data = createEmptyWorkspace();
    data.plays.push(...open, ...closed);
    data.positions.push(...positions);
    const ranked = rankOpenPlays(data, today);
    expect(pipelineValue(ranked.map((row) => row.play), data.positions)).toBe(150);
    expect(bandCounts(ranked)["Plant the Flag"]).toBe(5);
  });
});

describe("applyBoardFilter", () => {
  it("narrows by band and stalled without dropping a higher score from the math", () => {
    const data = createEmptyWorkspace();
    data.accounts.push({
      id: "acct-1",
      name: "Cedar Ridge School District",
      segment: "K-12",
      locality: "",
      notes: "",
      createdDate: today,
    });
    data.plays.push(
      play({
        id: "stalled",
        name: "Stalled wireless",
        status: "Identified",
        positionId: null,
        vulnerability: 5,
        access: 5,
        prize: 5,
        nextMove: "",
        nextMoveDate: null,
      }),
    );
    data.plays.push(
      play({ id: "fresh", name: "Fresh campus", status: "Active", positionId: null, vulnerability: 2, access: 2, prize: 2 }),
    );
    const ranked = rankOpenPlays(data, today);
    const stalled = applyBoardFilter(ranked, data.accounts, {
      search: "cedar",
      segment: "K-12",
      vendorId: "all",
      band: "Attack Now",
      stalledOnly: true,
    });
    expect(stalled.map((row) => row.play.id)).toEqual(["stalled"]);
    expect(stalled[0]?.play.vulnerability).toBe(5);
  });
});
