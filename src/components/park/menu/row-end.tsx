/**
 * ONE ON ONE at the Cage: the moment after a game to 7. The number to beat is wins in a row: a ball with its score for every win, empty ones up to
 * the one that would be a new best. How it goes off is both sports' (go-end.tsx). It holds nothing, and nothing opens it yet: the game isn't built.
 */
import { type Ball, GoEnd } from "./go-end";
import { NEAR } from "./one-end";

/** His points and the other man's. */
export type Score = readonly [his: number, theirs: number];
const text = ([a, b]: Score) => `${a}-${b}`;
/** So many balls fit side by side, and so many of them may be still to come. */
const FIT = 7, AHEAD = 3;

/** What stands under the number. `best`: his best row before this one. `lost`: the game that ended it, null while it goes on. */
export function rowWord(row: number, best: number, lost: Score | null): string {
  // (Far off it says nothing, as in football: the last ball has the number on it.)
  const more = best + 1 - row;
  if (!lost) return more < 1 ? "New best" : more === 1 ? "One more for a new best" : more <= NEAR ? `${more} more for a new best` : "";
  if (!row) return `${lost[1] - lost[0]} short`;
  return row > best ? "Your best streak" : row === best ? "Even with your best" : best - row <= NEAR ? `${best - row} short of your best` : "";
}
/** The balls: only the game just played is counted in, the ones before it are there. */
export function rowBalls(won: readonly Score[], best: number, lost: Score | null, to = ""): Ball[] {
  if (lost) return won.length ? [...won.slice(1 - FIT).map((s): Ball => ({ text: text(s), look: "full" })), { text: text(lost), look: "ring", points: 0, under: to ? `Lost to ${to}` : "Lost" }] : [];
  const open = Math.min(AHEAD, Math.max(0, best + 1 - won.length));
  const mine = won.slice(open - FIT).map((s, i, a): Ball => ({ text: text(s), look: i === a.length - 1 && won.length > best ? "gold" : "full", ...(i === a.length - 1 ? { points: 5 } : {}) }));
  return [...mine, ...Array.from({ length: open }, (_, i): Ball => (i === open - 1 ? { text: String(best + 1), look: "goal" } : { text: "", look: "open" }))];
}

export function RowEnd({ won, lost, best, against, tells, again = false, onNext, onLeave }: {
  /** Every win of this row, oldest first. */
  won: readonly Score[];
  lost: Score | null;
  /** His best row before this one. */
  best: number;
  /** Who he played. */
  against?: string | undefined;
  /** What the man who beat him always does ("Jet always goes right"): said after a loss, in place of how near his best was. It is why he taps Again. */
  tells?: string | undefined;
  /** His one rematch of the row is on offer: the big button is that, and says what hangs on it. (Three new readers: is my 3 still alive?) */
  again?: boolean;
  onNext: () => void;
  onLeave: () => void;
}) {
  const row = won.length, first = !lost && row > best;
  return (
    <GoEnd
      small
      balls={rowBalls(won, best, lost, against)}
      count={() => row || (lost && text(lost))}
      unit={row ? (row === 1 ? "win" : "wins in a row") : undefined}
      room={!!lost && row > 0}
      total={lost ? 0 : row}
      best={first}
      word={(lost && tells) || rowWord(row, best, lost)}
      says={lost ? `Lost ${text(lost)}. ${row} in a row.` : `Won ${text(won.at(-1) ?? [0, 0])}. ${row} in a row.`}
      button={!lost ? "Next man" : again ? "Run it back" : "Again"}
      stake={lost && again ? `Win and it's ${row + 1}, lose and it's over` : undefined}
      leave={lost && again ? "Later" : undefined}
      onNext={onNext}
      onLeave={onLeave}
    />
  );
}
