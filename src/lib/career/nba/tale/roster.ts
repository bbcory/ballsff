/**
 * Chapter 2's two made-up team-mates on the floor. Only the game's own copy of the roster changes: each takes one bench man's ratings and place for the
 * night, so the team is exactly as strong. The man he stands in for stays in the league, on the team, with his books (he just doesn't dress for the
 * story's player's games), and the story's two have no books: their lines are dropped before the league writes a result down. Pure.
 */
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import type { GameAsk } from "../../contract";
import { MATES } from "./floor";

const NAMES = { dz: "Dez Hollis", nk: "Nickel Reyes" } as const;

export function withMates(ask: GameAsk, chair: { back?: number; cut?: true } | undefined, day: number, mine: string, pos: string): GameAsk {
  if (!chair) return ask;
  const roster = [...(ask.us.roster as PPlayer[])];
  if (roster.some((p) => p.id === MATES.dz || p.id === MATES.nk)) return ask;
  const taken = new Set<number>();
  /** The last man on the list at a spot (the list is in the coach's order), or the last man of all. */
  const seat = (spot?: string) => {
    for (const same of [true, false])
      for (let i = roster.length - 1; i >= 5; i--) if (!taken.has(i) && roster[i]!.id !== mine && (!same || !spot || roster[i]!.p === spot)) return i;
    return -1;
  };
  const put = (k: keyof typeof MATES, i: number) => {
    if (i < 0) return;
    taken.add(i);
    const { look: _look, ...was } = roster[i]!;
    roster[i] = { ...was, id: MATES[k], n: NAMES[k] };
  };
  // (Dez plays his spot, and is away while the knee is.)
  if (day >= (chair.back ?? 0)) put("dz", seat(pos));
  // (Nickel is the ninth man: deep enough to be cut, high enough to get on.)
  if (!chair.cut) put("nk", roster.length > 8 && roster[8]!.id !== mine && !taken.has(8) ? 8 : seat());
  return { ...ask, us: { ...ask.us, roster } };
}
