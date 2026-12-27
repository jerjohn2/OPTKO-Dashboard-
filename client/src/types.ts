/** Calendar dates are YYYY-MM-DD strings. Parse them as local dates, never as UTC. */

export const SCHEMA_VERSION = 4;

/** IndexedDB database version. The document schemaVersion travels with exports. */
export const INDEXEDDB_VERSION = 1;

export const SEGMENTS = [
  "State Agency",
  "K-12",
  "Higher Ed",
  "County",
  "City",
  "Other",
] as const;

export type Segment = (typeof SEGMENTS)[number];

export const PLAY_STATUSES = ["Identified", "Qualifying", "Active", "Parked", "Won", "Lost"] as const;

export type PlayStatus = (typeof PLAY_STATUSES)[number];

export const OPEN_PLAY_STATUSES = ["Identified", "Qualifying", "Active"] as const;

export type OpenPlayStatus = (typeof OPEN_PLAY_STATUSES)[number];

export const DOMAINS = [
  "Campus Network",
  "Wireless",
  "WAN",
  "Security",
  "Collaboration",
  "Data Center",
  "Compute",
  "Observability",
  "IOT",
  "Other",
] as const;

export type Domain = (typeof DOMAINS)[number];

export const TRIGGER_KINDS = [
  "Contract End",
  "Budget Cycle",
  "E-Rate Window",
  "Leadership Change",
  "RFP",
  "Refresh",
  "Other",
] as const;

export type TriggerKind = (typeof TRIGGER_KINDS)[number];

export const ACTIVITY_KINDS = ["Meeting", "Email", "Call", "Note", "Site Visit"] as const;

export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export const ERATE_CATEGORIES = ["Category 1", "Category 2"] as const;

export type ErateCategory = (typeof ERATE_CATEGORIES)[number];

export const ERATE_STATUSES = ["Planning", "Filed", "Pending", "Funded", "Closed"] as const;

export type ErateStatus = (typeof ERATE_STATUSES)[number];

export const ATTACK_BANDS = ["Attack Now", "Develop", "Plant the Flag"] as const;

export type AttackBand = (typeof ATTACK_BANDS)[number];

export const THEMES = ["light", "dark", "system"] as const;

export type Theme = (typeof THEMES)[number];

export interface Thresholds {
  /** Score at or above this is Attack Now. Default 60. */
  attackNowMin: number;
  /** Score at or above this, and below Attack Now, is Develop. Default 27. */
  developMin: number;
  /** Open plays with no activity for this many days are stalled. Default 21. */
  stalledDays: number;
  /** Intel with no verification, or last verified more than this many days ago, is stale. Default 90. */
  staleIntelDays: number;
  /** Triggers and contract ends this many days out, including today, are soon. Default 120. */
  triggerSoonDays: number;
  /** Show a backup reminder when the last export is this many days old. Default 7. */
  backupReminderDays: number;
}

export interface Settings {
  thresholds: Thresholds;
  theme: Theme;
}

export interface Vendor {
  id: string;
  name: string;
}

export interface Account {
  id: string;
  name: string;
  segment: Segment;
  locality: string;
  notes: string;
  createdDate: string;
}

/** Installed-base row. The vendor is whoever holds that technology area today. */
export interface Position {
  id: string;
  accountId: string;
  domain: Domain;
  vendorId: string;
  contractEndDate: string | null;
  lastVerifiedDate: string | null;
  /** Whole dollars entered by the user. Empty means no value yet. */
  value: number | null;
  notes: string;
}

export interface Meddpicc {
  metrics: string;
  economicBuyer: string;
  decisionCriteria: string;
  decisionProcess: string;
  paperProcess: string;
  identifyPain: string;
  champion: string;
  competition: string;
}

/**
 * A takeout play. vulnerability, access, and prize are entered by the user.
 * The app derives the attack score from them and does not store a separate score.
 */
export interface Play {
  id: string;
  accountId: string;
  /** Footprint row this play started from, when it has one. */
  positionId: string | null;
  name: string;
  status: PlayStatus;
  vendorId: string | null;
  vulnerability: number;
  access: number;
  prize: number;
  costOfStatusQuo: string;
  challengerInsight: string;
  whyWeWouldLose: string;
  nextMove: string;
  nextMoveDate: string | null;
  createdDate: string;
  /** Required when status is Won or Lost. Blank otherwise. */
  outcomeReason: string;
  meddpicc: Meddpicc;
}

export interface Trigger {
  id: string;
  accountId: string;
  playId: string | null;
  kind: TriggerKind;
  date: string;
  label: string;
  notes: string;
}

export interface Activity {
  id: string;
  playId: string;
  accountId: string;
  date: string;
  kind: ActivityKind;
  summary: string;
}

export interface CompetitorNote {
  id: string;
  accountId: string;
  vendorId: string;
  note: string;
  lastVerifiedDate: string | null;
  createdDate: string;
}

export interface ErateRecord {
  id: string;
  accountId: string;
  fundingYear: number;
  category: ErateCategory;
  status: ErateStatus;
  windowDate: string | null;
  /** Whole Category 2 dollars still available. Empty when this record is not a dollar figure. */
  availableDollars: number | null;
  notes: string;
}

export interface WorkspaceData {
  schemaVersion: number;
  accounts: Account[];
  positions: Position[];
  plays: Play[];
  triggers: Trigger[];
  activities: Activity[];
  competitorNotes: CompetitorNote[];
  erateRecords: ErateRecord[];
  vendors: Vendor[];
  settings: Settings;
  lastBackupDate: string | null;
}

export const DEFAULT_THRESHOLDS: Thresholds = {
  attackNowMin: 60,
  developMin: 27,
  stalledDays: 21,
  staleIntelDays: 90,
  triggerSoonDays: 120,
  backupReminderDays: 7,
};
