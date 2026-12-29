/**
 * ONE ON ONE, somebody's very first go: short words as they are needed, "Cut to get open" (where running decides who gets the ball: open.ts), "Run here", "Jump now", "Caught! Run". Each is gone as soon as he
 * has done it, and after that go they never come again. Pure: which word is due in this picture. Where they stand: components/park/football/first-words.tsx.
 */
import { LEAP } from "@/lib/rebuild/play/air";

export type FirstWord = "cut" | "run" | "jump" | "take";
export const FIRST = {
  /** So long before the best moment for his thumb JUMP is there: time to see it and press (seconds). */
  sees: 0.4,
  /** This near to where the ball comes down he is under it (yards). */
  under: 1.5,
  /** And from this near a jump makes sense. */
  jumps: 3,
  /** So many yards after the catch he has understood. */
  takes: 5,
  /** He runs for so long before he is told to cut (seconds): whoever does it by himself never reads it. */
  runs: 0.35,
} as const;

/** What is read of the practice (rebuild/play/air-practice.ts), nothing else. */
export interface FirstSeen {
  phase: string;
  flying: boolean;
  /** Seconds since the snap, and whether the passer has seen him open for this ball (rebuild/play/open-one.ts). */
  since?: number;
  sawOpen?: boolean | null;
  end: unknown;
  me: { x: number; y: number; leap: { kind: string } | null };
  free: { t: number; ball: { aim: { x: number; y: number; t: number }; needs?: "feet" | "jump" | "dive" } | null };
  carry: { yards: number; over: string | null } | null;
}
/** From the snap until the ball is over, the run after a catch too. */
export const playing = (s: Pick<FirstSeen, "phase" | "end" | "carry">) => s.phase !== "pre" && (s.carry ? !s.carry.over : !s.end);

/** What he has done in this go; it grows as he plays. */
export type FirstDone = Record<FirstWord, boolean>;
export const nothingDone = (): FirstDone => ({ cut: false, run: false, jump: false, take: false });

/** The word for this picture, or none. Moves `done` on. */
export function firstWord(s: FirstSeen, done: FirstDone, /** Running decides who gets the ball. */ opens = false): FirstWord | null {
  if (s.sawOpen) done.cut = true;
  const c = s.carry;
  if (c) {
    // (Whoever has it in his hands got there and went up for it, however.)
    if (c.over || c.yards >= FIRST.takes) done.take = true;
    return done.take ? null : "take";
  }
  if (opens && !done.cut && !s.flying && !s.end && s.phase !== "pre" && (s.since ?? 0) >= FIRST.runs) return "cut";
  const b = s.free.ball;
  if (!s.flying || s.end || !b) return null;
  if (s.me.leap) {
    if (s.me.leap.kind === "jump") done.jump = true;
    return null;
  }
  const left = b.aim.t - s.free.t, far = Math.hypot(b.aim.x - s.me.x, b.aim.y - s.me.y);
  if (far <= FIRST.under) done.run = true;
  const best = left - LEAP.jump.peak;
  if (best <= FIRST.sees && best > -0.15 && far <= FIRST.jumps && b.needs !== "feet" && b.needs !== "dive") return done.jump ? null : "jump";
  return done.run || best <= 0 ? null : "run";
}

const KEY = "bb.park.one.first", COVER = "bb.park.one.first.cover";
type Store = Pick<Storage, "getItem" | "setItem">;
const store = (): Store | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};
/** He has never played a whole go: no best score and no first one behind him. (A phone that keeps nothing: the words once a visit.) */
export function isFirst(best: number, s: Store | null = store(), cover = false): boolean {
  try {
    return best <= 0 && !s?.getItem(cover ? COVER : KEY);
  } catch {
    return best <= 0;
  }
}
export function firstOver(s: Store | null = store(), cover = false): void {
  try {
    s?.setItem(cover ? COVER : KEY, "1");
  } catch {
    // (Nothing kept.)
  }
}
