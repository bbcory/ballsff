/**
 * Rebuild NHL — what an overall is made of, and the curves the data build uses. Pure.
 *
 * Ratings are never typed in: scripts/rebuild-data/nhl-build.ts turns real stats into
 * per-attribute percentiles, a value rank within the position becomes an overall on the
 * curves below, and fitAttrs moves the attribute set to agree with it. To change a rating,
 * change the formula.
 */
import { clamp, GL_ATTRS, isF, SK_ATTRS, type HAttr, type HAttrs, type HPlayer, type HPos, type HTend } from "./types";

/** How much each skill counts toward a position's overall (each row sums to 1). */
export const OVR_W: Record<HPos, Partial<Record<HAttr, number>>> = {
  C: { sht: 0.15, pas: 0.17, skt: 0.14, hnd: 0.12, ofs: 0.15, dfs: 0.14, phy: 0.05, fo: 0.05, dis: 0.01, end: 0.02 },
  L: { sht: 0.2, pas: 0.15, skt: 0.15, hnd: 0.13, ofs: 0.16, dfs: 0.11, phy: 0.07, dis: 0.01, end: 0.02 },
  R: { sht: 0.2, pas: 0.15, skt: 0.15, hnd: 0.13, ofs: 0.16, dfs: 0.11, phy: 0.07, dis: 0.01, end: 0.02 },
  D: { dfs: 0.27, skt: 0.16, pas: 0.14, ofs: 0.1, hnd: 0.08, sht: 0.06, phy: 0.12, dis: 0.02, end: 0.05 },
  G: { gre: 0.3, gpo: 0.3, grb: 0.15, gco: 0.17, gst: 0.08 },
};

/** Facts about him rather than how good he is: they count a little, but they don't make a player's best side. */
const FACTS: HAttr[] = ["fo", "dis", "end", "gst", "phy"];
/** How far a skater's best skills pull his overall above his plain average, and the size of that pull for a typical regular. */
const PEAK = 0.55;
const PEAK_PAR = 2.5;
/** Above this, each point is worth more: the last few points separate the best players in the world. */
const STAR_AT = 80;
const STAR_PULL = 1.45;

/**
 * The overall: the weighted average of his skills, pulled toward what he does best. A scorer who can't
 * hit is still a star, so an elite player doesn't need a 99 in everything.
 */
export function overallOf(p: HPos, a: HAttrs): number {
  let sum = 0;
  let w = 0;
  const row = OVR_W[p];
  const main: [number, number][] = [];
  for (const k in row) {
    const wt = row[k as HAttr] as number;
    const v = a[k as HAttr] ?? 50;
    sum += v * wt;
    w += wt;
    if (!FACTS.includes(k as HAttr)) main.push([v, wt]);
  }
  const mean = sum / (w || 1);
  if (p === "G") return Math.round(clamp(mean, 30, 99));
  // His best side: the top half of his skills by weight.
  main.sort((x, y) => y[0] - x[0]);
  let left = main.reduce((t, x) => t + x[1], 0) / 2;
  const half = left;
  let top = 0;
  for (const [v, wt] of main) {
    const use = Math.min(left, wt);
    top += v * use;
    left -= use;
    if (left <= 0) break;
  }
  const x = mean + PEAK * (top / half - mean) - PEAK_PAR;
  return Math.round(clamp(x > STAR_AT ? STAR_AT + (x - STAR_AT) * STAR_PULL : x, 30, 99));
}

/**
 * Move the skills that make him good until the set agrees with a target overall. Strength follows at a third of
 * the pace; faceoffs, discipline and stamina are facts about him and stay put.
 */
export function fitAttrs(p: HPos, attrs: HAttrs, target: number): HAttrs {
  const keys: HAttr[] = p === "G" ? GL_ATTRS : SK_ATTRS;
  const out: HAttrs = {};
  for (const k of keys) out[k] = clamp(Math.round(attrs[k] ?? 50), 30, 99);
  let cur = overallOf(p, out);
  for (let i = 0; i < 90 && cur !== target; i++) {
    const step = target > cur ? 1 : -1;
    let moved = false;
    for (const k of keys) {
      if (k === "fo" || k === "dis" || k === "end" || k === "gst" || (k === "phy" && i % 3 !== 2)) continue;
      const v = (out[k] as number) + step;
      if (v < 30 || v > 99) continue;
      out[k] = v;
      moved = true;
      cur = overallOf(p, out);
      if (cur === target) break;
    }
    if (!moved && i % 3 === 2) break;
  }
  return out;
}

/** A percentile (0 worst … 1 best) as a skill number. */
export function pctToRating(pct: number): number {
  const pts: [number, number][] = [
    [0, 42],
    [0.1, 55],
    [0.25, 62],
    [0.5, 70],
    [0.75, 78],
    [0.9, 85],
    [0.97, 91],
    [0.995, 96],
    [1, 99],
  ];
  return Math.round(interp(pts, clamp(pct, 0, 1)));
}

function interp(pts: [number, number][], x: number): number {
  if (x <= (pts[0] as [number, number])[0]) return (pts[0] as [number, number])[1];
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i] as [number, number];
    const [x0, y0] = pts[i - 1] as [number, number];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1);
  }
  return (pts[pts.length - 1] as [number, number])[1];
}

/**
 * Overall by rank within a position group (rank 1 = best in the league).
 * The spread is wide on purpose: a few players in the mid 90s, a first-liner in the high 80s,
 * a regular in the high 70s, the last man on a roster about 70.
 */
const RANK_CURVE: Record<"F" | "D" | "G", [number, number][]> = {
  F: [[1, 98], [3, 96], [10, 93], [25, 90], [50, 87], [100, 83], [150, 80.5], [200, 78.5], [300, 75], [416, 71.5], [520, 68], [700, 63]],
  D: [[1, 96], [3, 94], [8, 91.5], [20, 88], [40, 85], [64, 82.5], [100, 79.5], [128, 77.5], [192, 74], [224, 72], [300, 67.5], [400, 62.5]],
  G: [[1, 95], [3, 92.5], [8, 89.5], [16, 86.5], [24, 84], [32, 82], [48, 78.5], [64, 75.5], [90, 70], [120, 65]],
};
export function rankToOvr(rank: number, group: "F" | "D" | "G"): number {
  return Math.round(interp(RANK_CURVE[group], Math.max(1, rank)));
}

// ---------------------------------------------------------------- roles

export interface Role {
  key: string;
  label: string;
  note: string;
}
export const ROLES: Record<string, Role> = {
  sniper: { key: "sniper", label: "Sniper", note: "Shoots first. Needs someone to get him the puck." },
  playmaker: { key: "playmaker", label: "Playmaker", note: "Sets up others. Best next to a shooter." },
  twoway: { key: "twoway", label: "Two-Way Forward", note: "Helps at both ends. Fits on any line." },
  power: { key: "power", label: "Power Forward", note: "Wins pucks and goes to the net." },
  grinder: { key: "grinder", label: "Grinder", note: "Energy, hits and forecheck. A bottom-six job." },
  checker: { key: "checker", label: "Checker", note: "Shuts the other team's best line down and kills penalties." },
  mover: { key: "mover", label: "Puck-Mover", note: "Starts the attack from the back. Runs a power play." },
  twowayd: { key: "twowayd", label: "Two-Way Defenseman", note: "Sound at both ends." },
  shutdown: { key: "shutdown", label: "Shutdown Defenseman", note: "Takes the hard minutes and kills penalties." },
  physical: { key: "physical", label: "Physical Defenseman", note: "Clears the net and hits." },
  starter: { key: "starter", label: "Starter", note: "Carries the workload." },
  tandem: { key: "tandem", label: "Tandem Goalie", note: "Splits the net." },
  backup: { key: "backup", label: "Backup", note: "Plays the second night of back-to-backs." },
};

/** The role his skills fit. */
export function roleOf(p: HPos, a: HAttrs, ovr: number): string {
  if (p === "G") return ovr >= 82 ? "starter" : ovr >= 76 ? "tandem" : "backup";
  const sht = a.sht ?? 50;
  const pas = a.pas ?? 50;
  const ofs = a.ofs ?? 50;
  const dfs = a.dfs ?? 50;
  const phy = a.phy ?? 50;
  const off = (sht + pas + ofs) / 3;
  if (p === "D") {
    const moveScore = (pas + ofs + (a.skt ?? 50)) / 3;
    if (moveScore >= dfs + 4) return "mover";
    if (phy >= dfs + 2 && phy >= 76 && off < 68) return "physical";
    if (dfs >= moveScore + 6) return "shutdown";
    return "twowayd";
  }
  if (off < 66 && phy >= 74 && phy >= dfs) return "grinder";
  if (off < 68 && dfs >= off + 5) return "checker";
  if (phy >= 78 && sht >= pas && off >= 68) return "power";
  if (sht >= pas + 5) return "sniper";
  if (pas >= sht + 5) return "playmaker";
  if (dfs >= off - 2) return "twoway";
  return sht >= pas ? "sniper" : "playmaker";
}

// ---------------------------------------------------------------- what the engine reads

/**
 * What a skill is worth on the ice. The gap between a 92 and an 82 is much bigger than between an 82 and a 72:
 * a handful of players really do score twice what a good first-liner does.
 */
export const play = (v: number) => v + 1 + Math.max(0, v - 86) * 0.55;
const lift = (a: HAttrs): HAttrs => {
  const out: HAttrs = {};
  for (const k of ["sht", "pas", "skt", "hnd", "ofs", "dfs"] as const) out[k] = play(a[k] ?? 50);
  out.phy = a.phy ?? 50;
  return out;
};
/** How much a skater drives shots for (about 40–105). */
export function offOf(p: HPlayer): number {
  const a = lift(p.a);
  if (p.p === "D") return 0.3 * (a.pas ?? 50) + 0.25 * (a.ofs ?? 50) + 0.25 * (a.skt ?? 50) + 0.12 * (a.hnd ?? 50) + 0.08 * (a.sht ?? 50);
  return 0.24 * (a.ofs ?? 50) + 0.2 * (a.pas ?? 50) + 0.2 * (a.sht ?? 50) + 0.18 * (a.skt ?? 50) + 0.18 * (a.hnd ?? 50);
}
/** How much a skater holds shots against down. */
export function defOf(p: HPlayer): number {
  const a = lift(p.a);
  if (p.p === "D") return 0.62 * (a.dfs ?? 50) + 0.2 * (a.skt ?? 50) + 0.18 * (a.phy ?? 50);
  return 0.6 * (a.dfs ?? 50) + 0.25 * (a.skt ?? 50) + 0.15 * (a.phy ?? 50);
}
/** Goalie quality as one number. */
export function goalieOf(p: HPlayer): number {
  const a = p.a;
  return 0.32 * (a.gre ?? 50) + 0.32 * (a.gpo ?? 50) + 0.16 * (a.grb ?? 50) + 0.2 * (a.gco ?? 50);
}

/** The shot volume (0–99) a skater of this danger level has in the real league (fit to the starting data). */
export function shotTend(a: HAttrs): number {
  const x = (a.sht ?? 70) * 0.6 + (a.ofs ?? 70) * 0.4;
  return x <= 88.8 ? 48.8 + (x - 77.2) * 2.25 : 74.9 + (x - 88.8) * 1.36;
}

/** Default tendencies for a player the app made, from his ratings and role. */
export function tendFor(p: HPos, role: string, a: HAttrs): HTend {
  if (p === "G") return { s: 0, h: 0, b: 0, pn: 30 };
  const base: HTend = { s: shotTend(a), h: 50, b: 50, pn: 50 };
  if (role === "sniper") base.s += 6;
  if (role === "playmaker") base.s -= 6;
  if (role === "power") Object.assign(base, { s: base.s + 2, h: 74, pn: 60 });
  if (role === "grinder") Object.assign(base, { s: base.s - 4, h: 85, b: 58, pn: 68 });
  if (role === "checker") Object.assign(base, { s: base.s - 5, h: 60, b: 68 });
  if (role === "mover") Object.assign(base, { s: base.s + 5, h: 35, b: 45, pn: 42 });
  if (role === "shutdown") Object.assign(base, { s: base.s - 7, h: 58, b: 76 });
  if (role === "physical") Object.assign(base, { s: base.s - 5, h: 86, b: 68, pn: 72 });
  base.s = clamp(Math.round(base.s), 1, 99);
  base.pn = clamp(Math.round(base.pn + (70 - (a.dis ?? 70)) * 0.8), 5, 99);
  return base;
}

/** F or D or G group of a position. */
export const groupOf = (p: HPos): "F" | "D" | "G" => (p === "G" ? "G" : isF(p) ? "F" : "D");

/** A stable 32-bit hash of a string (for seeded variety by player id). */
export function hashId(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
