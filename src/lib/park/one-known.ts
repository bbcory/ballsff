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
  reaches: "always goes for the steal",
  left: "always goes left",
  right: "always goes right",
  shoots: "never drives",
  rim: "always goes to the rim",
  pulls: "always stops short and shoots",
  fakes: "always fakes before he shoots",
  quick: "always shoots right away",
  waits: "always waits for the clock",
};
/** The side as an arrow too: "right" alone was asked back, his or mine? (On the screen, for both.) */
const SIDE: Partial<Record<Habit, string>> = { right: "→", left: "←", shadesLeft: "→", shadesRight: "←" };
/** What he always does, after his name or after "he". */
export const habitOfHis = (habit: Habit): string => `${HABIT_SAYS[habit]}${SIDE[habit] ? ` ${SIDE[habit]}` : ""}`;
export const habitLine = (name: string, habit: Habit): string => `${name} ${habitOfHis(habit)}`;

const KEY = "bb-park-one-known";
export interface Known {
  /** Whom he knows, by the player's id. */
  men: readonly string[];
  /** The man who beat him last and whom he hasn't got past since: his number in the line. */
  last: number | null;
}
export function knownMen(s: Store | null): Known {
  try {
    const v = JSON.parse(s?.getItem(KEY) ?? "null") as Partial<Known> | null;
    return {
      men: Array.isArray(v?.men) ? v.men.filter((x): x is string => typeof x === "string").slice(0, 60) : [],
      last: Number.isInteger(v?.last) && v!.last! > 0 ? v!.last! : null,
    };
  } catch {
    return { men: [], last: null };
  }
}
/** A game with this man is over. Lost: he knows him now, and has him ahead of him. Won: he is past him. */
export function metMan(s: Store | null, man: { number: number; player: { id: string } }, lost: boolean): void {
  const k = knownMen(s), id = man.player.id;
  const next: Known = lost ? { men: k.men.includes(id) ? k.men : [...k.men, id], last: man.number } : { men: k.men, last: k.last === man.number ? null : k.last };
  try {
    s?.setItem(KEY, JSON.stringify(next));
  } catch {
    // (A phone that keeps nothing: told again the next time he loses to him.)
  }
}
