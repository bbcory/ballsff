/**
 * What the Legacy card on a career's home says (pure): how the vote would go today, what he has won, how far the career
 * records are at his pace, and what would still get him into the Hall of Fame. Numbers only, no players' names.
 */
import { RECORD_DEFS } from "@/lib/rebuild/records";
import type { CareerSport, FiledFact, SeasonLine } from "./contract";
import { footballStats } from "./box";
import { hofVote, legacyOf } from "./math";

/** The score the Legacy tab calls a strong case (legacy-tab.tsx). */
export const BAR = 74;

/** Real career records. Basketball: regular season, points as of Dec 16, 2026 (still being added to). */
const HOOPS: { k: string; label: string; v: number }[] = [
  { k: "pts", label: "Points", v: 43808 },
  { k: "reb", label: "Rebounds", v: 23924 },
  { k: "ast", label: "Assists", v: 15806 },
  { k: "stl", label: "Steals", v: 3265 },
  { k: "blk", label: "Blocks", v: 3830 },
];
const football = () =>
  RECORD_DEFS.filter((d) => d.scope === "career").flatMap((d) => {
    const k = Object.keys(footballStats({ [d.stat]: 1 }))[0];
    return k ? [{ k, label: d.label.replace(/, career$/, ""), v: d.real.v }] : [];
  });

export interface Chase { label: string; have: number; record: number; left: number; seasons?: number }
export interface LegacyCardView {
  score: number;
  /** The vote if he stopped today, in percent. */
  vote: number;
  short: number;
  won: { t: string; n: number }[];
  missing: string[];
  chases: Chase[];
}

/** Nothing until he has a season in the league. */
export function legacyCard(sport: CareerSport, facts: FiledFact[], lines: SeasonLine[]): LegacyCardView | null {
  const pro = lines.filter((l) => l.stage === "pro");
  if (!pro.length) return null;
  const { score } = legacyOf(facts, lines);
  const n = (k: string, v?: string) => facts.filter((f) => f.k === k && (v === undefined || f.v === v)).length;
  const honors = [
    { t: "Most valuable player", n: n("mvp"), worth: 18 },
    { t: "All-pro seasons", n: n("allpro"), worth: 7 },
    { t: "Titles", n: n("title", "pro"), worth: 10 },
    { t: "All-star seasons", n: n("allstar"), worth: 3 },
  ];
  const short = Math.max(0, BAR - score);
  const chases = (sport === "nba" ? HOOPS : football())
    .map((r): Chase => {
      const have = pro.reduce((s, l) => s + (l.stats[r.k] ?? 0), 0);
      const per = have / pro.length, left = Math.max(0, r.v - have);
      return { label: r.label, have: Math.round(have), record: r.v, left: Math.round(left), ...(left && per > 0 && left / per <= 30 ? { seasons: Math.ceil(left / per) } : {}) };
    })
    // (The ones he is really on: a quarterback's few rushing yards are no chase. Measured against his best, so a rookie has some too.)
    .filter((c, _, all) => c.have > 0 && c.have / c.record >= 0.35 * Math.max(...all.map((x) => x.have / x.record)))
    .sort((a, b) => b.have / b.record - a.have / a.record)
    .slice(0, 3);
  return {
    score,
    vote: hofVote(score, 1, 0.5).pct,
    short,
    won: honors.filter((h) => h.n).map(({ t, n: k }) => ({ t, n: k })),
    missing: short ? honors.filter((h) => !h.n).map((h) => `${h.t === "Titles" ? "A title" : h.t === "Most valuable player" ? "An MVP" : h.t === "All-pro seasons" ? "An all-pro season" : "An all-star season"}: +${h.worth}`) : [],
    chases,
  };
}
