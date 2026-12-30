/**
 * Career · Football · fourth down. The game engine has a coach's rule for it (rebuild/sim.ts `fourthDown`: go for it when it is short and he is
 * far enough up the field, or late and behind; else kick), but every snap that is the career player's own was handed to him before that rule was
 * read. So with him on the field nobody ever kicked, his team or the other: 4th and 12 at his own 26, up 17-0, was a play.
 */
import type { PlayLog } from "@/lib/rebuild/sim";

/** THE SWITCH, on since Dec 30, 2026 (Cory: "Yes, kick"). true: the coach's rule is read first, for both teams, and the punt or the field goal that ends his series is seen (new look only). A game begun before goes on as it began (night.ts `kicks`). */
export const KICKS = { honest: true };

/** The kick that ended the series he was just out there for. */
export interface Kick {
  kind: "punt" | "fg";
  /** The kicking team is his. */
  ours: boolean;
  good: boolean;
  /** Fourth and how many (0: the clock is running out, and it is kicked on an earlier down), from where (yards from the kicking team's own goal), and how far the kick was. */
  togo: number;
  yl: number;
  far: number;
  /** A punt: yards it was brought back, null = nobody did (caught where he stood, or into the end zone). */
  back: number | null;
  touchback: boolean;
  /** A field goal in the last two minutes that ties it or wins it. */
  forWhat: "tie" | "win" | null;
  q: number;
  left: number;
  /** The game's own line: "R. Lyle punts 41 yards, fair catch". */
  text: string;
}

/** What came right after his last down (`plays` from `from` on), if that was a kick. (Flags in between don't count; anything else, and the ticker tells it.) */
export function kickAfter(plays: readonly PlayLog[], from: number, side: 0 | 1): Kick | null {
  const i = plays.findIndex((x, k) => k >= from && x.k !== "pen"), p = plays[i];
  if (!p || (p.k !== "punt" && p.k !== "fg" && p.k !== "fgx")) return null;
  const punt = p.k === "punt", yards = Number(/(\d+)[ -]yard/.exec(p.txt)?.[1] ?? NaN), back = /returned (-?\d+)/.exec(p.txt)?.[1];
  let was: readonly [number, number] = [0, 0];
  for (const x of plays.slice(0, i)) if (x.s) was = x.s;
  const by = was[p.o] - was[p.o === 0 ? 1 : 0], late = !punt && p.q >= 4 && p.t <= 120;
  return {
    kind: punt ? "punt" : "fg", ours: p.o === side, good: p.k === "fg", togo: p.dn === 4 ? p.tg : 0, yl: p.yl, far: Number.isFinite(yards) ? yards : punt ? 40 : 117 - p.yl,
    back: punt && back ? Number(back) : null, touchback: punt && /touchback/.test(p.txt), forWhat: !late || by > 0 || by < -3 ? null : by === -3 ? "tie" : "win", q: p.q, left: p.t, text: p.txt,
  };
}
