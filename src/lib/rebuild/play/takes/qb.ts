/**
 * The quarterback's takeovers with a rule of their own. The three deep ones: each changes one thing about the throw, and has its own
 * way to go wrong.
 */
import type { TakeRule } from "./rule";

export type QbTake = "rocket" | "moon" | "xray";

export const QB_IDS: Record<string, QbTake> = {
  "main.arm": "rocket",
  "pure.arm": "moon",
  "hot.arm": "xray",
};

/** The line under its name. */
export const QB_LINES: Record<QbTake, string> = {
  rocket: "Every throw is a flat rocket. Short ones are hard to hold",
  moon: "Every throw goes sky high. Two men under it is trouble",
  xray: "At the snap you see where your deep men are headed",
};

export const TAKE = {
  /** Faster and farther, and nearly flat: a man in the lane gets a hand on it, and a short one comes in too hot. */
  rocket: {
    speed: 1.18,
    range: 4,
    arc: 0.015,
    hot: 0.16,
    under: 10,
    far: 0.2,
    reel: 0.6,
    stride: 0.35,
  },
  /** Hangs: he goes up for it, over one man. A second one under it costs far more, and the hang gives them time to get there. */
  moon: { speed: 0.85, range: 8, hang: 1.4, base: 3, arc: 0.25, up: 0.14, crowd: 0.14, trust: 0.7 },
  /** Seconds after the snap the ghosts are up, and how far downfield a man has to be headed to have one. */
  xray: { secs: 1.1, deep: 18, room: 3, rush: 0.4 },
} as const;

const { rocket, moon, xray } = TAKE;

export const QB_RULES: Record<QbTake, TakeRule> = {
  rocket: {
    range: rocket.range,
    speed: rocket.speed,
    kind: "bullet",
    peak: (d) => 0.9 + d * rocket.arc,
    // (A short one comes in too hot to hold, and a deep one is past him before he can settle under it.)
    throwOdds: ({ depth, deep }) => -(depth < rocket.under ? rocket.hot : deep ? rocket.far : 0),
    // (It takes him off his stride to hang on to it.)
    stride: (runT) => (runT < rocket.reel ? rocket.stride : 1),
  },
  moon: {
    range: moon.range,
    speed: moon.speed,
    kind: "lob",
    peak: (d) => moon.base + d * moon.arc,
    hang: moon.hang,
    jump: moon.up,
    crowd: moon.crowd,
    trust: moon.trust,
  },
  xray: {
    ghosts: { secs: xray.secs, deep: xray.deep, room: xray.room },
    // (A deep one let go while the ghosts are still up is off his back foot.)
    throwOdds: ({ deep, at }) => (deep && at <= xray.secs ? -xray.rush : 0),
  },
};
