/**
 * Shared pieces for the Post Agent's TikTok video builders (src/lib/post-agent-videos/<id>.ts).
 * Pure: everything comes from the Lab snapshot (pool + intel) and the optional `extra` the agent passes in.
 * Players are matched by id, never by name.
 */
import type { LabPlayer, LabPool } from "@/lib/lab";
import { finishedWeek, type Timing } from "../post-agent-timing";
import type { LabIntel, UsageWeek } from "@/lib/lab-boards";
import { initials, ordinal, round1, seeded } from "@/lib/post-agent";

/** One touch in a play-by-play replay (points-replay). `from` = yard line from the player's own goal line (0-100). */
export interface ReplayPlay { q: string; clock: string; kind: "rec" | "rush" | "pass"; yards: number; td: boolean; from: number; pts: number; text?: string }

/** Things that are NOT in the Lab snapshot; each builder says which it needs. */
export interface VideoExtra {
  /** Jersey number by pool id (nflverse players file, matched by ESPN id): birthday-picks, art everywhere. */
  jerseys?: Record<string, string>;
  /** Draft and college by pool id (nflverse players file): odd-one-out. */
  bios?: Record<string, { college: string; year: number | null; round: number | null; pick: number | null }>;
  /** The latest week's touches by pool id, for the week's top 10 PPR scorers (game_plays): points-replay. */
  plays?: Record<string, { opp: string; home: boolean; plays: ReplayPlay[] }>;
  /** Dynasty values (Trade Calculator, dynasty mode) by pool id and by pick label ("2027 1st"): would-you-rather dynasty rounds. */
  dynasty?: { players: Record<string, number>; picks: Record<string, number> };
  /** Average draft position by pool id (nfl_players.adp_ppr): draft-clock, trade-chain, four-doors. */
  adp?: Record<string, number>;
  /** NBA players for birthday-picks in basketball season (hoops pool: id, name, team, pos, jersey, fantasy points per game). */
  nba?: Array<{ id: string; name: string; team: string; pos: string; number: string; fpg: number; games: number }>;
}

export interface BuildInput {
  day: string;
  seed: number;
  episode: number;
  pool: LabPool;
  intel: LabIntel;
  recent: Set<string>;
  /** Which of several openings to use, from how earlier ones were watched; undefined = draw as usual. */
  choose?: (options: readonly string[]) => string | undefined;
  extra?: VideoExtra;
  /** When the post goes out (UTC ISO). The informative videos only talk about games that haven't started by then. */
  postAt?: string;
  /** Every player in the snapshot, hurt ones included (the pool above is healthy players only): who's out, depth charts. */
  league?: LabPlayer[];
  /** When the data was built and when the post goes out (post-agent-timing.ts). */
  timing?: Timing;
  /** The week the pool's season numbers run through, when the post was given one group of players (seasonCohort). */
  through?: number;
}

/** The post's timing; without one (tests, previews) the post goes out the moment the data was built. */
export function timingOf(input: BuildInput): Timing {
  if (input.timing) return input.timing;
  const dataAt = Date.parse(input.pool.builtAt) || Date.now();
  return { dataAt, postAt: input.postAt ? Date.parse(input.postAt) : dataAt };
}

export type BuildResult =
  | { data: Record<string, unknown>; facts: Record<string, unknown> & { ids: string[] }; ask: string; forbid?: string[] }
  | { fail: string };

export const SKILL = ["QB", "RB", "WR", "TE"] as const;
export const healthy = (p: LabPlayer) => !/^(out|ir|o|pup|sus|doubtful|d)$/i.test((p.injury ?? "").trim());

export const NFL_NAMES: Record<string, string> = {
  ARI: "Cardinals", ATL: "Falcons", BAL: "Ravens", BUF: "Bills", CAR: "Panthers", CHI: "Bears", CIN: "Bengals", CLE: "Browns",
  DAL: "Cowboys", DEN: "Broncos", DET: "Lions", GB: "Packers", HOU: "Texans", IND: "Colts", JAX: "Jaguars", KC: "Chiefs",
  LV: "Raiders", LAC: "Chargers", LA: "Rams", LAR: "Rams", MIA: "Dolphins", MIN: "Vikings", NE: "Patriots", NO: "Saints",
  NYG: "Giants", NYJ: "Jets", PHI: "Eagles", PIT: "Steelers", SF: "49ers", SEA: "Seahawks", TB: "Buccaneers", TEN: "Titans",
  WAS: "Commanders", WSH: "Commanders",
};
export const teamName = (t: string) => NFL_NAMES[t.toUpperCase()] ?? t.toUpperCase();

/** A player's recorded weeks (from the snapshot), oldest first. */
export function weeks(intel: LabIntel, id: string): UsageWeek[] {
  return [...(intel.usage?.[id] ?? [])].filter((w) => typeof w.ppr === "number").sort((a, b) => a.w - b.w);
}

export function weekPts(intel: LabIntel, id: string, w: number): number | null {
  const row = (intel.usage?.[id] ?? []).find((x) => x.w === w);
  return row && typeof row.ppr === "number" ? round1(row.ppr) : null;
}

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const mean = (xs: number[]) => (xs.length ? sum(xs) / xs.length : 0);

/** The latest week with stats in the snapshot. */
// The last week that is completely played (post-agent-timing finishedWeek): never a week with only its
// Thursday game in, and the current week once Monday night's game is over.
export const lastWeek = (pool: LabPool, intel: LabIntel) => finishedWeek(pool, intel);

/** Episode-data picture for a player: the jersey when the number is known, else the team badge (render job draws both). */
export function art(p: { id?: string; team: string; name: string }, extra?: VideoExtra) {
  const n = p.id ? (extra?.jerseys?.[p.id] ?? "").replace(/\D/g, "").slice(0, 2) : "";
  return n !== "" ? { number: Number(n) } : {};
}

/** The badge path the render job draws when no jersey number is known (same as post-agent.server.ts). */
export const badge = (p: { team: string; name: string }) => `assets/team/${(p.team || "FA").toUpperCase()}-${initials(p.name) || "X"}.png`;

export function shuffle<T>(xs: T[], rand: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export const pick = <T>(xs: T[], rand: () => number): T | undefined => xs[Math.floor(rand() * xs.length)];

/** Short facts about a player that a caption may use. */
export function playerFacts(p: LabPlayer, intel: LabIntel) {
  const w = weeks(intel, p.id);
  const l3 = w.slice(-3).map((x) => x.ppr);
  return {
    id: p.id, name: p.name, team: p.team, pos: p.pos, ppg: round1(p.ppg), games: p.games, seasonPoints: round1(p.ppg * p.games),
    last3: l3.length ? round1(mean(l3)) : null, valueGrade: p.value, posRank: p.posRank ?? null,
  };
}

/** Normal(0,1) from a seeded uniform source (Box-Muller). */
export function gauss(rand: () => number) {
  let u = 0;
  while (u === 0) u = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

export { initials, ordinal, round1, seeded };

/** The eyebrow line ("EP 4 · WEEK 15"), kept short so it fits beside the brand. */
export const eyebrow = (...parts: Array<string | number | null | undefined>) => parts.filter((x) => x !== null && x !== undefined && x !== "").join(" · ").toUpperCase().slice(0, 24);
