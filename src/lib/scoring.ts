import type { AttackBand, Thresholds } from "../types";

export interface ScoreFactors {
  vulnerability: number;
  access: number;
  prize: number;
}

export interface AttackDerivation {
  vulnerability: number;
  access: number;
  prize: number;
  attackScore: number;
  band: AttackBand;
}

/** attackScore = vulnerability × access × prize. No weights and no rounding. */
export function attackScore(vulnerability: number, access: number, prize: number): number {
  return vulnerability * access * prize;
}

/**
 *  score >= attackNowMin → Attack Now (default 60)
 *  score >= developMin   → Develop (default 27, so 27–59 with the defaults)
 *  otherwise              → Plant the Flag
 */
export function attackBand(
  score: number,
  thresholds: Pick<Thresholds, "attackNowMin" | "developMin">,
): AttackBand {
  if (score >= thresholds.attackNowMin) return "Attack Now";
  if (score >= thresholds.developMin) return "Develop";
  return "Plant the Flag";
}

/**
 * Reads the three user-owned factors and returns a new object.
 * It does not write back to the play.
 */
export function deriveAttack(
  factors: ScoreFactors,
  thresholds: Pick<Thresholds, "attackNowMin" | "developMin">,
): AttackDerivation {
  const score = attackScore(factors.vulnerability, factors.access, factors.prize);
  return {
    vulnerability: factors.vulnerability,
    access: factors.access,
    prize: factors.prize,
    attackScore: score,
    band: attackBand(score, thresholds),
  };
}

export function bandDescription(thresholds: Pick<Thresholds, "attackNowMin" | "developMin">): string {
  const developTop = thresholds.attackNowMin - 1;
  return `A score of ${thresholds.attackNowMin} or more is Attack Now. A score of ${thresholds.developMin} to ${developTop} is Develop. A score under ${thresholds.developMin} is Plant the Flag.`;
}

export function thresholdErrors(thresholds: Thresholds): string[] {
  const errors: string[] = [];
  const fields: [keyof Thresholds, string, number][] = [
    ["attackNowMin", "Attack Now cutoff", 0],
    ["developMin", "Develop cutoff", 0],
    ["stalledDays", "Stalled days", 1],
    ["staleIntelDays", "Stale intel days", 1],
    ["triggerSoonDays", "Trigger window", 0],
    ["backupReminderDays", "Backup reminder days", 1],
  ];
  for (const [key, label, minimum] of fields) {
    const value = thresholds[key];
    if (!Number.isInteger(value) || value < minimum) {
      errors.push(`${label} must be a whole number of at least ${minimum}.`);
    }
  }
  if (thresholds.attackNowMin <= thresholds.developMin) {
    errors.push("Attack Now cutoff must be higher than the Develop cutoff.");
  }
  return errors;
}
