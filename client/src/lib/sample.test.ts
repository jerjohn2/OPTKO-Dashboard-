import { describe, expect, it } from "vitest";
import { SEGMENTS } from "../types";
import { isPlayStalled, isStaleIntel, isTriggerSoon } from "./alerts";
import { canMoveToActive } from "./activeGate";
import { addDays } from "./dates";
import { attackScore, deriveAttack } from "./scoring";
import { buildSampleData } from "./sample";
import { seedVendors } from "./vendors";

const today = "2026-06-15";

describe("sample data", () => {
  const data = buildSampleData(today);

  it("has 12 fictional accounts covering every segment", () => {
    expect(data.accounts).toHaveLength(12);
    for (const segment of SEGMENTS) {
      expect(data.accounts.some((account) => account.segment === segment)).toBe(true);
    }
  });

  it("seeds the starter vendors and only references those ids", () => {
    expect(data.vendors.map((vendor) => vendor.id)).toEqual(seedVendors().map((vendor) => vendor.id));
    const ids = new Set(data.vendors.map((vendor) => vendor.id));
    for (const position of data.positions) expect(ids.has(position.vendorId)).toBe(true);
    for (const play of data.plays) {
      if (play.vendorId) expect(ids.has(play.vendorId)).toBe(true);
    }
    for (const note of data.competitorNotes) expect(ids.has(note.vendorId)).toBe(true);
  });

  it("keeps dates relative to today and leaves user scores untouched by derivation", () => {
    const northwind = data.plays.find((play) => play.id === "play-northwind-wireless");
    expect(northwind?.nextMoveDate).toBe(addDays(today, 21));
    expect(northwind && attackScore(northwind.vulnerability, northwind.access, northwind.prize)).toBe(80);
    const before = JSON.stringify(data.plays);
    for (const play of data.plays) {
      deriveAttack(play, data.settings.thresholds);
    }
    expect(JSON.stringify(data.plays)).toBe(before);
  });

  it("includes stalled, fresh, and parked plays", () => {
    const stalled = data.plays
      .filter((play) => isPlayStalled(play, data.activities, today, data.settings.thresholds))
      .map((play) => play.id)
      .sort();
    expect(stalled).toEqual([
      "play-cedar-refresh",
      "play-lakeshore-erate",
      "play-oak-security",
      "play-pine-wan",
      "play-riverbend-wifi",
    ]);
    const harbor = data.plays.find((play) => play.id === "play-harbor-collab");
    expect(harbor?.status).toBe("Parked");
    expect(harbor && isPlayStalled(harbor, data.activities, today, data.settings.thresholds)).toBe(false);
  });

  it("marks Active sample plays as ready for the Active gate", () => {
    const active = data.plays.filter((play) => play.status === "Active");
    expect(active.length).toBeGreaterThan(0);
    for (const play of active) expect(canMoveToActive(play)).toBe(true);
  });

  it("marks stale intel and soon dates on the sample calendar", () => {
    const stale = data.positions.filter((position) =>
      isStaleIntel(position.lastVerifiedDate, today, data.settings.thresholds.staleIntelDays),
    );
    expect(stale.map((position) => position.id).sort()).toEqual([
      "pos-pine-wan",
      "pos-redmesa-security",
      "pos-silver-wireless",
    ]);
    const lakeshore = data.positions.find((position) => position.id === "pos-lakeshore-wireless");
    expect(
      lakeshore && isStaleIntel(lakeshore.lastVerifiedDate, today, data.settings.thresholds.staleIntelDays),
    ).toBe(false);
    const soonTrigger = data.triggers.find((trigger) => trigger.id === "trg-lakeshore-erate");
    const farTrigger = data.triggers.find((trigger) => trigger.id === "trg-pine-rfp");
    expect(soonTrigger && isTriggerSoon(soonTrigger.date, today, 120)).toBe(true);
    expect(farTrigger && isTriggerSoon(farTrigger.date, today, 120)).toBe(false);
  });

  it("names Cisco as a vendor and does not include prices or phone numbers", () => {
    const blob = JSON.stringify(data);
    expect(data.vendors.map((vendor) => vendor.name)).toEqual([
      "Cisco",
      "HPE Juniper",
      "HPE Aruba",
      "Palo Alto Networks",
      "Fortinet",
      "Microsoft",
      "Arista",
      "Extreme",
      "Zoom",
      "RingCentral",
      "Dell",
      "Broadcom VMware",
      "Datadog",
      "Dynatrace",
      "Unknown",
    ]);
    expect(blob).toContain("Cisco");
    expect(blob).not.toContain("$");
    expect(blob).not.toMatch(/\b\d{3}-\d{3}-\d{4}\b/);
  });
});
