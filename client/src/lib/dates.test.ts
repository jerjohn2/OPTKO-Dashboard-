import { describe, expect, it } from "vitest";
import { addDays, daysBetween, formatLocalDate, isIsoDate, parseLocalDate, todayLocal } from "./dates";

describe("parseLocalDate", () => {
  it("keeps the calendar day and local midnight", () => {
    const date = parseLocalDate("2026-07-04");
    expect(date).not.toBeNull();
    expect(date?.getFullYear()).toBe(2026);
    expect(date?.getMonth()).toBe(6);
    expect(date?.getDate()).toBe(4);
    expect(date?.getHours()).toBe(0);
    expect(date?.getMinutes()).toBe(0);
    expect(date?.getSeconds()).toBe(0);
  });

  it("rejects dates that are not YYYY-MM-DD calendar days", () => {
    expect(parseLocalDate("2026-02-31")).toBeNull();
    expect(parseLocalDate("2025-02-29")).toBeNull();
    expect(parseLocalDate("2024-02-29")).not.toBeNull();
    expect(parseLocalDate("2026-13-01")).toBeNull();
    expect(parseLocalDate("2026-00-10")).toBeNull();
    expect(parseLocalDate("2026-1-01")).toBeNull();
    expect(parseLocalDate("07/04/2026")).toBeNull();
    expect(parseLocalDate("2026-07-04T00:00:00Z")).toBeNull();
    expect(parseLocalDate("")).toBeNull();
  });

  it("round-trips through formatLocalDate", () => {
    const date = parseLocalDate("2026-12-27");
    expect(date).not.toBeNull();
    if (date) expect(formatLocalDate(date)).toBe("2026-12-27");
  });
});

describe("calendar math", () => {
  it("adds days across month ends without using UTC parsing", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
  });

  it("counts whole calendar days across US daylight-saving boundaries", () => {
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
    expect(daysBetween("2026-11-01", "2026-11-03")).toBe(2);
    expect(daysBetween("2026-07-04", "2026-07-04")).toBe(0);
    expect(daysBetween("2026-07-05", "2026-07-04")).toBe(-1);
    expect(daysBetween("2026-02-31", "2026-03-01")).toBeNull();
  });

  it("formats today from a local Date", () => {
    expect(todayLocal(new Date(2026, 11, 27, 23, 30))).toBe("2026-12-27");
  });

  it("accepts only real ISO dates", () => {
    expect(isIsoDate("2026-12-27")).toBe(true);
    expect(isIsoDate("2026-12-32")).toBe(false);
  });
});
