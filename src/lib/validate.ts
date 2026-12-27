import {
  ACTIVITY_KINDS,
  DOMAINS,
  ERATE_CATEGORIES,
  ERATE_STATUSES,
  PLAY_STATUSES,
  SCHEMA_VERSION,
  SEGMENTS,
  THEMES,
  TRIGGER_KINDS,
  type Activity,
  type CompetitorNote,
  type ErateRecord,
  type Meddpicc,
  type Play,
  type Position,
  type Settings,
  type Thresholds,
  type Trigger,
  type Vendor,
  type WorkspaceData,
} from "../types";
import { isIsoDate } from "./dates";
import { thresholdErrors } from "./scoring";

const MAX_ERRORS = 50;

export interface ImportCounts {
  accounts: number;
  positions: number;
  plays: number;
  triggers: number;
  activities: number;
  competitorNotes: number;
  erateRecords: number;
  vendors: number;
}

export type ImportPreview =
  | { ok: true; data: WorkspaceData; counts: ImportCounts; errors: [] }
  | { ok: false; data: null; counts: ImportCounts; errors: string[] };

const EMPTY_COUNTS: ImportCounts = {
  accounts: 0,
  positions: 0,
  plays: 0,
  triggers: 0,
  activities: 0,
  competitorNotes: 0,
  erateRecords: 0,
  vendors: 0,
};

const MEDDPICC_KEYS = [
  "metrics",
  "economicBuyer",
  "decisionCriteria",
  "decisionProcess",
  "paperProcess",
  "identifyPain",
  "champion",
  "competition",
] as const;

export function previewImport(value: unknown): ImportPreview {
  const errors: string[] = [];
  const fail = (): ImportPreview => ({
    ok: false,
    data: null,
    counts: { ...EMPTY_COUNTS },
    errors: errors.slice(0, MAX_ERRORS),
  });

  if (!isRecord(value)) {
    errors.push("The file must be a JSON object.");
    return fail();
  }

  const readableSchemas = new Set([1, 2, 3, SCHEMA_VERSION]);
  if (!readableSchemas.has(value.schemaVersion as number)) {
    errors.push(
      `This file uses schema version ${String(value.schemaVersion)}. This app reads versions 1 through ${SCHEMA_VERSION}.`,
    );
    return fail();
  }

  const vendors = readVendors(value.vendors, errors);
  const accounts = readAccounts(value.accounts, errors);
  const vendorIds = new Set((vendors ?? []).map((vendor) => vendor.id));
  const accountIds = new Set((accounts ?? []).map((account) => account.id));
  const positions = readPositions(value.positions, errors, accountIds, vendorIds);
  const positionAccounts = new Map((positions ?? []).map((position) => [position.id, position.accountId]));
  const plays = readPlays(value.plays, errors, accountIds, vendorIds, positionAccounts);
  const playIds = new Set((plays ?? []).map((play) => play.id));
  const triggers = readTriggers(value.triggers, errors, accountIds, playIds);
  const activities = readActivities(value.activities, errors, accountIds, playIds);
  const competitorNotes = readCompetitorNotes(value.competitorNotes, errors, accountIds, vendorIds);
  const erateRecords = readErate(value.erateRecords, errors, accountIds);
  const settings = readSettings(value.settings, errors);
  const lastBackupDate = readOptionalDate(value.lastBackupDate, "Last backup date", errors);

  if (
    errors.length > 0 ||
    vendors === null ||
    accounts === null ||
    positions === null ||
    plays === null ||
    triggers === null ||
    activities === null ||
    competitorNotes === null ||
    erateRecords === null ||
    settings === null ||
    lastBackupDate === undefined
  ) {
    return {
      ok: false,
      data: null,
      counts: countsOf({
        vendors,
        accounts,
        positions,
        plays,
        triggers,
        activities,
        competitorNotes,
        erateRecords,
      }),
      errors: errors.slice(0, MAX_ERRORS),
    };
  }

  const data: WorkspaceData = {
    schemaVersion: SCHEMA_VERSION,
    accounts,
    positions,
    plays,
    triggers,
    activities,
    competitorNotes,
    erateRecords,
    vendors,
    settings,
    lastBackupDate,
  };

  return { ok: true, data, counts: countsOf(data), errors: [] };
}

function countsOf(data: {
  accounts: unknown[] | null;
  positions: unknown[] | null;
  plays: unknown[] | null;
  triggers: unknown[] | null;
  activities: unknown[] | null;
  competitorNotes: unknown[] | null;
  erateRecords: unknown[] | null;
  vendors: unknown[] | null;
}): ImportCounts {
  return {
    accounts: data.accounts?.length ?? 0,
    positions: data.positions?.length ?? 0,
    plays: data.plays?.length ?? 0,
    triggers: data.triggers?.length ?? 0,
    activities: data.activities?.length ?? 0,
    competitorNotes: data.competitorNotes?.length ?? 0,
    erateRecords: data.erateRecords?.length ?? 0,
    vendors: data.vendors?.length ?? 0,
  };
}

function readVendors(value: unknown, errors: string[]): Vendor[] | null {
  const rows = readRows(value, "Vendors", errors);
  if (!rows) return null;
  const vendors: Vendor[] = [];
  const ids = new Set<string>();
  const names = new Set<string>();
  rows.forEach((row, index) => {
    const label = `Vendor ${index + 1}`;
    if (!isRecord(row)) {
      errors.push(`${label} must be an object.`);
      return;
    }
    const id = readId(row.id, label, errors);
    const name = readName(row.name, `${label} name`, errors);
    if (!id || name === null) return;
    if (ids.has(id)) errors.push(`${label} repeats id ${id}.`);
    const key = name.toLowerCase();
    if (names.has(key)) errors.push(`${label} repeats the name ${name}.`);
    ids.add(id);
    names.add(key);
    vendors.push({ id, name });
  });
  return errors.length === 0 ? vendors : vendors.length === rows.length ? vendors : null;
}

function readAccounts(value: unknown, errors: string[]) {
  const rows = readRows(value, "Accounts", errors);
  if (!rows) return null;
  const accounts: WorkspaceData["accounts"] = [];
  const ids = new Set<string>();
  let ok = true;
  rows.forEach((row, index) => {
    const label = `Account ${index + 1}`;
    if (!isRecord(row)) {
      errors.push(`${label} must be an object.`);
      ok = false;
      return;
    }
    const id = readId(row.id, label, errors);
    const name = readName(row.name, `${label} name`, errors);
    const segment = readEnum(row.segment, SEGMENTS, `${label} segment`, errors);
    const locality = readText(row.locality, `${label} locality`, errors);
    const notes = readText(row.notes, `${label} notes`, errors);
    const createdDate = readDate(row.createdDate, `${label} created date`, errors);
    if (!id || name === null || !segment || locality === null || notes === null || !createdDate) {
      ok = false;
      return;
    }
    if (ids.has(id)) errors.push(`${label} repeats id ${id}.`);
    ids.add(id);
    accounts.push({ id, name, segment, locality, notes, createdDate });
  });
  return ok && errors.length === 0 ? accounts : ok ? accounts : null;
}

function readPositions(
  value: unknown,
  errors: string[],
  accountIds: Set<string>,
  vendorIds: Set<string>,
): Position[] | null {
  return readCollection(value, "Positions", errors, (row, label) => {
    const id = readId(row.id, label, errors);
    const accountId = readRef(row.accountId, accountIds, `${label} account`, errors);
    const domain = readEnum(row.domain, DOMAINS, `${label} domain`, errors);
    const vendorId = readRef(row.vendorId, vendorIds, `${label} vendor`, errors);
    const contractEndDate = readOptionalDate(row.contractEndDate, `${label} contract end`, errors);
    const lastVerifiedDate = readOptionalDate(row.lastVerifiedDate, `${label} last verified`, errors);
    const positionValue = readMoney(row.value, `${label} value`, errors);
    const notes = readText(row.notes, `${label} notes`, errors);
    if (!id || !accountId || !domain || !vendorId || contractEndDate === undefined || lastVerifiedDate === undefined || positionValue === undefined || notes === null) {
      return null;
    }
    return { id, accountId, domain, vendorId, contractEndDate, lastVerifiedDate, value: positionValue, notes };
  });
}

function readPlays(
  value: unknown,
  errors: string[],
  accountIds: Set<string>,
  vendorIds: Set<string>,
  positionAccounts: Map<string, string>,
): Play[] | null {
  return readCollection(value, "Plays", errors, (row, label) => {
    const id = readId(row.id, label, errors);
    const accountId = readRef(row.accountId, accountIds, `${label} account`, errors);
    const positionId = readMaybePosition(row.positionId, positionAccounts, accountId, `${label} position`, errors);
    const name = readName(row.name, `${label} name`, errors);
    const status = readEnum(row.status, PLAY_STATUSES, `${label} status`, errors);
    const vendorId = readOptionalRef(row.vendorId, vendorIds, `${label} vendor`, errors);
    const vulnerability = readScore(row.vulnerability, `${label} vulnerability`, errors);
    const access = readScore(row.access, `${label} access`, errors);
    const prize = readScore(row.prize, `${label} prize`, errors);
    const costOfStatusQuo = readText(row.costOfStatusQuo, `${label} cost of status quo`, errors);
    const challengerInsight = readText(row.challengerInsight, `${label} challenger insight`, errors);
    const whyWeWouldLose = readText(row.whyWeWouldLose, `${label} why we would lose`, errors);
    const nextMove = readText(row.nextMove, `${label} next move`, errors);
    const nextMoveDate = readOptionalDate(row.nextMoveDate, `${label} next move date`, errors);
    const createdDate = readDate(row.createdDate, `${label} created date`, errors);
    const outcomeReason = readOutcome(row.outcomeReason, status, label, errors);
    const meddpicc = readMeddpicc(row.meddpicc, label, errors);
    if (
      !id ||
      !accountId ||
      positionId === undefined ||
      name === null ||
      !status ||
      vendorId === undefined ||
      vulnerability === null ||
      access === null ||
      prize === null ||
      costOfStatusQuo === null ||
      challengerInsight === null ||
      whyWeWouldLose === null ||
      nextMove === null ||
      nextMoveDate === undefined ||
      !createdDate ||
      outcomeReason === undefined ||
      !meddpicc
    ) {
      return null;
    }
    return {
      id,
      accountId,
      positionId,
      name,
      status,
      vendorId,
      vulnerability,
      access,
      prize,
      costOfStatusQuo,
      challengerInsight,
      whyWeWouldLose,
      nextMove,
      nextMoveDate,
      createdDate,
      outcomeReason,
      meddpicc,
    };
  });
}

function readTriggers(
  value: unknown,
  errors: string[],
  accountIds: Set<string>,
  playIds: Set<string>,
): Trigger[] | null {
  return readCollection(value, "Triggers", errors, (row, label) => {
    const id = readId(row.id, label, errors);
    const accountId = readRef(row.accountId, accountIds, `${label} account`, errors);
    const playId = readOptionalRef(row.playId, playIds, `${label} play`, errors);
    const kind = readEnum(row.kind, TRIGGER_KINDS, `${label} kind`, errors);
    const date = readDate(row.date, `${label} date`, errors);
    const triggerLabel = readText(row.label, `${label} label`, errors);
    const notes = readText(row.notes, `${label} notes`, errors);
    if (!id || !accountId || playId === undefined || !kind || !date || triggerLabel === null || notes === null) {
      return null;
    }
    return { id, accountId, playId, kind, date, label: triggerLabel, notes };
  });
}

function readActivities(
  value: unknown,
  errors: string[],
  accountIds: Set<string>,
  playIds: Set<string>,
): Activity[] | null {
  return readCollection(value, "Activities", errors, (row, label) => {
    const id = readId(row.id, label, errors);
    const playId = readRef(row.playId, playIds, `${label} play`, errors);
    const accountId = readRef(row.accountId, accountIds, `${label} account`, errors);
    const date = readDate(row.date, `${label} date`, errors);
    const kind = readEnum(row.kind, ACTIVITY_KINDS, `${label} kind`, errors);
    const summary = readText(row.summary, `${label} summary`, errors);
    if (!id || !playId || !accountId || !date || !kind || summary === null) return null;
    return { id, playId, accountId, date, kind, summary };
  });
}

function readCompetitorNotes(
  value: unknown,
  errors: string[],
  accountIds: Set<string>,
  vendorIds: Set<string>,
): CompetitorNote[] | null {
  return readCollection(value, "Competitor notes", errors, (row, label) => {
    const id = readId(row.id, label, errors);
    const accountId = readRef(row.accountId, accountIds, `${label} account`, errors);
    const vendorId = readRef(row.vendorId, vendorIds, `${label} vendor`, errors);
    const note = readText(row.note, `${label} note`, errors);
    const lastVerifiedDate = readOptionalDate(row.lastVerifiedDate, `${label} last verified`, errors);
    const createdDate = readDate(row.createdDate, `${label} created date`, errors);
    if (!id || !accountId || !vendorId || note === null || lastVerifiedDate === undefined || !createdDate) {
      return null;
    }
    return { id, accountId, vendorId, note, lastVerifiedDate, createdDate };
  });
}

function readErate(
  value: unknown,
  errors: string[],
  accountIds: Set<string>,
): ErateRecord[] | null {
  return readCollection(value, "E-Rate records", errors, (row, label) => {
    const id = readId(row.id, label, errors);
    const accountId = readRef(row.accountId, accountIds, `${label} account`, errors);
    const fundingYear = readYear(row.fundingYear, label, errors);
    const category = readEnum(row.category, ERATE_CATEGORIES, `${label} category`, errors);
    const status = readEnum(row.status, ERATE_STATUSES, `${label} status`, errors);
    const windowDate = readOptionalDate(row.windowDate, `${label} window date`, errors);
    const availableDollars = readMoney(row.availableDollars, `${label} available dollars`, errors);
    const notes = readText(row.notes, `${label} notes`, errors);
    if (!id || !accountId || fundingYear === null || !category || !status || windowDate === undefined || availableDollars === undefined || notes === null) {
      return null;
    }
    return { id, accountId, fundingYear, category, status, windowDate, availableDollars, notes };
  });
}

function readSettings(value: unknown, errors: string[]): Settings | null {
  if (!isRecord(value)) {
    errors.push("Settings must be an object.");
    return null;
  }
  const theme = readEnum(value.theme, THEMES, "Theme", errors);
  const thresholds = readThresholds(value.thresholds, errors);
  if (!theme || !thresholds) return null;
  return { theme, thresholds };
}

function readThresholds(value: unknown, errors: string[]): Thresholds | null {
  if (!isRecord(value)) {
    errors.push("Thresholds must be an object.");
    return null;
  }
  const keys = [
    "attackNowMin",
    "developMin",
    "stalledDays",
    "staleIntelDays",
    "triggerSoonDays",
    "backupReminderDays",
  ] as const;
  const thresholds = {} as Thresholds;
  let ok = true;
  for (const key of keys) {
    const raw = value[key];
    if (typeof raw !== "number" || !Number.isInteger(raw)) {
      errors.push(`Threshold ${key} must be a whole number. Scores and cutoffs are not converted.`);
      ok = false;
      continue;
    }
    thresholds[key] = raw;
  }
  if (!ok) return null;
  for (const message of thresholdErrors(thresholds)) errors.push(message);
  return thresholdErrors(thresholds).length === 0 ? thresholds : null;
}

function readMeddpicc(value: unknown, label: string, errors: string[]): Meddpicc | null {
  if (!isRecord(value)) {
    errors.push(`${label} MEDDPICC must be an object.`);
    return null;
  }
  const meddpicc = {} as Meddpicc;
  let ok = true;
  for (const key of MEDDPICC_KEYS) {
    const text = readText(value[key], `${label} MEDDPICC ${key}`, errors);
    if (text === null) {
      ok = false;
      continue;
    }
    meddpicc[key] = text;
  }
  return ok ? meddpicc : null;
}

function readCollection<T extends { id: string }>(
  value: unknown,
  label: string,
  errors: string[],
  mapRow: (row: Record<string, unknown>, rowLabel: string) => T | null,
): T[] | null {
  const rows = readRows(value, label, errors);
  if (!rows) return null;
  const items: T[] = [];
  const ids = new Set<string>();
  let ok = true;
  rows.forEach((row, index) => {
    const named = `${singular(label)} ${index + 1}`;
    if (!isRecord(row)) {
      errors.push(`${named} must be an object.`);
      ok = false;
      return;
    }
    const item = mapRow(row, named);
    if (!item) {
      ok = false;
      return;
    }
    if (ids.has(item.id)) {
      errors.push(`${named} repeats id ${item.id}.`);
      ok = false;
    }
    ids.add(item.id);
    items.push(item);
  });
  return ok ? items : null;
}

function singular(label: string): string {
  if (label === "Competitor notes") return "Competitor note";
  if (label === "E-Rate records") return "E-Rate record";
  if (label === "Activities") return "Activity";
  if (label.endsWith("s")) return label.slice(0, -1);
  return label;
}

function readRows(value: unknown, label: string, errors: string[]): unknown[] | null {
  if (!Array.isArray(value)) {
    errors.push(`${label} must be a list.`);
    return null;
  }
  return value;
}

function readId(value: unknown, label: string, errors: string[]): string | null {
  if (typeof value !== "string" || value.trim() === "") {
    errors.push(`${label} needs an id.`);
    return null;
  }
  return value;
}

function readText(value: unknown, label: string, errors: string[]): string | null {
  if (typeof value !== "string") {
    errors.push(`${label} must be text.`);
    return null;
  }
  return value;
}

function readOutcome(
  value: unknown,
  status: string | null,
  label: string,
  errors: string[],
): string | undefined {
  const closed = status === "Won" || status === "Lost";
  if (value === undefined) {
    if (closed) {
      errors.push(`${label} outcome reason is required when the play is ${status}.`);
      return undefined;
    }
    return "";
  }
  if (typeof value !== "string") {
    errors.push(`${label} outcome reason must be text.`);
    return undefined;
  }
  if (closed && value.trim() === "") {
    errors.push(`${label} outcome reason is required when the play is ${status}.`);
    return undefined;
  }
  return value;
}

function readName(value: unknown, label: string, errors: string[]): string | null {
  const text = readText(value, label, errors);
  if (text === null) return null;
  if (text.trim() === "") {
    errors.push(`${label} cannot be empty.`);
    return null;
  }
  return text.trim();
}

function readDate(value: unknown, label: string, errors: string[]): string | null {
  if (typeof value !== "string" || !isIsoDate(value)) {
    errors.push(`${label} must be a YYYY-MM-DD date.`);
    return null;
  }
  return value;
}

function readOptionalDate(value: unknown, label: string, errors: string[]): string | null | undefined {
  if (value === null) return null;
  if (typeof value === "string" && isIsoDate(value)) return value;
  errors.push(`${label} must be a YYYY-MM-DD date or null.`);
  return undefined;
}

function readMoney(value: unknown, label: string, errors: string[]): number | null | undefined {
  if (value === undefined || value === null) return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    errors.push(`${label} must be a whole dollar amount, or empty. The app will not convert or rewrite it.`);
    return undefined;
  }
  return value;
}

function readMaybePosition(
  value: unknown,
  positionAccounts: Map<string, string>,
  accountId: string | null,
  label: string,
  errors: string[],
): string | null | undefined {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string" || !positionAccounts.has(value)) {
    errors.push(`${label} does not match a footprint row in this file.`);
    return undefined;
  }
  if (accountId && positionAccounts.get(value) !== accountId) {
    errors.push(`${label} belongs to a different account.`);
    return undefined;
  }
  return value;
}

function readScore(value: unknown, label: string, errors: string[]): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 5) {
    errors.push(`${label} must be a whole number from 1 to 5. The app will not convert or rewrite it.`);
    return null;
  }
  return value;
}

function readYear(value: unknown, label: string, errors: string[]): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 2000 || value > 2100) {
    errors.push(`${label} funding year must be a whole year.`);
    return null;
  }
  return value;
}

function readEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  label: string,
  errors: string[],
): T | null {
  if (typeof value === "string" && allowed.some((item) => item === value)) return value as T;
  errors.push(`${label} must be one of: ${allowed.join(", ")}.`);
  return null;
}

function readRef(value: unknown, ids: Set<string>, label: string, errors: string[]): string | null {
  if (typeof value !== "string" || value.trim() === "") {
    errors.push(`${label} is missing.`);
    return null;
  }
  if (!ids.has(value)) {
    errors.push(`${label} ${value} does not match a record in this file.`);
    return null;
  }
  return value;
}

function readOptionalRef(
  value: unknown,
  ids: Set<string>,
  label: string,
  errors: string[],
): string | null | undefined {
  if (value === null) return null;
  if (typeof value !== "string" || value.trim() === "") {
    errors.push(`${label} must be an id or null.`);
    return undefined;
  }
  if (!ids.has(value)) {
    errors.push(`${label} ${value} does not match a record in this file.`);
    return undefined;
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
