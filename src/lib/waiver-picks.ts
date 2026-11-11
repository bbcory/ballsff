/**
 * Who belongs on a waiver post (pure, tested). Written for a 12-team PPR
 * redraft manager deciding where a claim goes this week, so a player has to
 * clear three bars, then gets ranked:
 *
 * 1. Available: under 45% rostered, not out, not a short-term fill-in.
 * 2. A real job: recent opportunity in games he actually played (35%+ snaps):
 *    RB 10+ touches or 40%+ of carries (or the lead is on IR); WR 5.5+ targets
 *    or 17%+ target share; TE 5+ targets or 15%+ share (blocking tight ends
 *    don't qualify); QB the team's starter.
 * 3. Startable soon: a projection (this week blended with rest of season)
 *    above a per-position floor and within reach of a 12-team starter at
 *    his position (QB12, RB24, WR36, TE12).
 *
 * Ranking: how close he is to starter level (the biggest part), a rising role
 * (share jump over the last two games, a lead on IR), a hot stretch, the Lab's
 * breakout call, and whether other managers are already noticing him. Players
 * nobody rosters (under 3%) only make it with a clear role change or a real
 * add wave.
 *
 * Openings (context): the week's best adds are often backups whose starter
 * just got hurt. A player next in line behind a starter who is out, doubtful
 * or on IR counts as having the job (no past touches needed) and is projected
 * to inherit most of the starter's work. A starter who is only questionable
 * opens the job when other managers are clearly moving on the backup.
 *
 * Other managers (market): Sleeper's trending adds (last 48 h) and ESPN's
 * week-over-week roster change are a vote, never a pass. A player still has to
 * clear all three bars above; the market only moves him up the board, and a
 * trending player our numbers say isn't startable stays off the post.
 */
import type { LabPlayer } from "./lab";
import { isOut } from "./lab";
import type { LabIntel } from "./lab-boards";
import { usageMovers } from "./lab-boards";
import { availability, type RoleInfo } from "./player-context";
import type { Forecast } from "./prediction-engine";

export const WAIVER_MAX_ROSTERED = 45;
const POS = ["QB", "RB", "WR", "TE"];
/** 12-team starters at each position. */
const STARTER_LINE: Record<string, number> = { QB: 12, RB: 24, WR: 36, TE: 12 };
/** Weekly points below which nobody starts him, whatever the role. */
const FLOOR: Record<string, number> = { QB: 14, RB: 8, WR: 8, TE: 7 };
/** How far under the starter line still counts as "within reach". */
const REACH: Record<string, number> = { QB: 5, RB: 4, WR: 4, TE: 3 };

/** What other managers are doing with a player: Sleeper adds in the last 48 h, ESPN roster change (percentage points, a week). */
export interface MarketSignal { adds?: number | null; change?: number | null }

/** 0–1: how loud the add wave is (Sleeper adds against the busiest add on the list, ESPN change against +15 points). */
export function marketHeat(m: MarketSignal | undefined, maxAdds: number) {
  if (!m) return 0;
  const adds = isNum(m.adds) && maxAdds > 0 ? Math.min(1, m.adds / maxAdds) : 0;
  const change = isNum(m.change) && m.change > 0 ? Math.min(1, m.change / 15) : 0;
  return Math.max(adds, change);
}

/** A job that just opened: the starter ahead of him is hurt. */
export interface Opening { lead: LabPlayer; status: "long" | "out" | "questionable" }

/** Share of the injured starter's weekly points the next man up is projected to take. */
const INHERIT: Record<string, number> = { QB: 0.85, RB: 0.7, TE: 0.6, WR: 0.5 };

/**
 * Is he next in line for a starter's job that just opened? RB/TE/QB: the
 * number-two behind a starter who is out/doubtful/questionable, or the new
 * lead with the old one on IR. WR: the number-four behind an injured top-three
 * receiver, or a top-four receiver with a teammate's real role on IR.
 */
export function openingFor(p: LabPlayer, roles: Map<string, RoleInfo>, players: LabPlayer[]): Opening | null {
  const role = roles.get(p.id);
  if (!role || availability(p.injury) !== "healthy" && availability(p.injury) !== "questionable") return null;
  const mates = players.filter((o) => o.team === p.team && o.pos === p.pos && o.id !== p.id);
  const hurt = (o: LabPlayer) => availability(o.injury);
  const statusOf = (o: LabPlayer): Opening["status"] | null => { const a = hurt(o); return a === "long" ? "long" : a === "out" ? "out" : a === "questionable" ? "questionable" : null; };
  const worth = (o: LabPlayer) => Math.max(o.perWeek, o.ppg);
  if (p.pos === "WR") {
    if (role.order === 4) {
      const lead = mates.filter((o) => (roles.get(o.id)?.order ?? 99) <= 3 && statusOf(o) && statusOf(o) !== "long").sort((a, b) => worth(b) - worth(a))[0];
      if (lead) return { lead, status: statusOf(lead)! };
    }
    if (role.order <= 4) {
      const lead = mates.filter((o) => statusOf(o) === "long" && o.ppg >= 10 && o.ppg > p.ppg).sort((a, b) => b.ppg - a.ppg)[0];
      if (lead) return { lead, status: "long" };
    }
    return null;
  }
  if (role.order === 2 && role.lead && role.lead.id !== p.id) {
    const st = statusOf(role.lead);
    if (st && st !== "long") return { lead: role.lead, status: st };
  }
  if (role.order === 1 && role.leadOnIr) {
    const lead = mates.filter((o) => statusOf(o) === "long").sort((a, b) => worth(b) - worth(a))[0];
    if (lead) return { lead, status: "long" };
  }
  return null;
}

export interface WaiverPick {
  player: LabPlayer;
  score: number;
  rostered: number;
  /** This week blended with rest of season, per week. */
  proj: number;
  /** Points above (+) or below (−) a 12-team starter at the position. */
  gap: number;
  /** One line on why he's worth a claim. */
  reason: string;
  /** 0–1 how hard other managers are adding him. */
  heat?: number;
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Recent workload in games he really played (35%+ snaps when we have snaps). */
export function recentJob(p: LabPlayer, intel: LabIntel | null | undefined, n = 3) {
  const rows = [...(intel?.usage[p.id] ?? [])].sort((a, b) => b.w - a.w).filter((u) => {
    const s = intel?.extra?.[p.id]?.snap[String(u.w)];
    const snap = isNum(s) ? (s <= 1 ? s * 100 : s) : null;
    return snap === null ? u.car + (u.tgt ?? 0) > 0 : snap >= 35;
  }).slice(0, n);
  const snaps = rows.map((u) => intel?.extra?.[p.id]?.snap[String(u.w)]).filter(isNum).map((s) => (s <= 1 ? s * 100 : s));
  return {
    games: rows.length,
    touches: mean(rows.map((u) => u.car + (u.tgt ?? 0))) ?? 0,
    targets: mean(rows.map((u) => u.tgt ?? 0)) ?? 0,
    carShare: mean(rows.map((u) => u.carShare).filter(isNum)),
    tgtShare: mean(rows.map((u) => u.tgtShare).filter(isNum)),
    ppr: mean(rows.map((u) => u.ppr)),
    snap: mean(snaps),
  };
}

export function hasJob(p: LabPlayer, job: ReturnType<typeof recentJob>, role: RoleInfo | undefined) {
  if (p.pos === "QB") return role?.role === "lead";
  if (p.pos === "RB") return Boolean(role?.leadOnIr) || (job.games >= 1 && (job.touches >= 10 || (job.carShare ?? 0) >= 0.4));
  if (p.pos === "WR") return job.games >= 1 && (job.targets >= 5.5 || (job.tgtShare ?? 0) >= 0.17);
  if (p.pos === "TE") return job.games >= 1 && (job.targets >= 5 || (job.tgtShare ?? 0) >= 0.15);
  return false;
}

/** Weekly points of the last 12-team starter at each position (rest-of-season per week). */
export function starterLines(players: LabPlayer[]) {
  const out: Record<string, number> = {};
  for (const pos of POS) {
    const list = players.filter((p) => p.pos === pos && !isOut(p.injury)).map((p) => p.perWeek).sort((a, b) => b - a);
    out[pos] = list[(STARTER_LINE[pos] ?? 12) - 1] ?? 0;
  }
  return out;
}

export function waiverBoard(players: LabPlayer[], intel: LabIntel | null | undefined, roles: Map<string, RoleInfo>, opts: { recent?: Set<string> | undefined; exclude?: Set<string> | undefined; forecasts?: Forecast[] | undefined; market?: Map<string, MarketSignal> | undefined } = {}): WaiverPick[] {
  const maxAdds = Math.max(0, ...[...(opts.market?.values() ?? [])].map((m) => (isNum(m.adds) ? m.adds : 0)));
  const lines = starterLines(players);
  const movers = new Map(usageMovers(players, intel ?? null, { window: 2, dir: "up" }).map((m) => [m.player.id, m]));
  const breakout = new Map((opts.forecasts ?? []).map((f) => [f.id, f.scores.breakout]));
  const out: WaiverPick[] = [];
  for (const p of players) {
    if (!POS.includes(p.pos) || opts.recent?.has(p.id) || opts.exclude?.has(p.id)) continue;
    const rostered = intel?.rostered?.[p.id];
    if (!isNum(rostered) || rostered >= WAIVER_MAX_ROSTERED) continue;
    if (isOut(p.injury) || /doubtful/i.test(p.injury ?? "")) continue;
    const role = roles.get(p.id);
    const market = opts.market?.get(p.id);
    const heat = marketHeat(market, maxAdds);
    // A starter who's only questionable opens the job when other managers are clearly moving.
    const open = openingFor(p, roles, players);
    const opened = open && (open.status !== "questionable" || heat >= 0.4) ? open : null;
    // A fill-in is a waiver add the week the starter is out — that's the opening.
    if (role?.fillIn && !opened) continue;
    const job = recentJob(p, intel);
    if (!hasJob(p, job, role) && !opened) continue;
    let proj = p.week > 0 ? 0.45 * p.week + 0.55 * p.perWeek : p.perWeek;
    if (opened) {
      const inherit = (INHERIT[p.pos] ?? 0.5) * Math.max(opened.lead.perWeek, opened.lead.ppg) * (opened.status === "questionable" ? 0.8 : 1);
      proj = Math.max(proj, inherit);
    }
    const gap = proj - (lines[p.pos] ?? 0);
    if (proj < (FLOOR[p.pos] ?? 8) || gap < -(REACH[p.pos] ?? 4)) continue;
    const move = movers.get(p.id);
    const jump = move ? Math.max(0, move.jump) : 0;
    const roleChange = Boolean(role?.leadOnIr) || jump >= 10 || Boolean(opened);
    // Nobody's adding him and nothing about his job changed: not a post.
    if (rostered < 3 && !roleChange && heat < 0.3) continue;
    const hot = job.ppr !== null && p.ppg > 0 && job.ppr >= p.ppg * 1.15 + 1;
    const b = breakout.get(p.id) ?? 0;
    let score = 50 + Math.max(-25, Math.min(25, (gap / (REACH[p.pos] ?? 4)) * 10));
    score += Math.min(20, jump) * 1.2 + (role?.leadOnIr ? 8 : 0) + (hot ? 5 : 0) + (b >= 55 ? (b - 55) * 0.3 : 0);
    // The job just opened this week: the most urgent claim on the wire.
    if (opened && !role?.leadOnIr) score += opened.status === "long" ? 10 : opened.status === "out" ? 9 : 4;
    score += rostered >= 15 ? 3 : rostered < 3 ? -6 : 0;
    // Other managers are already moving: a claim this week has competition.
    score += heat * 14;
    const injuryWord = (o: Opening) => o.status === "long" ? "on IR" : /doubt/i.test(o.lead.injury) ? "doubtful" : o.status === "out" ? "out" : "banged up";
    const why = opened
      ? `${opened.status === "long" ? "takes over" : "next up"} with ${opened.lead.name} ${injuryWord(opened)}`
      : role?.leadOnIr && role.lead
      ? `starting with ${role.lead.name} on IR`
      : move && move.jump >= 5
        ? `${move.kind === "carries" ? "carry" : "target"} share up to ${Math.round(move.now)}% (from ${Math.round(move.before)}%) the last ${move.games} games`
        : p.pos === "RB" ? `${Math.round(job.touches)} touches a game lately` : p.pos === "QB" ? "the starter" : `${Math.round(job.targets)} targets a game lately`;
    const buzz = market && isNum(market.change) && market.change >= 2
      ? `; up ${r1(market.change)}% in rostered leagues this week`
      : market && isNum(market.adds) && heat >= 0.25 ? "; one of the most-added players right now" : "";
    out.push({ player: p, score: r1(score), rostered, proj: r1(proj), gap: r1(gap), reason: `${Math.round(rostered)}% rostered; ${why}; projects ${r1(proj)} a week${buzz}`, heat: r1(heat) });
  }
  return out.sort((a, b) => b.score - a.score || b.proj - a.proj);
}

/** Variety on one post: one per NFL team, at most two RBs or WRs and one QB or TE. */
export function pickWaivers(board: WaiverPick[], n: number) {
  const out: WaiverPick[] = [], teams = new Set<string>(), count: Record<string, number> = {};
  const cap: Record<string, number> = { QB: 1, TE: 1, RB: 2, WR: 2 };
  for (const w of board) {
    if (out.length >= n) break;
    const p = w.player;
    if (p.team && teams.has(p.team)) continue;
    if ((count[p.pos] ?? 0) >= (cap[p.pos] ?? 2)) continue;
    out.push(w); if (p.team) teams.add(p.team); count[p.pos] = (count[p.pos] ?? 0) + 1;
  }
  return out;
}
