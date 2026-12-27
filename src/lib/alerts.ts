import type { Activity, Play, PlayStatus, Position, Thresholds, Trigger } from "../types";
import { OPEN_PLAY_STATUSES } from "../types";
import { daysBetween, parseLocalDate } from "./dates";

export type StallReason = "no-next-move" | "overdue-next-move" | "no-recent-activity";

export interface StallInput {
  status: PlayStatus;
  nextMove: string;
  nextMoveDate: string | null;
  createdDate: string;
  activityDates: string[];
  today: string;
  stalledDays: number;
}

export function isOpenPlay(status: PlayStatus): boolean {
  return OPEN_PLAY_STATUSES.some((open) => open === status);
}

function latestValidDate(dates: string[]): string | null {
  let latest: string | null = null;
  for (const date of dates) {
    if (parseLocalDate(date) === null) continue;
    if (latest === null || (daysBetween(latest, date) ?? 0) > 0) latest = date;
  }
  return latest;
}

/**
 * An open play (Identified, Qualifying, or Active) is stalled when it has no
 * next move, an overdue next-move date, or no activity in the stall window.
 * With no activities, the window is counted from the play's creation date.
 * Parked, Won, and Lost plays are never stalled.
 */
export function stallReasons(input: StallInput): StallReason[] {
  if (!isOpenPlay(input.status)) return [];
  const reasons: StallReason[] = [];
  if (input.nextMove.trim() === "") reasons.push("no-next-move");
  if (input.nextMoveDate !== null && parseLocalDate(input.nextMoveDate) !== null) {
    const age = daysBetween(input.nextMoveDate, input.today);
    if (age !== null && age > 0) reasons.push("overdue-next-move");
  }
  const last = latestValidDate(input.activityDates) ?? input.createdDate;
  const quietFor = daysBetween(last, input.today);
  if (quietFor === null || quietFor >= input.stalledDays) reasons.push("no-recent-activity");
  return reasons;
}

export function isStalled(input: StallInput): boolean {
  return stallReasons(input).length > 0;
}

export function stallInputForPlay(
  play: Play,
  activities: readonly Activity[],
  today: string,
  thresholds: Pick<Thresholds, "stalledDays">,
): StallInput {
  return {
    status: play.status,
    nextMove: play.nextMove,
    nextMoveDate: play.nextMoveDate,
    createdDate: play.createdDate,
    activityDates: activities.filter((activity) => activity.playId === play.id).map((activity) => activity.date),
    today,
    stalledDays: thresholds.stalledDays,
  };
}

export function isPlayStalled(
  play: Play,
  activities: readonly Activity[],
  today: string,
  thresholds: Pick<Thresholds, "stalledDays">,
): boolean {
  return isStalled(stallInputForPlay(play, activities, today, thresholds));
}

/** Missing, unreadable, or older than the window. Exactly `staleDays` is still fresh. */
export function isStaleIntel(
  lastVerifiedDate: string | null,
  today: string,
  staleDays: number,
): boolean {
  if (lastVerifiedDate === null || lastVerifiedDate.trim() === "") return true;
  const age = daysBetween(lastVerifiedDate, today);
  if (age === null) return true;
  return age > staleDays;
}

/** Today through `windowDays` ahead, inclusive. Past dates are not soon. */
export function isTriggerSoon(date: string, today: string, windowDays: number): boolean {
  const delta = daysBetween(today, date);
  if (delta === null) return false;
  return delta >= 0 && delta <= windowDays;
}

export interface SoonItem {
  source: "trigger" | "contract";
  id: string;
  accountId: string;
  date: string;
  label: string;
}

export function findSoonItems(
  input: { triggers: readonly Trigger[]; positions: readonly Position[] },
  today: string,
  windowDays: number,
): SoonItem[] {
  const items: SoonItem[] = [];
  for (const trigger of input.triggers) {
    if (!isTriggerSoon(trigger.date, today, windowDays)) continue;
    items.push({
      source: "trigger",
      id: trigger.id,
      accountId: trigger.accountId,
      date: trigger.date,
      label: trigger.label,
    });
  }
  for (const position of input.positions) {
    if (position.contractEndDate === null) continue;
    if (!isTriggerSoon(position.contractEndDate, today, windowDays)) continue;
    items.push({
      source: "contract",
      id: position.id,
      accountId: position.accountId,
      date: position.contractEndDate,
      label: `${position.domain} contract end`,
    });
  }
  return items.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

export function backupIsDue(
  lastBackupDate: string | null,
  today: string,
  reminderDays: number,
): boolean {
  if (lastBackupDate === null || lastBackupDate.trim() === "") return true;
  const age = daysBetween(lastBackupDate, today);
  if (age === null) return true;
  return age >= reminderDays;
}
