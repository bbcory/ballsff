/**
 * Career, new careers of the arcade look: nobody picks what kind of prospect he is (Cory, Dec 28, 2026: BB Players/CAREER-LEAGUE.md 7). Everybody starts in the
 * same place (`OPEN`, each sport's own values in its world/hs.ts), his high school games move his stars, and after the last one he is given a name for it, in the
 * words of the four backgrounds there used to be. It can change once a college season, by where the boards have him. Older careers keep the background they were
 * made with and never come here. Pure.
 */
import type { CareerPos, CareerSport, GameResult, GrowthTable } from "./contract";
import { handOf } from "./form";

/** The background of somebody who has none: a name some people around here know, on nobody's list. */
export const OPEN = "open";
export type ProspectId = "bluechip" | "smalltown" | "latebloomer" | "coachkid" | typeof OPEN;
export const PROSPECT: Record<ProspectId, string> = { bluechip: "Blue chip", latebloomer: "Late riser", coachkid: "Coach's favorite", smalltown: "Under the radar", [OPEN]: "Solid prospect" };

/** A night of high school: how far over or under an ordinary one (-1 a lazy thumb, 0 ordinary, 1 a good one), and whether he saw everything and gave nothing away. */
export interface Night {
  q: number;
  clean: boolean;
  /** His grade that night, and the offers he had going into it (camps apart). Careers made from Dec 28, 2026 on (`scouts`): the line at the end tells both nights, and a D or an F brings no new offer. */
  g?: number;
  had?: number;
}
/** What the world keeps of it: his nights, and the name he has (none before his last high school game). */
export interface Prospect { nights: Night[]; id?: ProspectId }

/** An ordinary grade by hand, and simmed at each position (24 first nights each, Dec 28, 2026); and how far they lie apart from one night to the next. */
const BY_HAND: Record<CareerSport, number> = { nba: 66, nfl: 70 };
const SIMMED: Partial<Record<CareerPos, number>> = { PG: 68, SG: 67, SF: 71, PF: 77, C: 67, QB: 65, RB: 69, WR: 58, TE: 62, LB: 67, EDGE: 67, CB: 65, S: 67 };
const SPREAD: Record<CareerSport, number> = { nba: 13, nfl: 10 };
/**
 * A big man's thumb shows less in what is asked of him than a guard's (in scripted high school nights a center's lazy and good ones lie 0.7 of their own swing apart, a point
 * guard's 1.9), so what he made of his shots counts with it, and the sum is stretched until a good thumb gets about as much out of a night as a point guard's (Dec 28, 2026).
 * Only a night with a box score of its own.
 */
const BIG = { made: 6, own: 0.2, stretch: 2.5, off: 0.3, top: 1.3 };
const bigNight = (s: Record<string, number>, q: number): number => {
  const made = ((s["fgm"] ?? 0) + 1) / ((s["fga"] ?? 0) + 2) - 0.5, own = Math.min(3, s["ast"] ?? 0) + Math.min(2, s["stl"] ?? 0);
  return Math.max(-BIG.top, Math.min(BIG.top, BIG.stretch * (q + BIG.made * made + BIG.own * own) - BIG.off));
};
/** What the grade says: next to what his thumb did a little (the luck of a night), and all there is of a simmed one. */
const LUCK = 0.15, ALONE = 0.45;
const HUGE = 0.55, GOOD = 0.15, BETTER = 0.35, QUIET = -0.25;

const clean = (sport: CareerSport, pos: string, s: Record<string, number>): boolean => {
  const v = (k: string) => s[k] ?? 0;
  if (sport === "nba") return v("ast") >= 5 && v("tov") * 3 <= v("ast");
  if (v("fum") || v("drop") || v("int")) return false;
  if (pos === "QB") return v("att") >= 10 && v("cmp") / v("att") >= 0.66;
  if (pos === "RB") return v("car") >= 6 && v("ryd") / v("car") >= 5;
  if (pos === "WR" || pos === "TE") return v("tgt") >= 3 && v("rec") / v("tgt") >= 0.75;
  return v("tkl") >= 5 && !v("allow");
};
/** Grades alone lie too close together to tell a great night from a plain one: how he played it himself (form.ts) counts first, as for his overall. */
export function nightOf(sport: CareerSport, pos: CareerPos, r: Pick<GameResult, "grade" | "mode" | "stats" | "hand">, rule: GrowthTable["hand"]): Night {
  const far = (par: number) => Math.max(-2, Math.min(2, (r.grade - par) / SPREAD[sport]));
  const h = handOf({ pos }, r, rule), alone = ALONE * far(h === null ? (SIMMED[pos] ?? 66) : BY_HAND[sport]);
  // (A game he left after a few plays says little about his thumb.)
  const sure = h === null ? 0 : Math.min(1, r.hand!.n / (rule!.full / 2));
  const seen = (h ?? 0.5) * 2 - 1 + LUCK * far(BY_HAND[sport]);
  const big = sport === "nba" && (pos === "PF" || pos === "C") && r.stats["fga"] !== undefined;
  const q = sure * (big && h !== null ? bigNight(r.stats, seen) : seen) + (1 - sure) * alone;
  return { q: Math.round(q * 1000) / 1000, clean: clean(sport, pos, r.stats) };
}

/** What a night does to his stars: two ordinary ones make three, two good ones four, two great ones five, two poor ones leave him at two. */
export const starsFrom = (n: Night): number => Math.max(-0.6, Math.min(1.5, 0.41 + n.q * 1.075));
/** How many schools have offered after his last high school game, by his stars. Half of them call after the first. */
export const OFFERS = [0, 0, 2, 4, 7, 14] as const;

/** The name his high school games give him. */
export function nameOf(nights: readonly Night[], stars: number): ProspectId {
  const first = nights[0]?.q ?? 0, last = nights.at(-1)?.q ?? 0, mean = nights.reduce((n, x) => n + x.q, 0) / Math.max(1, nights.length);
  if (stars >= 4 && nights.every((x) => x.q >= HUGE)) return "bluechip";
  if (stars < 3 || mean < QUIET) return "smalltown";
  if (nights.length > 1 && nights.every((x) => x.clean)) return "coachkid";
  if (first >= -0.1 && last >= GOOD && last - first >= BETTER) return "latebloomer";
  return stars >= 5 ? "bluechip" : OPEN;
}
const COUNT = ["", "one", "two", "three", "four", "five"];
/** As the letter on the page has it (bits.tsx): under 45 is a D or an F, 63 and up a B- or better. */
const POOR = 45, FINE = 63;
export const poorNight = (n: Night | undefined): boolean => n?.g !== undefined && n.g < POOR;
const fineNight = (n: Night | undefined): boolean => n?.g !== undefined && n.g >= FINE;
const WHY: Record<ProspectId, string> = {
  bluechip: "Two big nights.",
  latebloomer: "Good, then better.",
  coachkid: "You saw everything and gave nothing away.",
  smalltown: "Nobody wrote much down.",
  [OPEN]: "The scouts wrote your name down.",
};
/**
 * Said once, with the last game's result: "Blue chip: Two big nights. You're a five-star now." When the two nights were nothing alike it says so instead, so an F next to
 * three stars reads as what it is. `was`: his stars going into the last night.
 */
export function nameLine(id: ProspectId, stars: number, nights: readonly Night[] = [], was = stars): string {
  const first = nights[0], last = nights.at(-1), star = `${COUNT[stars]}-star`;
  if (nights.length > 1 && fineNight(first) && poorNight(last)) return `${PROSPECT[id]}: One good night, one bad one. You're ${was === stars ? `still a ${star}` : `a ${star} now`}.`;
  if (nights.length > 1 && poorNight(first) && fineNight(last)) return `${PROSPECT[id]}: You bounced back. You're a ${star} now.`;
  return `${PROSPECT[id]}: ${WHY[id]} You're a ${star} now.`;
}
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
