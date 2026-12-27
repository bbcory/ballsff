/**
 * What ONE ON ONE's card says on basketball's Park page: his row while one is running, his best row when none is. The row is the game's own
 * (won: every win of the running one, best: his best before it); this only words it. No page has it yet: there is no game to open.
 */
import type { Feature } from "./park-side";

/** What else the card may know. */
export interface CageKnows {
  /** The game the phone cut off, his points first: it goes on where it was. */
  cut?: readonly [number, number] | null | undefined;
  /** What the next man always does, once he has lost to him ("always goes right →"). */
  next?: string | null | undefined;
  /** He left at the moment he could run it back: it waits for him (`row` is then the row that loss would end). */
  back?: boolean | undefined;
  /** The man who beat him last, still so many wins ahead of him, and what that one always does. (New readers thought Again brings him at once.) */
  ahead?: { name: string; wins: number; habit: string } | null | undefined;
}
const knows = (habit: string) => `You know he ${habit}${/[←→]$/.test(habit) ? "" : "."}`;

export function cageCard(row: { won: readonly unknown[]; best: number }, next: string, onOpen: () => void, { cut, next: his, ahead, back = false }: CageKnows = {}): Feature {
  const now = row.won.length;
  const wins = (n: number) => (n === 1 ? "win" : "wins");
  const line = "One man at the Cage, first to 7. After four minutes the next basket wins. Win and a better one comes.";
  const same = { name: "One on one", onOpen, ...(now ? { best: now, unit: wins(now), under: "In a row" } : { best: row.best, unit: wins(row.best), under: "Best streak" }) };
  if (cut) {
    // (Said before he taps, or he thinks a new man comes.)
    const [a, b] = cut, waits = `${next} is waiting. ${a === b ? `It's ${a} all` : a > b ? `You're up ${a} to ${b}` : `You're down ${a} to ${b}`}.`;
    return { ...same, line: waits, short: waits, tap: "Keep playing", start: "Keep playing" };
  }
  if (back) {
    const waits = `${next} is waiting. ${his ? knows(his) : `Win and it's ${now + 1}.`}`;
    return { ...same, line: waits, short: waits, tap: "Run it back", start: "Run it back" };
  }
  const told = his ? `${next} is ${now ? "next" : "first"}. ${knows(his)}` : ahead ? `${ahead.name} is ${ahead.wins} ${wins(ahead.wins)} away. ${knows(ahead.habit)}` : null;
  // (Without a win yet there is no number, and what he knows is what brings him back all the same.)
  if (now) return { ...same, line, short: told ?? `${next} is next. He's better than the last one.`, tap: `Play ${next}` };
  return { ...same, line: told ?? line, short: told ?? "First to 7. Win and a better man comes.", tap: told ? `Play ${next}` : "Beat it", ...(told ? { start: `Play ${next}` } : {}) };
}
