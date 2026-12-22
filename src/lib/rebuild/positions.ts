/**
 * Rebuild — positions, which attributes each one uses, how attributes add up to
 * an overall, and play-style labels. Pure.
 */
import type { AttrKey, Attrs, Pos } from "./types";

export const POSITIONS: Pos[] = ["QB", "RB", "WR", "TE", "OT", "IOL", "EDGE", "IDL", "LB", "CB", "S", "K", "P"];

export const POS_LABEL: Record<Pos, string> = {
  QB: "Quarterback",
  RB: "Running back",
  WR: "Wide receiver",
  TE: "Tight end",
  OT: "Offensive tackle",
  IOL: "Interior lineman",
  EDGE: "Edge rusher",
  IDL: "Interior defensive line",
  LB: "Linebacker",
  CB: "Cornerback",
  S: "Safety",
  K: "Kicker",
  P: "Punter",
};

export const OFFENSE: Pos[] = ["QB", "RB", "WR", "TE", "OT", "IOL"];
export const DEFENSE: Pos[] = ["EDGE", "IDL", "LB", "CB", "S"];
export const SPECIAL: Pos[] = ["K", "P"];

/** Starters per team at each position (11 personnel on offense, nickel on defense). */
export const STARTERS: Record<Pos, number> = {
  QB: 1,
  RB: 1,
  WR: 3,
  TE: 1,
  OT: 2,
  IOL: 3,
  EDGE: 2,
  IDL: 2,
  LB: 2,
  CB: 3,
  S: 2,
  K: 1,
  P: 1,
};

/** How deep the depth chart shows each position. */
export const DEPTH_SIZE: Record<Pos, number> = {
  QB: 3,
  RB: 4,
  WR: 6,
  TE: 4,
  OT: 4,
  IOL: 5,
  EDGE: 5,
  IDL: 5,
  LB: 5,
  CB: 6,
  S: 4,
  K: 1,
  P: 1,
};

export const ATTR_LABEL: Record<AttrKey, string> = {
  spd: "Speed",
  acc: "Acceleration",
  str: "Strength",
  agi: "Agility",
  awr: "Awareness",
  ths: "Short accuracy",
  thm: "Medium accuracy",
  thd: "Deep accuracy",
  thp: "Arm power",
  tup: "Under pressure",
  tor: "On the run",
  vis: "Vision",
  elu: "Elusiveness",
  pow: "Power",
  bsc: "Ball security",
  cth: "Catching",
  rte: "Route running",
  rel: "Release",
  cit: "Contested catch",
  yac: "After the catch",
  pbk: "Pass blocking",
  rbk: "Run blocking",
  prp: "Power rush",
  prf: "Finesse rush",
  rsh: "Run stopping",
  tak: "Tackling",
  pur: "Pursuit",
  man: "Man coverage",
  zon: "Zone coverage",
  prs: "Press",
  bsk: "Ball skills",
  bli: "Blitzing",
  kpw: "Leg power",
  kac: "Accuracy",
};

/** Attributes that move with the body (speed, quickness) rather than skill. */
export const PHYSICAL: AttrKey[] = ["spd", "acc", "agi", "str"];

/**
 * Overall weights per position. Each row sums to 1, so the overall is a weighted
 * average of the attributes (then stretched by OVR_STRETCH so stars separate).
 */
export const OVR_WEIGHTS: Record<Pos, Partial<Record<AttrKey, number>>> = {
  QB: { ths: 0.17, thm: 0.17, thd: 0.12, thp: 0.1, tup: 0.12, awr: 0.18, tor: 0.05, spd: 0.04, elu: 0.05 },
  RB: { spd: 0.14, acc: 0.12, vis: 0.14, elu: 0.14, pow: 0.1, bsc: 0.08, cth: 0.1, pbk: 0.06, agi: 0.12 },
  WR: { spd: 0.15, rte: 0.2, rel: 0.12, cth: 0.18, cit: 0.1, yac: 0.1, acc: 0.1, agi: 0.05 },
  TE: { cth: 0.18, rte: 0.14, rbk: 0.18, pbk: 0.12, cit: 0.1, spd: 0.1, str: 0.08, yac: 0.1 },
  OT: { pbk: 0.4, rbk: 0.28, str: 0.12, awr: 0.1, agi: 0.1 },
  IOL: { pbk: 0.3, rbk: 0.36, str: 0.18, awr: 0.1, agi: 0.06 },
  EDGE: { prp: 0.2, prf: 0.24, rsh: 0.15, spd: 0.12, acc: 0.11, str: 0.08, tak: 0.1 },
  IDL: { prp: 0.25, prf: 0.1, rsh: 0.3, str: 0.2, tak: 0.1, acc: 0.05 },
  LB: { tak: 0.2, rsh: 0.15, pur: 0.15, zon: 0.15, awr: 0.15, spd: 0.1, man: 0.05, bli: 0.05 },
  CB: { man: 0.25, zon: 0.2, spd: 0.18, prs: 0.1, bsk: 0.12, acc: 0.1, tak: 0.05 },
  S: { zon: 0.25, man: 0.1, spd: 0.12, tak: 0.15, awr: 0.18, bsk: 0.12, pur: 0.08 },
  K: { kpw: 0.45, kac: 0.55 },
  P: { kpw: 0.55, kac: 0.45 },
};

/** Every attribute a position carries: its overall weights plus the common physical/awareness set. */
export const POS_ATTRS: Record<Pos, AttrKey[]> = Object.fromEntries(
  POSITIONS.map((p) => {
    const keys = new Set<AttrKey>(Object.keys(OVR_WEIGHTS[p]) as AttrKey[]);
    if (p !== "K" && p !== "P") for (const k of ["spd", "acc", "str", "agi", "awr"] as AttrKey[]) keys.add(k);
    if (p === "RB" || p === "WR" || p === "TE") for (const k of ["bsc", "elu"] as AttrKey[]) keys.add(k);
    if (p === "RB") keys.add("yac");
    if (p === "QB") keys.add("bsc");
    if (p === "LB" || p === "S" || p === "CB") keys.add("pur");
    return [p, [...keys]];
  }),
) as Record<Pos, AttrKey[]>;

export const clampRating = (x: number) => Math.max(25, Math.min(99, Math.round(x)));

/** Weighted average of the position's overall attributes (missing ones count as 50). */
export function weightedAvg(pos: Pos, a: Attrs): number {
  const w = OVR_WEIGHTS[pos];
  let sum = 0;
  let tot = 0;
  for (const k of Object.keys(w) as AttrKey[]) {
    const wk = w[k] ?? 0;
    sum += wk * (a[k] ?? 50);
    tot += wk;
  }
  return tot ? sum / tot : 50;
}

/** Overall from attributes: the weighted average, so a balanced 80 player is an 80. */
export function ovrFrom(pos: Pos, a: Attrs): number {
  return Math.max(40, Math.min(99, Math.round(weightedAvg(pos, a))));
}

/** Play-style labels, picked by which attribute group stands out. */
const ARCHETYPES: Record<Pos, { name: string; keys: AttrKey[] }[]> = {
  QB: [
    { name: "Field General", keys: ["awr", "ths", "thm"] },
    { name: "Strong Arm", keys: ["thp", "thd"] },
    { name: "Scrambler", keys: ["spd", "elu", "tor"] },
  ],
  RB: [
    { name: "Elusive Back", keys: ["elu", "agi", "spd"] },
    { name: "Power Back", keys: ["pow", "str", "bsc"] },
    { name: "Receiving Back", keys: ["cth", "rte", "pbk"] },
  ],
  WR: [
    { name: "Deep Threat", keys: ["spd", "acc"] },
    { name: "Route Runner", keys: ["rte", "rel", "cth"] },
    { name: "Physical", keys: ["cit", "str", "yac"] },
  ],
  TE: [
    { name: "Vertical Threat", keys: ["spd", "rte", "cth"] },
    { name: "Possession", keys: ["cth", "cit"] },
    { name: "Blocking", keys: ["rbk", "pbk", "str"] },
  ],
  OT: [
    { name: "Pass Protector", keys: ["pbk", "agi"] },
    { name: "Power", keys: ["rbk", "str"] },
  ],
  IOL: [
    { name: "Pass Protector", keys: ["pbk", "awr"] },
    { name: "Power", keys: ["rbk", "str"] },
    { name: "Agile", keys: ["agi", "spd"] },
  ],
  EDGE: [
    { name: "Speed Rusher", keys: ["prf", "spd", "acc"] },
    { name: "Power Rusher", keys: ["prp", "str"] },
    { name: "Run Stopper", keys: ["rsh", "tak"] },
  ],
  IDL: [
    { name: "Power Rusher", keys: ["prp", "str"] },
    { name: "Run Stopper", keys: ["rsh", "tak"] },
    { name: "Penetrator", keys: ["prf", "acc"] },
  ],
  LB: [
    { name: "Field General", keys: ["awr", "pur"] },
    { name: "Pass Coverage", keys: ["zon", "man", "spd"] },
    { name: "Run Stopper", keys: ["rsh", "tak"] },
  ],
  CB: [
    { name: "Man to Man", keys: ["man", "prs"] },
    { name: "Zone", keys: ["zon", "awr"] },
    { name: "Ballhawk", keys: ["bsk", "spd"] },
  ],
  S: [
    { name: "Zone", keys: ["zon", "awr"] },
    { name: "Run Support", keys: ["tak", "pur"] },
    { name: "Hybrid", keys: ["man", "spd"] },
  ],
  K: [
    { name: "Power", keys: ["kpw"] },
    { name: "Accuracy", keys: ["kac"] },
  ],
  P: [
    { name: "Power", keys: ["kpw"] },
    { name: "Accuracy", keys: ["kac"] },
  ],
};

export function archetypeFor(pos: Pos, a: Attrs): string {
  let best = ARCHETYPES[pos][0]?.name ?? "";
  let score = -Infinity;
  for (const arch of ARCHETYPES[pos]) {
    const s = arch.keys.reduce((t, k) => t + (a[k] ?? 50), 0) / arch.keys.length;
    if (s > score) {
      score = s;
      best = arch.name;
    }
  }
  return best;
}

/** Plain-language tier for an overall. */
export function ovrTier(ovr: number): string {
  if (ovr >= 95) return "Elite";
  if (ovr >= 88) return "Star";
  if (ovr >= 80) return "Starter+";
  if (ovr >= 74) return "Starter";
  if (ovr >= 66) return "Backup";
  return "Depth";
}

export const DEV_LABEL = ["Slow", "Normal", "Fast", "Star", "Superstar"] as const;

/** Letter grade for potential (what scouts would say). */
export function potGrade(pot: number): string {
  if (pot >= 92) return "A+";
  if (pot >= 88) return "A";
  if (pot >= 84) return "B+";
  if (pot >= 80) return "B";
  if (pot >= 76) return "C+";
  if (pot >= 72) return "C";
  if (pot >= 66) return "D";
  return "F";
}

/** [grows until, peak ends] — declines start the year after the peak. */
export const AGE_CURVE: Record<Pos, [number, number]> = {
  QB: [27, 34],
  RB: [24, 27],
  WR: [26, 29],
  TE: [27, 30],
  OT: [27, 32],
  IOL: [27, 32],
  EDGE: [26, 30],
  IDL: [26, 30],
  LB: [26, 29],
  CB: [25, 28],
  S: [26, 30],
  K: [28, 38],
  P: [28, 38],
};
