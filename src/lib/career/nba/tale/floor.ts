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
export type TaleResult = GameResult & { watched?: Record<string, number>; story?: Record<string, number> };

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

/** The two made-up team-mates of the new league story (roster.ts). */
export const MATES = { dz: "ch-dez", nk: "ch-nickel" } as const;
/**
 * What happened between him and the story's team-mates, in the game's own numbers: their minutes and points, his passes to each that went in and
 * that didn't, and who took the last shot. Nothing when neither of them is on his roster.
 */
export function storyIn(ask: GameAsk, eng: NGameSim, meId: string): Pick<TaleResult, "story"> {
  for (const [s, side] of eng.sides.entries()) {
    const at = (id: string) => side.inp.pl.findIndex((p) => p.id === id);
    const me = at(meId);
    if (me < 0 || Object.values(MATES).every((id) => at(id) < 0)) continue;
    const out: Record<string, number> = {};
    const last = eng.lastShot?.s === s ? eng.lastShot : undefined;
    out["lastMine"] = last?.p === me ? 1 : 0;
    for (const [k, id] of Object.entries(MATES)) {
      const i = at(id);
      if (i < 0) continue;
      const row = line(side.st[i]!, true);
      const fed = eng.fed[`${s}:${me}>${i}`] ?? [0, 0];
      Object.assign(out, { [`${k}Min`]: row["min"], [`${k}Pts`]: row["pts"], [`${k}Fed`]: fed[0], [`${k}Missed`]: fed[1] });
      out[`${k}Last`] = last?.p === i && last.p2 === me ? 1 : 0;
    }
    return { story: out };
  }
  return {};
}
