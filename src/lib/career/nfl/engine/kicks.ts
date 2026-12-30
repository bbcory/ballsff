/**
 * Career · Football · fourth down. The game engine has a coach's rule for it (rebuild/sim.ts `fourthDown`: go for it when it is short and he is
 * far enough up the field, or late and behind; else kick), but every snap that is the career player's own was handed to him before that rule was
 * read. So with him on the field nobody ever kicked, his team or the other: 4th and 12 at his own 26, up 17-0, was a play.
 */
import type { PlayLog } from "@/lib/rebuild/sim";

/** THE SWITCH. true: the coach's rule is read first, for both teams, and the punt or the field goal that ends his series is seen (new look only). */
export const KICKS = { honest: false };

/** The kick that ended the series he was just out there for. */
export interface Kick {
  kind: "punt" | "fg";
  /** The kicking team is his. */
  ours: boolean;
  good: boolean;
  /** Fourth and how many, from where (yards from the kicking team's own goal), and how far the kick was. */
  togo: number;
  yl: number;
  far: number;
  q: number;
  left: number;
  /** The game's own line: "R. Lyle punts 41 yards, fair catch". */
  text: string;
}

/** What came right after his last down, if that was a kick. (Flags in between don't count; anything else, and the ticker tells it.) */
export function kickAfter(plays: readonly PlayLog[], side: 0 | 1): Kick | null {
  const p = plays.find((x) => x.k !== "pen");
  if (!p || (p.k !== "punt" && p.k !== "fg" && p.k !== "fgx")) return null;
  const punt = p.k === "punt", said = Number(/(\d+)[ -]yard/.exec(p.txt)?.[1] ?? NaN);
  return { kind: punt ? "punt" : "fg", ours: p.o === side, good: p.k === "fg", togo: p.tg, yl: p.yl, far: Number.isFinite(said) ? said : punt ? 40 : 117 - p.yl, q: p.q, left: p.t, text: p.txt };
}
