import { describe, expect, it } from "vitest";
import { SCHEMA_VERSION } from "../types";
import { buildSampleData } from "./sample";
import { createMemoryStore } from "./storage";
import { backupFilename, createEmptyWorkspace, stampBackup } from "./workspace";
import { previewImport } from "./validate";

const today = "2026-06-15";

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

describe("previewImport", () => {
  it("round-trips sample data and drops a stored attack score", () => {
    const sample = buildSampleData(today);
    const raw = clone(sample) as unknown as { plays: Array<Record<string, unknown>> };
    const first = raw.plays[0];
    expect(first).toBeDefined();
    if (!first) return;
    first.attackScore = 1;
    const preview = previewImport(raw);
    expect(preview.ok).toBe(true);
    if (!preview.ok) return;
    expect(preview.data.plays[0]?.vulnerability).toBe(sample.plays[0]?.vulnerability);
    expect(preview.data.plays[0]?.access).toBe(sample.plays[0]?.access);
    expect(preview.data.plays[0]?.prize).toBe(sample.plays[0]?.prize);
    expect("attackScore" in (preview.data.plays[0] ?? {})).toBe(false);
    expect(preview.counts.accounts).toBe(12);
    expect(preview.data).toEqual(sample);
  });

  it("rejects a bad shape without rewriting numbers", () => {
    expect(previewImport(null).ok).toBe(false);
    expect(previewImport({ schemaVersion: 99 }).errors[0]).toMatch(/version 99/);
    const sample = clone(buildSampleData(today)) as unknown as {
      plays: Array<Record<string, unknown>>;
      settings: { thresholds: Record<string, number> };
    };
    const play = sample.plays[0];
    expect(play).toBeDefined();
    if (!play) return;
    play.vulnerability = "5";
    const badScore = previewImport(sample);
    expect(badScore.ok).toBe(false);
    expect(badScore.errors.join(" ")).toMatch(/will not convert or rewrite/);
    sample.plays[0] = { ...(buildSampleData(today).plays[0] as unknown as Record<string, unknown>) };
    sample.settings.thresholds.attackNowMin = sample.settings.thresholds.developMin ?? 27;
    const badThreshold = previewImport(sample);
    expect(badThreshold.ok).toBe(false);
    expect(badThreshold.errors.join(" ")).toMatch(/higher than the Develop cutoff/);
  });

  it("fills a missing outcome reason from an older backup and rejects a closed play without one", () => {
    const older = clone(buildSampleData(today)) as unknown as {
      schemaVersion: number;
      plays: Array<Record<string, unknown>>;
    };
    older.schemaVersion = 2;
    for (const play of older.plays) delete play.outcomeReason;
    const preview = previewImport(older);
    expect(preview.ok).toBe(true);
    if (!preview.ok) return;
    expect(preview.data.schemaVersion).toBe(SCHEMA_VERSION);
    expect(preview.data.plays.every((play) => play.outcomeReason === "")).toBe(true);

    const closed = clone(buildSampleData(today)) as unknown as { plays: Array<Record<string, unknown>> };
    const first = closed.plays[0];
    expect(first).toBeDefined();
    if (!first) return;
    first.status = "Won";
    first.outcomeReason = "   ";
    const rejected = previewImport(closed);
    expect(rejected.ok).toBe(false);
    expect(rejected.errors.join(" ")).toMatch(/outcome reason is required/);
  });

  it("fills missing Category 2 dollars when an older backup has none", () => {
    const older = clone(buildSampleData(today)) as unknown as {
      schemaVersion: number;
      erateRecords: Array<Record<string, unknown>>;
    };
    older.schemaVersion = 3;
    for (const record of older.erateRecords) delete record.availableDollars;
    const preview = previewImport(older);
    expect(preview.ok).toBe(true);
    if (!preview.ok) return;
    expect(preview.data.erateRecords.every((record) => record.availableDollars === null)).toBe(true);
  });

  it("rejects a dangling account reference", () => {
    const sample = clone(buildSampleData(today)) as unknown as { plays: Array<{ accountId: string }> };
    const play = sample.plays[0];
    expect(play).toBeDefined();
    if (!play) return;
    play.accountId = "missing-account";
    const preview = previewImport(sample);
    expect(preview.ok).toBe(false);
    expect(preview.errors.join(" ")).toMatch(/does not match/);
  });
});

describe("backup and storage", () => {
  it("names the export file and stamps the backup date without touching scores", () => {
    const sample = buildSampleData(today);
    const before = JSON.stringify(sample.plays);
    const stamped = stampBackup(sample, today);
    expect(stamped.lastBackupDate).toBe(today);
    expect(JSON.stringify(stamped.plays)).toBe(before);
    expect(backupFilename(today)).toBe("optko-backup-2026-06-15.json");
    expect(sample.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it("round-trips through the memory store", async () => {
    const store = createMemoryStore(null);
    expect(await store.load()).toBeNull();
    const empty = createEmptyWorkspace();
    await store.save(empty);
    expect(await store.load()).toEqual(empty);
  });
});
