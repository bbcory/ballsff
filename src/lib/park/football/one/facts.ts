/**
 * What the rules say of a ball of ONE ON ONE when it is over, read off the practice (rebuild/play/air-practice.ts). The kind of end is
 * there today. Over the corner, the perfect jump and the run to the end zone are Football gameplay's to write (BB Players/FEEL.md);
 * they are read where it was agreed they would stand, and a ball whose rules don't say them yet simply doesn't have them.
 */
import type { AirEnd } from "@/lib/rebuild/play/air-practice";
import { COVER, type BallFacts } from "./go";

/** The few things read of the practice: its end, and the run after the catch once it is over. */
export interface BallSeen {
  end: { kind: AirEnd["kind"]; bobbled?: boolean; over?: boolean; perfect?: boolean } | null;
  ran?: { td?: boolean; yards?: number } | null | undefined;
  /** "corner": he covers. */
  mode?: string | undefined;
  /** The next ball may come (the practice's `ready`). A catch with no run after it (feel A) is over by this. */
  ready?: boolean | undefined;
  /** He covers: the passer threw it out of the field (cover-qb.ts). */
  thrownAway?: boolean | undefined;
}
/** Null while the ball isn't over: also while he runs with it after a catch, since the run decides the touchdown. The screen may ask in every picture. */
export function factsOf(s: BallSeen): BallFacts | null {
  const e = s.end;
  if (!e) return null;
  const cover = s.mode === "corner", had = e.kind === "caught" || e.kind === "saved";
  if ((had || (cover && e.kind === "picked")) && !s.ran && s.ready === false) return null;
  if (cover) return { kind: e.kind, cover, ...(s.thrownAway && !had && e.kind !== "picked" ? { away: true } : {}), perfect: e.perfect === true, td: e.kind === "picked" && s.ran?.td === true, stopped: had && !!s.ran && !s.ran.td && (s.ran.yards ?? 99) <= COVER.yards };
  return { kind: e.kind, over: e.over === true, perfect: e.perfect === true, td: s.ran?.td === true };
}
