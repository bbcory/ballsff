/**
 * Career — his own place in town: what stands on his shelves and hangs on his wall, read out of his career as it was really played. Nothing is made up: a
 * trophy is there because a fact of his says so, a jersey because he played a season in it, a pair of shoes for every team he played in them for. What he
 * hasn't won yet has its place too, empty. Pure; the room is drawn in scripts/city/his-room.ts.
 */
import { numberIn } from "./number-choice";
import type { CareerSport, FiledFact, SeasonLine, Stage } from "./contract";

export type Shape = "cup" | "bigcup" | "man" | "star" | "plaque" | "ball" | "bust";
export interface Trophy {
  id: string;
  shape: Shape;
  name: string;
  short: string;
  /** How often, and in which seasons. None = still to win. */
  years: number[];
  /** What the career said about the last one, or how one gets there. */
  says: string;
}
export interface Shirt {
  ab: string;
  team: string;
  stage: Stage;
  num: string;
  c: string;
  c2: string;
  from: number;
  to: number;
  games: number;
}
export interface HisPlace {
  name: string;
  last: string;
  sport: CareerSport;
  trophies: Trophy[];
  /** Oldest first, at most as many as there are places. The rest are in `more`. */
  shirts: Shirt[];
  more: number;
  /** Where a shirt still can hang: what comes next for him. */
  next: string[];
  /** He has played his last game. */
  over: boolean;
  /** Upper and sole of what he wears; the trim is each team's. */
  shoe: { c: string; sole: string };
}
/** Places on the wall and on the shoe shelf. */
export const WALL = 6;

type Slot = { id: string; /** On its small plate. */ short: Record<CareerSport, string>; shape: Shape; name: Record<CareerSport, string>; how: string; is: (f: FiledFact) => boolean };
const both = (t: string): Record<CareerSport, string> => ({ nba: t, nfl: t });
/** The cabinet, top row first. What is hardest stands in the middle. */
const SLOTS: readonly Slot[] = [
  { id: "allstar", short: { nba: "All-Star", nfl: "Pro Bowl" }, shape: "star", name: { nba: "All-Star", nfl: "Pro Bowl" }, how: "One of the best at his spot for a season.", is: (f) => f.k === "allstar" },
  { id: "mvp", short: both("MVP"), shape: "man", name: both("Most Valuable Player"), how: "The best player in the league, for one season.", is: (f) => f.k === "mvp" },
  { id: "title", short: both("Champion"), shape: "bigcup", name: both("Championship"), how: "Win the last game of the season.", is: (f) => f.k === "title" && f.v === "pro" },
  { id: "hof", short: both("Hall of Fame"), shape: "bust", name: both("Hall of Fame"), how: "They vote once it's all over.", is: (f) => f.k === "hof" && f.v === "in" },
  { id: "allpro", short: { nba: "All-League", nfl: "All-Pro" }, shape: "plaque", name: { nba: "All-League team", nfl: "All-Pro team" }, how: "First team, at the end of a season.", is: (f) => f.k === "allpro" },
  { id: "award", short: both("Awards"), shape: "ball", name: both("Awards"), how: "Best defender, best rookie, best in the conference.", is: (f) => f.k === "award" },
  { id: "allam", short: both("All-American"), shape: "plaque", name: both("All-American"), how: "Among the best in college.", is: (f) => f.k === "allamerican" },
  { id: "national", short: both("National"), shape: "cup", name: both("National title"), how: "The last team standing in college.", is: (f) => f.k === "title" && f.v === "national" },
  { id: "conf", short: both("Conference"), shape: "cup", name: both("Conference title"), how: "The best team in the conference.", is: (f) => f.k === "title" && f.v === "conf" },
  { id: "record", short: both("Record"), shape: "plaque", name: both("League record"), how: "Something nobody did before.", is: (f) => f.k === "record" },
];
export const TROPHIES = SLOTS.length;

export type Colors = (ab: string, stage: Stage, team: string) => { c: string; c2: string } | null;
const PLAIN = { c: "#5d6673", c2: "#f3e6cc" };

export function hisPlace(o: { sport: CareerSport; first: string; last: string; num: string; facts: readonly FiledFact[]; history: readonly SeasonLine[]; /** Where he is today, if he hasn't finished a season there. */ now?: { ab: string; team: string; stage: Stage; season: number } | undefined; colors: Colors; shoe?: string | undefined; sole?: string | undefined }): HisPlace {
  const trophies = SLOTS.map((s): Trophy => {
    const mine = o.facts.filter(s.is), years = [...new Set(mine.map((f) => f.s))].sort((a, b) => a - b);
    return { id: s.id, shape: s.shape, name: s.name[o.sport], short: s.short[o.sport], years, says: mine.at(-1)?.t && mine.at(-1)!.t !== s.name[o.sport] ? mine.at(-1)!.t! : s.how };
  });
  // (One shirt a team, however often he came back; where he is now counts from the first day.)
  const by = new Map<string, Shirt>();
  const add = (l: { ab: string; team: string; stage: Stage; season: number; gp: number }) => {
    if (!l.ab || l.stage === "predraft" || l.stage === "retired") return;
    const num = numberIn(l.season, o.num, o.facts);
    // (A new number is a new shirt: the old one stays hanging as it was.)
    const key = `${l.stage}:${l.ab}:${num}`, had = by.get(key);
    if (had) return void ((had.from = Math.min(had.from, l.season)), (had.to = Math.max(had.to, l.season)), (had.games += l.gp));
    by.set(key, { ab: l.ab, team: l.team, stage: l.stage, num, ...(o.colors(l.ab, l.stage, l.team) ?? PLAIN), from: l.season, to: l.season, games: l.gp });
  };
  for (const l of o.history) add(l);
  if (o.now) add({ ...o.now, gp: 0 });
  const all = [...by.values()];
  // (More than there are places: where he started and where he is stay, and of the others those he played the most for.)
  const keep = all.length <= WALL ? all : [...new Set([all[0]!, all.at(-1)!, ...[...all.slice(1, -1)].sort((a, b) => b.games - a.games)])].slice(0, WALL).sort((a, b) => all.indexOf(a) - all.indexOf(b));
  const had = (s: Stage) => all.some((x) => x.stage === s);
  const next = [...(had("hs") ? [] : ["High school"]), ...(had("college") || had("pro") ? [] : ["College"]), ...(had("pro") ? [] : ["Your first pro team"])];
  return { name: `${o.first} ${o.last}`, last: o.last, sport: o.sport, trophies, shirts: keep, more: all.length - keep.length, next, over: o.facts.some((f) => f.k === "retire" || f.k === "hof"), shoe: { c: o.shoe ?? (o.sport === "nfl" ? "#111111" : "#f4f4f2"), sole: o.sole ?? "#e4e6ea" } };
}

/** "2033", "2033 and 2036", "13 times, 2031 to 2044". */
export function when(years: readonly number[]): string {
  if (years.length <= 1) return String(years[0] ?? "");
  if (years.length === 2) return `${years[0]} and ${years[1]}`;
  return `${years.length} times, ${years[0]} to ${years.at(-1)}`;
}
/** What is said of a thing he taps. */
export const saysOf = {
  trophy: (t: Trophy): [string, string] => (t.years.length ? [`${t.name} · ${when(t.years)}`, t.says] : [`${t.name} · still to win`, t.says]),
  shirt: (s: Shirt): [string, string] => [s.team, `Number ${s.num}, ${s.from === s.to ? s.from : `${s.from} to ${s.to}`}${s.games ? `. ${s.games === 1 ? "One game" : `${s.games} games`}` : ". It starts here"}.`],
  shoes: (s: Shirt): [string, string] => [`Worn for ${s.team}`, s.games === 1 ? "One game in these." : s.games ? `${s.games} games in these.` : "Still clean."],
};
