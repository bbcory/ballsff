/**
 * What the Legacy card on a career's home says (pure): only what is within reach. A career record once he's past a third
 * of it; before that a season record he's near, the next round number, a first all-star season. Only the stats of his
 * position. What would make the Hall of Fame close, in deeds. Numbers only, no players' names.
 */
import { RECORD_DEFS } from "@/lib/rebuild/records";
import type { CareerPos, CareerSport, FiledFact, SeasonLine } from "./contract";
import { footballStats } from "./box";
import { eachTitleOnce, hofVote, legacyOf } from "./math";

/** The score the Legacy tab calls a strong case (legacy-tab.tsx). */
export const BAR = 74;

/** The stats that are his job, the first his main one. */
const HIS: Record<CareerPos, string[]> = {
  QB: ["pyd", "ptd"], RB: ["ryd", "rtd", "rec"], WR: ["recyd", "rec", "rectd"], TE: ["recyd", "rec", "rectd"],
  EDGE: ["sack", "tkl"], LB: ["tkl", "sack"], CB: ["dint", "tkl"], S: ["tkl", "dint"],
  PG: ["pts", "ast", "stl"], SG: ["pts", "ast", "stl"], SF: ["pts", "reb", "ast"], PF: ["pts", "reb", "blk"], C: ["reb", "pts", "blk"],
};
const NAME: Record<string, string> = {
  pyd: "passing yards", ptd: "passing TDs", ryd: "rushing yards", rtd: "rushing TDs", rec: "catches", recyd: "receiving yards", rectd: "receiving TDs",
  sack: "sacks", tkl: "tackles", dint: "interceptions", pts: "points", reb: "rebounds", ast: "assists", stl: "steals", blk: "blocks",
};
const ROUND: Record<string, number[]> = {
  pyd: [5000, 10000, 20000, 30000, 40000, 50000, 60000, 70000], ptd: [25, 50, 100, 200, 300, 400, 500], ryd: [1000, 3000, 5000, 8000, 10000, 12000, 15000],
  rtd: [10, 25, 50, 75, 100, 150], rec: [100, 250, 500, 750, 1000, 1250], recyd: [1000, 3000, 5000, 8000, 10000, 15000], rectd: [10, 25, 50, 75, 100],
  sack: [10, 25, 50, 100, 150], tkl: [100, 250, 500, 1000, 1500], dint: [5, 10, 25, 50], pts: [1000, 5000, 10000, 15000, 20000, 25000, 30000, 40000],
  reb: [500, 1000, 3000, 5000, 10000, 15000], ast: [500, 1000, 3000, 5000, 10000], stl: [100, 500, 1000, 2000], blk: [100, 500, 1000, 2000],
};
/** Real records. Basketball: regular season, career points as of Dec 16, 2026 (still being added to). */
const HOOPS: Record<string, { career: number; season: number }> = {
  pts: { career: 43808, season: 4029 }, reb: { career: 23924, season: 2149 }, ast: { career: 15806, season: 1164 },
  stl: { career: 3265, season: 301 }, blk: { career: 3830, season: 456 },
};
function record(sport: CareerSport, k: string, scope: "career" | "season"): number | undefined {
  if (sport === "nba") return HOOPS[k]?.[scope];
  return RECORD_DEFS.find((d) => d.scope === scope && Object.keys(footballStats({ [d.stat]: 1 }))[0] === k)?.real.v;
}

export interface Chase { label: string; have: number; goal: number; note: string }
export interface LegacyCardView {
  /** The vote if he stopped today, in percent. */
  vote: number;
  won: { t: string; n: number }[];
  chases: Chase[];
  /** What would make the Hall of Fame close, in deeds. */
  close?: string;
}

const num = (v: number) => Math.round(v).toLocaleString("en-US");
const WORD = ["", "one", "two", "three", "four", "five"];
/** The fewest big things that cover what's short: at most one MVP, one title, two all-pro and five all-star seasons. */
function deeds(short: number): string {
  if (short <= 0) return "";
  const kinds = [
    { worth: 18, max: 1, one: "one MVP", many: "MVPs" },
    { worth: 10, max: 1, one: "a title", many: "titles" },
    { worth: 7, max: 2, one: "one all-pro season", many: "all-pro seasons" },
    { worth: 3, max: 5, one: "one all-star season", many: "all-star seasons" },
  ];
  const got = kinds.map(() => 0);
  let left = short;
  while (left > 0) {
    const open = kinds.map((k, i) => i).filter((i) => got[i]! < kinds[i]!.max);
    if (!open.length) return "It will take years of big ones: MVPs, titles and all-star seasons.";
    // The biggest that doesn't overshoot, else the smallest that covers it.
    const i = open.find((x) => kinds[x]!.worth <= left) ?? open[open.length - 1]!;
    got[i]!++;
    left -= kinds[i]!.worth;
  }
  const parts = kinds.flatMap((k, i) => (got[i] ? [got[i] === 1 ? k.one : `${WORD[got[i]!]} ${k.many}`] : []));
  const said = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0]!;
  return `${said[0]!.toUpperCase()}${said.slice(1)} would make it close.`;
}

/** Nothing until he has a season in the league. */
export function legacyCard(sport: CareerSport, pos: CareerPos, facts: FiledFact[], lines: SeasonLine[], /** The Hall's room (ending.ts hallMood): the middle of it when not said. */ mood = 0.5, /** What this career's Hall asks on top (math.ts `hallMore`). */ more = 0): LegacyCardView | null {
  const pro = lines.filter((l) => l.stage === "pro");
  if (!pro.length) return null;
  const once = eachTitleOnce(facts), n = (k: string, v?: string) => once.filter((f) => f.k === k && (v === undefined || f.v === v)).length;
  const honors = [
    { t: "Most valuable player", n: n("mvp") },
    { t: "All-pro seasons", n: n("allpro") },
    { t: "Titles", n: n("title", "pro") },
    { t: "All-star seasons", n: n("allstar") },
  ];
  const big: Chase[] = [], season: Chase[] = [], round: (Chase & { near: number })[] = [];
  for (const k of HIS[pos]) {
    const have = pro.reduce((s, l) => s + (l.stats[k] ?? 0), 0);
    if (!have) continue;
    const name = NAME[k]!, all = record(sport, k, "career");
    if (all && have >= all / 3) big.push({ label: `Career ${name}`, have, goal: all, note: have >= all ? "The record is yours" : `${num(all - have)} to the record` });
    const best = Math.max(...pro.map((l) => l.stats[k] ?? 0)), one = record(sport, k, "season");
    if (one && best >= one * 0.7) season.push({ label: `${name[0]!.toUpperCase()}${name.slice(1)} in a season`, have: best, goal: one, note: best >= one ? "You hold the season mark" : `Your best is ${num(one - best)} short of the record` });
    const next = ROUND[k]!.find((x) => x > have);
    // (Within about two seasons at his pace, or it isn't within reach.)
    if (next && next - have <= (have / pro.length) * 2) round.push({ label: `${num(next)} career ${name}`, have, goal: next, note: `${num(next - have)} to go`, near: have / next });
  }
  const chases: Chase[] = [...big, ...season, ...round.sort((a, b) => b.near - a.near).map(({ near: _, ...c }) => c)].slice(0, 3);
  if (!n("allstar") && chases.length < 3) chases.push({ label: "Your first all-star season", have: 0, goal: 1, note: "Not there yet" });
  const { score } = legacyOf(facts, lines);
  // (A man who has retired is chasing nothing: what he won and how the vote looks are all that's left to say.)
  const done = facts.some((f) => f.k === "retire");
  const close = done ? "" : deeds(BAR + more - score);
  return { vote: hofVote(score - more, 1, mood).pct, won: honors.filter((h) => h.n), chases: done ? [] : chases, ...(close ? { close } : {}) };
}
