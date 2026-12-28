/**
 * Career, new careers of the arcade look: nobody picks what kind of prospect he is (Cory, Dec 28, 2026: BB Players/CAREER-LEAGUE.md 7). Everybody starts in the
 * same place (`OPEN`, each sport's own values in its world/hs.ts), his high school games move his stars, and after the last one he is given a name for it, in the
 * words of the four backgrounds there used to be. It can change once a college season, by where the boards have him. Older careers keep the background they were
 * made with and never come here. Pure.
 */
import type { CareerSport, GameResult } from "./contract";

/** The background of somebody who has none: a name some people around here know, on nobody's list. */
export const OPEN = "open";
export type ProspectId = "bluechip" | "smalltown" | "latebloomer" | "coachkid" | typeof OPEN;
export const PROSPECT: Record<ProspectId, string> = { bluechip: "Blue chip", latebloomer: "Late riser", coachkid: "Coach's favorite", smalltown: "Under the radar", [OPEN]: "Solid prospect" };

/** A night of high school: how far over or under an ordinary one, and whether he saw everything and gave nothing away. */
export interface Night { q: number; clean: boolean }
/** What the world keeps of it: his nights, and the name he has (none before his last high school game). */
export interface Prospect { nights: Night[]; id?: ProspectId }

/** An ordinary night's grade: simmed, and played by hand. */
const PAR: Record<CareerSport, readonly [sim: number, hand: number]> = { nba: [69, 66], nfl: [65, 70] };
const HUGE = 10, GOOD = 5, BETTER = 6, QUIET = -4;

const clean = (sport: CareerSport, pos: string, s: Record<string, number>): boolean => {
  const v = (k: string) => s[k] ?? 0;
  if (sport === "nba") return v("ast") >= 5 && v("tov") * 3 <= v("ast");
  if (v("fum") || v("drop") || v("int")) return false;
  if (pos === "QB") return v("att") >= 10 && v("cmp") / v("att") >= 0.66;
  if (pos === "RB") return v("car") >= 6 && v("ryd") / v("car") >= 5;
  if (pos === "WR" || pos === "TE") return v("tgt") >= 3 && v("rec") / v("tgt") >= 0.75;
  return v("tkl") >= 5 && !v("allow");
};
export const nightOf = (sport: CareerSport, pos: string, r: Pick<GameResult, "grade" | "mode" | "stats">): Night => ({ q: r.grade - PAR[sport][r.mode === "sim" ? 0 : 1], clean: clean(sport, pos, r.stats) });

/** What a night does to his stars. An ordinary one gets him seen; two huge ones make five out of nothing; a poor one costs a little. `up`: what his overall went up. */
export const starsFrom = (n: Night, up = 0): number => Math.max(-0.4, Math.min(1.3, 0.35 + n.q * 0.052)) + Math.min(3, Math.max(0, up)) * 0.05;

/** The name his high school games give him. */
export function nameOf(nights: readonly Night[], stars: number): ProspectId {
  const first = nights[0]?.q ?? 0, last = nights.at(-1)?.q ?? 0, mean = nights.reduce((n, x) => n + x.q, 0) / Math.max(1, nights.length);
  if (stars >= 4 && nights.every((x) => x.q >= HUGE)) return "bluechip";
  if (stars < 3 || mean < QUIET) return "smalltown";
  if (nights.length > 1 && nights.every((x) => x.clean)) return "coachkid";
  return first >= -2 && last >= GOOD && last - first >= BETTER ? "latebloomer" : OPEN;
}
const COUNT = ["", "one", "two", "three", "four", "five"];
const WHY: Record<ProspectId, string> = {
  bluechip: "Two big nights.",
  latebloomer: "Good, then better.",
  coachkid: "You saw everything and gave nothing away.",
  smalltown: "Nobody wrote much down.",
  [OPEN]: "The scouts wrote your name down.",
};
/** Said once, with the last game's result: "Blue chip: Two big nights. You're a five-star now." */
export const nameLine = (id: ProspectId, stars: number): string => `${PROSPECT[id]}: ${WHY[id]} You're a ${COUNT[stars]}-star now.`;
/** How many more people follow him once the stars are out. */
export const fansFor = (stars: number): number => [1, 1, 1, 1.6, 4, 10][stars] ?? 1;

const FADE = 20;
/** What his stars are worth to the first mock drafts of his first college season, in points of overall. Gone after `FADE` games: from there he is what he plays. */
export const heardOf = (stars: number, games: number): number => (([0, 0, 0, 2, 9, 15][stars] ?? 0) * Math.max(0, FADE - games)) / FADE;

/** The end of a college season: what the boards' last word makes of him. Null: he stays what he was. */
export function nameAfterCollege(was: ProspectId, pick: number | null, sport: CareerSport): { id: ProspectId; line: string } | null {
  const [round1, early] = sport === "nfl" ? [32, 100] : [30, 45];
  const to = (id: ProspectId, line: string) => (id === was ? null : { id, line: `${PROSPECT[id]}: ${line}` });
  if (pick === null) return to("smalltown", "No board has you getting picked.");
  if (pick <= 10) return was === "smalltown" ? to("latebloomer", `Nobody had you in high school. The boards have you No. ${pick}.`) : to("bluechip", `The boards have you No. ${pick}.`);
  if (was === "smalltown") return pick > early ? null : to("latebloomer", `Nobody had you in high school. The boards have you around No. ${pick}.`);
  return was === "bluechip" && pick > round1 ? to(OPEN, `The boards have you around No. ${pick}. The top is a way off.`) : null;
}
