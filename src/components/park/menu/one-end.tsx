/**
 * ONE ON ONE at the Lot: the moment after the fourth ball. What it says; how it goes off is both sports' (go-end.tsx). It holds nothing: the go is
 * Park game's (football/one-on-one.tsx).
 */
import { type BallFacts, MOST, shortOf } from "@/lib/park/football/one/go";
import { GOLD, goldNow } from "@/lib/park/gold-gloves";
import { type Ball, GoEnd } from "./go-end";

/** So near to his best is worth saying. */
export const NEAR = 5;
/**
 * What stands under the number: how near it was, never what went wrong. Far off it is nothing: after one great go, "Best 35" under five
 * ordinary ones pulled nobody (tried with ten goes). Which ball cost it he sees in the four above.
 */
export function endWord(score: number, was: number): string {
  // (Once: the go that got them. A better one later is a new best again.)
  if (goldNow(score, was)) return GOLD.name;
  if (score > was) return "New best";
  const short = shortOf(score, was);
  return short ? (short <= NEAR ? `${short} short of your best` : "") : score ? "Even with your best" : "";
}

/** Under a ball that was worth nothing: what became of it. */
const LOST: Record<BallFacts["kind"], string> = { caught: "", saved: "", dropped: "Dropped", picked: "Picked", knocked: "Swatted", missed: "Missed" };

export function OneEnd({ balls, kinds, score, was, onAgain, onLeave }: {
  /** The points of each ball, in order. */
  balls: readonly number[];
  /** How each ended, in the same order: a zero then says why. */
  kinds?: readonly BallFacts["kind"][] | undefined;
  score: number;
  /** His best before this go. */
  was: number;
  onAgain: () => void;
  onLeave: () => void;
}) {
  const best = score > was;
  return (
    <GoEnd
      balls={balls.map((b, i): Ball => ({ text: String(b), look: b >= MOST.ball ? "gold" : b ? "full" : "ring", points: b, under: !b && kinds?.[i] ? LOST[kinds[i]] : "" }))}
      count={(n) => (n >= balls.length ? score : balls.slice(0, n).reduce((a, b) => a + b, 0))}
      room={!!kinds && balls.includes(0)}
      total={score}
      best={best}
      word={endWord(score, was)}
      says={`${score} points.`}
      button="Again"
      onNext={onAgain}
      onLeave={onLeave}
    />
  );
}
