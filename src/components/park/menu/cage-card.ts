/**
 * What ONE ON ONE's card says on basketball's Park page: his row while one is running, his best row when none is. The row is the game's own
 * (won: every win of the running one, best: his best before it); this only words it. No page has it yet: there is no game to open.
 */
import type { Feature } from "./park-side";

export function cageCard(row: { won: readonly unknown[]; best: number }, next: string, onOpen: () => void): Feature {
  const now = row.won.length;
  const wins = (n: number) => (n === 1 ? "win" : "wins");
  const line = "One man at the Cage, first to 7. Win and a better one comes.";
  return now
    ? { name: "One on one", line, short: `${next} is next. He's better than the last one.`, best: now, unit: wins(now), under: "In a row", tap: "Next man", onOpen }
    : { name: "One on one", line, short: "First to 7. Win and a better man comes.", best: row.best, unit: wins(row.best), under: "Best row", tap: "Beat it", onOpen };
}
