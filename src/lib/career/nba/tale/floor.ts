/**
 * Career story · Basketball — the two small things the story needs from a game itself: the line of the man it is about,
 * and one night that starts on the bench. Both do nothing unless a career has the new story. Pure.
 */
import type { NGameSim, SideInput } from "@/lib/rebuild/nba/engine";
import { BX } from "@/lib/rebuild/nba/types";
import type { GameAsk, GameResult } from "../../contract";

/** `watch`: whose line the story wants. `late`: he sits the first quarter. */
export type TaleAsk = GameAsk & { watch?: string; late?: true };
/** That man's line, from the game that was really played. */
export type TaleResult = GameResult & { watched?: Record<string, number> };

/** One engine row in the keys everybody reads. */
const line = (r: ArrayLike<number>, sec = false): Record<string, number> => {
  const v = (i: number) => r[i] ?? 0;
  return { min: Math.round(v(BX.min) / (sec ? 60 : 1)), pts: v(BX.pts), reb: v(BX.orb) + v(BX.drb), ast: v(BX.ast), stl: v(BX.stl), blk: v(BX.blk), tov: v(BX.tov), fgm: v(BX.fgm), fga: v(BX.fga) };
};

/** A simmed game: from its box. */
export function watchedIn(ask: GameAsk, box: { hl: number[][]; al: number[][] }, ids: string[]): Pick<TaleResult, "watched"> {
  const id = (ask as TaleAsk).watch;
  const row = id && [...box.hl, ...box.al].find((x) => ids[x[BX.i]!] === id);
  return row ? { watched: line(row) } : {};
}
/** A game played by hand: from the floor, so his number is the one that was on the board. */
export function withWatched(ask: GameAsk, eng: NGameSim, r: GameResult): GameResult {
  const id = (ask as TaleAsk).watch;
  if (!id) return r;
  for (const s of eng.sides) {
    const i = s.inp.pl.findIndex((p) => p.id === id);
    if (i >= 0) return { ...r, watched: line(s.st[i]!, true) } as TaleResult;
  }
  return r;
}

/** Said to the coach's plan itself: nobody starts him, and he first comes in at the second quarter. His first-quarter turns are not given back. */
export function sitFirst(ask: GameAsk, side: SideInput, i: number) {
  if (!(ask as TaleAsk).late || i < 0) return;
  side.grid = side.grid.map((five, k) => {
    if (k > 5 || !five.includes(i)) return [...five];
    const rest = side.order.filter((x) => !five.includes(x));
    return five.map((x) => (x === i ? (rest[0] ?? x) : x));
  });
  // Nor is he the first man off the bench when somebody is in foul trouble.
  side.order = [...side.order.filter((x) => x !== i), i];
  // The second quarter opens with him, as he was told.
  const five = side.grid[6]!;
  if (!five.includes(i)) five[4] = i;
}
