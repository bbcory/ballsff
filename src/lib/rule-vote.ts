/**
 * League rule-change votes (pure). One vote per league member. A vote is
 * decided early once the remaining votes can't change it; otherwise it's
 * counted when it closes, and at least half the league must have voted.
 */

export type RuleThreshold = "majority" | "two_thirds";
export type RuleOutcome = "open" | "passed" | "failed";

export const THRESHOLD_LABEL: Record<RuleThreshold, string> = {
  majority: "More than half",
  two_thirds: "Two-thirds",
};

function meets(yes: number, total: number, t: RuleThreshold) {
  if (total <= 0) return false;
  return t === "two_thirds" ? yes * 3 >= total * 2 : yes * 2 > total;
}

export function ruleVoteOutcome(o: { yes: number; no: number; eligible: number; threshold: RuleThreshold; closed: boolean }): RuleOutcome {
  const cast = o.yes + o.no;
  const eligible = Math.max(o.eligible, cast);
  const remaining = eligible - cast;
  // Already enough yes votes to pass even if everyone left votes no.
  if (meets(o.yes, eligible, o.threshold)) return "passed";
  // Can't pass even if everyone left votes yes (the best case for passing).
  if (!meets(o.yes + remaining, eligible, o.threshold)) return "failed";
  if (!o.closed && remaining > 0) return "open";
  const quorum = Math.ceil(eligible / 2);
  return cast >= quorum && meets(o.yes, cast, o.threshold) ? "passed" : "failed";
}

/** "Passed 7–2 on Nov 4, 2026" line saved with the rule. */
export function resultLine(outcome: Exclude<RuleOutcome, "open">, yes: number, no: number, when: Date): string {
  const date = when.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" });
  return `${outcome === "passed" ? "Passed" : "Failed"} by league vote, ${yes}–${no}, on ${date}.`;
}
