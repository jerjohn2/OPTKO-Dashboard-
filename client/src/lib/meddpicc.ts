import type { Meddpicc } from "../types";

export const MEDDPICC_FIELDS: { key: keyof Meddpicc; label: string }[] = [
  { key: "metrics", label: "Metrics" },
  { key: "economicBuyer", label: "Economic buyer" },
  { key: "decisionCriteria", label: "Decision criteria" },
  { key: "decisionProcess", label: "Decision process" },
  { key: "paperProcess", label: "Paper process" },
  { key: "identifyPain", label: "Identify pain" },
  { key: "champion", label: "Champion" },
  { key: "competition", label: "Competition" },
];

export function meddpiccGaps(value: Meddpicc): string[] {
  return MEDDPICC_FIELDS.filter((field) => value[field.key].trim() === "").map((field) => field.label);
}
