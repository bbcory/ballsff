/**
 * Park football · the man he is against, in a few words. Pure.
 *
 * Before the snap he is told who is on him (or who he has) and what that man is: his best thing and his worst, read off the man's own
 * ratings, the ones that decide the meeting. Nothing here is made up for the card. When corners get
 * ways of their own (one presses, one bites, one baits) those words come here too.
 */
import type { Player } from "@/lib/rebuild/types";

/** His best thing and his worst are this many points apart, or he is "even all round". */
const APART = 3;
const A = (p: Player, ...ks: string[]) => ks.reduce((s, k) => s + ((p.a as Record<string, number> | undefined)?.[k] ?? 78), 0) / ks.length;
/** What he is best at, then what he is worst at: each trait is [rating, said when it is his best, said when it is his worst]. */
function words(traits: [number, string, string][]): string {
  const by = [...traits].sort((a, b) => b[0] - a[0]);
  const [top, low] = [by[0]!, by[by.length - 1]!];
  return top[0] - low[0] < APART ? "Even all round." : `${top[1]} ${low[2]}`;
}
/** Their corners when he throws, in a line: what they take away and what that leaves him. */
export const CORNER_SAYS: Record<"press" | "sits" | "baits" | "slow" | "rush", string> = {
  rush: "They all come. The first cut is open: throw it at once.",
  press: "They press. The first cut is covered: wait for the second.",
  sits: "They sit on the short cut. Throw over them.",
  baits: "They bait. A man open early may be a trap.",
  slow: "Slow, and they never bite. The deep cut, on time.",
};
/** The man covering him. */
export const cornerLine = (p: Player) =>
  words([[A(p, "spd", "acc"), "Fast.", "Slow."], [A(p, "man", "prs"), "Sticks to you.", "Loses you on a cut."], [A(p, "tak", "pur"), "Sure tackler.", "Misses tackles."], [A(p, "cth", "cit"), "Catches what he reaches.", "Drops picks."]]);
/** The man he covers. */
export const receiverLine = (p: Player) =>
  words([[A(p, "spd", "acc"), "Fast.", "Slow."], [A(p, "rte", "rel"), "Gets open on his cut.", "Rounds his cuts."], [A(p, "cth", "cit"), "Holds on to it.", "Drops it."], [A(p, "elu", "agi"), "Hard to tackle.", "Goes down easy."]]);
