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

/** Talent on the value scale: flat for bench players, steep for stars. */
export function talentPoints(ovr: number): number {
  if (ovr <= 62) return 0.4;
  const x = ovr - 62;
  return 0.4 + x * 0.55 + Math.pow(Math.max(0, x - 8), 2.15) * 0.115;
}

/**
 * A player's trade value to a team in a given direction: what he gives on the floor over the
 * years his contract runs, less what he's paid above his worth. Contenders weigh this season,
 * rebuilding teams weigh youth and upside.
 */
export function playerValue(save: Pick<NbaSave, "cap" | "season">, p: NPlayer, mode: TeamMode = "middle"): number {
  const left = Math.max(1, yearsLeft(p, save.season));
  const horizon = Math.min(left, 4);
  let v = 0;
  for (let i = 0; i < horizon; i++) {
    const ovr = projected(p, i);
    const worth = save.cap * marketShare(ovr, p.age + i, p.pot) * 1.07 ** i;
    const paid = salaryIn(p, save.season + i);
    const yearW = mode === "contend" ? [1.25, 0.8, 0.5, 0.3][i]! : mode === "rebuild" ? [0.55, 0.8, 0.9, 0.85][i]! : [1, 0.8, 0.62, 0.45][i]!;
    // Talent is worth more than its salary slot: a star on a max deal is still an asset.
    v += (talentPoints(ovr) + ((worth - paid) / save.cap) * 42) * yearW;
  }
  // Control beyond the contract: a young player on his rookie deal stays with you (restricted free agency, Bird rights).
  if (p.age <= 25) v += Math.max(0, talentPoints(Math.min(99, (p.pot + projected(p, 2)) / 2)) - talentPoints(p.ovr)) * (mode === "rebuild" ? 1.1 : 0.7) + talentPoints(p.ovr) * 0.25;
  if (mode === "rebuild" && p.age >= 30) v *= 0.6;
  if (mode === "contend" && p.age <= 21 && p.ovr < 74) v *= 0.75;
  if (left === 1 && p.ovr >= 80) v *= mode === "contend" ? 0.9 : 0.62;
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

/** A pick's value. Seconds are worth little; protected picks a bit less than clean ones. */
export function pickValue(save: Pick<NbaSave, "players" | "teams" | "season" | "cap">, pk: NPick, mode: TeamMode = "middle"): number {
  const slot = projectedPick(save, pk.o, pk.y);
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

export function pickLabel(save: Pick<NbaSave, "teams">, pk: NPick): string {
  const own = save.teams[pk.o]?.ab ?? "";
  const base = `${pk.y} ${pk.r === 1 ? "1st" : "2nd"}`;
  const via = pk.o !== pk.t ? ` (${own})` : "";
  const prot = pk.pr ? `, top-${pk.pr} protected` : "";
  return pk.sw ? `${pk.y} swap rights (${own})` : `${base}${via}${prot}`;
}
