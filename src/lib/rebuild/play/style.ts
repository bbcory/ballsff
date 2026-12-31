/**
 * How a team plays when a person plays against it by hand (Dec 31, 2026). Until now the computer's call knew the down, the distance and the spot, and no team: Baltimore and Kansas City called the same game.
 * There are no real shares per team in the app (its numbers follow a player to his next team), so a style comes from what the team is: its coordinator's scheme, how good it is at each part of his playbook, and who plays
 * quarterback and back. A team without a staff (career) plays what its men fit best. Moderate on purpose: one should recognize a team, and none should be easier or harder to beat for it. Pure.
 */
import type { Lineup } from "../depth";
import { D, DEF_SCHEMES, type DefScheme, fitOf, O, OFF_SCHEMES, type OffScheme, type Playbook } from "../schemes";
import type { Cat } from "./design";

/** THE SWITCH for games that begin now, in the new look. */
export const STYLES = { on: true };

export interface OffStyle {
  /** How much more (or less) often than the usual each part of the call sheet is called. */
  cats: Record<Cat, number>;
  /** The quarterback's own runs among the inside ones. */
  qb: number;
}
export interface DefStyle {
  /** How much more often man, zone, deep and a blitz are called than usual. */
  man: number;
  zone: number;
  deep: number;
  blitz: number;
}

type Lean = Partial<Record<Cat, number>> & { qb?: number };
const OFF_LEAN: Record<OffScheme, Lean> = {
  west: { short: 1.4, medium: 1.1, deep: 0.65, screen: 1.4, inside: 0.9, outside: 0.95 },
  spread: { short: 1.25, screen: 1.15, outside: 1.2, inside: 0.85, qb: 1.6 },
  air: { short: 1.25, medium: 1.25, deep: 1.1, screen: 1.1, inside: 0.7, outside: 0.7 },
  vertical: { deep: 1.5, medium: 1.05, short: 0.85, screen: 0.75, inside: 1.05 },
  pro: { medium: 1.15, inside: 1.1, outside: 0.95 },
  power: { inside: 1.45, outside: 0.95, short: 0.85, medium: 0.95, screen: 0.7 },
  wide: { outside: 1.8, inside: 0.85, deep: 1.15, short: 0.9 },
  inside: { inside: 1.45, outside: 0.85, short: 1.05 },
  shoot: { medium: 1.35, deep: 1.35, short: 1.1, screen: 0.8, inside: 0.65, outside: 0.65 },
  option: { outside: 1.35, inside: 1.05, short: 1.05, medium: 0.85, deep: 0.85, qb: 3 },
  multi: {},
  te: { short: 1.2, inside: 1.2, medium: 1.1, deep: 0.7 },
};
const DEF_LEAN: Record<DefScheme, Partial<DefStyle>> = {
  "43over": {},
  "43under": { zone: 1.1 },
  "34two": { zone: 1.15, blitz: 0.85 },
  "34one": { blitz: 1.35 },
  tampa: { zone: 1.35, deep: 1.3, man: 0.6, blitz: 0.7 },
  c3press: { zone: 1.25, man: 1.05, deep: 0.8 },
  quarters: { deep: 1.7, zone: 1.1, man: 0.8, blitz: 0.75 },
  manblitz: { man: 1.6, blitz: 1.6, zone: 0.6, deep: 0.7 },
  nickel: { man: 1.1, zone: 1.1 },
  multi: {},
};

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const AREA: Record<Cat, number> = { inside: O.inside, outside: O.outside, short: O.quick, medium: O.inter, deep: O.deep, screen: O.screen };
const CATS = Object.keys(AREA) as Cat[];
/** The usual weights over a game, to keep the share of runs in bounds (ai.ts offenseTendencies, first down). */
const USUAL: Record<Cat, number> = { short: 3, medium: 2.5, deep: 1, screen: 0.8, inside: 2.4, outside: 1.6 };
/** No team runs so many points more or less often than the usual. By hand a pass brings more than a run: beyond this a team would be easier to beat for its style. */
export const RUN_BAND = 0.08;

/** The scheme its men fit best, for a team without a staff. All alike: Multiple. */
export function schemeOf(l: Lineup, side: "off"): OffScheme;
export function schemeOf(l: Lineup, side: "def"): DefScheme;
export function schemeOf(l: Lineup, side: "off" | "def"): OffScheme | DefScheme {
  const men = side === "off" ? [l.QB, l.RB[0], ...l.WR.slice(0, 3), l.TE[0], ...l.OT, ...l.IOL] : [...l.EDGE, ...l.IDL, ...l.LB, ...l.CB, ...l.S];
  let best: OffScheme | DefScheme = "multi", top = 0;
  for (const s of side === "off" ? OFF_SCHEMES : DEF_SCHEMES) {
    if (s === "multi") continue;
    const v = men.reduce((n, p) => n + (p?.arch ? fitOf(p, s, side) * (p === l.QB ? 2 : 1) : 0), 0);
    if (v > top) [best, top] = [s, v];
  }
  return best;
}

export function offStyle(l: Lineup, scheme?: OffScheme, book?: Playbook["off"]): OffStyle {
  const s = scheme ?? schemeOf(l, "off"), lean = OFF_LEAN[s] ?? {}, qb = l.QB?.a ?? {}, back = l.RB[0];
  // (A better back than passer: the ball stays on the ground a little more often.)
  const ground = clamp(1 + ((back?.ovr ?? 75) - (l.QB?.ovr ?? 75)) * 0.008, 0.88, 1.12);
  const cats = {} as Record<Cat, number>;
  for (const c of CATS) {
    const good = book ? clamp(1 + ((book[AREA[c]] ?? 72) - 72) * 0.012, 0.8, 1.25) : 1, run = c === "inside" || c === "outside";
    cats[c] = clamp((lean[c] ?? 1) * good * (run ? ground : 1) * (c === "deep" ? clamp(1 + ((qb.thp ?? 82) - 82) * 0.012, 0.85, 1.12) : 1), 0.5, 1.9);
  }
  // Runs stay within so many points of the usual share.
  const sum = (k: readonly Cat[], w: Record<Cat, number>) => k.reduce((n, c) => n + USUAL[c] * w[c], 0), RUN = ["inside", "outside"] as const, PASS = ["short", "medium", "deep", "screen"] as const;
  const one = { short: 1, medium: 1, deep: 1, screen: 1, inside: 1, outside: 1 }, usual = sum(RUN, one) / sum(CATS, one), now = sum(RUN, cats) / sum(CATS, cats), want = clamp(now, usual - RUN_BAND, usual + RUN_BAND);
  if (want !== now) {
    const k = (want * sum(PASS, cats)) / ((1 - want) * sum(RUN, cats));
    for (const c of RUN) cats[c] *= k;
  }
  const legs = qb.spd ?? 70, fast = legs >= 85 ? 2.4 : legs >= 78 ? 1.5 : legs < 66 ? 0.35 : 0.8;
  return { cats, qb: clamp(fast * (lean.qb ?? 1) * (book ? clamp(1 + ((book[O.qbrun] ?? 72) - 72) * 0.015, 0.75, 1.35) : 1), 0.2, 4) };
}

export function defStyle(l: Lineup, scheme?: DefScheme, book?: Playbook["def"]): DefStyle {
  const lean = DEF_LEAN[scheme ?? schemeOf(l, "def")] ?? {}, good = (area: number) => (book ? clamp(1 + ((book[area] ?? 72) - 72) * 0.01, 0.85, 1.2) : 1);
  return { man: (lean.man ?? 1) * good(D.man), zone: (lean.zone ?? 1) * good(D.zone), deep: lean.deep ?? 1, blitz: (lean.blitz ?? 1) * good(D.blitz) };
}
