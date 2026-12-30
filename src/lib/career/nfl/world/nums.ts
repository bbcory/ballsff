/**
 * Career · Football world — the numbers of everybody made up (career/numbers.ts). Told by the id: the league file's own players have a number for one
 * ("00-0033878"), the user's starts "me-", and everybody else came later. (That takes in the real draft class, whom the league hands no number at all.)
 */
import type { CareerPlayer, GameAsk, Level } from "../../contract";
import { mixSeed } from "@/lib/games/rng";
import { dress, dressed, fits, wearNumber, type Man } from "../../numbers";
import type { NflWorld } from "./state";

export const isMade = (id: string) => !!id && !/^\d|^me-/.test(id);
/** What the story draws them in (tale/faces.ts, tale/who.ts), where their spot allows it. */
const STORY: Record<string, string> = { "guy-tull": "1", "g-story-vickery": "14", "g-tape-crandall": "54", "g-tape-sut": "83" };
export const FRIEND_NUM = "27";
/** The number of one man as he joins a team: the story's own for him where his spot allows it and nobody has it. */
export const joinsAs = (id: string, pos: string, level: Level, worn: ReadonlySet<string>, seed: number, like = STORY[id]): string =>
  like && !worn.has(like) && fits("nfl", pos, level, like) ? like : wearNumber("nfl", pos, level, worn, mixSeed(seed, `num:${id}`));
/** The rival and the men the story follows. */
export const stays = (id: string) => /^guy-|-rival$/.test(id);
const likes = (w: NflWorld) => (id: string) => (id === "guy-friend" ? w.tale?.num : w.tale && /-rival$/.test(id) ? STORY["guy-tull"] : STORY[id]);

/** Everybody the career keeps. Changes `w`; a second time changes nothing. */
export function fitNumbers(w: NflWorld, num: string): void {
  const rule = { sport: "nfl" as const, seed: w.seed, made: isMade };
  const pal = w.tale?.num === undefined ? undefined : w.guys?.find((g) => g.id === "guy-friend");
  if (w.tale && pal) {
    const one = [{ id: pal.id, p: pal.pos, j: w.tale.num }];
    dress(one, { ...rule, level: "hs", mine: num, likes: () => FRIEND_NUM });
    w.tale.num = one[0]!.j;
  }
  // (Those who come back every year are asked first, so they keep theirs: the rest of a college team is new each fall.)
  if (w.col) dress([...w.col.roster].sort((a, b) => Number(stays(b.id)) - Number(stays(a.id))), { ...rule, level: "college", mine: num, likes: likes(w) });
  const teams = new Map<number, Man[]>();
  for (const x of w.pro?.league.players ?? []) {
    if (x.t >= 0) teams.set(x.t, [...(teams.get(x.t) ?? []), x]);
    else dress([x], { ...rule, level: "pro", likes: likes(w) });
  }
  for (const men of teams.values()) dress(men, { ...rule, level: "pro", likes: likes(w) });
}
/** A game's two rosters: opponents and high school teams are made up again for every night. */
export function fitAsk(w: NflWorld, p: CareerPlayer, ask: GameAsk): GameAsk {
  // (His friend's number is kept with the story, so another man gives way to him.)
  const src = w.stage === "hs" ? w.tale?.src : undefined;
  const rule = { sport: "nfl" as const, level: ask.level, seed: w.seed, made: (id: string) => id !== src && isMade(id), likes: likes(w) };
  return { ...ask, us: { ...ask.us, roster: dressed(ask.us.roster as Man[], { ...rule, mine: p.num }) }, them: { ...ask.them, roster: dressed(ask.them.roster as Man[], rule) } };
}
