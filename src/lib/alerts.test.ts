import { describe, expect, it } from "vitest";
import type { Activity, Play } from "../types";
import { DEFAULT_THRESHOLDS } from "../types";
import {
  backupIsDue,
  findSoonItems,
  isPlayStalled,
  isStaleIntel,
  isTriggerSoon,
  stallReasons,
  type StallInput,
} from "./alerts";

const today = "2026-06-15";

function stall(overrides: Partial<StallInput> = {}): StallInput {
  return {
    status: "Active",
    nextMove: "Call the network director",
    nextMoveDate: "2026-06-20",
    createdDate: "2026-06-01",
    activityDates: ["2026-06-10"],
    today,
    stalledDays: 21,
    ...overrides,
  };
}

function play(overrides: Partial<Play> = {}): Play {
  return {
    id: "play-1",
    accountId: "acct-1",
    positionId: null,
    name: "Wireless refresh",
    status: "Active",
    vendorId: null,
    vulnerability: 5,
    access: 4,
    prize: 3,
    costOfStatusQuo: "Repeat failures",
    challengerInsight: "Hardware alone will not fix it",
    whyWeWouldLose: "Incumbent knows the sites",
    nextMove: "Call the network director",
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
    ...overrides,
  };
}

describe("stalled plays", () => {
  it("is not stalled when the next move is set, the date is not overdue, and activity is recent", () => {
    expect(stallReasons(stall())).toEqual([]);
  });

  it("flags a blank next move on an open play", () => {
    expect(stallReasons(stall({ status: "Identified", nextMove: "  " }))).toContain("no-next-move");
  });

  it("flags an overdue next move and treats today as still on time", () => {
    expect(stallReasons(stall({ nextMoveDate: "2026-06-14" }))).toContain("overdue-next-move");
    expect(stallReasons(stall({ nextMoveDate: today }))).not.toContain("overdue-next-move");
  });

  it("flags no activity for 21 days, counting from creation when there are no activities", () => {
    expect(stallReasons(stall({ activityDates: ["2026-05-25"] }))).toContain("no-recent-activity");
    expect(stallReasons(stall({ activityDates: ["2026-05-26"] }))).not.toContain("no-recent-activity");
    expect(stallReasons(stall({ activityDates: [], createdDate: "2026-05-25" }))).toContain(
      "no-recent-activity",
    );
    expect(stallReasons(stall({ activityDates: [], createdDate: "2026-05-26" }))).not.toContain(
      "no-recent-activity",
    );
  });

  it("can report more than one reason", () => {
    expect(
      stallReasons(
        stall({
          status: "Qualifying",
          nextMove: "",
          nextMoveDate: "2026-06-01",
          activityDates: [],
          createdDate: "2026-01-01",
        }),
      ),
    ).toEqual(["no-next-move", "overdue-next-move", "no-recent-activity"]);
  });

  it("does not treat Parked as stalled", () => {
    expect(
      stallReasons(
        stall({
          status: "Parked",
          nextMove: "",
          nextMoveDate: "2026-01-01",
          activityDates: [],
          createdDate: "2025-01-01",
        }),
      ),
    ).toEqual([]);
  });

  it("does not change the play while deciding", () => {
    const current = Object.freeze(play({ vulnerability: 2, access: 2, prize: 2, nextMove: "" }));
    const activities: Activity[] = [];
    const before = JSON.stringify(current);
    expect(isPlayStalled(current, activities, today, DEFAULT_THRESHOLDS)).toBe(true);
    expect(JSON.stringify(current)).toBe(before);
    expect(current.vulnerability).toBe(2);
  });

  it("uses an editable stall window", () => {
    const input = stall({ activityDates: ["2026-06-01"] });
    expect(stallReasons({ ...input, stalledDays: 14 })).toContain("no-recent-activity");
    expect(stallReasons({ ...input, stalledDays: 30 })).not.toContain("no-recent-activity");
  });
});

describe("stale intel", () => {
  it("is stale when the date is missing, unreadable, or over 90 days", () => {
    expect(isStaleIntel(null, today, 90)).toBe(true);
    expect(isStaleIntel("", today, 90)).toBe(true);
    expect(isStaleIntel("2026-02-31", today, 90)).toBe(true);
    expect(isStaleIntel("2026-03-16", today, 90)).toBe(true);
    expect(isStaleIntel("2026-03-17", today, 90)).toBe(false);
    expect(isStaleIntel(today, today, 90)).toBe(false);
  });
});

describe("trigger soon", () => {
  it("includes today through 120 days and excludes the day after and the past", () => {
    expect(isTriggerSoon(today, today, 120)).toBe(true);
    expect(isTriggerSoon("2026-10-13", today, 120)).toBe(true);
    expect(isTriggerSoon("2026-10-14", today, 120)).toBe(false);
    expect(isTriggerSoon("2026-06-14", today, 120)).toBe(false);
    expect(isTriggerSoon("not-a-date", today, 120)).toBe(false);
  });

  it("collects triggers and contract ends inside the window", () => {
    const items = findSoonItems(
      {
        triggers: [
          {
            id: "trg-soon",
            accountId: "acct-1",
            playId: null,
            kind: "RFP",
            date: "2026-07-01",
            label: "Draft RFP",
            notes: "",
          },
          {
            id: "trg-far",
            accountId: "acct-1",
            playId: null,
            kind: "RFP",
            date: "2026-12-01",
            label: "Far RFP",
            notes: "",
          },
        ],
        positions: [
          {
            id: "pos-soon",
            accountId: "acct-1",
            domain: "Wireless",
            vendorId: "vendor-hpe-aruba",
            contractEndDate: "2026-06-20",
            lastVerifiedDate: today,
            value: null,
            notes: "",
          },
          {
            id: "pos-far",
            accountId: "acct-1",
            domain: "WAN",
            vendorId: "vendor-hpe-aruba",
            contractEndDate: "2027-06-01",
            lastVerifiedDate: today,
            value: null,
            notes: "",
          },
          {
            id: "pos-none",
            accountId: "acct-1",
            domain: "Security",
            vendorId: "vendor-hpe-aruba",
            contractEndDate: null,
            lastVerifiedDate: null,
            value: null,
            notes: "",
          },
        ],
      },
      today,
      120,
    );
    expect(items.map((item) => item.id)).toEqual(["pos-soon", "trg-soon"]);
  });
});

describe("backup reminder", () => {
  it("is due when there is no backup or the last one is 7 or more days old", () => {
    expect(backupIsDue(null, today, 7)).toBe(true);
    expect(backupIsDue("2026-06-15", today, 7)).toBe(false);
    expect(backupIsDue("2026-06-09", today, 7)).toBe(false);
    expect(backupIsDue("2026-06-08", today, 7)).toBe(true);
    expect(backupIsDue("bad", today, 7)).toBe(true);
  });
});
