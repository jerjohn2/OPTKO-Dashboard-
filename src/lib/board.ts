import type { Account, AttackBand, Play, Position, Segment, WorkspaceData } from "../types";
import { stallInputForPlay, stallReasons, isOpenPlay, type StallReason } from "./alerts";
import { deriveAttack } from "./scoring";

export interface RankedPlay {
  play: Play;
  attackScore: number;
  band: AttackBand;
  positionValue: number;
  stalled: boolean;
  reasons: StallReason[];
}

export interface BoardFilter {
  search: string;
  segment: Segment | "all";
  vendorId: string | "all";
  band: AttackBand | "all";
  stalledOnly: boolean;
}

export function positionDollars(play: Pick<Play, "positionId">, positions: readonly Position[]): number {
  if (play.positionId === null) return 0;
  const position = positions.find((item) => item.id === play.positionId);
  return position?.value ?? 0;
}

/** Open plays only, highest score first, then larger position value, then name. */
export function rankOpenPlays(data: WorkspaceData, today: string): RankedPlay[] {
  const ranked: RankedPlay[] = [];
  for (const play of data.plays) {
    if (!isOpenPlay(play.status)) continue;
    const attack = deriveAttack(play, data.settings.thresholds);
    const reasons = stallReasons(stallInputForPlay(play, data.activities, today, data.settings.thresholds));
    ranked.push({
      play,
      attackScore: attack.attackScore,
      band: attack.band,
      positionValue: positionDollars(play, data.positions),
      stalled: reasons.length > 0,
      reasons,
    });
  }
  ranked.sort(
    (a, b) =>
      b.attackScore - a.attackScore ||
      b.positionValue - a.positionValue ||
      a.play.name.localeCompare(b.play.name) ||
      a.play.id.localeCompare(b.play.id),
  );
  return ranked;
}

export function applyBoardFilter(
  ranked: readonly RankedPlay[],
  accounts: readonly Account[],
  filter: BoardFilter,
): RankedPlay[] {
  const query = filter.search.trim().toLowerCase();
  return ranked.filter((row) => {
    const account = accounts.find((item) => item.id === row.play.accountId);
    if (filter.segment !== "all" && account?.segment !== filter.segment) return false;
    if (filter.vendorId !== "all" && row.play.vendorId !== filter.vendorId) return false;
    if (filter.band !== "all" && row.band !== filter.band) return false;
    if (filter.stalledOnly && !row.stalled) return false;
    if (!query) return true;
    const haystack = `${row.play.name} ${account?.name ?? ""}`.toLowerCase();
    return haystack.includes(query);
  });
}

/**
 * Sum of linked position values for these plays.
 * A position is counted once even when several plays point at it.
 * A play with no position, or a position with no value, adds nothing.
 */
export function pipelineValue(plays: readonly Pick<Play, "positionId">[], positions: readonly Position[]): number {
  const seen = new Set<string>();
  let total = 0;
  for (const play of plays) {
    if (play.positionId === null || seen.has(play.positionId)) continue;
    seen.add(play.positionId);
    total += positionDollars(play, positions);
  }
  return total;
}

export function bandCounts(ranked: readonly RankedPlay[]): Record<AttackBand, number> {
  return {
    "Attack Now": ranked.filter((row) => row.band === "Attack Now").length,
    Develop: ranked.filter((row) => row.band === "Develop").length,
    "Plant the Flag": ranked.filter((row) => row.band === "Plant the Flag").length,
  };
}
