/**
 * Career · Basketball world — the numbers of everybody made up (career/numbers.ts). In the league that is whoever carries `gen`: the real players and the
 * real draft class don't. In school and on the summer and G League teams it is told by the id people.ts gives. The user is in neither.
 */
import type { CareerPlayer, GameAsk } from "../../contract";
import { dress, dressed, type Man } from "../../numbers";
import type { HoopsWorld } from "./state";

const MADE = /^(h\d|o\d|ob-|s\d|x\d|gl\d|sl\d|bell$)/;
const gens = (w: HoopsWorld) => new Set(w.lg.players.filter((x) => x.gen && !x.id.startsWith("me-")).map((x) => x.id));

/** Everybody the career keeps. Changes `w`; a second time changes nothing. */
export function fitNumbers(w: HoopsWorld, num: string): void {
  const all = (id: string) => !id.startsWith("me-");
  if (w.hs) dress(w.hs.mates, { sport: "nba", level: "hs", seed: w.seed, made: all, mine: num });
  if (w.col) dress(w.col.squad, { sport: "nba", level: "college", seed: w.seed, made: all, mine: num });
  const made = gens(w), teams = new Map<number, Man[]>();
  for (const x of w.lg.players) {
    if (x.t >= 0) teams.set(x.t, [...(teams.get(x.t) ?? []), x]);
    else if (made.has(x.id)) dress([x], { sport: "nba", level: "pro", seed: w.seed, made: all });
  }
  for (const men of teams.values()) dress(men, { sport: "nba", level: "pro", seed: w.seed, made: (id) => made.has(id) });
}
/** A game's two rosters: most are made up again for every night. */
export function fitAsk(w: HoopsWorld, p: CareerPlayer, ask: GameAsk): GameAsk {
  const league = gens(w), rule = { sport: "nba" as const, level: ask.level, seed: w.seed, made: (id: string) => MADE.test(id) || league.has(id) };
  return { ...ask, us: { ...ask.us, roster: dressed(ask.us.roster as Man[], { ...rule, mine: p.num }) }, them: { ...ask.them, roster: dressed(ask.them.roster as Man[], rule) } };
}
