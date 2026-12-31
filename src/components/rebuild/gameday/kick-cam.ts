/**
 * Where the camera stands for a kick (KICKING piece E): behind the kicker, with the ball in the air, under the posts, on the
 * man who gets it. A few cuts per kind, picked by `seed`, so it is not always the same. Numbers only; nothing here draws.
 *
 * All places are the kick unit's (kick-unit.ts): x across (20 = middle), y yards from the line, toward where he kicks.
 */
import type { CamWant } from "./stage3d";

/** THE SWITCH, on since Dec 30, 2026 (the watched kicks, new look only). Off, or in the old look, the kicks are seen exactly as before. */
export const KICK_CAMS = { on: true };

export type CamKind = "fg" | "xp" | "punt" | "kickoff" | "onside";
export type CutName = "behind" | "flight" | "side" | "posts" | "returner" | "after";

export interface KickShot {
  kind: CamKind;
  /** Where the foot meets the ball (y). */
  from: number;
  /** Seconds in the air. */
  hang: number;
  /** The posts' y (kicks at goal). */
  posts: number;
  /** Any whole number that is the same for the same kick. */
  seed: number;
}

export interface Spot {
  x: number;
  y: number;
  z: number;
}

/** Which cuts, and from what part of the flight each one runs. */
export const SCRIPTS: Record<CamKind, readonly (readonly (readonly [number, CutName])[])[]> = {
  fg: [
    [[0, "behind"], [0.45, "posts"]],
    [[0, "behind"]],
    [[0, "behind"], [0.3, "side"], [0.65, "posts"]],
  ],
  // (An extra point is quick: one look.)
  xp: [[[0, "behind"]]],
  punt: [
    [[0, "behind"], [0.3, "side"], [0.65, "returner"]],
    [[0, "behind"], [0.5, "returner"]],
    [[0, "behind"], [0.25, "flight"], [0.65, "returner"]],
  ],
  kickoff: [
    [[0, "behind"], [0.25, "flight"], [0.65, "returner"]],
    [[0, "behind"], [0.3, "side"], [0.65, "returner"]],
    [[0, "behind"], [0.45, "returner"]],
  ],
  onside: [[[0, "behind"], [0.3, "side"]], [[0, "behind"]]],
};

/** Which cut at `t` seconds after the foot (before it: below nothing). */
export function cutAt(s: KickShot, t: number): { name: CutName; cut: number } {
  // (It is through, or it isn't: back to the two of them, whole, for what they make of it.)
  if (atGoal(s.kind) && t > s.hang * 0.95) return { name: "after", cut: 9 };
  const all = SCRIPTS[s.kind], script = all[Math.abs(Math.trunc(s.seed)) % all.length]!;
  let cut = 0;
  for (let i = 1; i < script.length; i++) if (t >= script[i]![0] * s.hang) cut = i;
  // (At the posts, straight after the foot: to the ball. Looking up from behind the two of them cut them off at the waist.)
  if (atGoal(s.kind) && t > 0.15 && script[cut]![1] === "behind") return { name: "flight", cut: cut + 0.5 };
  return { name: script[cut]![1], cut };
}

const atGoal = (k: CamKind) => k === "fg" || k === "xp";

/** The camera for this moment. `man`: who is under it (punt, kickoff). A new `cut` is a new shot: snap to it. */
export function kickCam(s: KickShot, t: number, ball: Spot, man?: { x: number; y: number }, /** The picture's size: without it nothing is shifted. */ screen?: { w: number; h: number }): { want: CamWant; cut: number; name: CutName } {
  const { name, cut } = cutAt(s, t);
  const want = (w: Partial<CamWant> & Pick<CamWant, "fx" | "fy" | "back" | "height" | "ahead">): CamWant => ({ pan: 1, flip: false, lift: 0, speed: 12, lookUp: 0, ...w });
  let w: CamWant;
  if (name === "after") {
    // (From six yards to his left, low: from behind, the holder stands in front of what he does.)
    w = want({ fx: 20, fy: s.from - 0.6, back: 6, height: 2.3, ahead: 0, orbit: -Math.PI / 2, round: true, lookUp: 1.1 });
  } else if (name === "behind") {
    // (Over the men behind the line, looking where it goes; once it is up, after it with the eyes.)
    // (Twelve back: nearer, the ball on the tee was under the picture on a phone held sideways.)
    const fy = s.from, back = 12, up = t > 0;
    const look = atGoal(s.kind) ? s.posts : s.from + 34;
    // (Until it is kicked, the ball about two thirds down, under the hand control's ring: upright it is there by itself,
    //  sideways the picture is lifted to put it there.)
    const lift = !up && screen && screen.w > screen.h ? screen.h * (s.kind === "kickoff" || s.kind === "onside" ? 0.186 : 0.23) : 0;
    w = want({ lift, fx: 20, fy, back, height: 4.2, ahead: up ? Math.max(10, ball.y - fy) : look - fy, lookUp: up ? Math.max(1.5, ball.z * 0.85) : atGoal(s.kind) ? 3.2 : 1.5 });
  } else if (name === "flight") {
    // (A kick at goal climbs fast: every part of the camera keeps up, not only where it stands.)
    w = want({ fx: ball.x, fy: ball.y, back: 14, height: Math.max(6, ball.z + 2.5), ahead: 4, lookUp: ball.z, ...(atGoal(s.kind) ? { rate: 14, lookUp: ball.z + 3.5 } : {}) });
  } else if (name === "side") {
    // (From beyond the sideline, level with the ball.)
    w = want({ fx: 20, fy: ball.y, back: 30, height: 8, ahead: 0, orbit: Math.PI / 2, round: true, lookUp: ball.z * 0.8 });
  } else if (name === "posts") {
    // (Behind the posts, in front of the net, looking at the ball as it comes.)
    const back = 9;
    w = want({ fx: ball.x, fy: s.posts, back, height: 5.6, ahead: s.posts - ball.y, flip: true, lookUp: ball.z });
  } else {
    // (As he runs it goes up, until it sees over the men between: at the end of a long run back a blocker stood right in front of the tackle.)
    const m = man ?? ball, u = Math.max(0, Math.min(1, (t - s.hang - 0.9) / 1.4)), over = 4.6 * u * u * (3 - 2 * u);
    // (Past him, looking back up the field: at the ball while it is high, at him once it is his.)
    w = want({ fx: m.x, fy: m.y, back: 10, height: 4.6 + over, ahead: (m.y - ball.y) * 0.8, flip: true, lookUp: Math.max(1, ball.z * 0.7) });
  }
  return { want: w, cut, name };
}

/** Blocked: seconds after the foot until the camera is with the ball (as the hand gets to it), and which cut that is. */
export const BLOCK_CUT = 0.26;
/** A blocked kick (Jarvis, Dec 30): down to the ball at once, low, from behind the line on the kicker's left (level with it, the camera stood among the linemen), and along with it as it hops back past them. Before that it is the picture of every other kick. */
export function blockedCam(s: KickShot, t: number, ball: Spot, screen?: { w: number; h: number }): { want: CamWant; cut: number } {
  if (t < BLOCK_CUT) return kickCam(s, Math.min(t, -0.01), ball, undefined, screen);
  return { cut: 20, want: { fx: ball.x, fy: ball.y, back: 9.5, height: 2.2, ahead: 0, orbit: -Math.PI / 3.2, round: true, lookUp: Math.max(0.5, ball.z * 0.75), pan: 1, flip: false, lift: 0, speed: 16, rate: 14 } };
}

/** Where `want` puts the camera and what it looks at (the same sums as the stage's, without its easing). */
export function cameraOf(w: CamWant): { at: Spot; look: Spot } {
  const side = w.flip ? -1 : 1, orbit = w.orbit ?? 0, x = 20 + (w.fx - 20) * (w.pan ?? 0.55);
  const at = { x: x + Math.sin(orbit) * w.back, y: w.fy - side * Math.cos(orbit) * w.back, z: w.height };
  const look = w.round
    ? { x: x - Math.sin(orbit) * w.ahead, y: w.fy + side * Math.cos(orbit) * w.ahead, z: w.lookUp ?? 0 }
    : { x, y: w.fy + side * w.ahead, z: w.lookUp ?? 0 };
  return { at, look };
}
