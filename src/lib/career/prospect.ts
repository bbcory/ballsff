/**
 * Career, new careers of the arcade look: nobody picks what kind of prospect he is (Cory, Dec 28, 2026: BB Players/CAREER-LEAGUE.md 7). Everybody starts in the
 * same place (`OPEN`, each sport's own values in its world/hs.ts), his high school games move his stars, and after the last one he is given a name for it, in the
 * words of the four backgrounds there used to be. It can change once a college season, by where the boards have him. Older careers keep the background they were
 * made with and never come here. Pure.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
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
  /** New offers rule only (below): what he did by the box score (`didOf`), whether they won, and how much better the other side was. */
  did?: number;
  /** Nobody played it: the box score says most of it. */
  sim?: boolean;
  won?: boolean;
  opp?: number;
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
  const why = id === "bluechip" && nights.length > 2 ? "Big night after big night." : WHY[id];
  return `${PROSPECT[id]}: ${why} You're a ${star} now.`;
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

// ---------------------------------------------------------------- school offers, the new rule (Cory, Dec 30, 2026: CAREER-OFFERS-CONTRACTS.md section 2)

/** On (Cory's words, Dec 30): what a game did counts as much as the thumb, five games, and as many as 28 offers. Never in the old look. */
export const OFFERS_NEW = { on: true };
export const offersNew = (): boolean => OFFERS_NEW.on && arcadeOn();

/** Offers after the last game, by his stars. */
export const OFFERS_BIG = [0, 0, 2, 6, 16, 28] as const;
/** How many of them have come after `played` of `games`: the board moves every week. */
/** How far a full season's number scatters around OFFERS_BIG, [fewer, more], by stars: a five-star gets 20 to 35, a four-star 10 to 20. */
const OFFER_SPREAD = [[0, 0], [0, 0], [0, 0], [2, 2], [6, 4], [8, 7]] as const;
/** What an ordinary season for that rating is worth, so a better one scatters up and a thinner one down. */
const USUAL = [0, 0, -0.3, 0.3, 0.9, 1.4] as const;
/** -1…1: most of it is the year he came out (how many schools need his position, `roll` 0…1), the rest how good the season really was. */
export function offerSwing(stars: number, nights: readonly Night[], roll: number): number {
  const mean = nights.length ? nights.reduce((a, n) => a + worth(n), 0) / nights.length : 0;
  const how = Math.max(-1, Math.min(1, (mean - USUAL[Math.max(2, Math.min(5, stars))]!) / 0.35));
  return Math.max(-1, Math.min(1, 0.8 * (roll * 2 - 1) + 0.3 * how));
}
export function offersBy(stars: number, played: number, games: number, swing = 0): number {
  if (!played) return 0;
  const n = Math.max(2, Math.min(5, stars)), [less, more] = OFFER_SPREAD[n]!;
  return Math.round((OFFERS_BIG[n]! + swing * (swing < 0 ? less : more)) * (0.25 + 0.75 * Math.min(1, played / Math.max(1, games))));
}

/** An ordinary high school night in yardage-like points, and how far a big one lies above it (60 simmed games a spot, Dec 30, 2026). Basketball: points, boards and passes. */
const DONE: Partial<Record<CareerPos, [number, number]>> = { QB: [257, 170], RB: [160, 100], WR: [115, 80], TE: [82, 60], LB: [115, 60], EDGE: [90, 55], CB: [45, 55], S: [65, 55] };
/** What he did, by the box score: -1 nothing, 0 ordinary, 2 the best night anybody has. */
export function didOf(sport: CareerSport, pos: CareerPos, s: Record<string, number>): number {
  const v = (k: string) => s[k] ?? 0;
  const [par, far] = sport === "nba" ? [22, 10] : DONE[pos] ?? [115, 70];
  const got =
    sport === "nba"
      ? v("pts") + v("reb") + 1.5 * v("ast") + 2 * (v("stl") + v("blk")) - v("tov")
      : v("pyd") + v("ryd") + v("recyd") + (pos === "WR" || pos === "TE" ? 10 * v("rec") : 0) + 60 * (v("ptd") + v("rtd") + v("rectd")) + 100 * v("dtd") - 80 * (v("int") + v("fum")) - 30 * v("drop") + 10 * v("tkl") + 20 * v("tfl") + 40 * v("sack") + 8 * v("prs") + 20 * v("pd") + 80 * v("dint") + 60 * v("ff") - 10 * v("allow");
  return Math.round(Math.max(-1, Math.min(2, (got - par) / far)) * 1000) / 1000;
}

/** One night, thumb and box score together. A man who played it himself is judged a little on each; a simmed night has the box score and the grade. */
const worth = (n: Night): number => (n.sim ? 0.1 * n.q + 0.5 * (n.did ?? 0) : 0.45 * n.q + 0.55 * (n.did ?? 0)) + (n.won ? 0.1 : -0.05) + Math.max(-0.1, Math.min(0.15, (n.opp ?? 0) / 60));
/** His stars from every night so far. From the third on, the worst one is forgiven. */
export function starsOver(nights: readonly Night[]): number {
  const all = nights.map(worth).sort((a, b) => b - a), list = all.length >= 3 ? all.slice(0, -1) : all;
  if (!list.length) return 2.3;
  // (Two nights say less than five: what they add or take is held back a little until there are more.)
  const sure = Math.min(1, 0.7 + 0.1 * all.length), mean = list.reduce((a, b) => a + b, 0) / list.length;
  return Math.round(Math.max(2, Math.min(5, 2.9 + 1.6 * mean * sure)) * 10) / 10;
}
