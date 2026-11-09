/**
 * Keeper planner (pure): what each player would cost to keep (by the round he
 * was drafted, or the last round for pickups), where he'd likely go in next
 * year's draft, and the surplus — rounds of value you keep by keeping him.
 */

export type KeeperCostRule = "round" | "round_minus_one" | "free";

export const KEEPER_RULE_LABEL: Record<KeeperCostRule, string> = {
  round: "Keep him in the round he was drafted (pickups: last round)",
  round_minus_one: "Keep him one round earlier than he was drafted (pickups: last round)",
  free: "Keepers cost nothing (no pick given up)",
};

export function keeperCost(draftedRound: number | null, rule: KeeperCostRule, rounds: number): number | null {
  if (rule === "free") return null;
  if (draftedRound === null) return rounds;
  const r = rule === "round_minus_one" ? draftedRound - 1 : draftedRound;
  return Math.max(1, Math.min(rounds, r));
}

export interface KeeperCandidate {
  playerId: string;
  name: string;
  position: string;
  team: string | null;
  headshot: string | null;
  draftedRound: number | null;
  /** Overall rank on the dynasty board (age-aware value for next season and beyond). */
  valueRank: number | null;
}

export interface KeeperAdvice extends KeeperCandidate {
  cost: number | null;
  expectedRound: number | null;
  /** Rounds of value kept: positive = cheaper than he'd go. */
  surplus: number | null;
  verdict: "keep" | "maybe" | "pass";
  why: string;
}

export function adviseKeepers(rows: KeeperCandidate[], opts: { rule: KeeperCostRule; rounds: number; teams: number; keeperCount: number }): KeeperAdvice[] {
  const scored = rows.map((r) => {
    const cost = keeperCost(r.draftedRound, opts.rule, opts.rounds);
    const expectedRound = r.valueRank ? Math.max(1, Math.ceil(r.valueRank / Math.max(2, opts.teams))) : null;
    // Free keepers: value is just how early he'd go (a 1st-rounder is worth more than a 9th).
    const surplus = expectedRound === null ? null : cost === null ? opts.rounds - expectedRound + 1 : cost - expectedRound;
    return { ...r, cost, expectedRound, surplus };
  });
  const ranked = [...scored].sort((a, b) => (b.surplus ?? -99) - (a.surplus ?? -99) || (a.valueRank ?? 9999) - (b.valueRank ?? 9999));
  const keepIds = new Set(ranked.filter((r) => (r.surplus ?? -1) >= 0 && (r.expectedRound ?? 99) <= opts.rounds).slice(0, opts.keeperCount).map((r) => r.playerId));
  return ranked.map((r) => {
    let verdict: KeeperAdvice["verdict"] = keepIds.has(r.playerId) ? "keep" : (r.surplus ?? -1) >= 0 && (r.expectedRound ?? 99) <= opts.rounds ? "maybe" : "pass";
    let why: string;
    if (r.expectedRound === null) { why = "Not on next year's board — he'd likely go undrafted."; verdict = "pass"; }
    else if (r.cost === null) why = `Likely a round ${r.expectedRound} pick next year, and keeping him is free.`;
    else if ((r.surplus ?? 0) > 0) why = `Costs your round ${r.cost} pick; he'd likely go in round ${r.expectedRound}. That's ${r.surplus} round${r.surplus === 1 ? "" : "s"} of value.`;
    else if (r.surplus === 0) why = `Costs your round ${r.cost} pick, about where he'd go anyway.`;
    else why = `Costs your round ${r.cost} pick, but he'd likely be there in round ${r.expectedRound}. Draft him again instead.`;
    return { ...r, verdict, why };
  });
}

/** Which pick each keeper takes: his cost round, moved earlier if the team already used that round. */
export function keeperSlots(keepers: { playerId: string; cost: number | null }[], rounds: number) {
  const used = new Set<number>();
  const out: { playerId: string; round: number }[] = [];
  for (const k of [...keepers].sort((a, b) => (b.cost ?? rounds) - (a.cost ?? rounds))) {
    let r = Math.min(rounds, k.cost ?? rounds);
    while (r >= 1 && used.has(r)) r--;
    if (r < 1) { r = Math.min(rounds, k.cost ?? rounds); while (r <= rounds && used.has(r)) r++; }
    if (r > rounds) continue;
    used.add(r);
    out.push({ playerId: k.playerId, round: r });
  }
  return out;
}
