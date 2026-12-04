/**
 * The BB Prospect Grade (pure), version 2. One score per prospect from four parts, each
 * 0–100 against the class at his position group:
 *   Outlook     where the outside board has him, else the research tier, else a neutral 55
 *   Production  his season numbers against the class (the columns that matter for the position)
 *   On-field    how well he played snap for snap (from charting, behind the scenes; shown as a bar only)
 *   Age         younger and earlier in his career is better
 *
 * Version 2 weights come from a test on the 2019–2023 draft classes (1,263 drafted players,
 * src/lib/prospect-data/past-classes.ts; how each part alone lined up with what the player
 * became, as a rank correlation where 1 is perfect and 0 is no link):
 *   pre-draft outside rank 0.54 · age 0.29 · last-season production 0.20
 *   production by position: RB 0.43, TE 0.32, LB 0.29, QB 0.18, DL 0.15, WR 0.15, DB 0.11
 * The best blend was about 70–80% outlook, 20% age and little production, except at RB and
 * LB where production earned its place. So v2 moved weight from production to outlook and
 * age everywhere but RB and LB. On-field (charting) could not be tested: college charting
 * for past classes is not loaded, so it keeps a moderate, reasoned weight. Limits of the
 * test: only drafted players, and the past "outside rank" is the final pre-draft one, which
 * knows more than a board does months out. Re-run when another class has played two seasons.
 *
 * Letters are relative to the class (the top 1.5% are A+, and so on), so a letter means the
 * same thing every year. BB rank is simply the order by score.
 */
import { percentile, type Tier } from "./prospect-profile";
import { statNumber, type StatLine } from "./prospects";

export const GRADE_VERSION = 2;
export type Weights = { outlook: number; production: number; onField: number; age: number };
export const WEIGHTS: Weights = { outlook: 0.5, production: 0.1, onField: 0.2, age: 0.2 };
/** Positions where last-season production predicted the pro career well enough to count for more. */
const GROUP_WEIGHTS: Record<string, Weights> = {
  RB: { outlook: 0.5, production: 0.2, onField: 0.2, age: 0.1 },
  LB: { outlook: 0.5, production: 0.2, onField: 0.2, age: 0.1 },
};
export const weightsFor = (group: string): Weights => GROUP_WEIGHTS[group] ?? WEIGHTS;

export interface GradeInput {
  id: string; group: string;
  season: StatLine | null;
  charting: Record<string, number> | null;
  classYear: string; age: string;
  boardRank: number | null; tier: Tier | null;
}
export interface Grade {
  score: number; letter: string; rank: number; posRank: number; of: number;
  parts: { outlook: number; production: number | null; onField: number | null; age: number };
}

/** The columns that say how productive a player was, by position group (first match of each name). */
const PRODUCTION: Record<string, string[]> = {
  QB: ["YDS", "TD", "RTG"], RB: ["YDS", "TD", "AVG"], WR: ["YDS", "TD", "REC"], TE: ["YDS", "REC", "TD"],
  DL: ["TFL", "SACK", "SACKS", "TOT"], EDGE: ["SACK", "SACKS", "TFL", "TOT"], LB: ["TOT", "TFL", "SACK", "SACKS"], DB: ["PD", "INT", "TOT"], OL: [],
};
/** The charting columns that say how well he played, by group. */
export const ONFIELD_KEYS: Record<string, string[]> = {
  QB: ["pass_grades_pass", "pass_grades_offense"], RB: ["rush_grades_offense", "rush_grades_run", "rush_elusive_rating"], WR: ["rec_grades_offense", "rec_grades_pass_route", "rec_yprr"], TE: ["rec_grades_offense", "rec_yprr"],
  OL: ["pblk_grades_pass_block", "rblk_grades_run_block"], DL: ["prsh_grades_pass_rush_defense", "rdef_grades_run_defense"], EDGE: ["prsh_grades_pass_rush_defense", "rdef_grades_run_defense"],
  LB: ["rdef_grades_run_defense", "cov_grades_coverage_defense"], DB: ["cov_grades_coverage_defense", "rdef_grades_run_defense"],
};
export const GRADE_CHARTING_KEYS = [...new Set(Object.values(ONFIELD_KEYS).flat())];

const TIER_SCORE: Record<Tier, number | null> = { generational: 100, blue_chip: 92, first_round: 84, day_two: 68, day_three: 52, unknown: null };
/** Outside opinion as a score: board rank first (No. 1 = 100, No. 50 about 70), else the research tier, else neutral. */
export function outlookScore(boardRank: number | null, tier: Tier | null): number {
  if (boardRank != null && boardRank > 0) return Math.max(40, Math.round((100 - (boardRank - 1) * 0.6) * 10) / 10);
  return (tier ? TIER_SCORE[tier] : null) ?? 55;
}
export function ageScore(classYear: string, age: string): number {
  const a = Number(age);
  if (a >= 17 && a <= 30) return a <= 20 ? 100 : a === 21 ? 78 : a === 22 ? 55 : a === 23 ? 35 : 20;
  const c = classYear.toLowerCase();
  return /soph/.test(c) ? 95 : /jun|jr/.test(c) ? 80 : /sen|sr/.test(c) ? 50 : /grad/.test(c) ? 30 : 60;
}

const LETTERS: [number, string][] = [[0.015, "A+"], [0.05, "A"], [0.1, "A-"], [0.2, "B+"], [0.35, "B"], [0.5, "B-"], [0.68, "C+"], [0.84, "C"], [0.94, "C-"], [1, "D"]];
/** The letter for a place in the class (0 = best). */
export function letterAt(place: number, of: number): string {
  const share = of <= 1 ? 0 : place / of;
  return LETTERS.find(([cut]) => share < cut)?.[1] ?? "D";
}

export function gradeClass(inputs: GradeInput[]): Map<string, Grade> {
  const byGroup = new Map<string, GradeInput[]>();
  for (const p of inputs) (byGroup.get(p.group) ?? byGroup.set(p.group, []).get(p.group)!).push(p);
  const stat = (s: StatLine | null, label: string) => { const i = s ? s.labels.findIndex((l) => l.toUpperCase() === label) : -1; return i >= 0 ? statNumber(s!.values[i]) : null; };
  const scored: { p: GradeInput; score: number; parts: Grade["parts"] }[] = [];
  for (const [group, list] of byGroup) {
    const prodCols = (PRODUCTION[group] ?? []).map((label) => ({ label, all: list.map((x) => stat(x.season, label)).filter((v): v is number => v != null) }));
    const fieldCols = (ONFIELD_KEYS[group] ?? []).map((key) => ({ key, all: list.map((x) => x.charting?.[key]).filter((v): v is number => typeof v === "number") }));
    for (const p of list) {
      const prod: number[] = [];
      const seen = new Set<string>();
      for (const c of prodCols) {
        const name = c.label === "SACKS" ? "SACK" : c.label;
        const v = stat(p.season, c.label);
        const pct = v == null || seen.has(name) ? null : percentile(v, c.all);
        if (pct != null) { prod.push(pct * 100); seen.add(name); }
      }
      const field = fieldCols.map((c) => (typeof p.charting?.[c.key] === "number" ? percentile(p.charting[c.key]!, c.all) : null)).filter((x): x is number => x != null).map((x) => x * 100);
      const production = prod.length ? Math.round((prod.reduce((a, b) => a + b, 0) / prod.length) * 10) / 10 : null;
      const onField = field.length ? Math.round((field.reduce((a, b) => a + b, 0) / field.length) * 10) / 10 : null;
      const outlook = outlookScore(p.boardRank, p.tier), age = ageScore(p.classYear, p.age);
      // Nothing of our own to judge him on and no outside opinion either: no grade.
      if (production == null && onField == null && p.boardRank == null && (!p.tier || p.tier === "unknown")) continue;
      // A missing part of our own leans on the other, then on the outlook: it is never counted as zero.
      const own = production != null && onField != null ? null : production ?? onField ?? outlook;
      const w = weightsFor(group);
      const score = w.outlook * outlook + w.production * (production ?? own!) + w.onField * (onField ?? own!) + w.age * age;
      scored.push({ p, score: Math.round(score * 10) / 10, parts: { outlook, production, onField, age } });
    }
  }
  scored.sort((a, b) => b.score - a.score || (a.p.boardRank ?? 9999) - (b.p.boardRank ?? 9999) || a.p.id.localeCompare(b.p.id));
  const out = new Map<string, Grade>();
  const posCount = new Map<string, number>();
  scored.forEach((s, i) => {
    const posRank = (posCount.get(s.p.group) ?? 0) + 1;
    posCount.set(s.p.group, posRank);
    out.set(s.p.id, { score: s.score, letter: letterAt(i, scored.length), rank: i + 1, posRank, of: scored.length, parts: s.parts });
  });
  return out;
}
