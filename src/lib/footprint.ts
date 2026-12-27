import type { Account, Play, Position, Segment, WorkspaceData } from "../types";
import { CISCO_VENDOR_ID } from "./vendors";
import { isStaleIntel } from "./alerts";
import { todayLocal } from "./dates";

export interface FootprintFilter {
  search: string;
  segment: Segment | "all";
  vendorId: string | "all";
  staleOnly: boolean;
  today: string;
  staleDays: number;
}

export function isCompetitorPosition(position: Pick<Position, "vendorId">): boolean {
  return position.vendorId !== CISCO_VENDOR_ID;
}

export function positionMatches(position: Position, filter: FootprintFilter): boolean {
  if (filter.vendorId !== "all" && position.vendorId !== filter.vendorId) return false;
  if (filter.staleOnly && !isStaleIntel(position.lastVerifiedDate, filter.today, filter.staleDays)) return false;
  return true;
}

export function accountsForFilter(
  accounts: readonly Account[],
  positions: readonly Position[],
  filter: FootprintFilter,
): Account[] {
  const narrowed = filter.vendorId !== "all" || filter.staleOnly;
  return accounts.filter((account) => {
    if (filter.segment !== "all" && account.segment !== filter.segment) return false;
    if (!account.name.toLowerCase().includes(filter.search.trim().toLowerCase())) return false;
    if (!narrowed) return true;
    return positions.some((position) => position.accountId === account.id && positionMatches(position, filter));
  });
}

export function cellPositions(
  positions: readonly Position[],
  accountId: string,
  domain: Position["domain"],
  filter: FootprintFilter,
): Position[] {
  return positions.filter(
    (position) => position.accountId === accountId && position.domain === domain && positionMatches(position, filter),
  );
}

export function removeAccount(data: WorkspaceData, accountId: string): WorkspaceData {
  const playIds = new Set(data.plays.filter((play) => play.accountId === accountId).map((play) => play.id));
  return {
    ...data,
    accounts: data.accounts.filter((account) => account.id !== accountId),
    positions: data.positions.filter((position) => position.accountId !== accountId),
    plays: data.plays.filter((play) => play.accountId !== accountId),
    triggers: data.triggers.filter((trigger) => trigger.accountId !== accountId),
    activities: data.activities.filter((activity) => activity.accountId !== accountId && !playIds.has(activity.playId)),
    competitorNotes: data.competitorNotes.filter((note) => note.accountId !== accountId),
    erateRecords: data.erateRecords.filter((record) => record.accountId !== accountId),
  };
}

export function removePosition(data: WorkspaceData, positionId: string): WorkspaceData {
  return {
    ...data,
    positions: data.positions.filter((position) => position.id !== positionId),
    plays: data.plays.map((play) => (play.positionId === positionId ? { ...play, positionId: null } : play)),
  };
}

export function createPlayFromPosition(position: Position, accountName: string, today = todayLocal()): Play {
  return {
    id: crypto.randomUUID(),
    accountId: position.accountId,
    positionId: position.id,
    name: `${position.domain} at ${accountName}`,
    status: "Identified",
    vendorId: position.vendorId,
    vulnerability: 1,
    access: 1,
    prize: 1,
    costOfStatusQuo: "",
    challengerInsight: "",
    whyWeWouldLose: "",
    nextMove: "",
    nextMoveDate: null,
    createdDate: today,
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
  };
}
