/**
 * What the rules say of a ball of ONE ON ONE when it is over, read off the practice (rebuild/play/air-practice.ts). The kind of end is
 * there today. Over the corner, the perfect jump and the run to the end zone are Football gameplay's to write (BB Players/FEEL.md);
 * they are read where it was agreed they would stand, and a ball whose rules don't say them yet simply doesn't have them.
 */
import type { AirEnd } from "@/lib/rebuild/play/air-practice";
import type { BallFacts } from "./go";

/** The few things read of the practice: its end, and the run after the catch once it is over. */
export interface BallSeen {
  end: { kind: AirEnd["kind"]; bobbled?: boolean; over?: boolean; perfect?: boolean } | null;
  ran?: { td?: boolean } | null | undefined;
  /** The next ball may come (the practice's `ready`). A catch with no run after it (feel A) is over by this. */
  ready?: boolean | undefined;
}
/** Null while the ball isn't over: also while he runs with it after a catch, since the run decides the touchdown. The screen may ask in every picture. */
export function factsOf(s: BallSeen): BallFacts | null {
  const e = s.end;
  if (!e) return null;
  if ((e.kind === "caught" || e.kind === "saved") && !s.ran && s.ready === false) return null;
  return { kind: e.kind, over: e.over === true, perfect: e.perfect === true, td: s.ran?.td === true };
}
