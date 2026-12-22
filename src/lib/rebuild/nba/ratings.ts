/**
 * Rebuild NBA — ratings from real stats. Used by the offline pack builder and by the past-eras
 * builder in the browser, so both make ratings the same way. Nothing here is hand-set: every
 * number comes from a player's box-score rates, his size and his age.
 */
import { clamp, NATTRS, type NAttr, type NAttrs, type NPos, type NStat, type NTend } from "./types";

/** What each position's overall is made of (each row adds up to 1). */
export const POS_WEIGHTS: Record<NPos, NAttrs> = {
  PG: { ins: 0.08, mid: 0.08, tp: 0.13, ft: 0.03, hnd: 0.15, pas: 0.17, orb: 0, drb: 0.03, idf: 0.01, pdf: 0.1, stl: 0.05, blk: 0, ath: 0.07, iq: 0.1 },
  SG: { ins: 0.09, mid: 0.1, tp: 0.17, ft: 0.03, hnd: 0.1, pas: 0.08, orb: 0.01, drb: 0.03, idf: 0.02, pdf: 0.12, stl: 0.05, blk: 0.01, ath: 0.09, iq: 0.1 },
  SF: { ins: 0.11, mid: 0.09, tp: 0.14, ft: 0.03, hnd: 0.07, pas: 0.07, orb: 0.02, drb: 0.06, idf: 0.05, pdf: 0.12, stl: 0.04, blk: 0.02, ath: 0.09, iq: 0.09 },
  PF: { ins: 0.14, mid: 0.07, tp: 0.09, ft: 0.03, hnd: 0.04, pas: 0.05, orb: 0.06, drb: 0.11, idf: 0.13, pdf: 0.06, stl: 0.02, blk: 0.05, ath: 0.07, iq: 0.08 },
  C: { ins: 0.17, mid: 0.04, tp: 0.04, ft: 0.03, hnd: 0.02, pas: 0.05, orb: 0.09, drb: 0.13, idf: 0.17, pdf: 0.02, stl: 0.01, blk: 0.09, ath: 0.06, iq: 0.08 },
};

/** Overall = the position-weighted skill average plus a fixed step (fitted to the league by the pack builder, which prints the fit). */
const STRETCH = 1.12;
const SHIFT = -1.6;

export function weighted(a: NAttrs, p: NPos): number {
  const w = POS_WEIGHTS[p];
  let s = 0;
  for (const k of NATTRS) s += a[k] * w[k];
  return s;
}

/** Overall from skills and position. */
export function overallOf(a: NAttrs, p: NPos): number {
  return clamp(Math.round(weighted(a, p) * STRETCH + SHIFT), 40, 99);
}

/**
 * The parts of a player's value a box score can't see (defense, feel, athleticism, handle).
 * When his measured impact says he's better or worse than his counting stats, the gap goes here.
 */
const HIDDEN: NAttr[] = ["iq", "pdf", "idf", "ath", "hnd"];

/** Shooting touch is measured straight from makes and misses, so it's the last thing to be nudged. */
const MEASURED: NAttr[] = ["tp", "ft"];

/**
 * Nudge skills so the overall lands on `target`: a little on the hidden skills first, then every
 * skill except shooting touch by the same step (keeps the shape of his game), shooting only if needed.
 */
export function fitOverall(a: NAttrs, p: NPos, target: number): NAttrs {
  const out = { ...a };
  const w = POS_WEIGHTS[p];
  const rest = NATTRS.filter((k) => !MEASURED.includes(k));
  for (let pass = 0; pass < 8; pass++) {
    const gap = target - (weighted(out, p) * STRETCH + SHIFT);
    if (Math.abs(gap) < 0.3) break;
    const keys = pass === 0 ? HIDDEN : pass < 6 ? rest : NATTRS;
    let wsum = 0;
    for (const k of keys) wsum += w[k];
    if (wsum <= 0) continue;
    const cap = pass === 0 ? 5 : 6;
    const step = clamp(gap / (STRETCH * wsum), -cap, cap);
    for (const k of keys) out[k] = clamp(out[k] + step, 25, 99);
  }
  for (const k of NATTRS) out[k] = Math.round(out[k]);
  return out;
}

/** Per-36 rates and shooting splits from a stat line, with league-average padding for small samples. */
export interface Rates {
  min: number;
  mpg: number;
  pts: number;
  fga: number;
  tpa: number;
  fta: number;
  orb: number;
  drb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  pf: number;
  fg2: number;
  fg3: number;
  ftp: number;
  /** Usage: share of team possessions he finishes while on the floor (0–1). */
  usg: number;
  /** Game Score per 36 (a single-number box-score summary). */
  gs36: number;
  pm36: number;
}

/** League environment the rates are read against (per-36 averages for one player and league shooting). */
export interface Env {
  fg2: number;
  fg3: number;
  ftp: number;
  /** Team possessions finished per minute (FGA + 0.44 FTA + TOV, per team-minute). */
  possPerMin: number;
}
export const ENV_NOW: Env = { fg2: 0.545, fg3: 0.36, ftp: 0.782, possPerMin: 2.36 };

export function ratesOf(s: Pick<NStat, "gp" | "min" | "pts" | "fgm" | "fga" | "tpm" | "tpa" | "ftm" | "fta" | "orb" | "drb" | "ast" | "stl" | "blk" | "tov" | "pf" | "pm">, env: Env = ENV_NOW): Rates {
  const m = Math.max(1, s.min);
  const k = 36 / m;
  const twoA = s.fga - s.tpa;
  const twoM = s.fgm - s.tpm;
  // Padding: a few league-average attempts so 3-for-4 from three doesn't read as 75%.
  const fg3 = (s.tpm + env.fg3 * 60) / (s.tpa + 60);
  const fg2 = (twoM + env.fg2 * 60) / (twoA + 60);
  const ftp = (s.ftm + env.ftp * 30) / (s.fta + 30);
  const poss = s.fga + 0.44 * s.fta + s.tov;
  const gs = s.pts + 0.4 * s.fgm - 0.7 * s.fga - 0.4 * (s.fta - s.ftm) + 0.7 * s.orb + 0.3 * s.drb + s.stl + 0.7 * s.ast + 0.7 * s.blk - 0.4 * s.pf - s.tov;
  return {
    min: s.min,
    mpg: s.gp ? s.min / s.gp : 0,
    pts: s.pts * k,
    fga: s.fga * k,
    tpa: s.tpa * k,
    fta: s.fta * k,
    orb: s.orb * k,
    drb: s.drb * k,
    ast: s.ast * k,
    stl: s.stl * k,
    blk: s.blk * k,
    tov: s.tov * k,
    pf: s.pf * k,
    fg2,
    fg3,
    ftp,
    usg: clamp(poss / m / env.possPerMin, 0.06, 0.42),
    gs36: gs * k,
    pm36: s.pm * k,
  };
}

/** Straight-line map with clamping: value v between (x0,y0) and (x1,y1). */
const lin = (v: number, x0: number, y0: number, x1: number, y1: number) => clamp(y0 + ((v - x0) / (x1 - x0)) * (y1 - y0), Math.min(y0, y1), Math.max(y0, y1));

/** Position from the listed group (G/F/C), size and what he does on the floor. */
export function positionOf(group: string, ht: number, r: Rates): { p: NPos; p2?: NPos } {
  const g = group.toUpperCase();
  const reb = r.orb + r.drb;
  if (g === "PG" || g === "SG" || g === "SF" || g === "PF") {
    return { p: g as NPos };
  }
  if (g.startsWith("G")) {
    // A big guard who runs the offense is still a point guard.
    if (r.ast >= 6.5) return ht >= 76 ? { p: "PG", p2: "SG" } : { p: "PG" };
    if (ht >= 79) return { p: "SF", p2: "SG" };
    const point = r.ast >= 5.2 || (ht <= 75 && r.ast >= 3.8) || ht <= 73;
    if (point) return ht >= 76 ? { p: "PG", p2: "SG" } : { p: "PG" };
    if (ht >= 78) return { p: "SG", p2: "SF" };
    return r.ast >= 4.2 ? { p: "SG", p2: "PG" } : { p: "SG" };
  }
  if (g.startsWith("F")) {
    const big = ht >= 81 || (ht >= 80 && reb >= 7) || (ht >= 79 && reb >= 9);
    if (big) return ht >= 82 && (r.blk >= 1.3 || reb >= 10.5) ? { p: "PF", p2: "C" } : ht <= 80 ? { p: "PF", p2: "SF" } : { p: "PF" };
    if (ht <= 78) return { p: "SF", p2: "SG" };
    return ht >= 80 ? { p: "SF", p2: "PF" } : { p: "SF" };
  }
  return ht <= 82 && r.tpa >= 2.5 ? { p: "C", p2: "PF" } : { p: "C" };
}

/** How athletic a body is for its age: peaks at 23–26, fades after 30. */
export function ageAthletic(age: number): number {
  if (age <= 21) return -1 + (age - 19) * 0.5;
  if (age <= 26) return 1.5;
  if (age <= 30) return 1.5 - (age - 26) * 0.9;
  return -2.1 - (age - 30) * 2.1;
}

/** Skills from rates. `r` should already blend his recent seasons. */
export function attrsFromRates(r: Rates, p: NPos, ht: number, age: number, exp: number): NAttrs {
  const big = p === "C" ? 1 : p === "PF" ? 0.6 : p === "SF" ? 0.25 : 0;
  const vol3 = clamp(r.tpa / 5.5, 0, 1.25);
  const twoA = Math.max(0, r.fga - r.tpa);
  const ftr = r.fga > 0 ? r.fta / r.fga : 0.2;
  // Three-point shot: accuracy counts for more the more he takes; non-shooters are read from their free throws.
  const acc3 = lin(r.fg3, 0.28, 52, 0.43, 97);
  const touch = lin(r.ftp, 0.55, 38, 0.9, 80);
  const tp = clamp(acc3 * Math.min(1, 0.35 + vol3 * 0.65) + touch * Math.max(0, 0.65 - vol3 * 0.65) + (vol3 > 1 ? (vol3 - 1) * 10 : 0), 25, 99);
  const ft = lin(r.ftp, 0.45, 35, 0.92, 98);
  // Finishing: two-point accuracy, pulled up for players who live at the line and on the glass.
  const ins = clamp(lin(r.fg2, 0.42, 48, 0.68, 96) + (ftr - 0.25) * 22 + big * 3 + clamp((r.pts - 14) * 0.45, -3, 6), 30, 99);
  // Mid-range: touch (free throws), two-point volume away from the rim (guards and wings take more of them).
  const mid = clamp(lin(r.ftp, 0.55, 45, 0.9, 86) * 0.55 + lin(r.fg2, 0.42, 50, 0.6, 85) * 0.25 + lin(twoA * (1 - big * 0.55), 1, 45, 11, 95) * 0.2 + clamp((r.pts - 16) * 0.5, -2, 6), 30, 99);
  const load = r.ast + r.usg * 20;
  const hnd = clamp(lin(load, 3, 42, 15, 95) - clamp((r.tov / Math.max(4, load) - 0.2) * 45, -6, 10) - big * 7, 28, 99);
  const pas = clamp(lin(r.ast, 0.8, 40, 10.5, 98) + clamp((r.ast / Math.max(0.6, r.tov) - 2) * 2.5, -4, 5), 28, 99);
  const orb = clamp(lin(r.orb, 0.2, 30, 4.6, 97), 25, 99);
  const drb = clamp(lin(r.drb, 1.6, 35, 10.5, 97), 28, 99);
  const blk = clamp(lin(r.blk, 0.05, 30, 2.7, 97), 25, 99);
  const stl = clamp(lin(r.stl, 0.4, 35, 2.2, 96), 28, 99);
  const size = lin(ht, 72, -10, 86, 12);
  const idf = clamp(42 + size * 1.7 + r.blk * 7.5 + r.drb * 1.5 - clamp((r.pf - 4.2) * 2.5, 0, 8) + clamp(r.pm36 * 0.5, -3, 3), 28, 99);
  const pdf = clamp(60 - big * 9 + r.stl * 9 + clamp(r.pm36 * 0.7, -4, 4) + clamp((r.mpg - 22) * 0.3, -3, 4) - clamp((r.pf - 4.5) * 2, 0, 6) - clamp((ht - 81) * 1.5, 0, 9), 30, 99);
  const ath = clamp(62 + ageAthletic(age) * 3.2 + r.orb * 1.6 + r.blk * 3.5 + r.stl * 3 + ftr * 14 - size * 0.25, 30, 99);
  const iq = clamp(54 + Math.min(exp, 12) * 1.1 + clamp((r.ast / Math.max(0.6, r.tov) - 1.6) * 4, -5, 9) + clamp((r.mpg - 18) * 0.55, -6, 9) + clamp(r.pm36 * 0.5, -3, 3) - clamp((r.pf - 4.5) * 2, 0, 5), 35, 99);
  return { ins, mid, tp, ft, hnd, pas, orb, drb, idf, pdf, stl, blk, ath, iq };
}

/** Tendencies from rates. */
export function tendFromRates(r: Rates, p: NPos): NTend {
  const big = p === "C" ? 1 : p === "PF" ? 0.6 : p === "SF" ? 0.25 : 0;
  const t3 = r.fga > 0 ? r.tpa / r.fga : 0.3;
  const ftr = r.fga > 0 ? r.fta / r.fga : 0.2;
  return {
    us: clamp(Math.round(r.usg * 250), 15, 99),
    t3: clamp(Math.round(t3 * 100), 0, 88),
    rim: clamp(Math.round(38 + big * 22 + (r.fg2 - 0.52) * 170 + (r.orb - 1) * 5 - (r.ftp - 0.76) * 45 + ftr * 20), 18, 95),
    fd: clamp(Math.round(ftr * 150), 5, 99),
  };
}

/**
 * Impact: one number for how much a player helps, from his box score, how much his coach
 * plays him, and (lightly, because it's noisy) what happens on the scoreboard with him out there.
 */
export function impactOf(r: Rates): number {
  const trust = r.min / (r.min + 1400);
  // Per-36 numbers flatter players in short, easy minutes: the fewer minutes a night, the less of it counts.
  const role = 0.55 + 0.45 * Math.min(1, r.mpg / 32);
  return r.gs36 * role + 0.2 * (r.mpg - 20) + r.pm36 * 0.45 * trust;
}

/** Overall for a rank among the league's players (1 = best). Fixed points, straight lines between. */
const CURVE: [number, number][] = [
  [1, 97],
  [3, 95.5],
  [6, 93.5],
  [10, 92],
  [18, 89.5],
  [30, 87],
  [45, 85],
  [60, 83],
  [80, 81.3],
  [100, 80],
  [150, 77],
  [220, 74.2],
  [300, 71.5],
  [380, 68.6],
  [450, 66],
  [520, 62],
  [600, 57],
  [800, 50],
];
export function ovrForRank(rank: number): number {
  let prev = CURVE[0]!;
  for (const pt of CURVE) {
    if (rank <= pt[0]) {
      const span = pt[0] - prev[0] || 1;
      return prev[1] + ((rank - prev[0]) / span) * (pt[1] - prev[1]);
    }
    prev = pt;
  }
  return prev[1];
}

/** Expected rookie overall by draft pick (used when a young player hasn't played enough to judge). */
export function rookieOvr(pick: number): number {
  if (pick <= 0) return 58;
  if (pick <= 60) return lin(Math.log(pick), 0, 77, Math.log(60), 60.5);
  return 58;
}

/** Peak-age curve: how much of his ceiling a player has reached by age (for setting hidden potential). */
export function growthLeft(age: number): number {
  if (age <= 19) return 11;
  if (age <= 26) return Math.max(0, (26 - age) * 1.45);
  return 0;
}
