/**
 * What ONE ON ONE's card says on basketball's Park page: his row while one is running, his best row when none is. The row is the game's own
 * (won: every win of the running one, best: his best before it); this only words it. No page has it yet: there is no game to open.
 */
import type { Feature } from "./park-side";

export function cageCard(row: { won: readonly unknown[]; best: number }, next: string, onOpen: () => void, /** The game the phone cut off, his points first: it goes on where it was. */ cut: readonly [number, number] | null = null, /** What the next man always does, once he has lost to him ("always goes right"). */ knows: string | null = null): Feature {
  const now = row.won.length;
  const wins = (n: number) => (n === 1 ? "win" : "wins");
  const line = "One man at the Cage, first to 7. Win and a better one comes.";
  if (cut) {
    // (Said before he taps, or he thinks a new man comes.)
    const [his, theirs] = cut, waits = `${next} is waiting. ${his === theirs ? `It's ${his} all` : his > theirs ? `You're up ${his} to ${theirs}` : `You're down ${his} to ${theirs}`}.`;
    return { name: "One on one", line: waits, short: waits, best: now || row.best, unit: wins(now || row.best), under: now ? "In a row" : "Best row", tap: "Keep playing", start: "Keep playing", onOpen };
  }
  return now
    ? { name: "One on one", line, short: knows ? `${next} is next. You know he ${knows}.` : `${next} is next. He's better than the last one.`, best: now, unit: wins(now), under: "In a row", tap: "Next man", onOpen }
    : { name: "One on one", line, short: knows ? `${next} is first. You know he ${knows}.` : "First to 7. Win and a better man comes.", best: row.best, unit: wins(row.best), under: "Best row", tap: "Beat it", onOpen };
}
