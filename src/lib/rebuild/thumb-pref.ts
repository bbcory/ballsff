/**
 * Swipes or buttons for the right thumb: asked once, then the same in every arcade game of both sports until he changes
 * it himself (Cory, Dec 26, 2026: "it makes me select button or swipe controls every game").
 */
export type ThumbPref = "swipe" | "buttons";
const KEY = "bb-thumb";

/** What he picked, or null while he hasn't. */
export function thumbPicked(): ThumbPref | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "swipe" || v === "buttons" ? v : null;
  } catch {
    return null;
  }
}
/** `before`: what this sport's own settings said before there was one answer for both. */
export const thumbPref = (before: unknown): ThumbPref => thumbPicked() ?? (before === "buttons" ? "buttons" : "swipe");
export function keepThumb(v: ThumbPref) {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* private mode */
  }
}
