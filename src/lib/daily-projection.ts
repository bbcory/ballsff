/**
 * Hockey and baseball projection model (pure, tested in tests/daily-projection.test.ts).
 *
 *  - projectDailyLine: one per-game stat line from last season (the prior),
 *    this season's averages and recent form, weighted by sample size — the
 *    same idea as basketball's projectLine, tuned per sport. Stats the season
 *    feed doesn't carry (hockey hits, blocks, faceoffs) come from box scores.
 *  - opponentFactors: how much each team gives up to each position group over
 *    the last 30 days vs the league average, shrunk toward 1 on small samples
 *    and capped, so a matchup nudges a projection rather than swinging it.
 * No I/O here.
 */
import type { StatLine } from "./fantasy-sports";

export type ProjSport = "nhl" | "mlb";

/** How many games of evidence last season is worth, and the recent window. */
export const DAILY_PRIOR_GAMES: Record<ProjSport, { hitterOrSkater: number; pitcherOrGoalie: number }> = {
  nhl: { hitterOrSkater: 20, pitcherOrGoalie: 12 },
  mlb: { hitterOrSkater: 45, pitcherOrGoalie: 8 },
};
export const DAILY_RECENT: Record<ProjSport, { games: number; maxWeight: number }> = {
  nhl: { games: 10, maxWeight: 0.3 },
  mlb: { games: 15, maxWeight: 0.25 },
};
/** Stats the season-average feed leaves out: box scores are the only source. */
export const FEED_GAPS: Record<ProjSport, string[]> = { nhl: ["hit", "blk", "fow"], mlb: [] };

export interface DailyProjectionInputs {
  sport: ProjSport;
  /** Pitcher (baseball) or goalie (hockey): appearances are rarer and noisier. */
  arm: boolean;
  season: { avg: StatLine; gp: number } | null;
  lastSeason: { avg: StatLine; gp: number } | null;
  /** Box scores, newest first. */
  recent: StatLine[];
}

export interface DailyProjection {
  line: StatLine;
  evidence: number;
  basis: "season" | "last-season" | "recent" | "none";
}

const r3 = (x: number) => Math.round(x * 1000) / 1000;

/** A box score that counts as a real appearance (not a pinch-run, mop-up or relief goalie). */
export function realAppearance(sport: ProjSport, arm: boolean, l: StatLine): boolean {
  if (sport === "mlb") return arm ? (l["ip"] ?? 0) > 0 : (l["ab"] ?? 0) + (l["bb"] ?? 0) > 0;
  return arm ? (l["gmin"] ?? l["min"] ?? 0) >= 20 : (l["min"] ?? 0) > 3;
}

function decayed(lines: StatLine[], decay = 0.9): StatLine {
  const out: StatLine = {};
  let wsum = 0;
  lines.forEach((l, i) => {
    const w = Math.pow(decay, i);
    wsum += w;
    for (const [k, v] of Object.entries(l)) out[k] = (out[k] ?? 0) + w * (Number(v) || 0);
  });
  if (wsum > 0) for (const k of Object.keys(out)) out[k] = out[k]! / wsum;
  return out;
}

export function projectDailyLine(x: DailyProjectionInputs): DailyProjection {
  const prior = x.lastSeason && x.lastSeason.gp > 0 ? x.lastSeason : null;
  const season = x.season && x.season.gp > 0 ? x.season : null;
  const cfg = DAILY_RECENT[x.sport];
  const recent = x.recent.filter((l) => realAppearance(x.sport, x.arm, l)).slice(0, cfg.games);
  if (!prior && !season && !recent.length) return { line: {}, evidence: 0, basis: "none" };
  // Last season is worth a fixed number of games, or fewer if he barely played.
  const pw = prior ? Math.min(prior.gp, x.arm ? DAILY_PRIOR_GAMES[x.sport].pitcherOrGoalie : DAILY_PRIOR_GAMES[x.sport].hitterOrSkater) : 0;
  const gp = season?.gp ?? 0;
  const keys = new Set([...Object.keys(prior?.avg ?? {}), ...Object.keys(season?.avg ?? {}), ...recent.flatMap((l) => Object.keys(l))]);
  const line: StatLine = {};
  for (const k of keys) {
    const a = prior?.avg[k] ?? 0, b = season?.avg[k] ?? 0;
    line[k] = pw + gp > 0 ? (a * pw + b * gp) / (pw + gp) : 0;
  }
  let basis: DailyProjection["basis"] = season && gp >= pw ? "season" : prior ? "last-season" : season ? "season" : "recent";
  let evidence = pw + gp;
  if (recent.length) {
    const w = evidence > 0 ? cfg.maxWeight * Math.min(1, recent.length / cfg.games) : 1;
    const r = decayed(recent);
    for (const k of keys) line[k] = (line[k] ?? 0) * (1 - w) + (r[k] ?? 0) * w;
    // Feed gaps: the season numbers are blank, so box scores carry the whole stat.
    if (recent.length >= 3) for (const k of FEED_GAPS[x.sport]) if (k in r) line[k] = r[k]!;
    if (w >= 1) basis = "recent";
    evidence += recent.length * w;
  }
  for (const k of Object.keys(line)) line[k] = r3(line[k] ?? 0);
  return { line, evidence: Math.round(evidence * 10) / 10, basis };
}

/* ------------------------------ Opponents ------------------------------ */

/** Matchup factor bounds and how many games it takes to trust a team's number fully. */
export const OPP_CAP = 0.15;
export const OPP_FULL_GAMES = 12;

/**
 * Per opponent and position group: fantasy points allowed per game vs the
 * league average for that group → a multiplier in [1 - OPP_CAP, 1 + OPP_CAP],
 * shrunk toward 1 until a team has OPP_FULL_GAMES games of evidence.
 * Logs: one row per player game (the opponent he faced, his group, his points).
 */
export function opponentFactors(logs: { opp: string; group: string; pts: number; game: string }[]): Map<string, number> {
  const acc = new Map<string, { pts: number; games: Set<string> }>();
  for (const l of logs) {
    if (!l.opp) continue;
    const key = `${l.opp}|${l.group}`;
    const a = acc.get(key) ?? acc.set(key, { pts: 0, games: new Set() }).get(key)!;
    a.pts += l.pts;
    a.games.add(l.game);
  }
  // League average per game for each group: all points over all games, so small samples don't skew it.
  const byGroup = new Map<string, { pts: number; games: number }>();
  for (const [key, a] of acc) {
    const g = key.split("|")[1]!;
    const t = byGroup.get(g) ?? byGroup.set(g, { pts: 0, games: 0 }).get(g)!;
    t.pts += a.pts;
    t.games += a.games.size;
  }
  const mean = new Map([...byGroup].map(([g, t]) => [g, t.games ? t.pts / t.games : 0]));
  const out = new Map<string, number>();
  for (const [key, a] of acc) {
    const g = key.split("|")[1]!;
    const avg = mean.get(g) ?? 0;
    if (avg <= 0) continue;
    const raw = a.pts / Math.max(1, a.games.size) / avg;
    const shrink = Math.min(1, a.games.size / OPP_FULL_GAMES);
    const f = 1 + (raw - 1) * shrink;
    out.set(key, Math.round(Math.min(1 + OPP_CAP, Math.max(1 - OPP_CAP, f)) * 1000) / 1000);
  }
  return out;
}
