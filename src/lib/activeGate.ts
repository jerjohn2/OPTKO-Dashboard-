import { parseLocalDate } from "./dates";

export const ACTIVE_GATE_FIELDS = [
  "costOfStatusQuo",
  "challengerInsight",
  "whyWeWouldLose",
  "nextMove",
  "nextMoveDate",
] as const;

export type ActiveGateField = (typeof ACTIVE_GATE_FIELDS)[number];

export interface ActiveGateInput {
  costOfStatusQuo: string;
  challengerInsight: string;
  whyWeWouldLose: string;
  nextMove: string;
  nextMoveDate: string | null;
}

/** Fields still required before a play can move to Active. Does not change the play. */
export function missingActiveGateFields(play: ActiveGateInput): ActiveGateField[] {
  const missing: ActiveGateField[] = [];
  if (play.costOfStatusQuo.trim() === "") missing.push("costOfStatusQuo");
  if (play.challengerInsight.trim() === "") missing.push("challengerInsight");
  if (play.whyWeWouldLose.trim() === "") missing.push("whyWeWouldLose");
  if (play.nextMove.trim() === "") missing.push("nextMove");
  if (play.nextMoveDate === null || parseLocalDate(play.nextMoveDate) === null) {
    missing.push("nextMoveDate");
  }
  return missing;
}

export function canMoveToActive(play: ActiveGateInput): boolean {
  return missingActiveGateFields(play).length === 0;
}

export const ACTIVE_GATE_LABELS: Record<ActiveGateField, string> = {
  costOfStatusQuo: "Cost of the status quo",
  challengerInsight: "Challenger insight",
  whyWeWouldLose: "Why we would lose",
  nextMove: "Next move",
  nextMoveDate: "Next move date",
};

export function requiresOutcomeReason(status: string): boolean {
  return status === "Won" || status === "Lost";
}
