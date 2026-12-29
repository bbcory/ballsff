/**
 * The three deep takeovers of a career quarterback (arcade): each changes one thing about the throw, and has its own way to go wrong.
 * Only a career's own play ever carries one (session.ts `make`): ranked, online, franchise, practice and the old look never do.
 */
import { arcadeOn } from "../arcade";

export type Take = "rocket" | "moon" | "xray";

const IDS: Record<string, Take> = { "main.arm": "rocket", "pure.arm": "moon", "hot.arm": "xray" };
export const takeOf = (pos: string, id: string | undefined): Take | undefined =>
  pos === "QB" && id ? IDS[id] : undefined;

/** The line under its name. */
export const TAKE_LINE: Record<Take, string> = {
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
  xray: { secs: 1.1, deep: 18, open: 0.55, rush: 0.32 },
} as const;

/** The line under a takeover's name: the new one for these three under the new look, its own otherwise. */
export const takeLine = (pos: string, id: string | undefined, note: string | undefined): string => {
  const take = arcadeOn() ? takeOf(pos, id) : undefined;
  return take ? TAKE_LINE[take] : (note ?? "");
};
/** The same for a builder's card, which has the ability alone (only a quarterback has these ids). */
export const armLine = (a: { id: string; note: string }): string => takeLine("QB", a.id, a.note);
