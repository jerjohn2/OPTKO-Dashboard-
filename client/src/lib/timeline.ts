import type { Position, Trigger, WorkspaceData } from "../types";
import { isTriggerSoon } from "./alerts";

export interface TimelineTrigger {
  source: "trigger";
  id: string;
  accountId: string;
  playId: string | null;
  date: string;
  kind: Trigger["kind"];
  label: string;
  notes: string;
  soon: boolean;
}

export interface TimelineContract {
  source: "contract";
  id: string;
  accountId: string;
  date: string;
  domain: Position["domain"];
  vendorId: string;
  label: string;
  soon: boolean;
}

export type TimelineItem = TimelineTrigger | TimelineContract;

/** Triggers plus contract end dates. Contract rows are derived and are not written back as triggers. */
export function buildTimeline(data: WorkspaceData, today: string): TimelineItem[] {
  const windowDays = data.settings.thresholds.triggerSoonDays;
  const items: TimelineItem[] = data.triggers.map((trigger) => ({
    source: "trigger",
    id: trigger.id,
    accountId: trigger.accountId,
    playId: trigger.playId,
    date: trigger.date,
    kind: trigger.kind,
    label: trigger.label,
    notes: trigger.notes,
    soon: isTriggerSoon(trigger.date, today, windowDays),
  }));
  for (const position of data.positions) {
    if (position.contractEndDate === null) continue;
    items.push({
      source: "contract",
      id: position.id,
      accountId: position.accountId,
      date: position.contractEndDate,
      domain: position.domain,
      vendorId: position.vendorId,
      label: `${position.domain} contract end`,
      soon: isTriggerSoon(position.contractEndDate, today, windowDays),
    });
  }
  items.sort((a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label) || a.id.localeCompare(b.id));
  return items;
}
