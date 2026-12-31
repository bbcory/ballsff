/**
 * Career: an elite school and a small one feel different after signing (260, Dec 31). Every number here is made up for
 * the career it is shown in (drawn from its seed and the game's own idea of how strong the program is): seats, games on
 * TV, last season's record, players drafted. None of it is a real school's figure, and the screens say so.
 * New look, careers made since: the worlds mark them `schools`, and every place asks `lifeOn`.
 */
import { makeRng, mixSeed } from "@/lib/games/rng";
import { arcadeOn } from "@/lib/rebuild/arcade";
import type { CareerSport } from "./contract";

export const SCHOOL_LIFE = { on: true };
export const newSchools = () => SCHOOL_LIFE.on && arcadeOn();
export const lifeOn = (w: { schools?: true }) => !!w.schools && newSchools();

export type Size = "elite" | "solid" | "small";
/** `pull` is the program's strength as each sport keeps it (football `p`, basketball `pr`). */
export const sizeOf = (sport: CareerSport, pull: number): Size => (pull >= (sport === "nfl" ? 86 : 85) ? "elite" : pull >= (sport === "nfl" ? 66 : 58) ? "solid" : "small");

const hash = (s: string): number => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
const dice = (seed: number, key: string) => makeRng(mixSeed(seed >>> 0, hash(key)));

export interface SchoolFacts { seats: number; tv: number; games: number; won: number; lost: number; drafted: number }
const RANGE: Record<"nfl" | "nba", Record<Size, { seats: [number, number]; tv: [number, number]; won: [number, number]; drafted: [number, number] }>> = {
  nfl: {
    elite: { seats: [82, 104], tv: [10, 12], won: [9, 12], drafted: [28, 45] },
    solid: { seats: [42, 72], tv: [4, 9], won: [5, 9], drafted: [8, 22] },
    small: { seats: [17, 34], tv: [0, 2], won: [3, 9], drafted: [0, 4] },
  },
  nba: {
    elite: { seats: [15, 21], tv: [25, 30], won: [23, 29], drafted: [9, 16] },
    solid: { seats: [8, 14], tv: [11, 21], won: [16, 23], drafted: [2, 7] },
    small: { seats: [2, 5], tv: [1, 4], won: [10, 24], drafted: [0, 1] },
  },
};
export const GAMES = { nfl: 12, nba: 31 } as const;

export function schoolFacts(sport: CareerSport, seed: number, ab: string, pull: number): SchoolFacts {
  const s: "nfl" | "nba" = sport === "nfl" ? "nfl" : "nba";
  const r = RANGE[s][sizeOf(sport, pull)], g = dice(seed, `facts:${ab}`);
  const in_ = ([lo, hi]: [number, number]) => lo + g.int(hi - lo + 1);
  const seats = in_(r.seats) * 1000 + g.int(10) * 100, tv = in_(r.tv), won = in_(r.won), drafted = in_(r.drafted);
  return { seats, tv, games: GAMES[s], won, lost: (s === "nfl" ? 13 : GAMES.nba) - won, drafted };
}
export const factsLine = (f: SchoolFacts): string =>
  `${f.seats.toLocaleString("en-US")} seats · ${f.tv ? `${f.tv} of ${f.games} games on TV` : "no games on TV"} · ${f.won}-${f.lost} last season · ${f.drafted} drafted in five years`;
/** Four tiles for each school on a list, always in the same order; the best of each is marked (none when they all match). */
export function factTiles(list: readonly SchoolFacts[]) {
  const rows = [
    { t: "Seats", n: (f: SchoolFacts) => f.seats, v: (f: SchoolFacts) => f.seats.toLocaleString("en-US") },
    { t: "TV games", n: (f: SchoolFacts) => f.tv, v: (f: SchoolFacts) => `${f.tv} of ${f.games}` },
    { t: "Last season", n: (f: SchoolFacts) => f.won - f.lost, v: (f: SchoolFacts) => `${f.won}-${f.lost}` },
    { t: "Drafted", n: (f: SchoolFacts) => f.drafted, v: (f: SchoolFacts) => String(f.drafted) },
  ];
  const span = rows.map((r) => ({ top: Math.max(...list.map(r.n)), low: Math.min(...list.map(r.n)) }));
  return list.map((f) => rows.map((r, i) => ({ t: r.t, v: r.v(f), ...(r.n(f) === span[i]!.top && span[i]!.top > span[i]!.low ? { best: true } : {}) })));
}
/** Those tiles put on the options that are schools (`factsOf` says which); the others are left as they are. */
export function withTiles<T extends { id: string }>(options: T[], factsOf: (id: string) => SchoolFacts | undefined) {
  const got = options.map((o) => factsOf(o.id));
  const tiles = factTiles(got.filter((f): f is SchoolFacts => !!f));
  let n = 0;
  return options.map((o, i) => (got[i] ? { ...o, tiles: tiles[n++]! } : o));
}
/** Said once wherever the numbers are. */
export const MADE_UP = "Seats, TV games, records and draft counts are made up for your career.";

export type Tv = "national" | "cable" | "stream";
/** Who shows a game: the bigger of the two programs decides, and a playoff or tournament game is always national. */
export function tvOf(sport: CareerSport, seed: number, key: string, mine: number, theirs: number, post: boolean): Tv {
  if (post) return "national";
  const size = sizeOf(sport, Math.max(mine, theirs)), u = dice(seed, `tv:${key}`).next();
  const [nat, cable] = size === "elite" ? [0.75, 1] : size === "solid" ? [0.25, 0.85] : [0.03, 0.2];
  return u < nat ? "national" : u < cable ? "cable" : "stream";
}
export const TV_LINE: Record<Tv, string> = { national: "National TV", cable: "On cable", stream: "Stream only" };
/** What a game is worth in followers on top: a good night on national TV travels. A poor night adds nothing. */
export function tvFans(followers: number, tv: Tv, grade: number): number {
  const lift = Math.max(0, Math.min(0.2, (grade - 55) / 200)) * (tv === "national" ? 1 : tv === "cable" ? 0.3 : 0);
  return Math.round(followers * (1 + lift));
}

export type Who = "coach" | "home" | "stranger" | "teammate";
/** When each of the four speaks: games played at that school. */
export const SAYS_AT: Record<Who, number> = { coach: 0, home: 1, stranger: 3, teammate: 6 };
const LINES: Record<Who, Record<Size, string>> = {
  coach: {
    elite: "Good, you made it. Look around that room, everybody in there was the best player in his town. So show me something Monday, alright?",
    solid: "Glad you're here. I'm not gonna promise you anything. But I've watched your tape more than once, and I like what you could be.",
    small: "Man, you picked us. I mean it, I told my wife at dinner. We don't get a lot of guys like you, so let's not waste it.",
  },
  home: {
    elite: "I counted the people behind your bench on TV and gave up. Are you eating? You looked little next to all that.",
    solid: "We found the game! Took three of us and your cousin's password, but we found it. You looked like you belonged out there.",
    small: "I drove over and sat right on the front row. Nobody even checked my ticket. I could hear you talking, you know that?",
  },
  stranger: {
    elite: "Hey, you're the new one, right? No pressure or anything, but my dad's had these seats thirty-one years and he's already got opinions on you.",
    solid: "You're on the team, aren't you? I saw that play Saturday. My roommate says he called it. He didn't call it.",
    small: "You're him! The guy at the sandwich shop's been telling everybody about you. I think you eat free now, but don't quote me.",
  },
  teammate: {
    elite: "Don't get comfortable. There's a five-star behind you who thinks your spot's already his. Nah, I'm messing with you. Mostly.",
    solid: "Some of us are staying after for extra work. You don't have to. But you should probably come.",
    small: "You could've gone somewhere bigger, couldn't you? Okay. Then we're gonna act like it matters, cause it does to us.",
  },
};
const NAMES: Record<Who, string> = { coach: "Coach", home: "Home", stranger: "A student", teammate: "A teammate" };

/** The next one with something to say at this school, or null. Marks it said. */
export function nextSay(w: { talked?: string[] }, ab: string, size: Size, played: number, coach?: string): string | null {
  const who = (Object.keys(SAYS_AT) as Who[]).find((k) => played >= SAYS_AT[k] && !w.talked?.includes(`${ab}:${k}`));
  if (!who) return null;
  w.talked = [...(w.talked ?? []), `${ab}:${who}`];
  return `${who === "coach" && coach ? coach : NAMES[who]}: "${LINES[who][size]}"`;
}
