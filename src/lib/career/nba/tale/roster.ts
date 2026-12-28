/**
 * Chapter 2's two made-up team-mates on the floor. Only the game's own copy of the roster changes: each takes one bench man's ratings and place for the
 * night, so the team is exactly as strong. The man he stands in for stays in the league, on the team, with his books (he just doesn't dress for the
 * story's player's games), and the story's two have no books: their lines are dropped before the league writes a result down. Pure.
 */
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import type { GameAsk } from "../../contract";
import { MATES } from "./floor";
import type { Chair } from "./world";

const NAMES = { dz: "Dez Hollis", nk: "Sunny Reyes", dl: "Dell Amory", jn: "Junie Ellis" } as const;

export function withMates(ask: GameAsk, chair: Chair | undefined, day: number, mine: string, pos: string, /** The two teams, as the league numbers them. */ who?: { us: number; them: number }): GameAsk {
  if (!chair) return ask;
  const roster = [...(ask.us.roster as PPlayer[])];
  if (roster.some((p) => Object.values(MATES).some((id) => id === p.id))) return ask;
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
  if (day >= (chair.back ?? 0) && !chair.dez) put("dz", seat(pos));
  // (Sunny is the ninth man: deep enough to be cut, high enough to get on.)
  if (chair.nt === undefined ? !chair.cut : chair.nt === who?.us) put("nk", roster.length > 8 && roster[8]!.id !== mine && !taken.has(8) ? 8 : seat());
  // (Dell, and later Junie: your spot, off the bench. The night Junie starts she has the place of the one who would have.)
  if (who && chair.dl?.t === who.us) put("dl", seat(pos));
  if (who && chair.jn?.t === who.us && day >= (chair.jn.out ?? 0)) {
    const front = roster.findIndex((p, i) => i < 5 && p.p === pos && p.id !== mine);
    put("jn", chair.jn.st && front >= 0 && !ask.role.starter ? front : seat(pos));
  }
  // (With another team by now: the last man of theirs at that spot, on the same terms.)
  const theirs = [...(ask.them.roster as PPlayer[])];
  const over = (k: keyof typeof MATES, skip: number) => {
    for (let i = theirs.length - 1; i >= 5; i--)
      if (i !== skip) {
        const { look: _look, ...was } = theirs[i]!;
        theirs[i] = { ...was, id: MATES[k], n: NAMES[k] };
        return i;
      }
    return -1;
  };
  const dz = who && chair.dez === "other" && chair.dt === who.them ? over("dz", -1) : -1;
  const nk = who && chair.nt === who.them ? over("nk", dz) : -1;
  return { ...ask, us: { ...ask.us, roster }, ...(dz >= 0 || nk >= 0 ? { them: { ...ask.them, roster: theirs } } : {}) };
}
