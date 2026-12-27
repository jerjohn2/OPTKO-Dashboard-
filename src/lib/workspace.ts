import { DEFAULT_THRESHOLDS, SCHEMA_VERSION, type Settings, type WorkspaceData } from "../types";
import { seedVendors } from "./vendors";

export function defaultSettings(): Settings {
  return {
    thresholds: { ...DEFAULT_THRESHOLDS },
    theme: "system",
  };
}

export function createEmptyWorkspace(): WorkspaceData {
  return {
    schemaVersion: SCHEMA_VERSION,
    accounts: [],
    positions: [],
    plays: [],
    triggers: [],
    activities: [],
    competitorNotes: [],
    erateRecords: [],
    vendors: seedVendors(),
    settings: defaultSettings(),
    lastBackupDate: null,
  };
}

/** Records the export date. Does not change plays, scores, or other records. */
export function stampBackup(data: WorkspaceData, today: string): WorkspaceData {
  return { ...data, lastBackupDate: today };
}

export function backupFilename(today: string): string {
  return `optko-backup-${today}.json`;
}

export function vendorUsageCount(data: WorkspaceData, vendorId: string): number {
  let count = 0;
  for (const position of data.positions) if (position.vendorId === vendorId) count += 1;
  for (const play of data.plays) if (play.vendorId === vendorId) count += 1;
  for (const note of data.competitorNotes) if (note.vendorId === vendorId) count += 1;
  return count;
}
