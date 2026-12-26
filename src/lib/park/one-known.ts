/**
 * Park · ONE ON ONE at the Cage: each of its men always does one thing (game/stand.ts), and knowing it is worth more than anything else there. It is
 * told when he has lost to him, and only then; from then on he knows him. What it is called, and whom he knows, on this phone. The answer to it is
 * never said: finding that is the game.
 */
import type { Habit } from "./game/stand";
import type { Store } from "./kept";

/** After his name. Left and right are as the screen shows them. */
export const HABIT_SAYS: Readonly<Record<Habit, string>> = {
  back: "always stands off you",
  up: "is always right up on you",
  shadesLeft: "always leaves your right open",
  shadesRight: "always leaves your left open",
  jumps: "jumps at every fake",
  reaches: "always reaches for the ball",
  left: "always goes left",
  right: "always goes right",
  shoots: "never drives",
  rim: "always goes to the rim",
  pulls: "always stops short and shoots",
  fakes: "always fakes before he shoots",
  quick: "always shoots right away",
  waits: "always waits for the clock",
};
export const habitLine = (name: string, habit: Habit): string => `${name} ${HABIT_SAYS[habit]}`;

const KEY = "bb-park-one-known";
/** Whom he knows, by the player's id. */
export function knownMen(s: Store | null): string[] {
  try {
    const v: unknown = JSON.parse(s?.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 60) : [];
  } catch {
    return [];
  }
}
export function getToKnow(s: Store | null, id: string): void {
  const all = knownMen(s);
  if (all.includes(id)) return;
  try {
    s?.setItem(KEY, JSON.stringify([...all, id]));
  } catch {
    // (A phone that keeps nothing: told again the next time he loses to him.)
  }
}
