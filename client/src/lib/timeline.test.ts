import { describe, expect, it } from "vitest";
import { buildSampleData } from "./sample";
import { buildTimeline } from "./timeline";

describe("buildTimeline", () => {
  const today = "2026-06-15";
  const data = buildSampleData(today);

  it("shows contract ends beside triggers and does not store them as triggers", () => {
    const before = JSON.stringify(data.triggers);
    const items = buildTimeline(data, today);
    expect(JSON.stringify(data.triggers)).toBe(before);
    expect(data.triggers.some((trigger) => trigger.id === "pos-harbor-collab")).toBe(false);
    const contract = items.find((item) => item.source === "contract" && item.id === "pos-harbor-collab");
    expect(contract?.label).toBe("Collaboration contract end");
    expect(contract?.soon).toBe(true);
    expect(items.find((item) => item.id === "trg-lakeshore-erate")?.soon).toBe(true);
    expect(items.find((item) => item.id === "trg-foothill-refresh")?.soon).toBe(true);
    expect(items.find((item) => item.id === "trg-pine-rfp")?.soon).toBe(false);
    expect(items.find((item) => item.id === "trg-harbor-past")?.soon).toBe(false);
    expect(items.find((item) => item.id === "pos-marigold-campus")?.soon).toBe(false);
    expect(items.some((item) => item.id === "pos-pine-wan")).toBe(false);
  });
});
