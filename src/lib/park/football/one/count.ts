/**
 * ONE ON ONE: counting the balls of a go as the practice's screen tells them. The screen tells a ball's end in every picture from the
 * end on, and goes on telling the last ball's until the next one is there, also across "again": each ball is counted once, by its end.
 */
import { factsOf, type BallSeen } from "./facts";
import { goAfter, goOver, newGo, type BallFacts, type Go } from "./go";

export interface Count {
  go: Go;
  /** Goes begun before this one. */
  goes: number;
  /** The end that was counted last. */
  told: unknown;
}
export const newCount = (): Count => ({ go: newGo(), goes: 0, told: null });
/** The ball's facts when this telling counts (the count is moved on), null when it doesn't: not over yet, counted already, or the go is over. */
export function countBall(c: Count, s: BallSeen): BallFacts | null {
  const facts = factsOf(s);
  if (!facts || c.told === s.end || goOver(c.go)) return null;
  c.told = s.end;
  c.go = goAfter(c.go, facts);
  return facts;
}
/** A new go. What was counted last stays known, so the last ball of the old go isn't the first of the new one. */
export function countAgain(c: Count) {
  c.goes++;
  c.go = newGo();
}
