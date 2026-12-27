/**
 * Park football · the computer's teams as men the rules can play: `kind` and `lean` (../teams.ts) turned into ratings. Pure.
 *
 * Every team is worth the same: a man starts from what his kind has, and each step of a lean moves the ratings behind that word by STEP.
 * A team's leans add up to nothing, so nobody is better on paper. What gets better up the ladder is the thinking (mind.ts).
 */
import type { Lineup } from "@/lib/rebuild/depth";
import type { Player } from "@/lib/rebuild/types";
import { lineupOf } from "../down";
import { LOT_LOOKS } from "../lot-looks";
import type { FootballKind, FootballMan, FootballSkill, FootballTeam } from "../teams";

/** Points a rating moves for one step of a lean. */
export const STEP = 2;
const ALL = ["spd", "acc", "agi", "str", "awr", "tup", "ths", "thm", "thd", "thp", "tor", "vis", "elu", "pow", "bsc", "cth", "rte", "rel", "cit", "yac", "pbk", "rbk", "pur", "tak", "prf", "prp", "rsh", "man", "zon", "prs", "bsk", "bli"] as const;
const FLAT = 78;
/** The ratings behind each plain word. */
export const BEHIND: Record<FootballSkill, readonly string[]> = {
  speed: ["spd", "acc"],
  moves: ["elu", "agi"],
  power: ["pow", "str", "bsc"],
  hands: ["cth", "cit"],
  routes: ["rte", "rel"],
  arm: ["thp", "thd"],
  aim: ["ths", "thm", "tor"],
  block: ["pbk", "rbk"],
  rush: ["prf", "prp", "bli", "rsh"],
  cover: ["man", "zon", "prs"],
  tackle: ["tak", "pur"],
  head: ["awr", "tup", "vis"],
};
/** What a man of each kind has before his leans. (The two receivers differ: one gets open, one holds on.) */
const KIND: Record<FootballKind | "receiver2" | "extra1" | "extra2", Partial<Record<string, number>>> = {
  thrower: { ths: 88, thm: 86, thd: 85, thp: 86, tup: 84, tor: 84, awr: 85, spd: 82 },
  snapper: { str: 88, pbk: 86, pow: 86, prp: 85, prf: 80, bli: 84, spd: 80, acc: 82, tak: 84 },
  receiver: { elu: 84, agi: 88, rte: 87, spd: 90, acc: 90, man: 84 },
  receiver2: { cth: 87, cit: 86, zon: 85, man: 83, spd: 86, tak: 83 },
  runner: { yac: 86, vis: 84, spd: 88, acc: 88, elu: 84 },
  extra1: { yac: 86, vis: 84, spd: 87, acc: 88 },
  extra2: { zon: 87, tak: 86, str: 84, pbk: 84, spd: 84 },
};
const clamp = (v: number) => Math.max(40, Math.min(99, Math.round(v)));
/**
 * How good each team's five are, as points on every rating of every man: fixed before the game like everything else about a team.
 * Set so the eight fall in order for a person playing one man and nobody is out of reach (120 games a team, scripts/park/lot-thumbs.ts,
 * docs: the shared note park-football-one-man-thumbs). A word's worth of speed turned out to be worth far more than a word's worth of
 * hands or aim, so "the leans add up to nothing" did not make the teams equal: Last Bus was all but unbeatable. This is the mend until
 * the leans themselves are weighed; it is not fine tuning, and it is measured again when the one-on-one play is in.
 */
export const FORM: Record<string, number> = { night: 1, moving: 0, cold: 1, double: -3, bus: -3, cross: -1, fuse: -1, keys: 0 };
/**
 * How each team's corners play a receiver's cut when he throws (rebuild/play/duel-field.ts HABITS), fixed before the game and said in the
 * line before the snap: part of a team's character, like its plays. Two teams of each, spread over the ladder.
 */
export const CORNERS: Record<string, "press" | "sits" | "baits" | "slow" | "rush"> = { night: "slow", moving: "press", cold: "baits", double: "sits", bus: "press", cross: "sits", fuse: "rush", keys: "slow" };
/** For trying numbers out (scripts/park/lot-thumbs.ts): how much of a lean counts, and points on every rating of a team's men. */
export const menTune: { lean: number; form: Record<string, number> } = { lean: 1, form: {} };

function player(id: string, n: string, j: string, ht: number, wt: number, base: Partial<Record<string, number>>, lean: FootballMan["lean"] = {}, form = 0): Player {
  const a: Record<string, number> = Object.fromEntries(Object.entries({ ...Object.fromEntries(ALL.map((k) => [k, FLAT])), ...(base as Record<string, number>) }).map(([k, v]) => [k, clamp(v + form)]));
  for (const [word, steps] of Object.entries(lean)) for (const k of BEHIND[word as FootballSkill]) a[k] = clamp((a[k] ?? FLAT) + STEP * (steps ?? 0) * menTune.lean);
  return { id, n, p: "WR", t: 0, j, age: 25, ht, wt, ovr: 82, pot: 82, a } as unknown as Player;
}

/**
 * The team's men in the order the down wants them (down.ts `lineupOf`): who throws, who snaps, then the others, the runner last so the
 * pitch goes to him. With more than five a side the two more are plain men: no team has a sixth yet.
 */
export function footballCrew(team: FootballTeam, men = 5): Player[] {
  const of = (k: FootballKind) => team.men.filter((m) => m.kind === k);
  const [thrower, snapper, runner] = [of("thrower")[0], of("snapper")[0], of("runner")[0]];
  const rest = team.men.filter((m) => m !== thrower && m !== snapper && m !== runner);
  const five = [thrower, snapper, rest[0], rest[1], runner].map((m, i) => m ?? team.men[i]!);
  // (`hero`: how he looks, for the picture only: rebuild/play/looks.ts reads it, no rule does.)
  const out: Player[] = five.map((m, i) => Object.assign(player(m.id, m.n, m.j, m.ht, m.wt, KIND[(["thrower", "snapper", "receiver", "receiver2", "runner"] as const)[i]!], m.lean, menTune.form[team.id] ?? FORM[team.id] ?? 0), { hero: LOT_LOOKS[m.id] }));
  if (men > 5) out.push(player(`${team.id}x5`, "Sixth man", "50", 72, 198, KIND.extra1));
  if (men > 6) out.push(player(`${team.id}x6`, "Seventh man", "60", 74, 232, KIND.extra2));
  return out.slice(0, men);
}
export const footballLineup = (team: FootballTeam, men = 5): Lineup => lineupOf(footballCrew(team, men));
/** Who on the field is the man a team goes to when it matters: the down's own name for the runner's spot. */
export const GO_TO = "SLOT";
