/**
 * Player Trends boards: client-safe helpers built only from LabIntel usage and
 * extra (snap / red-zone / goal-line). Missing values stay null — never filled.
 */
import type { LabIntel, UsageWeek } from "./lab-boards";
import type { LabPlayer } from "./lab";

export type TrendKey =
  | "snap" | "tgtShare" | "carShare" | "air" | "wopr" | "rz" | "gl" | "adot" | "ppr" | "xfp" | "yac" | "sep" | "ryoe"
  | AdvKey | "dropRate" | "deepRate" | "deepAttRate" | "hvt" | PffKey;
/** PFF Pro weekly charting, stored in extra.adv as `pff_<name>`. */
export type PffKey =
  | "pff_routes" | "pff_routeRate" | "pff_yprr" | "pff_tprr" | "pff_slot" | "pff_wide" | "pff_inline" | "pff_grRoute" | "pff_grOff"
  | "pff_adotP" | "pff_cRate" | "pff_mtfRec" | "pff_yacR" | "pff_mtfRush" | "pff_elusive" | "pff_ycoAtt" | "pff_breakaway" | "pff_grRun" | "pff_zone"
  | "pff_grPass" | "pff_btt" | "pff_twp" | "pff_ttt" | "pff_acc" | "pff_p2s" | "pff_dropbacks" | "pff_pressPct" | "pff_blitzPct" | "pff_grPress" | "pff_scrambles";
/** Advanced weekly stats stored in extra.adv (PFR advanced + FTN charting). */
export type AdvKey =
  | "drops" | "catchable" | "contested" | "paTgt" | "brkRec" | "brkRush" | "ybc" | "yaco" | "in10"
  | "badThrow" | "pressure" | "sacked" | "blitzed" | "paRate" | "oop"
  | "deepTgt" | "deepRec" | "deepYd" | "ezTgt" | "uay" | "tgt3d" | "deepAtt" | "scr";
const ADV = new Set<string>(["pff_routes", "pff_routeRate", "pff_yprr", "pff_tprr", "pff_slot", "pff_wide", "pff_inline", "pff_grRoute", "pff_grOff", "pff_adotP", "pff_cRate", "pff_mtfRec", "pff_yacR", "pff_mtfRush", "pff_elusive", "pff_ycoAtt", "pff_breakaway", "pff_grRun", "pff_zone", "pff_grPass", "pff_btt", "pff_twp", "pff_ttt", "pff_acc", "pff_p2s", "pff_dropbacks", "pff_pressPct", "pff_blitzPct", "pff_grPress", "pff_scrambles", "drops", "catchable", "contested", "paTgt", "brkRec", "brkRush", "ybc", "yaco", "in10", "badThrow", "pressure", "sacked", "blitzed", "paRate", "oop", "deepTgt", "deepRec", "deepYd", "ezTgt", "uay", "tgt3d", "deepAtt", "scr"]);

export const TREND_LABEL: Record<TrendKey, string> = {
  snap: "Snap %", tgtShare: "Target share", carShare: "Carry share", air: "Air-yard share", wopr: "WOPR",
  rz: "Red-zone touches", gl: "Goal-line carries", adot: "aDOT", ppr: "PPR points", xfp: "Expected PPR",
  yac: "Yards after catch", sep: "Separation", ryoe: "Rush yds over expected",
  drops: "Drops", dropRate: "Drop rate", catchable: "Catchable targets", contested: "Contested targets", paTgt: "Play-action targets",
  brkRec: "Broken tackles (rec)", brkRush: "Broken tackles (rush)", ybc: "Yds before contact/att", yaco: "Yds after contact/att",
  in10: "Carries inside 10", badThrow: "Bad-throw %", pressure: "Pressured %", sacked: "Sacks taken", blitzed: "Blitzes faced",
  paRate: "Play-action rate", oop: "Out-of-pocket %",
  deepTgt: "Deep targets (20+ yds)", deepRate: "Deep target rate", deepRec: "Deep catches", deepYd: "Deep receiving yds",
  ezTgt: "End-zone targets", uay: "Air yds not caught", tgt3d: "Third-down targets", hvt: "High-value touches",
  deepAtt: "Deep throws (20+ yds)", deepAttRate: "Deep throw rate", scr: "Scrambles",
  pff_routes: "Routes run", pff_routeRate: "Route participation", pff_yprr: "Yards per route run", pff_tprr: "Targets per route",
  pff_slot: "Slot snap %", pff_wide: "Wide snap %", pff_inline: "Inline snap %", pff_grRoute: "PFF route grade", pff_grOff: "PFF offense grade",
  pff_adotP: "Avg depth of target (PFF)", pff_cRate: "Contested catch rate", pff_mtfRec: "Missed tackles forced (rec)", pff_yacR: "YAC per catch",
  pff_mtfRush: "Missed tackles forced (rush)", pff_elusive: "Elusive rating", pff_ycoAtt: "Yds after contact/att (PFF)", pff_breakaway: "Breakaway %",
  pff_grRun: "PFF rushing grade", pff_zone: "Zone-run share", pff_grPass: "PFF passing grade", pff_btt: "Big-time throw %", pff_twp: "Turnover-worthy play %",
  pff_ttt: "Time to throw (s)", pff_acc: "Adjusted accuracy %", pff_p2s: "Pressure-to-sack %", pff_dropbacks: "Dropbacks",
  pff_pressPct: "Pressured dropback %", pff_blitzPct: "Blitzed dropback %", pff_grPress: "PFF grade under pressure", pff_scrambles: "Scrambles",
};
export const PCT_KEYS = new Set<TrendKey>(["snap", "tgtShare", "carShare", "air", "dropRate", "deepRate", "deepAttRate", "badThrow", "pressure", "paRate", "oop", "pff_routeRate", "pff_tprr", "pff_slot", "pff_wide", "pff_inline", "pff_cRate", "pff_breakaway", "pff_zone", "pff_btt", "pff_twp", "pff_acc", "pff_p2s", "pff_pressPct", "pff_blitzPct"]);
/** Advanced stats shown per position (chart tab, boards, "What changed"). */
export const ADV_BY_POS: Record<string, TrendKey[]> = {
  QB: ["deepAttRate", "deepAtt", "scr", "pff_grPass", "pff_btt", "pff_twp", "pff_acc", "pff_ttt", "pff_pressPct", "pff_grPress", "pff_p2s", "pff_blitzPct", "pff_scrambles", "badThrow", "pressure", "sacked", "blitzed", "paRate", "oop"],
  RB: ["hvt", "tgt3d", "ezTgt", "pff_routes", "pff_routeRate", "pff_yprr", "pff_tprr", "pff_elusive", "pff_mtfRush", "pff_ycoAtt", "pff_breakaway", "pff_grRun", "pff_zone", "in10", "ybc", "yaco", "brkRush", "brkRec", "catchable"],
  WR: ["deepRate", "deepTgt", "deepRec", "deepYd", "ezTgt", "uay", "tgt3d", "pff_routes", "pff_routeRate", "pff_yprr", "pff_tprr", "pff_slot", "pff_wide", "pff_grRoute", "pff_adotP", "pff_cRate", "pff_mtfRec", "pff_yacR", "catchable", "contested", "drops", "dropRate", "paTgt", "brkRec"],
  TE: ["deepRate", "deepTgt", "ezTgt", "uay", "tgt3d", "pff_routes", "pff_routeRate", "pff_yprr", "pff_tprr", "pff_slot", "pff_inline", "pff_wide", "pff_grRoute", "pff_cRate", "pff_mtfRec", "catchable", "contested", "drops", "dropRate", "paTgt", "brkRec"],
};
export const fmt = (k: TrendKey, v: number | null) => (v == null ? "—" : PCT_KEYS.has(k) ? `${Math.round(v)}%` : `${Math.round(v * 10) / 10}`);

/** Main stats per position for the landing boards. */
export const POS_BOARDS: Record<string, TrendKey[]> = {
  QB: ["ppr", "deepAttRate", "scr", "pff_grPass", "pff_btt", "pff_twp", "pff_acc", "carShare", "adot", "badThrow", "pressure", "paRate"],
  RB: ["snap", "carShare", "rz", "hvt", "tgtShare", "pff_routeRate", "pff_elusive", "pff_mtfRush", "pff_ycoAtt", "in10", "yaco", "brkRush"],
  WR: ["tgtShare", "deepRate", "ezTgt", "uay", "pff_routeRate", "pff_yprr", "pff_tprr", "pff_slot", "air", "wopr", "snap", "catchable", "contested", "dropRate"],
  TE: ["tgtShare", "ezTgt", "deepRate", "pff_routeRate", "pff_yprr", "pff_tprr", "pff_inline", "snap", "wopr", "air", "catchable", "contested", "dropRate"],
};
export const ALL_BOARD: TrendKey[] = ["ppr", "snap", "tgtShare", "carShare"];

const r1 = (n: number) => Math.round(n * 10) / 10;

export function weeksOf(intel: LabIntel | null | undefined, id: string): UsageWeek[] {
  return [...(intel?.usage[id] ?? [])].sort((a, b) => a.w - b.w);
}

/** One stat for one player-week, null when that week has no recorded line or the feed lacks the stat. */
export function trendValue(intel: LabIntel | null | undefined, id: string, w: number, key: TrendKey): number | null {
  const u = intel?.usage[id]?.find((x) => x.w === w);
  if (!u) return null;
  if (key === "snap" || key === "rz" || key === "gl") return intel?.extra?.[id]?.[key]?.[String(w)] ?? null;
  if (ADV.has(key)) return intel?.extra?.[id]?.adv?.[key]?.[String(w)] ?? null;
  const adv = (k: string) => intel?.extra?.[id]?.adv?.[k]?.[String(w)];
  if (key === "deepRate") {
    const d = adv("deepTgt");
    return d == null || !u.tgt ? null : r1(Math.min(100, (d / u.tgt) * 100));
  }
  if (key === "deepAttRate") {
    const d = adv("deepAtt");
    return d == null || !u.att ? null : r1(Math.min(100, (d / u.att) * 100));
  }
  if (key === "hvt") {
    // High-value touches: targets plus carries inside the 10 (needs the play-by-play row for the week).
    return intel?.extra?.[id] ? (u.tgt ?? 0) + (adv("in10") ?? 0) : null;
  }
  if (key === "dropRate") {
    const d = intel?.extra?.[id]?.adv?.["drops"]?.[String(w)];
    return d == null || !u.tgt ? null : r1((d / u.tgt) * 100);
  }
  if (key === "tgtShare" || key === "carShare" || key === "air") { const v = u[key]; return v == null ? null : r1(v * 100); }
  if (key === "ppr") return u.ppr;
  if (key === "wopr") return u.wopr ?? null;
  return u.x?.[key] ?? null;
}

export function series(intel: LabIntel | null | undefined, id: string, key: TrendKey, n = 5): (number | null)[] {
  return weeksOf(intel, id).slice(-n).map((u) => trendValue(intel, id, u.w, key));
}

function meanOf(xs: (number | null)[]): number | null {
  const v = xs.filter((x): x is number => x != null);
  return v.length ? r1(v.reduce((a, b) => a + b, 0) / v.length) : null;
}

export interface LeaderRow { player: LabPlayer; value: number; spark: (number | null)[] }

/* Qualifying rules — keep cameo games and tiny samples off the leader boards. */
const ROUTE_RATE = new Set<string>(["pff_yprr", "pff_tprr", "pff_grRoute", "pff_slot", "pff_wide", "pff_inline"]);
const TARGET_RATE = new Set<string>(["deepRate", "deepRec", "deepYd", "uay", "dropRate", "pff_adotP", "pff_cRate", "pff_mtfRec", "pff_yacR", "catchable", "contested", "drops", "paTgt", "brkRec", "adot", "yac", "sep"]);
const RUSH_RATE = new Set<string>(["pff_elusive", "pff_mtfRush", "pff_ycoAtt", "pff_breakaway", "pff_grRun", "pff_zone", "ybc", "yaco", "brkRush", "ryoe", "in10"]);
const PASS_RATE = new Set<string>(["deepAttRate", "deepAtt", "pff_grPass", "pff_btt", "pff_twp", "pff_ttt", "pff_acc", "pff_p2s", "pff_pressPct", "pff_blitzPct", "pff_grPress", "badThrow", "pressure", "sacked", "blitzed", "paRate", "oop"]);
/** A game counts toward a sample only if he played a real share of snaps (when snaps are known). */
export const MIN_GAME_SNAP = 20;

/** Games needed for a season board (half the weeks played so far, at least 3) or a last-N window. */
export function minQualifyingGames(window: number, weeksPlayed: number): number {
  if (window > 0) return Math.min(window, Math.max(2, Math.ceil(window * 0.6)));
  return Math.max(3, Math.ceil(weeksPlayed * 0.5));
}

/** Per-game volume a rate stat needs, by the volume it's measured on. */
export function volumeFloor(key: string, pos: string): { field: "routes" | "tgt" | "car" | "att"; min: number } | null {
  if (ROUTE_RATE.has(key)) return { field: "routes", min: pos === "RB" ? 8 : 12 };
  if (TARGET_RATE.has(key)) return { field: "tgt", min: pos === "RB" ? 2 : 3 };
  if (RUSH_RATE.has(key)) return { field: "car", min: pos === "QB" ? 3 : 6 };
  if (PASS_RATE.has(key)) return { field: "att", min: 15 };
  return null;
}

/** Top players by their last-3-games average of a stat (min 2 recorded values). */
export interface LeaderOpts { window?: number; minSnap?: number; healthy?: boolean }
/** window = games (0 = season). minSnap drops games under that snap % (injury exits, cameo games) before averaging. healthy hides injury-tagged players. */
export function positionLeaders(players: LabPlayer[], intel: LabIntel | null | undefined, pos: string, key: TrendKey, limit = 5, opts: LeaderOpts = {}): LeaderRow[] {
  const { window = 3, minSnap = 0, healthy = false } = opts;
  const out: LeaderRow[] = [];
  for (const p of players) {
    if (pos !== "ALL" ? p.pos !== pos : !["QB", "RB", "WR", "TE"].includes(p.pos)) continue;
    if (healthy && p.injury) continue;
    let wk = weeksOf(intel, p.id);
    // Drop cameo games (under the snap floor) whenever snap data exists.
    const floor = Math.max(minSnap, MIN_GAME_SNAP);
    wk = wk.filter((u) => { const s = trendValue(intel, p.id, u.w, "snap"); return s == null ? minSnap === 0 : s >= floor; });
    if (window > 0) wk = wk.slice(-window);
    const vol = volumeFloor(key, p.pos);
    if (vol) {
      const per = wk.map((u) => (vol.field === "routes" ? trendValue(intel, p.id, u.w, "pff_routes") : vol.field === "tgt" ? u.tgt : vol.field === "car" ? u.car : u.att ?? null));
      const known = per.filter((x): x is number => x != null);
      if (known.length && known.reduce((a, b) => a + b, 0) / known.length < vol.min) continue;
    }
    const last = wk.map((u) => trendValue(intel, p.id, u.w, key));
    if (last.filter((x) => x != null).length < minQualifyingGames(window, intel?.lastWeek ?? 0)) continue;
    const value = meanOf(last);
    if (value == null) continue;
    out.push({ player: p, value, spark: series(intel, p.id, key, 5) });
  }
  return out.sort((a, b) => b.value - a.value).slice(0, limit);
}

/** Healthy, played the latest week — byes, missed games and injury tags are excluded. */
function eligible(p: LabPlayer, intel: LabIntel | null | undefined) {
  if (!intel?.lastWeek || p.injury) return false;
  return weeksOf(intel, p.id).at(-1)?.w === intel.lastWeek;
}

export interface MoveRow { player: LabPlayer; key: TrendKey; before: number; now: number; delta: number }

/** Biggest last-game change vs his previous 3 games, across snap / target / carry share. */
export function usageMoves(players: LabPlayer[], intel: LabIntel | null | undefined, pos: string, limit = 10): MoveRow[] {
  const out: MoveRow[] = [];
  for (const p of players) {
    if (pos !== "ALL" ? p.pos !== pos : !["RB", "WR", "TE"].includes(p.pos)) continue;
    if (!eligible(p, intel)) continue;
    const keys: TrendKey[] = p.pos === "RB" ? ["snap", "carShare", "tgtShare"] : p.pos === "QB" ? ["carShare"] : ["snap", "tgtShare"];
    let best: MoveRow | null = null;
    for (const key of keys) {
      const s = series(intel, p.id, key, 4);
      const now = s.at(-1);
      const before = meanOf(s.slice(0, -1));
      if (now == null || before == null || s.length < 3) continue;
      const delta = r1(now - before);
      if (!best || Math.abs(delta) > Math.abs(best.delta)) best = { player: p, key, before, now, delta };
    }
    if (best && Math.abs(best.delta) >= 5) out.push(best);
  }
  return out.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, limit);
}

export interface StreakRow { player: LabPlayer; values: number[] }

/** Snap % rising (or falling) 3 games in a row over his last 4 games, latest week played and healthy. */
export function snapStreaks(players: LabPlayer[], intel: LabIntel | null | undefined, pos: string, dir: "up" | "down", limit = 6): StreakRow[] {
  const out: StreakRow[] = [];
  for (const p of players) {
    if (pos !== "ALL" ? p.pos !== pos : !["RB", "WR", "TE"].includes(p.pos)) continue;
    if (!eligible(p, intel)) continue;
    const s = series(intel, p.id, "snap", 4);
    if (s.length < 4 || s.some((x) => x == null)) continue;
    const v = s as number[];
    const ok = v.every((x, i) => i === 0 || (dir === "up" ? x > v[i - 1]! : x < v[i - 1]!));
    if (ok && Math.abs(v[3]! - v[0]!) >= 5) out.push({ player: p, values: v });
  }
  return out.sort((a, b) => Math.abs(b.values[3]! - b.values[0]!) - Math.abs(a.values[3]! - a.values[0]!)).slice(0, limit);
}

/** Recent history: newest first, unique, max 5. */
export function pushRecent(list: string[], id: string, max = 5): string[] {
  return [id, ...list.filter((x) => x !== id)].slice(0, max);
}
