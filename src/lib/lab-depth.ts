/**
 * Team depth charts from real usage (pure, tested). Nov 30, 2026, Cory: a depth chart screen per
 * team, built on our own read of who is playing, not on anyone's preseason number.
 *
 * Order: share of the team's work over a player's last three games with that team, newest game
 * counting most, so a takeover shows within a game or two. (Handcuffs and the boards use the
 * slower `depthChart` in player-context.ts, which weighs the whole season; this screen answers
 * "who is playing now".) IR players come off the chart, a fill-in is flagged while the lead is
 * out this week, and a traded player starts fresh. Quarterbacks: whoever threw last and can play.
 */
import type { LabPlayer } from "./lab";
import type { LabIntel, UsageWeek } from "./lab-boards";
import { availability, type Availability } from "./player-context";

export const DEPTH_POSITIONS = ["QB", "RB", "WR", "TE"] as const;
export type DepthPos = (typeof DEPTH_POSITIONS)[number];

/** Spots listed per position (IR players with a real role are listed after them). */
const SPOTS: Record<DepthPos, number> = { QB: 2, RB: 4, WR: 6, TE: 3 };
/** Games behind the "recent" numbers. */
const RECENT_GAMES = 3;
/** A share change (points of share) between his last two games and the ones before that counts as a trend. */
const TREND_POINTS = 6;

export interface DepthRow {
  p: LabPlayer;
  pos: DepthPos;
  /** 1 = first on the chart; 99 = on IR. */
  order: number;
  /** "RB1", "WR3", "QB1"… or "IR". */
  label: string;
  /** Share of the team's work in the games he played, 0–100 (carries for RBs, targets for WR/TE). */
  share: number | null;
  /** Averages over his last few games with this team. */
  snap: number | null;
  targets: number | null;
  carries: number | null;
  /** Pass attempts per game (quarterbacks). */
  attempts: number | null;
  games: number;
  trend: "up" | "down" | null;
  /** Spots moved since before the latest week (+ = up the chart). */
  moved: number;
  status: Availability;
  fillIn: boolean;
  note: string | null;
}

export interface TeamDepth {
  team: string;
  rows: Record<DepthPos, DepthRow[]>;
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** His games with his current team, newest first. A game for another team says nothing about this chart. */
function gamesWith(p: LabPlayer, usage: UsageWeek[] | undefined): UsageWeek[] {
  return (usage ?? [])
    .filter((u) => (!u.team || u.team === p.team) && (u.car + (u.tgt ?? 0) + (u.att ?? 0) > 0))
    .sort((a, b) => b.w - a.w);
}

/** How much each of his last games counts toward his spot, newest first: the chart follows who is playing now. */
const RECENT_WEIGHTS = [1, 0.7, 0.45];

/** Share of the work over his last few games with this team, 0–1 (carries for backs, with catches counting some; targets otherwise). */
function recentShare(p: LabPlayer, games: UsageWeek[]): number | null {
  const recent = games.slice(0, RECENT_GAMES);
  if (!recent.length) return null;
  let ws = 0, sum = 0;
  recent.forEach((u, i) => {
    const w = RECENT_WEIGHTS[i] ?? 0.3;
    sum += w * (p.pos === "RB" ? Math.max(u.carShare ?? 0, (u.tgtShare ?? 0) * 0.6) : u.tgtShare ?? 0);
    ws += w;
  });
  return sum / ws;
}

/** Quarterback order: whoever threw in the team's latest game and can play, then the rest by scoring. */
function qbOrder(list: LabPlayer[], usage: LabIntel["usage"]): LabPlayer[] {
  let latest = 0;
  for (const p of list) for (const u of gamesWith(p, usage[p.id])) if ((u.att ?? 0) >= 5) latest = Math.max(latest, u.w);
  const threw = (p: LabPlayer) => gamesWith(p, usage[p.id]).find((u) => u.w === latest)?.att ?? 0;
  const canPlay = (p: LabPlayer) => availability(p.injury) !== "out";
  return [...list].sort((a, b) => Number(canPlay(b)) - Number(canPlay(a)) || (latest ? threw(b) - threw(a) : 0) || b.perWeek - a.perWeek);
}

/** Spot on the chart for every player who isn't on IR (1 = first). */
function orderMap(players: LabPlayer[], usage: LabIntel["usage"]): Map<string, number> {
  const out = new Map<string, number>();
  const groups = new Map<string, LabPlayer[]>();
  for (const p of players) {
    if (!p.team || !(DEPTH_POSITIONS as readonly string[]).includes(p.pos) || availability(p.injury) === "long") continue;
    const k = `${p.team}|${p.pos}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(p);
  }
  for (const list of groups.values()) {
    if (list[0]!.pos === "QB") { qbOrder(list, usage).forEach((p, i) => out.set(p.id, i + 1)); continue; }
    // Mostly his share of the work lately; scoring settles close calls and places players with no games yet.
    const score = (p: LabPlayer) => (recentShare(p, gamesWith(p, usage[p.id])) ?? 0) * 100 + p.perWeek * 0.5;
    [...list].sort((a, b) => score(b) - score(a)).forEach((p, i) => out.set(p.id, i + 1));
  }
  return out;
}

/** Every team's chart. Empty until usage data is in. */
export function teamDepthCharts(players: LabPlayer[], intel: Pick<LabIntel, "usage" | "extra" | "lastWeek"> | null): TeamDepth[] {
  if (!intel || !Object.keys(intel.usage ?? {}).length) return [];
  // Only games with his current team count: a traded player starts fresh on the new chart.
  const teamOf = new Map(players.map((p) => [p.id, p.team]));
  const usage: LabIntel["usage"] = {};
  for (const [id, weeks] of Object.entries(intel.usage)) usage[id] = weeks.filter((u) => !u.team || u.team === teamOf.get(id));
  const now = orderMap(players, usage);
  // The chart as it stood before the latest week, to show who moved.
  const last = intel.lastWeek ?? 0;
  const earlier: LabIntel["usage"] = {};
  for (const [id, weeks] of Object.entries(usage)) earlier[id] = weeks.filter((u) => u.w < last);
  const before = last > 1 ? orderMap(players, earlier) : new Map<string, number>();

  const byTeam = new Map<string, TeamDepth>();
  for (const p of players) {
    if (!p.team || !(DEPTH_POSITIONS as readonly string[]).includes(p.pos)) continue;
    const pos = p.pos as DepthPos;
    const status = availability(p.injury);
    const order = status === "long" ? 99 : now.get(p.id) ?? 99;
    const games = gamesWith(p, usage[p.id]);
    const recent = games.slice(0, RECENT_GAMES);
    const snaps = recent.map((u) => intel.extra?.[p.id]?.snap[String(u.w)]).filter((x): x is number => typeof x === "number");
    const shareOf = (u: UsageWeek) => (pos === "RB" ? u.carShare : u.tgtShare);
    const lastTwo = games.slice(0, 2).map(shareOf).filter((x): x is number => x != null);
    const older = games.slice(2, 6).map(shareOf).filter((x): x is number => x != null);
    let trend: DepthRow["trend"] = null;
    if (pos !== "QB" && lastTwo.length === 2 && older.length >= 2) {
      const diff = (avg(lastTwo)! - avg(older)!) * 100;
      trend = diff >= TREND_POINTS ? "up" : diff <= -TREND_POINTS ? "down" : null;
    }
    const was = before.get(p.id);
    const moved = order < 99 && was !== undefined && was < 99 && games.some((u) => u.w === last) ? was - order : 0;
    // Skip players with no part in the offense: deep on the chart with nothing to show, or on IR without a role.
    const rs = recentShare(p, games);
    const share = rs == null ? null : Math.round(rs * 1000) / 10;
    if (order === 99 ? (share ?? 0) < 8 && p.perWeek < 6 : order > SPOTS[pos]) continue;
    if (order < 99 && pos !== "QB" && !games.length && p.perWeek < 3) continue;
    const row: DepthRow = {
      p, pos, order,
      label: order === 99 ? "IR" : `${pos}${order}`,
      share: pos === "QB" ? null : share,
      snap: snaps.length ? Math.round(avg(snaps)!) : null,
      targets: pos === "QB" ? null : recent.length ? r1(avg(recent.map((u) => u.tgt ?? 0))!) : null,
      carries: recent.length ? r1(avg(recent.map((u) => u.car))!) : null,
      attempts: pos === "QB" && recent.length ? r1(avg(recent.map((u) => u.att ?? 0))!) : null,
      games: recent.length,
      trend,
      moved,
      status,
      fillIn: false,
      note: status === "long" ? "On IR, out for weeks" : pos === "QB" && order === 1 && status !== "out" && was !== undefined && was > 1 && was < 99 ? "New starter" : null,
    };
    const team = byTeam.get(p.team) ?? byTeam.set(p.team, { team: p.team, rows: { QB: [], RB: [], WR: [], TE: [] } }).get(p.team)!;
    team.rows[pos].push(row);
  }
  for (const t of byTeam.values()) for (const pos of DEPTH_POSITIONS) {
    const rows = t.rows[pos].sort((a, b) => a.order - b.order || b.p.perWeek - a.p.perWeek);
    const lead = rows[0];
    if (!lead || lead.order === 99) continue;
    const next = rows[1];
    // The lead is out this week: he keeps his spot and the next man is a fill-in.
    if (lead.status === "out" && next && next.order !== 99) {
      next.fillIn = true;
      next.note = `Filling in while ${lead.p.name} is out`;
    }
    // The usual lead is on IR and the man now on top had the smaller role.
    const ir = rows.find((r) => r.order === 99 && (r.share ?? 0) > (lead.share ?? 0));
    if (ir && !lead.note) lead.note = `Lead role with ${ir.p.name} on IR`;
  }
  return [...byTeam.values()].sort((a, b) => a.team.localeCompare(b.team));
}

/** Players who changed spots after the latest week, biggest moves first; starters' spots matter most. */
export function depthMovers(charts: TeamDepth[]): DepthRow[] {
  const out: DepthRow[] = [];
  for (const t of charts) for (const pos of DEPTH_POSITIONS) for (const r of t.rows[pos]) {
    if (r.moved === 0 || r.order === 99) continue;
    // A move only matters near the top of the chart.
    const top = pos === "WR" ? 4 : pos === "QB" ? 1 : 3;
    if (Math.min(r.order, r.order + r.moved) > top) continue;
    out.push(r);
  }
  return out.sort((a, b) => Math.abs(b.moved) - Math.abs(a.moved) || a.order - b.order || b.p.perWeek - a.p.perWeek);
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** One line on what a spot rests on, e.g. "62% of snaps · 8.3 targets · 31% of targets". */
export function depthLine(r: DepthRow): string {
  const bits: string[] = [];
  if (r.snap != null) bits.push(`${r.snap}% of snaps`);
  if (r.pos === "QB") { if (r.attempts != null && r.attempts > 0) bits.push(`${r.attempts} passes a game`); }
  else if (r.pos === "RB") {
    if (r.carries != null) bits.push(r.carries === 1 ? "1 carry" : `${r.carries} carries`);
    if (r.targets != null && r.targets >= 1) bits.push(plural(r.targets, "target"));
  } else if (r.targets != null) bits.push(plural(r.targets, "target"));
  if (r.share != null && r.share > 0) bits.push(`${Math.round(r.share)}% of ${r.pos === "RB" ? "carries" : "targets"}`);
  if (!bits.length) return r.games ? "Little work lately" : "No games with this team yet";
  return `${bits.join(" · ")}${r.games ? ` · last ${plural(r.games, "game")}` : ""}`;
}
