/**
 * Rebuild MLB — words and numbers for the screens: stat formats, play-by-play sentences, leaders,
 * contract lines, what a player's true talent should produce. Pure; screens write no baseball copy of
 * their own beyond labels.
 */
import type { Play } from "./engine";
import { arbYearOf, fmtMoney, salaryIn, yearsLeft } from "./money";
import { ageIn, batterRates, mphOf, pitcherRa9 } from "./ratings";
import { serviceYears } from "./roster";
import { RULES } from "./rules";
import type { MlbSave } from "./season";
import { B, PI, isPitcherPos, type BatLine, type MPlayer, type PitLine } from "./types";

const three = (x: number) => (Number.isFinite(x) ? x : 0).toFixed(3).replace(/^0/, "");
export const avgOf = (b: ArrayLike<number>) => three((b[B.h] as number) / Math.max(1, b[B.ab] as number));
const obpN = (b: ArrayLike<number>) => ((b[B.h] as number) + (b[B.bb] as number) + (b[B.hbp] as number)) / Math.max(1, (b[B.ab] as number) + (b[B.bb] as number) + (b[B.hbp] as number) + (b[B.sf] as number));
const slgN = (b: ArrayLike<number>) => ((b[B.h] as number) + (b[B.d] as number) + 2 * (b[B.t] as number) + 3 * (b[B.hr] as number)) / Math.max(1, b[B.ab] as number);
export const obpOf = (b: ArrayLike<number>) => three(obpN(b));
export const slgOf = (b: ArrayLike<number>) => three(slgN(b));
export const opsN = (b: ArrayLike<number>) => obpN(b) + slgN(b);
export const opsOf = (b: ArrayLike<number>) => three(opsN(b));
export const ipOf = (outs: number) => `${Math.floor(outs / 3)}.${outs % 3}`;
export const eraN = (p: ArrayLike<number>) => ((p[PI.er] as number) * 27) / Math.max(1, p[PI.outs] as number);
export const eraOf = (p: ArrayLike<number>) => ((p[PI.outs] as number) > 0 ? eraN(p).toFixed(2) : "–");
export const whipN = (p: ArrayLike<number>) => (((p[PI.h] as number) + (p[PI.bb] as number)) * 3) / Math.max(1, p[PI.outs] as number);

/** One line for a player's season: ".281/.352/.470, 24 HR" or "12-6, 3.21 ERA, 188 K". */
export function seasonText(save: MlbSave, p: MPlayer): string {
  if (isPitcherPos(p.p)) {
    const l = save.pit[p.id];
    if (!l || !l[PI.g]) return "";
    return p.p === "SP" ? `${l[PI.w]}-${l[PI.l]}, ${eraOf(l)} ERA, ${l[PI.k]} K` : `${eraOf(l)} ERA, ${ipOf(l[PI.outs])} IP${l[PI.sv] ? `, ${l[PI.sv]} SV` : ""}`;
  }
  const b = save.bat[p.id];
  if (!b || !b[B.pa]) return "";
  return `${avgOf(b)}/${obpOf(b)}/${slgOf(b)}, ${b[B.hr]} HR`;
}
export const lineText = (b?: BatLine, p?: PitLine): string => (p && p[PI.outs] ? `${p[PI.w]}-${p[PI.l]}, ${eraOf(p)} ERA, ${ipOf(p[PI.outs])} IP, ${p[PI.k]} K` : b ? `${avgOf(b)}/${obpOf(b)}/${slgOf(b)}, ${b[B.hr]} HR, ${b[B.sb]} SB` : "");

/** What his ratings say he should hit against average pitching. */
export function talentSlash(save: MlbSave, p: MPlayer): { avg: string; obp: string; slg: string } | null {
  if (!p.h || isPitcherPos(p.p)) return null;
  const e = save.env;
  const r = batterRates(p.h, e);
  const contact = 1 - r.k - r.bb - e.hbp;
  const hr = contact * r.hrc;
  const other = (contact - hr) * r.babip;
  const x = other * r.xbh;
  const ab = 1 - r.bb - e.hbp - 0.007;
  const h = hr + other;
  return { avg: three(h / ab), obp: three(h + r.bb + e.hbp), slg: three((other - x + x * (1 - r.tri) * 2 + x * r.tri * 3 + hr * 4) / ab) };
}
/** The ERA his ratings say he should have against average hitters. */
export const talentEra = (save: MlbSave, p: MPlayer) => (p.pt ? (pitcherRa9(p.pt, save.env) * 0.925).toFixed(2) : "");

export const ageOf = (save: MlbSave, p: MPlayer) => Math.floor(ageIn(p.bd, save.season));
export const lastName = (n: string) => {
  const parts = n.trim().split(/\s+/).filter((w) => !/^(jr\.?|sr\.?|ii|iii|iv)$/i.test(w));
  return parts.length > 1 ? parts.slice(1).join(" ") : (parts[0] ?? n);
};
/** "J. Rodriguez". */
export const shortName = (n: string) => (n.includes(" ") ? `${n[0]}. ${lastName(n)}` : n);

export const HIT_LABEL = ["Contact", "Gap power", "Home-run power", "Eye", "Avoids strikeouts", "Speed", "Base stealing", "Glove", "Arm"] as const;
export const PIT_LABEL = ["Stuff", "Control", "Keeps it in the park", "Ground balls", "Stamina", "Velocity"] as const;
export const HIT_KEY = ["con", "gap", "pow", "eye", "avk", "spd", "stl", "fld", "arm"] as const;
export const PIT_KEY = ["stf", "ctl", "mov", "gb", "sta", "vel"] as const;
export const veloText = (vel: number) => `${mphOf(vel).toFixed(1)} mph`;

/** "$12.5M in 2027 · 3 more years" with what kind of deal it is. */
export function contractText(save: MlbSave, p: MPlayer): string {
  if (p.t === -1) return "Free agent";
  if (!p.r40) return "Minor-league contract";
  const s = fmtMoney(salaryIn(p, save.season));
  if (p.c?.k === "deal") {
    const more = yearsLeft(p, save.season);
    return more ? `${s} · ${more} more year${more === 1 ? "" : "s"}` : `${s} · deal ends this year`;
  }
  if (p.c?.k === "arb") return `${s} · arbitration`;
  return `${s} · club control`;
}
/** Service time and what it means next. */
export function serviceText(save: MlbSave, p: MPlayer): string {
  const y = Math.floor(p.sv / RULES.serviceYear);
  const d = p.sv % RULES.serviceYear;
  const sy = serviceYears(p);
  const next = sy >= RULES.freeAgencyYears ? "past six years, a free agent when his deal ends" : sy >= RULES.arbitrationYears || arbYearOf(save, p) > 0 ? `arbitration now, free agency in ${Math.max(1, Math.ceil(RULES.freeAgencyYears - sy))} year${Math.ceil(RULES.freeAgencyYears - sy) > 1 ? "s" : ""}` : `arbitration in ${Math.max(1, Math.ceil(RULES.arbitrationYears - sy))} year${Math.ceil(RULES.arbitrationYears - sy) > 1 ? "s" : ""}`;
  return `${y} year${y === 1 ? "" : "s"}, ${d} days of service: ${next}`;
}
export const optionText = (p: MPlayer, season: number) => (!p.r40 ? "" : serviceYears(p) >= RULES.consentYears ? "Can't be sent down without his consent" : p.opt > 0 ? `${p.opt} option year${p.opt === 1 ? "" : "s"} left` : p.optY === season ? "Last option year in use" : "Out of options");

// ---------------------------------------------------------------- play by play

const WAYS: Record<string, string[]> = {
  K: ["strikes out", "goes down swinging", "is called out on strikes"],
  GO: ["grounds out", "is thrown out at first", "bounces one to the infield for an out"],
  FO: ["flies out", "is caught in the outfield"],
  LO: ["lines out"],
  PO: ["pops out"],
  "1B": ["singles", "drops one in for a single", "lines a single"],
  "2B": ["doubles", "drives one into the gap for a double"],
  "3B": ["triples"],
  HR: ["homers"],
  BB: ["walks", "draws a walk"],
  IBB: ["is walked intentionally"],
  HBP: ["is hit by a pitch"],
  E: ["reaches on an error"],
  DP: ["grounds into a double play"],
  FC: ["reaches on a fielder's choice"],
  SF: ["hits a sacrifice fly"],
  SH: ["drops a sacrifice bunt"],
};
/** One play as a sentence. */
export function playText(save: MlbSave, nameOf: (id: string) => string, pl: Play, i = 0): string {
  const [, , b, p, code, , , runs, , , extra] = pl;
  const who = nameOf(b);
  if (code === "PC") return `Pitching change: ${nameOf(p)} replaces ${nameOf(extra ?? "")}.`;
  if (code === "PH") return `${who} hits for ${nameOf(extra ?? "")}.`;
  if (code === "SB") return `${who} steals ${extra === "3" ? "third" : "second"}.`;
  if (code === "CS") return `${who} is caught stealing ${extra === "3" ? "third" : "second"}.`;
  if (code === "WP") return `Wild pitch by ${nameOf(p)}. The runners move up${runs ? " and a run scores" : ""}.`;
  const ways = WAYS[code] ?? ["is out"];
  const verb = ways[(i * 7 + b.length + save.season) % ways.length] as string;
  if (code === "HR") return `${who} ${runs === 4 ? "hits a grand slam" : runs === 1 ? "hits a solo home run" : `hits a ${runs === 2 ? "two" : "three"}-run home run`}.`;
  return `${who} ${verb}.${runs ? ` ${runs === 1 ? "One run scores" : `${runs === 2 ? "Two" : "Three"} runs score`}.` : ""}`;
}
/** Plays worth stopping on when you watch: runs, late chances, pitching changes in close games. */
export const bigPlay = (pl: Play) => pl[7] > 0 || pl[4] === "HR" || pl[4] === "DP" || pl[4] === "3B";
export const inningText = (inning: number, half: 0 | 1) => `${half === 0 ? "Top" : "Bottom"} ${ordinal(inning)}`;
export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

// ---------------------------------------------------------------- leaders

export interface LeaderCat { key: string; label: string; pit: boolean; low?: boolean; v: (l: ArrayLike<number>) => number; f: (n: number) => string; rate?: boolean }
const whole = (n: number) => String(Math.round(n));
export const LEADER_CATS: LeaderCat[] = [
  { key: "avg", label: "Average", pit: false, rate: true, v: (b) => (b[B.h] as number) / Math.max(1, b[B.ab] as number), f: three },
  { key: "hr", label: "Home runs", pit: false, v: (b) => b[B.hr] as number, f: whole },
  { key: "rbi", label: "Runs batted in", pit: false, v: (b) => b[B.rbi] as number, f: whole },
  { key: "ops", label: "OPS", pit: false, rate: true, v: opsN, f: three },
  { key: "sb", label: "Stolen bases", pit: false, v: (b) => b[B.sb] as number, f: whole },
  { key: "era", label: "ERA", pit: true, rate: true, low: true, v: eraN, f: (n) => n.toFixed(2) },
  { key: "k", label: "Strikeouts", pit: true, v: (p) => p[PI.k] as number, f: whole },
  { key: "w", label: "Wins", pit: true, v: (p) => p[PI.w] as number, f: whole },
  { key: "sv", label: "Saves", pit: true, v: (p) => p[PI.sv] as number, f: whole },
  { key: "whip", label: "WHIP", pit: true, rate: true, low: true, v: whipN, f: (n) => n.toFixed(2) },
];
/** The best in a category. Rate stats need enough playing time: 3.1 plate appearances or one inning a team game. */
export function leadersOf(save: MlbSave, c: LeaderCat, n = 5, team?: number): { p: MPlayer; v: string }[] {
  const src: Record<string, ArrayLike<number>> = c.pit ? save.pit : save.bat;
  const rows: { p: MPlayer; x: number }[] = [];
  for (const p of save.players) {
    if (p.t < 0 || (team != null && p.t !== team)) continue;
    const l = src[p.id];
    if (!l) continue;
    const gp = save.rec[p.t]?.gp ?? 0;
    if (c.rate && (c.pit ? (l[PI.outs] as number) < gp * 3 : (l[B.pa] as number) < gp * 3.1)) continue;
    const x = c.v(l);
    if (!c.low && x <= 0) continue;
    rows.push({ p, x });
  }
  return rows.sort((a, b) => (c.low ? a.x - b.x : b.x - a.x)).slice(0, n).map((r) => ({ p: r.p, v: c.f(r.x) }));
}

/** Your last results, newest last. */
export function lastGames(save: MlbSave, t: number, n = 10) {
  return save.games.filter((g) => g.hs != null && (g.h === t || g.a === t)).sort((a, b) => a.day - b.day || a.n - b.n).slice(-n);
}
export const FINISH = ["Missed the playoffs", "Out in the wild card round", "Out in the division series", "Out in the league championship", "Lost the World Series", "World Series champions"] as const;
export const ROUND = ["Wild card series", "Division series", "Championship series", "World Series"] as const;
export const DIV_NAME = ["East", "Central", "West"] as const;
export const LG = ["AL", "NL"] as const;
