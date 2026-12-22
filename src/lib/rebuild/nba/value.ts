/**
 * Rebuild NBA — what players, contracts and picks are worth. One scale ("value points") used by
 * free agency, the trade desk and the computer teams, so every screen agrees.
 */
import { maxSalary, minSalary } from "./cba";
import { teamStrength } from "./league";
import { salaryIn, yearsLeft, type NbaSave, type TeamMode } from "./save";
import { clamp, type NPick, type NPlayer } from "./types";

/** First-year salary a player of this rating and age gets on the open market, as a share of the cap. */
export function marketShare(ovr: number, age: number, pot = ovr): number {
  const pts: [number, number][] = [
    [66, 0.0105],
    [70, 0.017],
    [72, 0.027],
    [75, 0.05],
    [78, 0.085],
    [81, 0.13],
    [84, 0.185],
    [87, 0.24],
    [90, 0.3],
    [93, 0.35],
  ];
  let share = pts[0]![1];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]!;
    const [x1, y1] = pts[i]!;
    if (ovr >= x0) share = ovr >= x1 ? y1 : y0 + ((ovr - x0) / (x1 - x0)) * (y1 - y0);
  }
  if (age >= 36) share *= 0.5;
  else if (age >= 34) share *= 0.68;
  else if (age >= 32) share *= 0.85;
  if (age <= 25 && pot > ovr) share *= 1 + Math.min(0.3, (pot - ovr) * 0.028);
  return share;
}

/** What he asks for as a free agent: first-year salary ($K) and years. */
export function askOf(save: Pick<NbaSave, "cap">, p: NPlayer): { sal: number; years: number } {
  const floor = minSalary(save.cap, p.exp);
  const sal = clamp(Math.round(save.cap * marketShare(p.ovr, p.age, p.pot)), floor, maxSalary(save.cap, p.exp));
  const years = sal <= floor * 1.15 ? (p.age <= 25 ? 2 : 1) : p.age <= 27 ? 4 : p.age <= 30 ? 3 : p.age <= 33 ? 2 : 1;
  return { sal, years };
}

/** Rating he'll be `n` seasons from now (growth toward his ceiling, then decline). */
export function projected(p: NPlayer, n: number): number {
  let v = p.ovr;
  let age = p.age;
  for (let i = 0; i < n; i++) {
    age++;
    if (age <= 26) v += Math.max(0, (p.pot - v) * 0.3);
    else if (age >= 34) v -= 2.4;
    else if (age >= 31) v -= 1.2;
    else if (age >= 29) v -= 0.4;
  }
  return v;
}

/**
 * Talent on the value scale, per season. The scale is set against picks: a late first-round
 * pick is about 6, a top-three pick 30–45. A solid starter is worth about one mid first over
 * his deal, a borderline All-Star two or three, a true star four or five plus a young player.
 */
const TALENT: [number, number][] = [
  [60, 0.05],
  [66, 0.2],
  [70, 0.45],
  [75, 1.4],
  [80, 5],
  [85, 14.5],
  [90, 33],
  [95, 55],
  [99, 75],
];
export function talentPoints(ovr: number): number {
  if (ovr <= TALENT[0]![0]) return TALENT[0]![1];
  for (let i = 1; i < TALENT.length; i++) {
    const [x0, y0] = TALENT[i - 1]!;
    const [x1, y1] = TALENT[i]!;
    if (ovr <= x1) return y0 + ((ovr - x0) / (x1 - x0)) * (y1 - y0);
  }
  return TALENT[TALENT.length - 1]![1];
}

/**
 * A player's trade value to a team in a given direction: what he gives on the floor over the
 * next four seasons, plus or minus how his pay compares with his worth while he's under
 * contract. Seasons past his contract count only as far as his team is likely to keep him
 * (a rookie-scale player is a restricted free agent; Bird rights help). Contenders weigh this
 * season, rebuilding teams weigh youth and upside.
 */
export function playerValue(save: Pick<NbaSave, "cap" | "season">, p: NPlayer, mode: TeamMode = "middle"): number {
  const left = Math.max(0, yearsLeft(p, save.season));
  const keep = p.c?.k === "rk" ? 0.85 : p.bird >= 3 ? 0.5 : p.bird >= 1 ? 0.35 : 0.25;
  let v = 0;
  for (let i = 0; i < 4; i++) {
    const ovr = projected(p, i);
    const age = p.age + i;
    const yearW = mode === "contend" ? [1.3, 0.8, 0.5, 0.3][i]! : mode === "rebuild" ? [0.5, 0.8, 0.95, 0.9][i]! : [1, 0.8, 0.62, 0.45][i]!;
    if (i < left) {
      const worth = save.cap * marketShare(ovr, age, p.pot) * 1.07 ** i;
      const paid = salaryIn(p, save.season + i);
      v += (talentPoints(ovr) + ((worth - paid) / save.cap) * 42) * yearW;
    } else if (age <= 33) {
      v += talentPoints(ovr) * keep * yearW;
    }
  }
  if (mode === "rebuild" && p.age >= 30) v *= 0.55;
  if (mode === "contend" && p.age <= 21 && p.ovr < 74) v *= 0.75;
  return v;
}

/** Where a team's pick is likely to land in a draft (1 = first), from how good it is and how far off the draft is. */
export function projectedPick(save: Pick<NbaSave, "players" | "teams" | "season">, team: number, year: number): number {
  const n = save.teams.length;
  const str = save.teams.map((_, t) => teamStrength(save, t));
  const sorted = [...str].sort((a, b) => a - b);
  const rank = sorted.indexOf(str[team]!) + 1;
  const out = Math.max(0, year - save.season);
  // The further out, the less today's roster says: slide toward the middle.
  const w = Math.max(0.15, 1 - out * 0.22);
  return clamp(Math.round(rank * w + ((n + 1) / 2) * (1 - w)), 1, n);
}

/** The pick's real slot once the lottery has set this year's order (null before that, or for later years). */
export function setSlot(save: { off?: NbaSave["off"]; season: number }, pk: Pick<NPick, "y" | "r" | "o">): { n: number; k: number; used: boolean } | null {
  const slots = save.off?.slots;
  if (!slots || pk.y !== save.season) return null;
  const i = slots.findIndex((s) => s[0] === pk.r && s[2] === pk.o);
  return i < 0 ? null : { n: i + 1, k: slots[i]![1], used: i < (save.off?.picks?.length ?? 0) };
}

/** A pick's value. Seconds are worth little; protected picks a bit less than clean ones. */
export function pickValue(save: Pick<NbaSave, "players" | "teams" | "season" | "cap"> & { off?: NbaSave["off"] }, pk: NPick, mode: TeamMode = "middle"): number {
  const fixed = setSlot(save, pk);
  if (fixed?.used) return 0;
  const slot = fixed?.k ?? projectedPick(save, pk.o, pk.y);
  const n = save.teams.length;
  const out = Math.max(0, pk.y - save.season);
  let v: number;
  if (pk.r === 2) v = 1.6 + ((n - slot) / n) * 0.2 + (slot <= 8 ? 1.4 : 0);
  else {
    v = slot <= 3 ? 46 - slot * 5 : slot <= 8 ? 30 - (slot - 3) * 2.6 : slot <= 14 ? 17 - (slot - 8) * 1.1 : Math.max(5.5, 10.4 - (slot - 14) * 0.32);
    // An unknown year is worth more than a known late pick: anything could happen.
    if (out >= 3) v = v * 0.7 + 13 * 0.3 + 2;
  }
  if (pk.pr) v *= pk.pr >= 14 ? 0.55 : pk.pr >= 8 ? 0.75 : 0.9;
  if (pk.sw) v *= 0.3;
  v *= Math.pow(0.95, out);
  if (mode === "rebuild") v *= 1.2;
  if (mode === "contend") v *= 0.85;
  return v;
}

export function pickLabel(save: Pick<NbaSave, "teams" | "season"> & { off?: NbaSave["off"] }, pk: NPick): string {
  const fixed = pk.sw ? null : setSlot(save, pk);
  if (fixed) return `Pick ${fixed.n}`;
  const own = save.teams[pk.o]?.ab ?? "";
  const base = `${pk.y} ${pk.r === 1 ? "1st" : "2nd"}`;
  const via = pk.o !== pk.t ? ` (${own})` : "";
  const prot = pk.pr ? `, top-${pk.pr} protected` : "";
  return pk.sw ? `${pk.y} swap rights (${own})` : `${base}${via}${prot}`;
}
