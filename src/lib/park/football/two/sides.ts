/**
 * TWO ON TWO, the other two ways to play it: he throws (rebuild/play/you-throw.ts), or he covers (you-cover.ts). The few words each needs in his first drive of it, and after that drive
 * never again. Pure but for what is kept; where they stand: components/park/football/first-words.tsx.
 */
import { LEAP } from "@/lib/rebuild/play/air";
import { FIRST } from "@/lib/park/football/one/first";

export type SideWord = "move" | "pass" | "aside" | "on" | "eyes" | "jump" | "stop";

/** He throws: how to move while they line up, how to throw while he still can, and what the ring at the rusher's feet means. */
export function throwWord(s: { pre: boolean; canThrow: boolean; rushing: boolean }): SideWord | null {
  if (s.rushing) return "aside";
  return s.pre ? "move" : s.canThrow ? "pass" : null;
}
export interface CoverSeen {
  phase: string;
  flying: boolean;
  end: unknown;
  /** Seconds since the snap. */
  t: number;
  me: { x: number; y: number; leap: unknown };
  free: { t: number; ball: { aim: { x: number; y: number; t: number } } | null };
  carry: { over: string | null } | null;
}
/** So long after the snap he stays on his man; then the passer's eyes are worth a look (seconds). */
export const EYES_FROM = 1.6;
/** He covers: stay on him, watch the passer, go up as the ball comes, and the man who has it. */
export function coverWord(s: CoverSeen): SideWord | null {
  if (s.carry) return s.carry.over ? null : "stop";
  if (s.end) return null;
  const b = s.free.ball;
  if (s.flying && b) {
    const best = b.aim.t - s.free.t - LEAP.jump.peak;
    return !s.me.leap && best <= FIRST.sees && best > -0.15 && Math.hypot(b.aim.x - s.me.x, b.aim.y - s.me.y) <= FIRST.jumps ? "jump" : null;
  }
  return s.phase === "pre" || s.t < EYES_FROM ? "on" : "eyes";
}

export type Side = "throw" | "cover";
type Store = Pick<Storage, "getItem" | "setItem">;
const key = (side: Side) => `bb.park.two.taught.${side}`;
const store = (): Store | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};
/** He has not yet played a whole drive of this side. */
export function isNewTo(side: Side, s: Store | null = store()): boolean {
  try {
    return !s?.getItem(key(side));
  } catch {
    return true;
  }
}
export function taught(side: Side, s: Store | null = store()): void {
  try {
    s?.setItem(key(side), "1");
  } catch {
    // (Nothing kept: said again next visit.)
  }
}
