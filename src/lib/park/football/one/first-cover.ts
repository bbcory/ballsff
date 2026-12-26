/**
 * ONE ON ONE, his first go as the corner: short words as they are needed, each gone as soon as he has done it. Pure: which word is due in this picture. (The catching side's: first.ts.)
 */
import { LEAP } from "@/lib/rebuild/play/air";
import { FIRST } from "./first";

export type CoverWord = "stay" | "jump" | "back" | "stop";
export interface CoverSeen {
  phase: string;
  flying: boolean;
  end: unknown;
  me: { id: string; x: number; y: number; leap: { kind: string } | null };
  free: { t: number; held: string | null; ball: { aim: { x: number; y: number; t: number } } | null };
  carry: { yards: number; over: string | null } | null;
}
export type CoverDone = Record<CoverWord, boolean>;
export const coverUndone = (): CoverDone => ({ stay: false, jump: false, back: false, stop: false });

/** The word for this picture, or none. Moves `done` on. */
export function coverWord(s: CoverSeen, done: CoverDone): CoverWord | null {
  const c = s.carry;
  if (c) {
    const mine = s.free.held === s.me.id, w = mine ? "back" : "stop";
    if (c.over || (mine && c.yards >= FIRST.takes)) done[w] = true;
    return done[w] ? null : w;
  }
  if (s.end || s.phase === "pre") return null;
  const b = s.free.ball;
  if (!s.flying || !b) return done.stay ? null : "stay";
  done.stay = true;
  if (s.me.leap) return void (done.jump = done.jump || s.me.leap.kind === "jump"), null;
  const best = b.aim.t - s.free.t - LEAP.jump.peak, far = Math.hypot(b.aim.x - s.me.x, b.aim.y - s.me.y);
  return !done.jump && best <= FIRST.sees && best > -0.15 && far <= FIRST.jumps ? "jump" : null;
}
