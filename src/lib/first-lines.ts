/**
 * Football defense by hand, the new look: what nobody is told, said once, before a snap, one line at a time.
 * Counted for the phone, so career and Play Now share it.
 */
export const FIRST_LINES = {
  you: "This is you",
  swat: "Ball in the air? SWAT as it lands to knock it away. The safe one.",
  pick: "PICK goes for the catch. Miss, and he has it nearly to himself.",
  take: "Your takeover is ready. Tap it: you play better for a while.",
} as const;
export type FirstLine = keyof typeof FIRST_LINES;

const KEY = "bb-first-lines";

export function linesTold(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) || "[]") as string[]);
  } catch {
    return new Set();
  }
}

export function lineTold(k: FirstLine): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([...linesTold().add(k)]));
  } catch {
    // (Told again next time.)
  }
}

/** The one line for this snap, or none. `ball`: he is a man who can be asked to play a pass in the air. */
export function lineBeforeSnap(told: Set<string>, ball: boolean): "you" | "swat" | "pick" | null {
  if (!told.has("you")) return "you";
  if (!ball) return null;
  if (!told.has("swat")) return "swat";
  return told.has("pick") ? null : "pick";
}
