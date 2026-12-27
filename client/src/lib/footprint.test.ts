import { describe, expect, it } from "vitest";
import { buildSampleData } from "./sample";
import { accountsForFilter, cellPositions, createPlayFromPosition, isCompetitorPosition, removeAccount, removePosition } from "./footprint";

const today = "2026-06-15";
const openFilter = {
  search: "",
  segment: "all" as const,
  vendorId: "all",
  staleOnly: false,
  today,
  staleDays: 90,
};

describe("footprint filters", () => {
  const data = buildSampleData(today);

  it("shows every account until a search or segment narrows the list", () => {
    expect(accountsForFilter(data.accounts, data.positions, openFilter)).toHaveLength(12);
    expect(
      accountsForFilter(data.accounts, data.positions, { ...openFilter, search: "cedar" }).map((account) => account.id),
    ).toEqual(["acct-cedar"]);
    expect(
      accountsForFilter(data.accounts, data.positions, { ...openFilter, segment: "K-12" }).map((account) => account.id),
    ).toEqual(["acct-cedar", "acct-lakeshore"]);
  });

  it("keeps more than one vendor in the same cell", () => {
    const extra = {
      ...data.positions[0]!,
      id: "pos-extra",
      vendorId: "vendor-extreme",
    };
    const cell = cellPositions([extra, ...data.positions], "acct-northwind", "Wireless", openFilter);
    expect(cell.map((position) => position.vendorId).sort()).toEqual(["vendor-extreme", "vendor-hpe-aruba"]);
  });

  it("filters to stale rows and treats Cisco as the held vendor", () => {
    const stale = accountsForFilter(data.accounts, data.positions, { ...openFilter, staleOnly: true });
    expect(stale.map((account) => account.id).sort()).toEqual(["acct-pine", "acct-redmesa", "acct-silver"]);
    const cisco = data.positions.find((position) => position.vendorId === "vendor-cisco");
    const other = data.positions.find((position) => position.vendorId === "vendor-hpe-aruba");
    expect(cisco && isCompetitorPosition(cisco)).toBe(false);
    expect(other && isCompetitorPosition(other)).toBe(true);
  });
});

describe("footprint edits", () => {
  const data = buildSampleData(today);

  it("removes an account and its related records without changing other scores", () => {
    const before = data.plays.find((play) => play.accountId !== "acct-cedar");
    const next = removeAccount(data, "acct-cedar");
    expect(next.accounts.some((account) => account.id === "acct-cedar")).toBe(false);
    expect(next.positions.some((position) => position.accountId === "acct-cedar")).toBe(false);
    expect(next.plays.some((play) => play.accountId === "acct-cedar")).toBe(false);
    expect(next.erateRecords.some((record) => record.accountId === "acct-cedar")).toBe(false);
    const after = next.plays.find((play) => play.id === before?.id);
    expect(after?.vulnerability).toBe(before?.vulnerability);
    expect(after?.access).toBe(before?.access);
    expect(after?.prize).toBe(before?.prize);
  });

  it("detaches plays when a position is deleted and does not rewrite scores", () => {
    const play = data.plays.find((item) => item.positionId === "pos-northwind-wireless");
    const next = removePosition(data, "pos-northwind-wireless");
    const after = next.plays.find((item) => item.id === play?.id);
    expect(next.positions.some((position) => position.id === "pos-northwind-wireless")).toBe(false);
    expect(after?.positionId).toBeNull();
    expect(after?.vulnerability).toBe(play?.vulnerability);
  });

  it("starts a play from a competitor position at the low score, not a guessed one", () => {
    const position = data.positions.find((item) => item.id === "pos-cedar-campus");
    expect(position).toBeDefined();
    if (!position) return;
    const play = createPlayFromPosition(position, "Cedar Ridge School District", today);
    expect(play.positionId).toBe(position.id);
    expect(play.vendorId).toBe(position.vendorId);
    expect(play.status).toBe("Identified");
    expect(play.vulnerability).toBe(1);
    expect(play.access).toBe(1);
    expect(play.prize).toBe(1);
    expect(play.createdDate).toBe(today);
  });
});
