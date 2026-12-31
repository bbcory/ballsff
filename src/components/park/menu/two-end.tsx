/** TWO ON TWO, a drive is over: touchdowns in a row, or how much was missing. How it goes off is the other games' (go-end.tsx). */
import { many } from "@/lib/many";
import { GoEnd } from "./go-end";

const near = 3;
/** The word under the number. `row` after this drive, `was` before it; `best` before it. */
export function twoWordOf(row: number, was: number, best: number): string {
  if (row > best) return "New best";
  if (row) return row === best ? "One more for a new best" : best + 1 - row <= near ? `${best + 1 - row} more for a new best` : "";
  return was > 1 ? (was >= best ? "Your best streak" : `${was} in a row before that`) : "";
}
export function TwoEnd({ over, short, tries, row, was, best, week, next, onAgain, onLeave }: { /** This week's team (lib/park/football/two/week.ts): its word comes before his own best. */ week?: string | null | undefined; over: "touchdown" | "stopped" | "picked"; /** Yards that were missing. */ short: number; /** In how many tries. */ tries: number; row: number; was: number; best: number; /** Who walks in next, and what they do. */ next?: string | undefined; onAgain: () => void; onLeave: () => void }) {
  const td = over === "touchdown", first = td && row > best;
  return (
    <GoEnd
      balls={[]}
      room={false}
      count={() => (td ? row : short)}
      unit={td ? `${row === 1 ? "touchdown" : "touchdowns in a row"}, this one in ${tries} ${tries === 1 ? "try" : "tries"}` : over === "picked" ? "yards short: they caught it" : `${short === 1 ? "yard" : "yards"} short`}
      total={td ? row : 0}
      best={first}
      word={week || twoWordOf(row, was, best)}
      note={next}
      says={td ? `Touchdown. ${row} in a row.` : `${many(short, "yard")} short.`}
      button={td ? "Next one" : "Again"}
      onNext={onAgain}
      onLeave={onLeave}
    />
  );
}
