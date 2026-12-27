import {
  DOMAINS,
  ERATE_STATUSES,
  SEGMENTS,
  type Account,
  type ErateRecord,
  type Position,
  type Segment,
  type WorkspaceData,
} from "../types";
import { parseLocalDate } from "./dates";

export const CSV_KINDS = ["accounts", "positions", "erate-c2"] as const;
export type CsvKind = (typeof CSV_KINDS)[number];

export interface CsvField {
  key: string;
  label: string;
  required: boolean;
}

export const CSV_FIELDS: Record<CsvKind, CsvField[]> = {
  accounts: [
    { key: "name", label: "Name", required: true },
    { key: "segment", label: "Segment", required: true },
    { key: "locality", label: "Locality", required: false },
    { key: "notes", label: "Notes", required: false },
  ],
  positions: [
    { key: "account", label: "Account", required: true },
    { key: "domain", label: "Domain", required: true },
    { key: "vendor", label: "Vendor", required: true },
    { key: "contractEnd", label: "Contract end", required: false },
    { key: "lastVerified", label: "Last verified", required: false },
    { key: "value", label: "Value", required: false },
    { key: "notes", label: "Notes", required: false },
  ],
  "erate-c2": [
    { key: "account", label: "Account", required: true },
    { key: "fundingYear", label: "Funding year", required: true },
    { key: "availableDollars", label: "Available dollars", required: true },
    { key: "status", label: "Status", required: false },
    { key: "windowDate", label: "Window date", required: false },
    { key: "notes", label: "Notes", required: false },
  ],
};

export const CSV_TEMPLATES: Record<CsvKind, { filename: string; headers: string[]; example: string[] }> = {
  accounts: {
    filename: "optko-accounts-template.csv",
    headers: ["Name", "Segment", "Locality", "Notes"],
    example: ["Fictional Example District", "K-12", "Example Town", "Delete this example row before import"],
  },
  positions: {
    filename: "optko-positions-template.csv",
    headers: ["Account", "Domain", "Vendor", "Contract end", "Last verified", "Value", "Notes"],
    example: ["Fictional Example District", "Wireless", "HPE Aruba", "2027-06-30", "2026-06-01", "25000", "Example closet"],
  },
  "erate-c2": {
    filename: "optko-erate-c2-template.csv",
    headers: ["Account", "Funding year", "Available dollars", "Status", "Window date", "Notes"],
    example: ["Fictional Example District", "2027", "480000", "Planning", "2026-12-01", "Example Category 2 balance"],
  },
};

export interface CsvPreviewRow {
  line: number;
  cells: string[];
  errors: string[];
}

export interface CsvPreview {
  mappingError: string | null;
  rows: CsvPreviewRow[];
}

export interface CsvApplyResult {
  data: WorkspaceData;
  imported: number;
  skipped: number;
}

export function suggestMapping(headers: readonly string[], fields: readonly CsvField[]): Array<number | null> {
  const used = new Set<number>();
  return fields.map((field) => {
    const label = norm(field.label);
    const key = norm(field.key);
    const index = headers.findIndex((header, headerIndex) => {
      if (used.has(headerIndex)) return false;
      const name = norm(header);
      return name === label || name === key;
    });
    if (index >= 0) used.add(index);
    return index >= 0 ? index : null;
  });
}

export function inspectCsv(
  kind: CsvKind,
  headers: readonly string[],
  body: readonly string[][],
  mapping: readonly (number | null)[],
  data: WorkspaceData,
): CsvPreview {
  const fields = CSV_FIELDS[kind];
  if (mapping.some((column) => column !== null && (column < 0 || column >= headers.length))) {
    return { mappingError: "A mapped column is not in this file.", rows: [] };
  }
  const missing = fields.filter((field, index) => field.required && (mapping[index] ?? null) === null);
  if (missing.length > 0) {
    return {
      mappingError: `Map ${missing.map((field) => field.label).join(", ")} before previewing rows.`,
      rows: [],
    };
  }

  const seen = new Set<string>();
  const rows = body.map((cells, index) => {
    const errors = rowErrors(kind, cells, mapping, data, seen);
    return { line: index + 2, cells, errors };
  });
  return { mappingError: null, rows };
}

export function applyCsvImport(
  kind: CsvKind,
  headers: readonly string[],
  body: readonly string[][],
  mapping: readonly (number | null)[],
  data: WorkspaceData,
  today: string,
): CsvApplyResult {
  const preview = inspectCsv(kind, headers, body, mapping, data);
  if (preview.mappingError) return { data, imported: 0, skipped: body.length };
  const next: WorkspaceData = {
    ...data,
    accounts: data.accounts.slice(),
    positions: data.positions.slice(),
    erateRecords: data.erateRecords.slice(),
  };
  let imported = 0;
  let skipped = 0;
  for (const row of preview.rows) {
    if (row.errors.length > 0) {
      skipped += 1;
      continue;
    }
    if (kind === "accounts") next.accounts.push(accountFrom(row.cells, mapping, today));
    if (kind === "positions") {
      const position = positionFrom(row.cells, mapping, next);
      if (position) next.positions.push(position);
    }
    if (kind === "erate-c2") {
      const record = erateFrom(row.cells, mapping, next);
      if (record) next.erateRecords.push(record);
    }
    imported += 1;
  }
  return { data: next, imported, skipped };
}

function rowErrors(
  kind: CsvKind,
  cells: readonly string[],
  mapping: readonly (number | null)[],
  data: WorkspaceData,
  seen: Set<string>,
): string[] {
  if (kind === "accounts") return accountErrors(cells, mapping, data, seen);
  if (kind === "positions") return positionErrors(cells, mapping, data, seen);
  return erateErrors(cells, mapping, data, seen);
}

function accountErrors(
  cells: readonly string[],
  mapping: readonly (number | null)[],
  data: WorkspaceData,
  seen: Set<string>,
): string[] {
  const errors: string[] = [];
  const name = valueAt(cells, mapping, 0);
  const segment = matchEnum(valueAt(cells, mapping, 1), SEGMENTS);
  if (name === "") errors.push("Name is empty.");
  if (!segment) errors.push("Segment must be State Agency, K-12, Higher Ed, County, City, or Other.");
  const key = norm(name);
  if (name && (seen.has(key) || data.accounts.some((account) => norm(account.name) === key))) {
    errors.push("This account name is already in the file or the workspace.");
  }
  if (name && segment) seen.add(key);
  return errors;
}

function positionErrors(
  cells: readonly string[],
  mapping: readonly (number | null)[],
  data: WorkspaceData,
  seen: Set<string>,
): string[] {
  const errors: string[] = [];
  const accountName = valueAt(cells, mapping, 0);
  const domain = matchEnum(valueAt(cells, mapping, 1), DOMAINS);
  const vendorName = valueAt(cells, mapping, 2);
  const account = data.accounts.find((item) => norm(item.name) === norm(accountName));
  const vendor = data.vendors.find((item) => norm(item.name) === norm(vendorName));
  if (!account) errors.push("Account is not in this workspace. Import accounts first.");
  if (!domain) errors.push("Domain must be one of the footprint areas.");
  if (!vendor) errors.push("Vendor is not in the vendor list.");
  const contractEnd = readCsvDate(valueAt(cells, mapping, 3));
  const lastVerified = readCsvDate(valueAt(cells, mapping, 4));
  const dollars = readCsvMoney(valueAt(cells, mapping, 5));
  if (contractEnd === undefined) errors.push("Contract end must be YYYY-MM-DD or blank.");
  if (lastVerified === undefined) errors.push("Last verified must be YYYY-MM-DD or blank.");
  if (dollars === undefined) errors.push("Value must be a whole dollar amount or blank.");
  const key = `${norm(accountName)}|${domain ?? ""}|${norm(vendorName)}`;
  const duplicate =
    account &&
    domain &&
    vendor &&
    (seen.has(key) ||
      data.positions.some(
        (position) =>
          position.accountId === account.id && position.domain === domain && position.vendorId === vendor.id,
      ));
  if (duplicate) errors.push("This account, area, and vendor is already in the file or the workspace.");
  if (account && domain && vendor && contractEnd !== undefined && lastVerified !== undefined && dollars !== undefined) {
    seen.add(key);
  }
  return errors;
}

function erateErrors(
  cells: readonly string[],
  mapping: readonly (number | null)[],
  data: WorkspaceData,
  seen: Set<string>,
): string[] {
  const errors: string[] = [];
  const accountName = valueAt(cells, mapping, 0);
  const account = data.accounts.find((item) => norm(item.name) === norm(accountName));
  const yearText = valueAt(cells, mapping, 1);
  const year = /^\d{4}$/.test(yearText) ? Number(yearText) : null;
  const dollars = readCsvMoney(valueAt(cells, mapping, 2));
  const statusText = valueAt(cells, mapping, 3);
  const status = statusText === "" ? "Planning" : matchEnum(statusText, ERATE_STATUSES);
  const windowDate = readCsvDate(valueAt(cells, mapping, 4));
  if (!account) errors.push("Account is not in this workspace.");
  else if (account.segment !== "K-12") errors.push("Category 2 dollars are stored on K-12 accounts.");
  if (year === null || year < 1998 || year > 2100) errors.push("Funding year must be a four-digit year.");
  if (dollars === undefined || dollars === null) errors.push("Available dollars must be a whole dollar amount.");
  if (!status) errors.push("Status must be Planning, Filed, Pending, Funded, or Closed.");
  if (windowDate === undefined) errors.push("Window date must be YYYY-MM-DD or blank.");
  const key = `${norm(accountName)}|${yearText}`;
  const duplicate =
    account &&
    year !== null &&
    (seen.has(key) ||
      data.erateRecords.some(
        (record) => record.accountId === account.id && record.category === "Category 2" && record.fundingYear === year,
      ));
  if (duplicate) errors.push("This account and funding year already has Category 2 dollars.");
  if (errors.length === 0) seen.add(key);
  return errors;
}

function accountFrom(cells: readonly string[], mapping: readonly (number | null)[], today: string): Account {
  return {
    id: crypto.randomUUID(),
    name: valueAt(cells, mapping, 0),
    segment: matchEnum(valueAt(cells, mapping, 1), SEGMENTS) as Segment,
    locality: valueAt(cells, mapping, 2),
    notes: valueAt(cells, mapping, 3),
    createdDate: today,
  };
}

function positionFrom(cells: readonly string[], mapping: readonly (number | null)[], data: WorkspaceData): Position | null {
  const account = data.accounts.find((item) => norm(item.name) === norm(valueAt(cells, mapping, 0)));
  const vendor = data.vendors.find((item) => norm(item.name) === norm(valueAt(cells, mapping, 2)));
  const domain = matchEnum(valueAt(cells, mapping, 1), DOMAINS);
  if (!account || !vendor || !domain) return null;
  return {
    id: crypto.randomUUID(),
    accountId: account.id,
    domain,
    vendorId: vendor.id,
    contractEndDate: readCsvDate(valueAt(cells, mapping, 3)) ?? null,
    lastVerifiedDate: readCsvDate(valueAt(cells, mapping, 4)) ?? null,
    value: readCsvMoney(valueAt(cells, mapping, 5)) ?? null,
    notes: valueAt(cells, mapping, 6),
  };
}

function erateFrom(cells: readonly string[], mapping: readonly (number | null)[], data: WorkspaceData): ErateRecord | null {
  const account = data.accounts.find((item) => norm(item.name) === norm(valueAt(cells, mapping, 0)));
  const dollars = readCsvMoney(valueAt(cells, mapping, 2));
  const status = matchEnum(valueAt(cells, mapping, 3), ERATE_STATUSES) ?? "Planning";
  if (!account || dollars === undefined || dollars === null) return null;
  return {
    id: crypto.randomUUID(),
    accountId: account.id,
    fundingYear: Number(valueAt(cells, mapping, 1)),
    category: "Category 2",
    status,
    windowDate: readCsvDate(valueAt(cells, mapping, 4)) ?? null,
    availableDollars: dollars,
    notes: valueAt(cells, mapping, 6),
  };
}

function valueAt(cells: readonly string[], mapping: readonly (number | null)[], fieldIndex: number): string {
  const column = mapping[fieldIndex];
  if (column === null || column === undefined) return "";
  return (cells[column] ?? "").trim();
}

function readCsvMoney(text: string): number | null | undefined {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const cleaned = trimmed.replace(/[$,\s]/g, "");
  if (!/^\d+$/.test(cleaned)) return undefined;
  return Number(cleaned);
}

function readCsvDate(text: string): string | null | undefined {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  return parseLocalDate(trimmed) ? trimmed : undefined;
}

function matchEnum<T extends string>(text: string, options: readonly T[]): T | null {
  const wanted = norm(text);
  return options.find((option) => norm(option) === wanted) ?? null;
}

function norm(value: string): string {
  return value.trim().toLowerCase();
}
